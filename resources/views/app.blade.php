<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" @class(['dark' => ($appearance ?? 'system') == 'dark'])>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        @if (request()->routeIs('pendamping.invitation.entry'))
            <script>
                (() => {
                    const fragment = location.hash;
                    if (!fragment) return;
                    history.replaceState(history.state, '', location.pathname + location.search);
                    const match = /^#code=([0-9a-f]{32})$/.exec(fragment);
                    if (!match) return;

                    window.takePendampingInvitationCode = () => {
                        delete window.takePendampingInvitationCode;
                        return match[1];
                    };
                    addEventListener('pagehide', () => {
                        delete window.takePendampingInvitationCode;
                    }, { once: true });
                })();
            </script>
        @endif

        {{-- Inline script to detect system dark mode preference and apply it immediately --}}
        <script>
            (function() {
                const appearance = '{{ $appearance ?? "system" }}';

                if (appearance === 'system') {
                    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

                    if (prefersDark) {
                        document.documentElement.classList.add('dark');
                    }
                }
            })();
        </script>

        {{-- Inline style to set the HTML background color based on our theme in app.css --}}
        <style>
            html {
                color-scheme: light;
                background-color: #f8f9f5;
            }

            html.dark {
                color-scheme: dark;
                background-color: #10241f;
            }
        </style>

        <link rel="icon" href="/favicon.ico" sizes="any">
        <link rel="icon" href="/favicon.svg" type="image/svg+xml">
        <link rel="apple-touch-icon" href="/apple-touch-icon.png">

        @fonts

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        <x-inertia::head>
            <title>{{ config('app.name', 'Laravel') }}</title>
            @foreach ($page['props']['publicFontLinks'] as $fontLink)
                {!! $fontLink !!}
            @endforeach
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
    </body>
</html>
