import { createInertiaApp } from '@inertiajs/react';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import AdminGuestLayout from '@/layouts/admin-guest-layout';
import AdminLayout from '@/layouts/admin-layout';
import AuthLayout from '@/layouts/auth-layout';
import AccountLayout from '@/layouts/account-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { initializeCrossTabHistory } from '@/lib/cross-tab-history';
import { index as directory } from '@/routes/directory';
import UserLayout from './layouts/user-layout';
import { configureEcho } from '@laravel/echo-react';

configureEcho({
    broadcaster: 'reverb',
    key: import.meta.env.VITE_REVERB_APP_KEY || 'zawjan-local-key',
    wsHost: import.meta.env.VITE_REVERB_HOST || '127.0.0.1',
    wsPort: Number(import.meta.env.VITE_REVERB_PORT || 8080),
    wssPort: Number(import.meta.env.VITE_REVERB_PORT || 8080),
    forceTLS: (import.meta.env.VITE_REVERB_SCHEME || 'http') === 'https',
    enabledTransports: ['ws', 'wss'],
});

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

initializeCrossTabHistory(directory().url);

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    serverHead: 'publicFontLinks',
    layout: (name) => {
        switch (true) {
            case name === 'welcome':
            case name === 'cv/editor':
                return null;
            case name === 'admin/login':
                return AdminGuestLayout;
            case name.startsWith('admin/'):
                return AdminLayout;
            case name === 'dashboard':
            case name === 'onboarding':
                return AccountLayout;
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
                return SettingsLayout;
            default:
                return UserLayout;
        }
    },
    strictMode: true,
    withApp(app) {
        return (
            <TooltipProvider delayDuration={0}>
                {app}
                <Toaster />
            </TooltipProvider>
        );
    },
    progress: {
        color: '#4B5563',
    },
});

// This will set light / dark mode on load...
initializeTheme();
