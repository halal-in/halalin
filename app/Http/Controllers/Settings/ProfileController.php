<?php

namespace App\Http\Controllers\Settings;

use App\Events\AdminModerationAlert;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileDeleteRequest;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Http\Responses\PrivateInertiaPage;
use App\Models\PendampingAssociation;
use App\Models\User;
use App\Support\AccountProgress;
use Carbon\CarbonImmutable;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class ProfileController extends Controller
{
    /**
     * Show the user's profile settings page.
     */
    public function edit(Request $request): Response
    {
        $user = $request->user();
        $profile = null;

        if ($user->hasVerifiedEmail()) {
            $role = $user->accountRole();
            $required = $user->requiredOnboardingProfileFields();
            $profile = [
                'name' => $user->name,
                'email' => $user->email,
                'role' => $role,
                'date_of_birth' => $user->date_of_birth?->toDateString(),
                'phone_number' => $user->phone_number,
                'location' => $user->location,
                'gender' => $user->gender,
                'required_fields' => $role === 'candidate' ? [...$required, 'gender'] : $required,
                'can_edit_date_of_birth' => isset(User::MINIMUM_AGES_BY_ROLE[$role ?? '']) && ! $user->is_verified,
            ];
        }

        return PrivateInertiaPage::render($request, 'settings/profile', [
            'profile' => $profile,
            'progress' => AccountProgress::for($user),
            'testIdentity' => $user->testIdentityStatus(),
            'cvAnswers' => $user->cvDraft?->answers ?? [],
            'kycStatus' => $user->kycVerifications()->latest('id')->value('status'),
            'hasPhoto' => $user->userPhotos()->whereNull('replaced_at')->exists(),
            'mustVerifyEmail' => true,
            'status' => $request->session()->get('status'),
        ]);
    }

    public function submitTestIdentity(Request $request): RedirectResponse
    {
        abort_unless(config('team_testing.synthetic_identity'), 404);
        $data = $request->validate(['test_gender' => ['required', 'string', 'in:male,female']]);

        DB::transaction(function () use ($request, $data) {
            $user = User::lockForUpdate()->findOrFail($request->user()->id);
            $status = $user->testIdentityStatus();
            abort_if($status === null, 403);
            if (! in_array($status, ['new', 'rejected', 'reupload'], true)) {
                throw ValidationException::withMessages(['test_gender' => 'Pengajuan sudah diproses.']);
            }
            if (! $user->date_of_birth || ! $user->phone_number || ! $user->location
                || (int) $user->age < User::MINIMUM_AGES_BY_ROLE[$user->role->name]) {
                throw ValidationException::withMessages(['test_gender' => 'Lengkapi dan simpan profil sesuai syarat usia terlebih dahulu.']);
            }

            $user->kycVerifications()->create([
                'test_gender' => $data['test_gender'],
                'NIK' => 'TEST'.bin2hex(random_bytes(6)),
                'ktp_url' => 'synthetic',
                'selfie_photo_url' => 'synthetic',
                'status' => 'pending',
            ]);
        });

        rescue(
            fn () => broadcast(new AdminModerationAlert(
                type: 'kyc',
                title: 'Pengajuan KYC Uji Baru',
                body: "{$request->user()->name} mengajukan verifikasi identitas uji.",
                url: route('admin.kyc', [], false),
            )),
            report: false,
        );

        return to_route('profile.edit');
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        $emailChanged = DB::transaction(function () use ($request): bool {
            $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);
            $data = $request->validated();

            if (! $user->hasVerifiedEmail() && array_diff_key($data, ['email' => true]) !== []) {
                abort_if($request->expectsJson(), 403, __('Confirm your email before editing your profile.'));

                throw new HttpResponseException(to_route('verification.notice'));
            }

            $this->validateOnboardingFields($user, $data);
            $user->fill($data);
            $emailChanged = $user->isDirty('email');

            if ($emailChanged) {
                $user->email_verified_at = null;
            }

            $user->save();

            return $emailChanged;
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Profil berhasil diperbarui.')]);

        return to_route($emailChanged ? 'verification.notice' : 'profile.edit');
    }

    /** @param array<string, mixed> $data */
    private function validateOnboardingFields(User $user, array $data): void
    {
        $onboarding = array_intersect_key($data, array_flip(['date_of_birth', 'phone_number', 'location']));
        if ($onboarding === []) {
            return;
        }

        $minimumAge = User::MINIMUM_AGES_BY_ROLE[$user->accountRole() ?? ''] ?? null;
        if ($minimumAge === null) {
            throw ValidationException::withMessages(array_fill_keys(
                array_keys($onboarding),
                __('Kolom ini tersedia untuk akun peserta dan Pendamping Ta’aruf.'),
            ));
        }

        $birthDate = $onboarding['date_of_birth'] ?? null;
        if ($birthDate === null || $birthDate === $user->date_of_birth?->toDateString()) {
            return;
        }

        if ($user->is_verified) {
            throw ValidationException::withMessages([
                'date_of_birth' => __('Perubahan tanggal lahir memerlukan verifikasi ulang identitas.'),
            ]);
        }

        if (User::ageOn(CarbonImmutable::parse($birthDate), User::ageCalendarDate()) < $minimumAge) {
            throw ValidationException::withMessages([
                'date_of_birth' => __('Anda harus berusia minimal :age tahun untuk peran ini.', ['age' => $minimumAge]),
            ]);
        }
    }

    /**
     * Delete the user's profile.
     */
    public function destroy(ProfileDeleteRequest $request): RedirectResponse
    {
        $id = $request->user()->id;

        DB::transaction(function () use ($id): void {
            if (DB::getDriverName() === 'sqlite') {
                // Reserve the SQLite write lock before reading association state.
                DB::table('users')->where('id', $id)->update(['id' => $id]);
            }

            // Invitation acceptance locks both account rows before writing the association.
            $user = User::query()->lockForUpdate()->findOrFail($id);
            $association = PendampingAssociation::query()->where('participant_id', $id)
                ->orWhere('pendamping_id', $id)->lockForUpdate()->first(['id']);

            if ($association !== null) {
                throw ValidationException::withMessages([
                    'account' => __('Akun Anda tidak dapat dihapus selama masih terhubung dengan akun Pendamping Ta’aruf atau peserta.'),
                ]);
            }

            abort_unless($user->delete(), 503, __('Akun gagal dihapus. Silakan coba lagi.'));
        }, 3);

        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        Inertia::clearHistory();

        return redirect('/');
    }
}
