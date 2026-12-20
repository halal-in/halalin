export type User = {
    id: number;
    name: string;
    email: string;
    avatar?: string;
    email_verified_at: string | null;
    emailConfirmed?: boolean;
    gender?: 'male' | 'female' | null;
    homeUrl?: string;
    is_verified?: boolean;
    is_blocked?: boolean;
    role?: {
        id: number;
        name: string;
    } | null;
    two_factor_enabled?: boolean;
    created_at: string;
    updated_at: string;
    [key: string]: unknown;
};

export type Auth = {
    user: User;
};

export type TwoFactorSetupData = {
    svg: string;
    url: string;
};

export type TwoFactorSecretKey = {
    secretKey: string;
};

export type UserNotificationItem = {
    id: string;
    category: string;
    action: string;
    title: string;
    body: string;
    url: string | null;
    read: boolean;
    createdAt: string;
};

export type SharedNotifications = {
    unreadCount: number;
    items: UserNotificationItem[];
};
