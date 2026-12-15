<!DOCTYPE html>
<html lang="id">
<head>
    @include('layouts.admin-head')
</head>
<body class="min-h-screen bg-porcelain">
    @yield('content')
    @stack('scripts')
</body>
</html>
