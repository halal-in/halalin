import type { OnboardingPrompt } from '@/components/onboarding-fallback';
export interface Message {
    id: number;
    sender: 'me' | 'partner';
    sender_id?: number;
    senderName: string;
    senderRole?: 'candidate' | 'guardian' | 'system';
    time: string;
    createdAt?: string | null;
    content: string;
    isEncrypted?: boolean;
    iv?: string | null;
    keyVersion?: number;
    ciphertextSha256?: string | null;
}

export interface ChatRoomData {
    id: number;
    stage: string;
    status?: 'locked' | 'unlocked' | 'blocked';
    partnerId?: number;
    remainingTime?: string;
    canSendMessage: boolean;
}

export interface ChatPageProps {
    onboarding?: OnboardingPrompt | null;
    [key: string]: unknown;
    room: ChatRoomData | null;
    partnerName: string;
    waliNames: string;
    initialMessages: Message[];
    auth: {
        user: {
            id: number;
            name: string;
        };
    };
}
