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
import {
    decryptMessage,
    ensureRoomKey,
    ensureUserKeyPair,
} from '@/lib/e2ee';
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
    isEncrypted?: boolean;
    iv?: string | null;
    keyVersion?: number;
    ciphertextSha256?: string | null;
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

    const activeRoomId = activeInterest?.chat_room?.id ?? null;
    const rawMessages = activeInterest?.chat_room?.messages;

    const [messages, setMessages] = useState<GuardianMessageItem[]>(
        rawMessages ?? [],
    );
    const [e2eeReady, setE2eeReady] = useState(false);

    useEffect(() => {
        if (activeRoomId === null || !auth.user.id) {
            setE2eeReady(false);
            return;
        }

        const roomId = activeRoomId;
        let cancelled = false;

        async function initE2ee() {
            const pair = await ensureUserKeyPair(auth.user.id);
            if (!pair.ready || cancelled) {
                if (!cancelled) setE2eeReady(false);
                return;
            }

            const roomKey = await ensureRoomKey(roomId, auth.user.id);
            if (!cancelled) {
                setE2eeReady(roomKey.ready);
            }
        }

        void initE2ee();

        return () => {
            cancelled = true;
        };
    }, [activeRoomId, auth.user.id]);

    useEffect(() => {
        let cancelled = false;

        async function decryptTranscript() {
            const list = rawMessages ?? [];
            if (activeRoomId === null || list.length === 0) {
                if (!cancelled) setMessages(list);
                return;
            }

            const roomId = activeRoomId;
            const decrypted = await Promise.all(
                list.map(async (msg) => {
                    if (!msg.isEncrypted) {
                        return msg;
                    }

                    const result = await decryptMessage(
                        roomId,
                        auth.user.id,
                        {
                            content: msg.body,
                            isEncrypted: msg.isEncrypted,
                            iv: msg.iv,
                            keyVersion: msg.keyVersion,
                            ciphertextSha256: msg.ciphertextSha256,
                        },
                    );

                    return {
                        ...msg,
                        body: result.plaintext,
                    };
                }),
            );

            if (!cancelled) {
                setMessages(decrypted);
            }
        }

        void decryptTranscript();

        return () => {
            cancelled = true;
        };
    }, [activeInterest?.id, rawMessages, activeRoomId, auth.user.id, e2eeReady]);

    const handleIncomingMessage = useCallback(
        (incoming: BroadcastedMessage) => {
            void (async () => {
                const decrypted =
                    incoming.isEncrypted && activeRoomId !== null
                        ? await decryptMessage(activeRoomId, auth.user.id, {
                              content: incoming.content,
                              isEncrypted: incoming.isEncrypted,
                              iv: incoming.iv,
                              keyVersion: incoming.keyVersion,
                              ciphertextSha256: incoming.ciphertextSha256,
                          })
                        : { plaintext: incoming.content, ok: true };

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
                            body: decrypted.plaintext,
                            isEncrypted: incoming.isEncrypted,
                            iv: incoming.iv,
                            keyVersion: incoming.keyVersion,
                            ciphertextSha256: incoming.ciphertextSha256,
                            created_at: incoming.time,
                        },
                    ];
                });
            })();
        },
        [activeRoomId, auth.user.id],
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

            <div className="mx-auto w-full max-w-6xl text-foreground">
                <PortalHeader
                    mode={viewMode}
                    guardianName={auth.user.name}
                    stage={activeInterest?.current_stage}
                    interest={activeInterest}
                    onBack={() => setViewMode('overview')}
                    onOpenApprovals={() => setViewMode('approvals')}
                />

                {!activeInterest ? (
                    <div className="rounded-2xl border border-border bg-card px-6 py-14 text-center text-sm text-muted-foreground">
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
                                setViewMode('overview');
                            }}
                        />

                        {viewMode === 'overview' && (
                            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                                <div className="lg:col-span-8">
                                    <PairedWardCard
                                        interest={activeInterest}
                                        onOpenTranscript={() =>
                                            setViewMode('transcript')
                                        }
                                    />
                                </div>
                                <div className="lg:col-span-4">
                                    <DecisionPanel
                                        interest={activeInterest}
                                        onOpenApprovals={() =>
                                            setViewMode('approvals')
                                        }
                                        onOpenTranscript={() =>
                                            setViewMode('transcript')
                                        }
                                    />
                                </div>
                            </div>
                        )}

                        {viewMode === 'approvals' && (
                            <FourPartyApprovalCard interest={activeInterest} />
                        )}

                        {viewMode === 'transcript' && (
                            <ChatMonitorPanel
                                interest={activeInterest}
                                messages={messages}
                                e2eeReady={e2eeReady}
                                userId={auth.user.id}
                            />
                        )}
                    </>
                )}
            </div>
        </>
    );
}
