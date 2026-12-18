<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Admin\Concerns\FlashesToast;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Interest;
use App\Models\KycVerification;
use App\Models\User;
use App\Notifications\AccountModerationNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Verifikasi KYC: manual review queue (FR-03, FR-17). */
class KycController extends Controller
{
    use FlashesToast;

    /** The four criteria a moderator must confirm before approving. */
    public const CHECKLIST = [
        'ktp' => ['Dokumen KTP Asli & Terbaca Jelas', 'Bukan fotokopi hitam putih, sudut tidak terpotong, hologram tampak.'],
        'selfie' => ["Selfie Syar'i Sesuai Kriteria Zawjan", 'Pakaian menutup aurat, wajah jelas tanpa masker/kacamata hitam tebal.'],
        'nik' => ['NIK Valid & Bebas Dari Rekam Buruk', "Tidak terdaftar dalam daftar hitam penipuan / pelecehan ta'aruf."],
        'age' => ["Usia Memenuhi Syarat Minimal Ta'aruf (19+ Thn)", 'Calon mempelai telah matang secara regulasi sipil & kemandirian.'],
    ];

    private function checklist(KycVerification $kyc): array
    {
        return $kyc->test_gender === null ? self::CHECKLIST : [
            'test_gender' => ['Jenis kelamin uji sesuai', 'Konfirmasi pilihan akun untuk skenario pengujian.'],
            'age' => ['Usia memenuhi syarat', 'Minimal 19 tahun untuk kandidat dan 18 tahun untuk pendamping.'],
        ];
    }

    public function index(Request $request): Response
    {
        $pending = KycVerification::forPanel()->with('user')
            ->where('status', 'pending')
            ->latest('created_at')->latest('id')
            ->get();

        $approved = KycVerification::forPanel()->with('user')
            ->where('status', 'approved')
            ->latest('reviewed_at')->limit(20)->get();

        $hour = now()->hour;

        return Inertia::render('admin/kyc', [
            'shift' => $hour < 12 ? 'Shift Pagi' : ($hour < 18 ? 'Shift Siang' : 'Shift Malam'),
            'canDecide' => $request->user()->hasAdminPermission('kyc_decide'),
            'applicants' => $pending->values()->map(fn (KycVerification $k, int $i) => $this->present($k, $i))->all(),
            'approved' => $approved->map(fn (KycVerification $k) => $this->present($k, null))->all(),
        ]);
    }

    public function decide(Request $request, KycVerification $kyc): RedirectResponse
    {
        $criteria = $this->checklist($kyc);
        $data = $request->validate([
            'decision' => ['required', Rule::in(['approve', 'reject', 'reupload'])],
            'checklist' => ['array'],
            'checklist.*' => [Rule::in(array_keys($criteria))],
            'note' => ['nullable', 'string', 'max:2000'],
        ]);

        return DB::transaction(function () use ($kyc, $data, $request, $criteria) {
            $user = User::lockForUpdate()->findOrFail($kyc->user_id);
            $kyc = KycVerification::lockForUpdate()->findOrFail($kyc->id);
            $kyc->setRelation('user', $user);
            if ($kyc->test_gender !== null) {
                abort_unless(config('team_testing.synthetic_identity'), 404);
                if ($data['decision'] === 'approve' && ($user->testIdentityStatus() !== 'pending'
                    || ! $user->date_of_birth || (int) $user->age < (User::MINIMUM_AGES_BY_ROLE[$user->role?->name] ?? PHP_INT_MAX)
                    || $user->kycVerifications()->latest('id')->value('id') !== $kyc->id)) {
                    throw ValidationException::withMessages(['decision' => 'Pengajuan uji tidak lagi memenuhi syarat.']);
                }
            }
            if ($kyc->status !== 'pending') {
                throw ValidationException::withMessages(['decision' => 'Berkas ini sudah diputuskan sebelumnya.']);
            }

            $checked = array_unique($data['checklist'] ?? []);

            if ($data['decision'] === 'approve' && count($checked) !== count($criteria)) {
                throw ValidationException::withMessages(['checklist' => 'Semua kriteria checklist wajib terpenuhi untuk menyetujui berkas.']);
            }

            $status = ['approve' => 'approved', 'reject' => 'rejected', 'reupload' => 'reupload'][$data['decision']];

            $kyc->update([
                'status' => $status,
                'checklist' => collect($this->checklist($kyc))->map(fn ($_, string $key) => in_array($key, $checked, true))->all(),
                'review_note' => $data['note'] ?? $kyc->review_note,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
            ]);
            if ($kyc->test_gender === null) {
                $user->update(['is_verified' => $status === 'approved']);
            }

            $description = [
                'approved' => $kyc->test_gender !== null ? 'menyetujui identitas uji' : 'menyetujui verifikasi KYC',
                'rejected' => $kyc->test_gender !== null ? 'menolak identitas uji' : 'menolak verifikasi KYC',
                'reupload' => $kyc->test_gender !== null ? 'meminta pengajuan uji ulang' : 'meminta unggah ulang dokumen',
            ][$status];
            AuditLog::record($request->user(), "kyc.{$status}", $description, $kyc->user, ['kyc_id' => $kyc->id, 'note' => $data['note'] ?? null]);

            $user->notify(new AccountModerationNotification(
                category: 'kyc',
                action: "kyc.{$status}",
                title: match ($status) {
                    'approved' => 'Verifikasi KYC Disetujui',
                    'rejected' => 'Verifikasi KYC Ditolak',
                    'reupload' => 'Diminta Unggah Ulang KYC',
                },
                body: match ($status) {
                    'approved' => 'Selamat, identitas Anda telah diverifikasi oleh moderator.',
                    'rejected' => 'Pengajuan KYC Anda ditolak.'.($data['note'] ? " Catatan: {$data['note']}" : ''),
                    'reupload' => 'Moderator meminta Anda mengunggah ulang dokumen KYC.'.($data['note'] ? " Catatan: {$data['note']}" : ''),
                },
                url: route('brandykeun.kyc.show', [], false),
            ));

            return $this->toastBack(ucfirst($description)." untuk {$kyc->user->name}.");
        });
    }

    public function note(Request $request, KycVerification $kyc): RedirectResponse
    {
        abort_if($kyc->test_gender !== null && ! config('team_testing.synthetic_identity'), 404);
        $data = $request->validate(
            ['note' => ['required', 'string', 'max:2000']],
            ['note.required' => 'Catatan tidak boleh kosong.'],
        );

        $kyc->update(['review_note' => $data['note']]);
        AuditLog::record($request->user(), 'kyc.noted', 'menambahkan catatan pada berkas KYC', $kyc->user, ['kyc_id' => $kyc->id]);

        return $this->toastBack('Catatan disimpan.');
    }

    /** @return array<string, mixed> */
    private function present(KycVerification $kyc, ?int $position): array
    {
        $user = $kyc->user;
        $stored = $kyc->checklist ?? [];

        $waliApproved = Interest::where(fn ($q) => $q->where('sender_id', $user->id)->whereNotNull('sender_guardian_approved_at'))
            ->orWhere(fn ($q) => $q->where('receiver_id', $user->id)->whereNotNull('receiver_guardian_approved_at'))
            ->exists();

        $audit = AuditLog::with('actor')
            ->where('subject_type', $user->getMorphClass())->where('subject_id', $user->id)
            ->where('action', 'like', 'kyc.%')
            ->oldest('id')->get()
            ->map(fn (AuditLog $log) => [
                'time' => $log->created_at->format('H:i').' WIB',
                'title' => trim(($log->actor?->name ?? 'Sistem').' '.$log->description),
                'detail' => $log->meta['note'] ?? $log->created_at->locale('id')->translatedFormat('d F Y'),
            ]);

        $ocr = is_array($kyc->ocr_extracted_data) ? $kyc->ocr_extracted_data : [];
        $nikMatched = array_key_exists('nik_matched', $ocr)
            ? (bool) $ocr['nik_matched']
            : (($kyc->ocr_score ?? 0) >= 85);

        return [
            'id' => $kyc->id,
            'code' => 'Z-'.$user->id,
            'name' => $user->name,
            'nik' => $kyc->NIK,
            'synthetic' => $kyc->test_gender !== null,
            'gender' => $kyc->test_gender !== null
                ? array_search($kyc->test_gender, User::PANEL_GENDER, true)
                : $user->panelGender(),
            'age' => (int) $user->age,
            'city' => $user->location,
            'submitted' => $kyc->created_at->locale('id')->diffForHumans(short: true),
            'priority' => $kyc->is_priority,
            'tag' => $position === null ? 'Disetujui' : ($kyc->is_priority ? 'Prioritas' : 'Antrean #'.($position + 1)),
            'email' => $user->email,
            'phone' => $user->phone_number,
            'wali' => $waliApproved
                ? ['verified' => true, 'name' => 'Wali tercatat', 'relation' => "Menyetujui ta'aruf"]
                : ['verified' => false, 'name' => 'Belum tercatat', 'relation' => 'Belum ada persetujuan wali'],
            'ktp' => [
                'ocr' => $kyc->ocr_score,
                'nikMatch' => $nikMatched,
                'name' => ! empty($ocr['name']) ? (string) $ocr['name'] : mb_strtoupper($user->name),
                'birth' => ! empty($ocr['birth']) ? (string) $ocr['birth'] : "{$user->location} ({$user->age} thn)",
                'marital' => ! empty($ocr['marital']) ? (string) $ocr['marital'] : 'Tidak tercatat',
            ],
            'selfie' => [
                'liveness' => $kyc->liveness_score,
                'similarity' => $kyc->face_match_score,
                'ktpInSelfie' => array_key_exists('selfie_ktp_detected', $ocr) && $ocr['selfie_ktp_detected'] !== null
                    ? (bool) $ocr['selfie_ktp_detected']
                    : null,
                'code' => 'Zawjan - '.$kyc->created_at->format('d/m/y'),
                'aurat' => 'Diperiksa moderator',
                'manipulation' => $kyc->liveness_score === null ? 'Belum dinilai' : 'Tidak terdeteksi',
            ],
            'checklist' => collect($this->checklist($kyc))->map(fn (array $c, string $key) => [
                'key' => $key, 'label' => $c[0], 'description' => $c[1], 'checked' => (bool) ($stored[$key] ?? false),
            ])->values()->all(),
            'audit' => collect([[
                'time' => $kyc->created_at->format('H:i').' WIB',
                'title' => $kyc->test_gender !== null ? 'Pengajuan identitas uji' : 'Pengguna mengunggah berkas KTP & Foto Selfie',
                'detail' => $kyc->created_at->locale('id')->translatedFormat('d F Y'),
            ]])->concat($audit)->values()->all(),
            'note' => $kyc->review_note,
            'ktpImageUrl' => $kyc->test_gender === null && $kyc->ktp_url && Storage::disk('local')->exists($kyc->ktp_url)
                ? route('brandykeun.kyc.document', ['kyc' => $kyc->id, 'type' => 'ktp'])
                : null,
            'selfieImageUrl' => $kyc->test_gender === null && $kyc->selfie_photo_url && Storage::disk('local')->exists($kyc->selfie_photo_url)
                ? route('brandykeun.kyc.document', ['kyc' => $kyc->id, 'type' => 'selfie'])
                : null,
            'autoCheckNotes' => $kyc->auto_check_notes ?? [],
        ];
    }
}
