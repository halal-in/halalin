import { createInertiaApp } from '@inertiajs/react';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import AuthLayout from '@/layouts/auth-layout';
import AccountLayout from '@/layouts/account-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { initializeCrossTabHistory } from '@/lib/cross-tab-history';
import UserLayout from './layouts/user-layout';
import { configureEcho } from '@laravel/echo-react';

configureEcho({
    broadcaster: 'reverb',
});

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

initializeCrossTabHistory();

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    serverHead: 'publicFontLinks',
    layout: (name) => {
        switch (true) {
            case name === 'welcome':
            case name === 'cv/editor':
                return null;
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
