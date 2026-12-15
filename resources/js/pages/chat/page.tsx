import { useState, useEffect } from "react";
import { router, usePage } from "@inertiajs/react";
import { useEcho } from "@laravel/echo-react";
import { ChatPageProps, Message } from "@/types/chat";
import { ChatHeader } from "@/components/chat/chat-header";
import { ChatSection } from "@/components/chat/chat-section";
import { WaliSidebar } from "@/components/chat/wali-section";

export default function ChatPage() {
    const { room, partnerName, waliNames, initialMessages, auth } =
        usePage<ChatPageProps>().props;

    const [messages, setMessages] = useState<Message[]>(initialMessages);
    const [isSending, setIsSending] = useState(false);

    useEffect(() => {
        setMessages(initialMessages);
    }, [initialMessages]);

    // Listener WebSocket resmi @laravel/echo-react
    // Note: Jika room belum ada, subscribe ke channel dummy agar hook tetap dipanggil konsisten
    useEcho<{ message: Message }>(
        room?.id ? `chat.room.${room.id}` : "chat.room.0",
        ".MessageSent",
        (e) => {
            if (!room?.id) return;

            const incoming = e.message;
            const isMe = incoming.sender_id === auth.user.id;

            setMessages((prev) => {
                if (prev.some((m) => m.id === incoming.id)) {
                    return prev;
                }

                return [
                    ...prev,
                    {
                        id: incoming.id,
                        sender: isMe ? "me" : "partner",
                        senderName: isMe ? "Anda" : incoming.senderName,
                        senderRole: incoming.senderRole,
                        time: incoming.time,
                        content: incoming.content,
                    },
                ];
            });
        },
        [room?.id, auth.user.id]
    );

    if (!room) {
        return (
            <div className="flex h-[calc(100vh-10rem)] w-full flex-col items-center justify-center rounded-2xl border border-gray-200 bg-white text-center text-[#1E322B]">
                <p className="text-xs font-bold tracking-wider text-[#125B44] uppercase">
                    OBROLAN TERARAH
                </p>
                <h2 className="mt-2 font-serif text-2xl font-bold">
                    Belum Ada Ruang Taaruf Aktif
                </h2>
                <p className="mt-1 max-w-md text-sm text-gray-500">
                    Ruang obrolan akan terbuka otomatis setelah pengajuan taaruf disetujui oleh kedua calon dan wali.
                </p>
            </div>
        );
    }

    const handleSendMessage = (content: string) => {
        if (!room.canSendMessage || isSending) return;

        const now = new Date();
        const formattedTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
        const tempId = Date.now();

        setMessages((prev) => [
            ...prev,
            {
                id: tempId,
                sender: "me",
                senderName: "Anda",
                time: formattedTime,
                content,
            },
        ]);

        router.post(
            `/chat/${room.id}/messages`,
            { content },
            {
                preserveScroll: true,
                preserveState: true,
                onStart: () => setIsSending(true),
                onFinish: () => setIsSending(false),
                onError: () => {
                    setMessages((prev) => prev.filter((m) => m.id !== tempId));
                },
            }
        );
    };

    return (
        <div className="flex h-[calc(100vh-10rem)] w-full flex-col text-[#1E322B]">
            <ChatHeader
                partnerName={partnerName}
                stage={room.stage}
                remainingTime={room.remainingTime}
            />

            <div className="grid min-h-0 flex-1 grid-cols-1 items-start gap-6 lg:grid-cols-12">
                <ChatSection
                    messages={messages}
                    canSendMessage={room.canSendMessage}
                    isSending={isSending}
                    onSendMessage={handleSendMessage}
                />

                <WaliSidebar
                    presentCount={2}
                    totalWali={2}
                    waliNames={waliNames}
                />
            </div>
        </div>
    );
}