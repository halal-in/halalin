import { Link, router } from '@inertiajs/react';
import { ExternalLink, Lock, SendHorizontal, ShieldCheck, Unlock } from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { encryptMessage } from '@/lib/e2ee';
import { chat } from '@/routes';
import { guidance } from '@/routes/guardian/chat';
import type {
    GuardianInterestItem,
    GuardianMessageItem,
} from '@/types/guardian';

interface ChatMonitorPanelProps {
    interest: GuardianInterestItem;
    messages: GuardianMessageItem[];
    e2eeReady?: boolean;
    userId?: number;
}

export function ChatMonitorPanel({
    interest,
    messages,
    e2eeReady = false,
    userId,
}: ChatMonitorPanelProps) {
    const scrollRef = useRef<HTMLDivElement>(null);
    const [body, setBody] = useState('');
    const [processing, setProcessing] = useState(false);
    const [bodyError, setBodyError] = useState<string | null>(null);

    const isRoomUnlocked =
        interest.status === 'LANJUT' &&
        interest.chat_room?.status === 'unlocked';

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const handleSendGuidance = async (e: FormEvent) => {
        e.preventDefault();
        const trimmed = body.trim();
        if (!interest.chat_room || !trimmed || processing) return;

        setProcessing(true);
        setBodyError(null);

        let payload: {
            body: string;
            is_encrypted?: boolean;
            iv?: string;
            key_version?: number;
            ciphertext_sha256?: string;
        } = { body: trimmed };

        if (e2eeReady && userId) {
            try {
                const encrypted = await encryptMessage(
                    interest.chat_room.id,
                    userId,
                    trimmed,
                );
                payload = {
                    body: encrypted.ciphertext,
                    is_encrypted: true,
                    iv: encrypted.iv,
                    key_version: encrypted.keyVersion,
                    ciphertext_sha256: encrypted.ciphertextSha256,
                };
            } catch {
                payload = { body: trimmed };
            }
        }

        router.post(guidance(interest.chat_room.id).url, payload, {
            preserveScroll: true,
            onSuccess: () => {
                setBody('');
                setBodyError(null);
            },
            onError: (errors) => setBodyError(errors.body ?? null),
            onFinish: () => setProcessing(false),
        });
    };

    return (
        <div className="flex flex-col overflow-hidden rounded-2xl border border-[#E1E7DF] bg-white">
            {/* Header Panel */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E1E7DF] px-4 py-4 sm:px-6">
                <div>
                    <h2 className="text-sm font-semibold text-[#1E322B]">
                        Transkrip Percakapan: {interest.ward.name} &amp;{' '}
                        {interest.counterpart.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-gray-500">
                        {interest.stage_label}
                        {interest.chat_room?.remaining_time
                            ? ` · Sisa waktu ${interest.chat_room.remaining_time}`
                            : ''}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {e2eeReady ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C7DBD0] bg-[#EAF1EC] px-2.5 py-1 text-[11px] font-medium text-[#125B44]">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Terenkripsi End-to-End (AES-GCM)
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800">
                            <Unlock className="h-3.5 w-3.5" />
                            Pesan tidak terenkripsi
                        </span>
                    )}

                    {interest.chat_room && (
                        <Link
                            href={chat(interest.chat_room.id).url}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E1E7DF] bg-[#F8F9F5] px-3 py-1.5 text-xs font-medium text-[#125B44] hover:bg-[#EAF1EC]"
                        >
                            <span>Buka ruang obrolan</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                    )}
                </div>
            </div>

            {/* Area Pesan */}
            <div
                ref={scrollRef}
                className="max-h-[55vh] min-h-[14rem] space-y-4 overflow-y-auto px-4 py-4 sm:max-h-[28rem] sm:px-6 sm:py-5"
            >
                {!interest.chat_room ||
                interest.chat_room.status === 'locked' ? (
                    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#E1E7DF] py-12 text-center text-sm text-gray-500">
                        <Lock className="h-5 w-5 text-[#9A6B2F]" />
                        <p>
                            Ruang obrolan terarah masih terkunci hingga keempat
                            pihak memberikan persetujuan.
                        </p>
                    </div>
                ) : messages.length === 0 ? (
                    <div className="py-12 text-center text-sm text-gray-400">
                        Belum ada pesan dalam ruang obrolan ini.
                    </div>
                ) : (
                    messages.map((msg) =>
                        msg.sender_role === 'system' ? (
                            <div
                                key={msg.id}
                                className="flex justify-center py-1"
                            >
                                <div className="rounded-xl border border-[#E1E7DF] bg-[#F8F9F5] px-4 py-2 text-center text-xs text-gray-600">
                                    <span>{msg.body}</span>
                                    {msg.created_at && (
                                        <span className="ml-2 text-[11px] text-gray-400">
                                            {msg.created_at}
                                        </span>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div
                                key={msg.id}
                                className={`flex flex-col rounded-2xl px-5 py-3.5 text-sm ${
                                    msg.is_guardian
                                        ? 'border border-[#D8E5DC] bg-[#EAF1EC] text-[#1E322B]'
                                        : 'bg-[#F8F9F5] text-[#1E322B]'
                                }`}
                            >
                                <div className="mb-1 flex items-center justify-between gap-2 text-xs text-gray-500">
                                    <div className="flex items-center gap-2">
                                        <span className="font-semibold text-[#1E322B]">
                                            {msg.sender_name}
                                        </span>
                                        {msg.is_guardian && (
                                            <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#125B44]">
                                                Wali
                                            </span>
                                        )}
                                    </div>
                                    <span>{msg.created_at}</span>
                                </div>
                                <p className="leading-relaxed whitespace-pre-wrap">
                                    {msg.body}
                                </p>
                            </div>
                        ),
                    )
                )}
            </div>

            {/* Form Arahan Wali */}
            {isRoomUnlocked && (
                <form
                    onSubmit={handleSendGuidance}
                    className="border-t border-[#E1E7DF] bg-[#F8F9F5] px-4 py-3 sm:px-6 sm:py-4"
                >
                    <div className="flex items-center gap-2 sm:gap-3">
                        <input
                            type="text"
                            placeholder="Kirim arahan atau nasihat wali..."
                            value={body}
                            onChange={(e) => setBody(e.target.value)}
                            className="min-w-0 flex-1 rounded-xl border border-[#E1E7DF] bg-white px-3.5 py-2.5 text-sm text-[#1E322B] placeholder:text-gray-400 focus:border-[#125B44] focus:outline-none sm:px-4"
                        />
                        <button
                            type="submit"
                            disabled={processing || !body.trim()}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-[#125B44] px-3.5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F4C39] disabled:opacity-50 sm:px-4"
                        >
                            <SendHorizontal className="h-4 w-4" />
                            <span className="hidden sm:inline">
                                Kirim arahan
                            </span>
                        </button>
                    </div>
                    {bodyError && (
                        <p className="mt-2 text-xs text-[#8C3B2B]">
                            {bodyError}
                        </p>
                    )}
                </form>
            )}
        </div>
    );
}
