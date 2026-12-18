import { useState, useRef, useEffect, FormEvent } from 'react';
import { SendHorizontal } from 'lucide-react';
import { Message } from '@/types/chat';

interface ChatSectionProps {
    messages: Message[];
    canSendMessage: boolean;
    isSending: boolean;
    onSendMessage: (content: string) => void;
}

function formatChatTime(createdAt?: string | null, fallback?: string): string {
    if (!createdAt) return fallback ?? '';

    const date = new Date(createdAt);
    if (Number.isNaN(date.getTime())) return fallback ?? '';

    return new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    })
        .format(date)
        .replace('.', ':');
}

export function ChatSection({
    messages,
    canSendMessage,
    isSending,
    onSendMessage,
}: ChatSectionProps) {
    const [messageInput, setMessageInput] = useState('');
    const chatContainerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (chatContainerRef.current) {
            chatContainerRef.current.scrollTop =
                chatContainerRef.current.scrollHeight;
        }
    }, [messages]);

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!messageInput.trim() || !canSendMessage || isSending) return;

        onSendMessage(messageInput.trim());
        setMessageInput('');
    };

    return (
        <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs lg:col-span-8">
            {/* scrollable message area */}
            <div
                ref={chatContainerRef}
                className="flex-1 overflow-y-auto px-6 pt-5 pb-2"
            >
                <div className="mb-5 text-center">
                    <span className="text-xs text-muted-foreground">
                        Awal percakapan ruang taaruf
                    </span>
                </div>

                {messages.length === 0 ? (
                    <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
                        Belum ada pesan. Mulai percakapan dengan salam.
                    </div>
                ) : (
                    <div className="flex flex-col space-y-5">
                        {messages.map((msg) => {
                            const isMe = msg.sender === 'me';
                            const isGuardian = msg.senderRole === 'guardian';

                            return (
                                <div
                                    key={msg.id}
                                    className={`flex flex-col ${
                                        isMe ? 'items-end' : 'items-start'
                                    }`}
                                >
                                    <span className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                                        <span>{msg.senderName}</span>
                                        {isGuardian && !isMe && (
                                            <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                                                Wali
                                            </span>
                                        )}
                                        <span>
                                            ·{' '}
                                            {formatChatTime(
                                                msg.createdAt,
                                                msg.time,
                                            )}
                                        </span>
                                    </span>
                                    <div
                                        className={`max-w-[85%] rounded-2xl px-5 py-3.5 text-sm leading-relaxed sm:max-w-[78%] ${
                                            isMe
                                                ? 'rounded-tr-sm bg-[#125B44] text-white'
                                                : 'rounded-tl-sm bg-secondary text-foreground'
                                        }`}
                                    >
                                        {msg.content}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            <div className="shrink-0 bg-card px-6 pt-3 pb-5">
                <div className="mb-3 text-center">
                    <p className="text-xs text-muted-foreground">
                        Terbaca oleh kedua wali · Penyaring kata aktif
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="relative">
                    <input
                        type="text"
                        value={messageInput}
                        onChange={(e) => setMessageInput(e.target.value)}
                        disabled={!canSendMessage || isSending}
                        placeholder={
                            canSendMessage
                                ? 'Tulis pesan...'
                                : 'Mode hanya menyimak pada tahap ini...'
                        }
                        className="w-full rounded-xl border border-border bg-card py-3.5 pr-12 pl-4 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus:border-primary focus:ring-1 focus:ring-ring focus:outline-none disabled:cursor-not-allowed disabled:bg-muted"
                    />
                    <button
                        type="submit"
                        disabled={
                            !canSendMessage || !messageInput.trim() || isSending
                        }
                        aria-label="Kirim pesan"
                        className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1.5 text-primary transition-colors hover:bg-secondary disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                        <SendHorizontal className="h-5 w-5" strokeWidth={1.8} />
                    </button>
                </form>

                <p className="mt-3 text-center text-[11px] text-muted-foreground">
                    Chat terenkripsi end to end
                </p>
            </div>
        </section>
    );
}
