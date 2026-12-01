export type PengajuanTab = 'masuk' | 'terkirim';
export type ViewerRole = 'sender' | 'receiver';
export type PengajuanMode = 'incoming' | 'sent' | 'ended';
export type InterestStatus = 'JEDA' | 'LANJUT' | 'BERHENTI';
export type InterestEndType =
    | 'declined'
    | 'cancelled'
    | 'terminated'
    | 'expired';

export interface InterestCounterpart {
    displayName: string;
    age: number | null;
    occupation: string | null;
    location: string | null;
    guardianName: string | null;
}

export interface InterestCard {
    id: number;
    viewerRole: ViewerRole;
    counterpart: InterestCounterpart;
    message: string | null;
    status: InterestStatus;
    currentStage: number;
    receiverApproved: boolean;
    endType: InterestEndType | null;
    endReason: string | null;
    daysLeft: number | null;
    isLocked: boolean;
    createdAt: string | null;
}

export interface LastMessage {
    fromMe: boolean;
    senderName: string;
    content: string;
    sentAt: string;
}

export interface PengajuanIndexProps {
    [key: string]: unknown;
    tab: PengajuanTab;
    incoming: InterestCard[];
    sent: InterestCard[];
    hasActiveProcess: boolean;
    hasGuardian: boolean;
}

export interface PengajuanShowProps {
    [key: string]: unknown;
    mode: PengajuanMode;
    interest: InterestCard;
    lastMessage: LastMessage | null;
}
