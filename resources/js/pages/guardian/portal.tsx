import { Head, usePage } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';
import { useCallback, useEffect, useState } from 'react';
import { ChatMonitorPanel } from '@/components/guardian/chat-monitor-panel';
import { DecisionPanel } from '@/components/guardian/decision-panel';
import { FourPartyApprovalCard } from '@/components/guardian/four-party-approval-card';
import { PairedWardCard } from '@/components/guardian/paired-ward-card';
import {
    PortalHeader,
    type PortalViewMode,
} from '@/components/guardian/portal-header';
import { WardSessionSelector } from '@/components/guardian/ward-session-selector';
import type {
    GuardianMessageItem,
    GuardianPortalPageProps,
} from '@/types/guardian';

interface BroadcastedMessage {
    id: number;
    sender_id: number;
    senderName: string;
    senderRole: 'candidate' | 'guardian' | 'system';
    time: string;
    content: string;
}

function RoomEchoListener({
    roomId,
    onMessage,
}: {
    roomId: number;
    onMessage: (incoming: BroadcastedMessage) => void;
}) {
    useEcho<{ message: BroadcastedMessage }>(
        `chat.room.${roomId}`,
        '.MessageSent',
        (e) => {
            onMessage(e.message);
        },
        [roomId, onMessage],
    );

    return null;
}

export default function GuardianPortal() {
    const { interests, activeInterestId, auth } =
        usePage<GuardianPortalPageProps>().props;

    const [selectedId, setSelectedId] = useState<number | null>(
        activeInterestId ?? interests[0]?.id ?? null,
    );
    const [viewMode, setViewMode] = useState<PortalViewMode>('overview');

    const activeInterest =
        interests.find((item) => item.id === selectedId) ??
        interests[0] ??
        null;

    const [messages, setMessages] = useState<GuardianMessageItem[]>(
        activeInterest?.chat_room?.messages ?? [],
    );

    useEffect(() => {
        setMessages(activeInterest?.chat_room?.messages ?? []);
    }, [activeInterest?.id, activeInterest?.chat_room?.messages]);

    const activeRoomId = activeInterest?.chat_room?.id ?? null;

    const handleIncomingMessage = useCallback(
        (incoming: BroadcastedMessage) => {
            setMessages((prev) => {
                if (prev.some((m) => m.id === incoming.id)) {
                    return prev;
                }

                return [
                    ...prev,
                    {
                        id: incoming.id,
                        sender_id: incoming.sender_id,
                        sender_name: incoming.senderName,
                        sender_role: incoming.senderRole,
                        is_guardian: incoming.senderRole === 'guardian',
                        topic_tag:
                            incoming.senderRole === 'guardian'
                                ? 'Arahan Wali'
                                : null,
                        body: incoming.content,
                        created_at: incoming.time,
                    },
                ];
            });
        },
        [],
    );

    return (
        <>
            <Head title="Portal Wali • Pengawasan" />

            {activeRoomId !== null && (
                <RoomEchoListener
                    roomId={activeRoomId}
                    onMessage={handleIncomingMessage}
                />
            )}

            <div className="mx-auto w-full max-w-6xl text-[#1E322B]">
                <PortalHeader
                    mode={viewMode}
                    guardianName={auth.user.name}
                    stage={activeInterest?.current_stage}
                    onBack={() => setViewMode("overview")}
                />

                {!activeInterest ? (
                    <div className="rounded-2xl border border-border bg-white px-6 py-14 text-center text-sm text-gray-500">
                        Belum ada pengajuan atau sesi ta’aruf aktif dari anggota
                        keluarga yang Anda dampingi.
                    </div>
                ) : (
                    <>
                        <WardSessionSelector
                            interests={interests}
                            activeId={activeInterest.id}
                            onSelect={(id) => {
                                setSelectedId(id);
                                setViewMode("overview");
                            }}
                        />

                        {viewMode === "overview" && (
                            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                                <div className="lg:col-span-8">
                                    <PairedWardCard
                                        interest={activeInterest}
                                        onOpenTranscript={() =>
                                            setViewMode("transcript")
                                        }
                                    />
                                </div>
                                <div className="lg:col-span-4">
                                    <DecisionPanel
                                        interest={activeInterest}
                                        onOpenApprovals={() =>
                                            setViewMode("approvals")
                                        }
                                        onOpenTranscript={() =>
                                            setViewMode("transcript")
                                        }
                                    />
                                </div>
                            </div>
                        )}

                        {viewMode === "approvals" && (
                            <FourPartyApprovalCard interest={activeInterest} />
                        )}

                        {viewMode === "transcript" && (
                            <ChatMonitorPanel
                                interest={activeInterest}
                                messages={messages}
                            />
                        )}
                    </>
                )}
            </div>
        </>
    );
}
