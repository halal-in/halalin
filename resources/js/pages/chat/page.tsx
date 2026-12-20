import { Link, router, usePage } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';
import { Lock, ShieldAlert, Unlock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ChatHeader } from '@/components/chat/chat-header';
import { ChatSection } from '@/components/chat/chat-section';
import { WaliSidebar } from '@/components/chat/wali-section';
import {
    decryptMessage,
    encryptMessage,
    ensureRoomKey,
    ensureUserKeyPair,
} from '@/lib/e2ee';
import { OnboardingFallback } from '@/components/onboarding-fallback';
import { Button } from '@/components/ui/button';
import { ChatPageProps, ChatRoomData, Message } from '@/types/chat';

interface ActiveChatRoomProps {
    room: ChatRoomData;
    partnerName: string;
    waliNames: string;
    initialMessages: Message[];
    userId: number;
}

function ActiveChatRoom({
    room,
    partnerName,
    waliNames,
    initialMessages,
    userId,
}: ActiveChatRoomProps) {
    const [messages, setMessages] = useState<Message[]>(initialMessages);
    const [isSending, setIsSending] = useState(false);
    const [e2eeReady, setE2eeReady] = useState(false);

    const roomId = room.id;

    // Inisialisasi kunci perangkat & kunci ruang E2EE saat komponen dimuat
    useEffect(() => {
        if (!roomId || !userId) {
            setE2eeReady(false);
            return;
        }

        let cancelled = false;

        async function initE2ee() {
            const pair = await ensureUserKeyPair(userId);
            if (!pair.ready || cancelled) {
                if (!cancelled) setE2eeReady(false);
                return;
            }

            const roomKey = await ensureRoomKey(roomId, userId);
            if (!cancelled) {
                setE2eeReady(roomKey.ready);
            }
        }

        void initE2ee();

        return () => {
            cancelled = true;
        };
    }, [roomId, userId]);

    // Dekripsi pesan awal setiap kali daftar pesan atau status E2EE berubah
    useEffect(() => {
        let cancelled = false;

        async function decryptInitial() {
            if (!roomId || initialMessages.length === 0) {
                if (!cancelled) setMessages(initialMessages);
                return;
            }

            const decrypted = await Promise.all(
                initialMessages.map(async (msg) => {
                    if (!msg.isEncrypted) {
                        return msg;
                    }

                    const result = await decryptMessage(roomId, userId, {
                        content: msg.content,
                        isEncrypted: msg.isEncrypted,
                        iv: msg.iv,
                        keyVersion: msg.keyVersion,
                        ciphertextSha256: msg.ciphertextSha256,
                    });

                    return {
                        ...msg,
                        content: result.plaintext,
                    };
                }),
            );

            if (!cancelled) {
                setMessages(decrypted);
            }
        }

        void decryptInitial();

        return () => {
            cancelled = true;
        };
    }, [initialMessages, roomId, userId, e2eeReady]);

    // Listener WebSocket resmi @laravel/echo-react
    useEcho<{ message: Message }>(
        `chat.room.${roomId}`,
        '.MessageSent',
        (e) => {
            const incoming = e.message;
            const isMe = incoming.sender_id === userId;

            void (async () => {
                const decrypted = incoming.isEncrypted
                    ? await decryptMessage(roomId, userId, {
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
                            sender: isMe ? 'me' : 'partner',
                            senderName: isMe ? 'Anda' : incoming.senderName,
                            senderRole: incoming.senderRole,
                            time: incoming.time,
                            createdAt: incoming.createdAt,
                            content: decrypted.plaintext,
                            isEncrypted: incoming.isEncrypted,
                            iv: incoming.iv,
                            keyVersion: incoming.keyVersion,
                            ciphertextSha256: incoming.ciphertextSha256,
                        },
                    ];
                });
            })();
        },
        [roomId, userId],
    );

    const handleSendMessage = async (content: string) => {
        if (!room.canSendMessage || isSending) return;

        const now = new Date();
        const formattedTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const tempId = Date.now();

        setMessages((prev) => [
            ...prev,
            {
                id: tempId,
                sender: 'me',
                senderName: 'Anda',
                time: formattedTime,
                createdAt: now.toISOString(),
                content,
            },
        ]);

        setIsSending(true);

        let payload: {
            content: string;
            is_encrypted?: boolean;
            iv?: string;
            key_version?: number;
            ciphertext_sha256?: string;
        } = { content };

        if (e2eeReady) {
            try {
                const encrypted = await encryptMessage(roomId, userId, content);
                payload = {
                    content: encrypted.ciphertext,
                    is_encrypted: true,
                    iv: encrypted.iv,
                    key_version: encrypted.keyVersion,
                    ciphertext_sha256: encrypted.ciphertextSha256,
                };
            } catch {
                // Fallback ke plaintext jika enkripsi gagal di perangkat
                payload = { content };
            }
        }

        router.post(`/chat/${roomId}/messages`, payload, {
            preserveScroll: true,
            preserveState: true,
            onFinish: () => setIsSending(false),
            onError: () => {
                setMessages((prev) => prev.filter((m) => m.id !== tempId));
                toast.error('Gagal mengirim pesan. Periksa koneksi Anda.');
            },
        });
    };

    const reportHref = `/laporan/baru?ruang=${roomId}&subjek=${room.partnerId ?? ''}`;

    return (
        <div className="flex w-full flex-col gap-5 wrap-anywhere text-foreground">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <ChatHeader
                    partnerName={partnerName}
                    stage={room.stage}
                    remainingTime={room.remainingTime}
                />

                <div className="flex flex-wrap items-center gap-2 pt-1">
                    {e2eeReady ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1 text-xs font-medium text-primary">
                            <Lock className="h-3.5 w-3.5" />
                            Terenkripsi End-to-End
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-warning-foreground/30 bg-warning px-3 py-1 text-xs font-medium text-warning-foreground">
                            <Unlock className="h-3.5 w-3.5" />
                            Pesan tidak terenkripsi
                        </span>
                    )}

                    <Link
                        href={reportHref}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-danger-foreground/30 bg-card px-3 py-1.5 text-xs font-semibold text-danger-foreground transition-colors hover:bg-danger"
                    >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Laporkan / Blokir
                    </Link>
                </div>
            </div>

            {room.status === 'blocked' && (
                <div className="flex items-center gap-2.5 rounded-xl border border-danger-foreground/30 bg-danger px-4 py-3 text-sm text-danger-foreground">
                    <ShieldAlert className="h-4 w-4 shrink-0 text-danger-foreground" />
                    <p>
                        Ruang obrolan ini dibekukan. Pengiriman pesan
                        dinonaktifkan demi keamanan dan kenyamanan bersama.
                    </p>
                </div>
            )}

            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                <ChatSection
                    messages={messages}
                    canSendMessage={room.canSendMessage}
                    isSending={isSending}
                    onSendMessage={handleSendMessage}
                />

                <WaliSidebar
                    canSendMessage={room.canSendMessage}
                    waliNames={waliNames}
                />
            </div>
        </div>
    );
}

export default function ChatPage() {
    const { room, partnerName, waliNames, initialMessages, auth, onboarding } =
        usePage<ChatPageProps>().props;

    if (!room) {
        return (
            <div className="flex min-h-[55dvh] w-full flex-col items-center justify-center rounded-2xl border border-border bg-card px-4 py-10 text-center sm:px-6 text-foreground">
                <p className="text-xs font-bold tracking-wider text-primary uppercase">
                    OBROLAN TERARAH
                </p>
                <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-balance text-heading sm:text-4xl">
                    Belum Ada Ruang Ta&rsquo;aruf Aktif
                </h1>
                <p className="mt-1 max-w-md text-sm text-muted-foreground">
                    Ruang obrolan akan terbuka otomatis setelah pengajuan
                    ta&rsquo;aruf disetujui oleh kedua calon dan wali.
                </p>
                <div className="mt-5 w-full max-w-md text-left">
                    {onboarding ? (
                        <OnboardingFallback
                            prompt={onboarding}
                            purpose="untuk memulai. Obrolan terbuka setelah pengajuan disetujui."
                        />
                    ) : (
                        <div className="text-center">
                            <Button asChild size="touch">
                                <Link href="/pengajuan">Lihat Pengajuan</Link>
                            </Button>
                        </div>
                    )}
                </div>
            </div>
        );
    }

    return (
        <ActiveChatRoom
            key={room.id}
            room={room}
            partnerName={partnerName}
            waliNames={waliNames}
            initialMessages={initialMessages}
            userId={auth.user.id}
        />
    );
}
