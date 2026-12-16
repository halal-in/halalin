export interface Message {
    id: number;
    sender: 'me' | 'partner';
    sender_id?: number;
    senderName: string;
    senderRole?: 'candidate' | 'guardian' | 'system';
    time: string;
    createdAt?: string | null;
    content: string;
}

export interface ChatRoomData {
    id: number;
    stage: string;
    remainingTime?: string;
    canSendMessage: boolean;
}

export interface ChatPageProps {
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
