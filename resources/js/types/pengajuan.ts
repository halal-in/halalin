import type { OnboardingPrompt } from '@/components/onboarding-fallback';
export type PengajuanTab = 'masuk' | 'terkirim' | 'wali';
export type ViewerRole = 'sender' | 'receiver';
export type PengajuanMode = 'incoming' | 'sent' | 'ended';
export type InterestStatus = 'JEDA' | 'LANJUT' | 'BERHENTI';
export type InterestEndType =
    | 'declined'
    | 'cancelled'
    | 'terminated'
    | 'expired';
export type GuardianInvitationStatus = 'pending' | 'accepted' | 'declined';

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

export interface LinkedGuardian {
    id: number;
    name: string;
    email: string;
    source: 'pendamping' | 'guardian';
    acceptedAt: string | null;
}

export interface SentGuardianInvitation {
    id: number;
    guardianId: number;
    guardianName: string;
    guardianEmail: string | null;
    status: GuardianInvitationStatus;
    message: string | null;
    createdAt: string | null;
    respondedAt: string | null;
}

export interface GuardianSearchResult {
    id: number;
    name: string;
    email: string;
    invitationStatus: GuardianInvitationStatus | null;
    isLinked: boolean;
}

export interface IncomingGuardianInvitation {
    id: number;
    candidateName: string;
    candidateLocation: string | null;
    status: GuardianInvitationStatus;
    message: string | null;
    createdAt: string | null;
    respondedAt: string | null;
}

export interface GuardianCapacity {
    used: number;
    limit: number;
    available: number;
}

export interface PengajuanIndexProps {
    onboarding?: OnboardingPrompt | null;
    [key: string]: unknown;
    role: 'candidate' | 'guardian';
    tab: PengajuanTab;
    incoming: InterestCard[];
    sent: InterestCard[];
    hasActiveProcess: boolean;
    hasGuardian: boolean;
    linkedGuardian: LinkedGuardian | null;
    guardianInvitations: SentGuardianInvitation[];
    guardianSearchResults: GuardianSearchResult[];
    guardianQuery: string;
    incomingGuardianInvitations: IncomingGuardianInvitation[];
    guardianCapacity: GuardianCapacity | null;
    accountContext: string;
}

export interface PengajuanShowProps {
    [key: string]: unknown;
    mode: PengajuanMode;
    interest: InterestCard;
    lastMessage: LastMessage | null;
}
