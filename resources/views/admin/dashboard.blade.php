@extends('layouts.admin')

@section('title', 'Dashboard')

@php
    $capacityPct = (int) round($capacity['reviewed'] / max($capacity['limit'], 1) * 100);
    $activityTones = ['brand' => 'bg-mint text-brand', 'red' => 'bg-red-50 text-red-600', 'slate' => 'bg-slate-100 text-slate-500'];
@endphp

@section('content')
    {{-- Header --}}
    <header class="flex flex-wrap items-center gap-4">
        <button type="button" data-open-nav aria-label="Buka menu"
            class="grid size-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 lg:hidden">
            <x-admin.icon name="menu" />
        </button>

        <div class="min-w-0 flex-1">
            <p class="text-sm text-slate-500">{{ now()->locale('id')->translatedFormat('l, d F Y') }}</p>
            <h1 class="mt-0.5 font-serif text-2xl font-semibold text-brand-deep sm:text-[1.75rem]">
                Assalamu'alaikum, {{ $adminName }}
            </h1>
        </div>

        <div class="flex items-center gap-3">
            <label class="relative hidden md:block">
                <span class="sr-only">Cari pengguna atau laporan</span>
                <x-admin.icon name="search" class="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-slate-400" />
                <input type="search" placeholder="Cari pengguna, laporan…"
                    class="w-72 rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm placeholder:text-slate-400 focus:border-brand focus:ring-4 focus:ring-mint focus:outline-none">
            </label>
            <button type="button" aria-label="Notifikasi"
                class="relative grid size-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-brand">
                <x-admin.icon name="bell" />
                <span class="absolute top-2 right-2.5 size-2 rounded-full bg-red-500 ring-2 ring-white"></span>
            </button>
            <div class="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white py-1.5 pr-3 pl-1.5">
                <span class="grid size-8 place-items-center rounded-lg bg-brand text-sm font-bold text-white">
                    {{ mb_strtoupper(mb_substr($adminName, 0, 1)) }}
                </span>
                <div class="hidden leading-tight sm:block">
                    <p class="text-sm font-semibold text-brand-deep">{{ $adminName }}</p>
                    <p class="text-[11px] text-slate-500">Moderator</p>
                </div>
            </div>
        </div>
    </header>

    {{-- Stat cards --}}
    <section class="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ringkasan">
        @foreach ($stats as $stat)
            <x-admin.stat-card :label="$stat['label']" :value="$stat['value']" :note="$stat['note']"
                :icon="$stat['icon']" :tone="$stat['tone']" />
        @endforeach
    </section>

    <div class="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
        {{-- KYC queue (FR-03, FR-17) --}}
        <section class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            <div class="flex items-center justify-between gap-4 border-b border-slate-100 px-6 py-5">
                <div>
                    <h2 class="text-lg font-bold text-brand-deep">Antrean Verifikasi KYC</h2>
                    <p class="text-sm text-slate-500">Pendaftar baru menunggu pemeriksaan manual identitas &amp; usia.</p>
                </div>
                <a href="#" class="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand hover:text-brand-deep">
                    Lihat semua <x-admin.icon name="chevron-right" class="size-4" />
                </a>
            </div>

            <div class="overflow-x-auto">
                <table class="w-full min-w-[640px] text-left text-sm">
                    <thead class="bg-porcelain text-xs font-semibold tracking-wide text-slate-500 uppercase">
                        <tr>
                            <th scope="col" class="px-6 py-3">Pendaftar</th>
                            <th scope="col" class="px-4 py-3">Dokumen</th>
                            <th scope="col" class="px-4 py-3">Diajukan</th>
                            <th scope="col" class="px-6 py-3 text-right">Tindakan</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                        @foreach ($kycQueue as $applicant)
                            <tr class="hover:bg-porcelain/60">
                                <td class="px-6 py-4">
                                    <div class="flex items-center gap-3">
                                        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-mint font-bold text-brand">
                                            {{ $applicant['initial'] }}
                                        </span>
                                        <div class="min-w-0">
                                            <p class="font-semibold text-slate-800">{{ $applicant['name'] }}, {{ $applicant['age'] }}</p>
                                            <p class="text-xs text-slate-500">{{ $applicant['city'] }}</p>
                                            @if ($applicant['flag'])
                                                <p class="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-honor">
                                                    <x-admin.icon name="alert" class="size-3.5" /> {{ $applicant['flag'] }}
                                                </p>
                                            @endif
                                        </div>
                                    </div>
                                </td>
                                <td class="px-4 py-4">
                                    <x-admin.badge tone="neutral">{{ $applicant['document'] }}</x-admin.badge>
                                </td>
                                <td class="px-4 py-4 text-slate-500">
                                    <span class="inline-flex items-center gap-1.5">
                                        <x-admin.icon name="clock" class="size-4" /> {{ $applicant['submitted'] }}
                                    </span>
                                </td>
                                <td class="px-6 py-4">
                                    <div class="flex justify-end gap-2">
                                        <button type="button"
                                            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600">
                                            <x-admin.icon name="x" class="size-3.5" /> Tolak
                                        </button>
                                        <button type="button"
                                            class="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-deep">
                                            <x-admin.icon name="check" class="size-3.5" /> Setuju
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        @endforeach
                    </tbody>
                </table>
            </div>
        </section>

        <div class="space-y-6">
            {{-- Capacity (NFR-06) --}}
            <section class="rounded-2xl bg-gradient-to-br from-brand to-brand-deep p-6 text-white shadow-sm">
                <div class="flex items-center justify-between">
                    <h2 class="font-semibold">Kapasitas Moderasi Hari Ini</h2>
                    <x-admin.icon name="shield" class="text-mint" />
                </div>
                <p class="mt-4 text-3xl font-bold">
                    {{ $capacity['reviewed'] }}<span class="text-base font-medium text-white/60"> / {{ $capacity['limit'] }} berkas</span>
                </p>
                <div class="mt-3 h-2 overflow-hidden rounded-full bg-white/15" role="progressbar"
                    aria-valuenow="{{ $capacityPct }}" aria-valuemin="0" aria-valuemax="100" aria-label="Kapasitas terpakai">
                    <div class="h-full rounded-full bg-mint" style="width: {{ min($capacityPct, 100) }}%"></div>
                </div>
                <p class="mt-3 text-xs text-white/70">
                    Pendaftaran baru otomatis ditutup ("Antrean penuh, coba lagi besok") saat kuota harian tercapai.
                </p>
            </section>

            {{-- Urgent reports (FR-15, FR-18) --}}
            <section class="rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                <div class="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                    <div>
                        <h2 class="text-lg font-bold text-brand-deep">Laporan Prioritas</h2>
                        <p class="text-sm text-slate-500">Diurutkan berdasarkan tingkat urgensi.</p>
                    </div>
                </div>
                <ul class="divide-y divide-slate-100">
                    @foreach ($reports as $report)
                        <li class="flex gap-3 px-6 py-4">
                            <span @class([
                                'mt-1 grid size-8 shrink-0 place-items-center rounded-lg',
                                'bg-red-50 text-red-600' => $report['urgency'] === 'kritis',
                                'bg-amber-50 text-honor' => $report['urgency'] === 'tinggi',
                                'bg-slate-100 text-slate-500' => $report['urgency'] === 'sedang',
                            ])>
                                <x-admin.icon name="flag" class="size-4" />
                            </span>
                            <div class="min-w-0 flex-1">
                                <div class="flex items-center justify-between gap-2">
                                    <p class="truncate text-sm font-semibold text-slate-800">{{ $report['reason'] }}</p>
                                    <x-admin.badge :tone="$report['urgency']" dot>{{ ucfirst($report['urgency']) }}</x-admin.badge>
                                </div>
                                <p class="mt-0.5 text-xs text-slate-500">
                                    {{ $report['reporter'] }} melaporkan <span class="font-medium text-slate-700">{{ $report['reported'] }}</span>
                                    · {{ $report['time'] }}
                                </p>
                                @if ($report['chat_closed'])
                                    <p class="mt-1 text-[11px] text-slate-400">Obrolan sudah ditutup</p>
                                @endif
                            </div>
                        </li>
                    @endforeach
                </ul>
                <div class="border-t border-slate-100 px-6 py-3">
                    <a href="#" class="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-deep">
                        Tangani laporan <x-admin.icon name="chevron-right" class="size-4" />
                    </a>
                </div>
            </section>
        </div>
    </div>

    {{-- Activity log (NFR-03) --}}
    <section class="mt-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div class="flex items-center justify-between">
            <div>
                <h2 class="text-lg font-bold text-brand-deep">Aktivitas Terbaru</h2>
                <p class="text-sm text-slate-500">Jejak audit tindakan moderator dan sistem.</p>
            </div>
        </div>
        <ol class="mt-5 grid gap-3 md:grid-cols-2">
            @foreach ($activities as $activity)
                <li class="flex items-center gap-3 rounded-xl border border-slate-100 bg-porcelain/60 px-4 py-3">
                    <span class="grid size-9 shrink-0 place-items-center rounded-lg {{ $activityTones[$activity['tone']] }}">
                        <x-admin.icon :name="$activity['icon']" class="size-4" />
                    </span>
                    <p class="min-w-0 flex-1 text-sm text-slate-600">
                        <span class="font-semibold text-slate-800">{{ $activity['actor'] }}</span>
                        {{ $activity['action'] }}
                        <span class="font-medium text-slate-800">{{ $activity['target'] }}</span>
                    </p>
                    <time class="text-xs text-slate-400">{{ $activity['time'] }}</time>
                </li>
            @endforeach
        </ol>
    </section>
@endsection
