@props(['label', 'value', 'note' => null, 'icon', 'tone' => 'brand'])

@php
    $tones = [
        'brand' => 'bg-mint text-brand',
        'red' => 'bg-red-50 text-red-600',
        'honor' => 'bg-amber-50 text-honor',
    ];
@endphp

<div {{ $attributes->merge(['class' => 'rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs']) }}>
    <div class="flex items-start justify-between">
        <p class="text-sm font-medium text-slate-500">{{ $label }}</p>
        <span class="grid size-10 place-items-center rounded-xl {{ $tones[$tone] ?? $tones['brand'] }}">
            <x-admin.icon :name="$icon" />
        </span>
    </div>
    <p class="mt-2 text-3xl font-bold tracking-tight text-brand-deep">{{ $value }}</p>
    @if ($note)
        <p class="mt-1 text-xs text-slate-500">{{ $note }}</p>
    @endif
</div>
