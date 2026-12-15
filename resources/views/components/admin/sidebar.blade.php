@php
    // Only Dashboard is built; the other sections are placeholders for now.
    $items = [
        ['label' => 'Dashboard', 'icon' => 'dashboard', 'href' => route('admin.dashboard'), 'active' => request()->routeIs('admin.dashboard')],
        ['label' => 'Manajemen Pengguna', 'icon' => 'user-cog', 'href' => '#', 'active' => false],
        ['label' => 'Verifikasi KYC', 'icon' => 'badge-check', 'href' => '#', 'active' => false],
        ['label' => 'Laporan Pengguna', 'icon' => 'flag', 'href' => '#', 'active' => false],
        ['label' => 'Hak Akses & Keamanan', 'icon' => 'access', 'href' => '#', 'active' => false],
        ['label' => 'Pengaturan', 'icon' => 'settings', 'href' => '#', 'active' => false],
    ];
@endphp

<aside {{ $attributes->merge(['class' => 'flex h-full w-[280px] flex-col border-r border-slate-200/70 bg-porcelain']) }}>
    <div class="px-7 pt-8 pb-6">
        <x-admin.logo />
    </div>

    <div class="mx-5 border-t border-slate-200"></div>

    <nav class="mt-4 flex-1 space-y-1.5 pl-5" aria-label="Navigasi moderator">
        @foreach ($items as $item)
            <a href="{{ $item['href'] }}" @if ($item['active']) aria-current="page" @endif
                @class([
                    'flex items-center gap-3.5 rounded-l-xl px-4 py-3 text-[0.95rem] font-medium transition-colors',
                    'bg-mint text-brand-deep' => $item['active'],
                    'text-slate-700 hover:bg-white hover:text-brand' => ! $item['active'],
                ])>
                <x-admin.icon :name="$item['icon']" @class(['size-[22px]', 'text-brand' => $item['active']]) />
                <span>{{ $item['label'] }}</span>
            </a>
        @endforeach
    </nav>

    <form method="POST" action="{{ route('admin.logout') }}" class="px-5 pb-8">
        @csrf
        <button type="submit"
            class="flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-[0.95rem] font-medium text-red-500 transition-colors hover:bg-red-50">
            <x-admin.icon name="log-out" class="size-[22px]" />
            <span>Keluar</span>
        </button>
    </form>
</aside>
