@props(['tone' => 'mint', 'dot' => false])

@php
    $tones = [
        'mint' => 'bg-mint text-brand',
        'kritis' => 'bg-red-50 text-red-700 ring-1 ring-red-200',
        'tinggi' => 'bg-amber-50 text-honor ring-1 ring-amber-200',
        'sedang' => 'bg-slate-100 text-slate-600',
        'neutral' => 'bg-slate-100 text-slate-600',
    ];
@endphp

<span {{ $attributes->merge(['class' => 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold '.($tones[$tone] ?? $tones['mint'])]) }}>
    @if ($dot)
        <span class="size-1.5 rounded-full bg-current"></span>
    @endif
    {{ $slot }}
</span>
