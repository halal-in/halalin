export type InterestStatus = 'JEDA' | 'LANJUT' | 'BERHENTI';
export type ChatRoomStatus = 'locked' | 'unlocked' | 'blocked';
export type SenderRole = 'candidate' | 'guardian' | 'system';

export interface GuardianParticipant {
    id: number | null;
    name: string;
    age: string | null;
    location: string | null;
}

export interface GuardianMessageItem {
    id: number;
    sender_id: number;
    sender_name: string;
    sender_role: SenderRole;
    is_guardian: boolean;
    topic_tag: string | null;
    body: string;
    isEncrypted?: boolean;
    iv?: string | null;
    keyVersion?: number;
    ciphertextSha256?: string | null;
    created_at: string;
}

export interface ApprovalPartyStatus {
    approved: boolean;
    approved_at: string | null;
}

export interface FourPartyApprovals {
    sender: ApprovalPartyStatus;
    receiver: ApprovalPartyStatus;
    sender_guardian: ApprovalPartyStatus;
    receiver_guardian: ApprovalPartyStatus;
}

export interface GuardianChatRoom {
    id: number;
    status: ChatRoomStatus;
    remaining_time: string | null;
    messages: GuardianMessageItem[];
}

export interface GuardianInterestItem {
    id: number;
    status: InterestStatus;
    current_stage: number;
    stage_label: string;
    days_elapsed: number;
    guardian_side: 'sender' | 'receiver';
    end_reason: string | null;
    ward: GuardianParticipant;
    counterpart: GuardianParticipant;
    approvals: FourPartyApprovals;
    chat_approvals: {
        sender_guardian: boolean;
        receiver_guardian: boolean;
    };
    has_guardian_approved: boolean;
    has_guardian_chat_approved: boolean;
    chat_room: GuardianChatRoom | null;
}

export interface GuardianPortalPageProps {
    [key: string]: unknown;
    interests: GuardianInterestItem[];
    activeInterestId: number | null;
    auth: {
        user: {
            id: number;
            name: string;
            email: string;
        };
    };
}

