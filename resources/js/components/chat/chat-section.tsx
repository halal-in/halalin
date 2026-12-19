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
        <section className="flex h-[clamp(24rem,62dvh,48rem)] min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs lg:col-span-8">
            {/* scrollable message area */}
            <div
                ref={chatContainerRef}
                className="flex-1 overflow-y-auto px-4 pt-5 pb-2 sm:px-6"
            >
                <div className="mb-5 text-center">
                    <span className="text-xs text-muted-foreground">
                        Awal percakapan ruang taaruf
                    </span>
                </div>

                {messages.length === 0 ? (
                    <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
                        {canSendMessage ? 'Mulai percakapan dengan salam.' : 'Belum ada pesan.'}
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
                                    <span className="mb-1.5 flex max-w-full flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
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
                                        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere sm:max-w-[78%] ${
                                            isMe
                                                ? 'rounded-tr-sm bg-primary text-primary-foreground'
                                                : 'rounded-tl-sm bg-secondary text-secondary-foreground'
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

            <div className="shrink-0 border-t border-border bg-card px-4 py-4 sm:px-6">
                <form onSubmit={handleSubmit} className="relative">
                    <input
                        type="text"
                        aria-label="Pesan"
                        value={messageInput}
                        onChange={(e) => setMessageInput(e.target.value)}
                        disabled={!canSendMessage || isSending}
                        placeholder={
                            canSendMessage
                                ? 'Tulis pesan...'
                                : 'Mode hanya menyimak pada tahap ini...'
                        }
                        className="w-full rounded-xl border border-input bg-card py-3.5 pr-14 pl-4 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus:border-primary focus:ring-1 focus:ring-ring focus:outline-none disabled:cursor-not-allowed disabled:bg-muted"
                    />
                    <button
                        type="submit"
                        disabled={
                            !canSendMessage || !messageInput.trim() || isSending
                        }
                        aria-label="Kirim pesan"
                        className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-primary transition-colors hover:bg-secondary disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                        <SendHorizontal className="h-5 w-5" strokeWidth={1.8} />
                    </button>
                </form>
            </div>
        </section>
    );
}
