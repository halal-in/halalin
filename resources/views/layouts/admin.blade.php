<!DOCTYPE html>
<html lang="id">
<head>
    @include('layouts.admin-head')
</head>
<body class="min-h-screen bg-porcelain">
    {{-- Desktop sidebar --}}
    <x-admin.sidebar class="fixed inset-y-0 left-0 z-30 hidden lg:flex" />

    {{-- Mobile sidebar (opened by any [data-open-nav] button) --}}
    <div id="admin-mobile-nav" class="fixed inset-0 z-40 hidden lg:hidden">
        <div class="absolute inset-0 bg-brand-deep/40" data-close-nav></div>
        <x-admin.sidebar class="relative z-10 shadow-xl" />
    </div>

    <div class="lg:pl-[280px]">
        <main class="mx-auto max-w-[1360px] px-5 py-6 sm:px-8 lg:py-8">
            @yield('content')
        </main>
    </div>

    <script>
        (() => {
            const nav = document.getElementById('admin-mobile-nav');
            document.querySelectorAll('[data-open-nav]').forEach((el) =>
                el.addEventListener('click', () => nav.classList.remove('hidden')));
            nav.querySelectorAll('[data-close-nav]').forEach((el) =>
                el.addEventListener('click', () => nav.classList.add('hidden')));
            document.addEventListener('keydown', (e) => e.key === 'Escape' && nav.classList.add('hidden'));
        })();
    </script>
    @stack('scripts')
</body>
</html>
