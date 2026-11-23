@extends('layouts.admin-guest')

@section('title', 'Masuk')

@section('content')
<div class="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
    {{-- Brand panel --}}
    <section class="relative hidden overflow-hidden bg-gradient-to-br from-brand-deep via-brand-deep to-[#0b2a3a] p-12 text-white lg:flex lg:flex-col">
        <div class="pointer-events-none absolute -top-32 -right-32 size-[420px] rounded-full bg-brand/30 blur-3xl"></div>
        <div class="pointer-events-none absolute -bottom-40 -left-24 size-[380px] rounded-full bg-brand/20 blur-3xl"></div>

        <x-admin.logo light class="relative" />

        <div class="relative my-auto max-w-lg">
            <span class="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-3 py-1 text-xs font-semibold tracking-wider text-mint uppercase">
                <x-admin.icon name="shield" class="size-4" /> Akses Khusus Moderator
            </span>
            <h1 class="mt-6 font-serif text-4xl leading-tight font-semibold xl:text-[2.6rem]">
                Menjaga setiap ikhtiar ta'aruf tetap aman &amp; beradab.
            </h1>
            <p class="mt-4 text-[0.95rem] leading-relaxed text-white/70">
                Verifikasi identitas pendaftar, tangani laporan pengguna, dan pastikan seluruh interaksi berada dalam koridor syariah.
            </p>

            <ul class="mt-10 space-y-4">
                @foreach ([
                    ['badge-check', 'Verifikasi KYC manual', 'Setiap akun diperiksa oleh manusia sebelum dapat mencari calon.'],
                    ['flag', 'Penanganan laporan prioritas', 'Laporan diurutkan berdasarkan tingkat urgensi.'],
                    ['file', 'Jejak audit lengkap', 'Setiap tindakan moderator tercatat dan dapat ditelusuri.'],
                ] as [$icon, $title, $desc])
                    <li class="flex gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
                        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-mint">
                            <x-admin.icon :name="$icon" />
                        </span>
                        <div>
                            <p class="font-semibold">{{ $title }}</p>
                            <p class="text-sm text-white/60">{{ $desc }}</p>
                        </div>
                    </li>
                @endforeach
            </ul>
        </div>

        <p class="relative text-xs text-white/50">halal.in © {{ date('Y') }} · Platform Ta'aruf &amp; Penjodohan Syariah Terpercaya</p>
    </section>

    {{-- Form panel --}}
    <section class="flex items-center justify-center px-5 py-12 sm:px-10">
        <div class="w-full max-w-md">
            <x-admin.logo class="mb-10 lg:hidden" />

            <h2 class="text-2xl font-bold text-brand-deep">Masuk ke Panel Moderator</h2>
            <p class="mt-2 text-sm text-slate-500">Gunakan akun moderator yang telah terdaftar untuk melanjutkan.</p>

            @if ($errors->any())
                <div role="alert" class="mt-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    <x-admin.icon name="alert" class="mt-0.5 size-4" />
                    <span>{{ $errors->first() }}</span>
                </div>
            @endif

            <form method="POST" action="{{ route('admin.login.attempt') }}" class="mt-8 space-y-5" novalidate>
                @csrf

                <div>
                    <label for="email" class="mb-1.5 block text-sm font-semibold text-slate-700">Email</label>
                    <div class="relative">
                        <x-admin.icon name="mail" class="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-slate-400" />
                        <input id="email" name="email" type="email" value="{{ old('email') }}" required autofocus autocomplete="username"
                            placeholder="moderator@halal.in"
                            @class([
                                'w-full rounded-xl border bg-white py-3 pr-4 pl-11 text-sm shadow-xs transition placeholder:text-slate-400 focus:ring-4 focus:outline-none',
                                'border-red-300 focus:border-red-400 focus:ring-red-100' => $errors->has('email'),
                                'border-slate-200 focus:border-brand focus:ring-mint' => ! $errors->has('email'),
                            ])>
                    </div>
                </div>

                <div>
                    <label for="password" class="mb-1.5 block text-sm font-semibold text-slate-700">Kata Sandi</label>
                    <div class="relative">
                        <x-admin.icon name="lock" class="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-slate-400" />
                        <input id="password" name="password" type="password" required autocomplete="current-password"
                            placeholder="••••••••"
                            class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-12 pl-11 text-sm shadow-xs transition placeholder:text-slate-400 focus:border-brand focus:ring-4 focus:ring-mint focus:outline-none">
                        <button type="button" id="toggle-password" aria-label="Tampilkan kata sandi" aria-pressed="false"
                            class="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600">
                            <x-admin.icon name="eye" class="size-[18px]" data-eye />
                            <x-admin.icon name="eye-off" class="hidden size-[18px]" data-eye-off />
                        </button>
                    </div>
                </div>

                <div class="flex items-center justify-between text-sm">
                    <label class="flex items-center gap-2 text-slate-600">
                        <input type="checkbox" name="remember" class="size-4 rounded border-slate-300 accent-brand">
                        Ingat saya
                    </label>
                    <span class="text-slate-400">Lupa sandi? Hubungi admin utama</span>
                </div>

                <button type="submit"
                    class="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-semibold text-white shadow-sm shadow-brand/30 transition hover:bg-brand-deep focus-visible:ring-4 focus-visible:ring-mint">
                    Masuk
                    <x-admin.icon name="chevron-right" class="size-4" />
                </button>
            </form>

            {{-- Dummy credentials hint: remove once real authentication exists --}}
            @unless (app()->isProduction())
            <div class="mt-8 rounded-xl border border-dashed border-honor/40 bg-amber-50/60 px-4 py-3 text-xs text-amber-800">
                <p class="font-semibold">Mode demo (tanpa database)</p>
                <p class="mt-1">Email: <code class="font-mono">{{ config('admin.email') }}</code> · Sandi: <code class="font-mono">{{ config('admin.password') }}</code></p>
            </div>
            @endunless
        </div>
    </section>
</div>
@endsection

@push('scripts')
<script>
    (() => {
        const btn = document.getElementById('toggle-password');
        const input = document.getElementById('password');
        btn.addEventListener('click', () => {
            const show = input.type === 'password';
            input.type = show ? 'text' : 'password';
            btn.setAttribute('aria-pressed', String(show));
            btn.setAttribute('aria-label', show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
            btn.querySelector('[data-eye]').classList.toggle('hidden', show);
            btn.querySelector('[data-eye-off]').classList.toggle('hidden', !show);
        });
    })();
</script>
@endpush
