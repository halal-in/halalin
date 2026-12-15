import { Head } from "@inertiajs/react";
import CandidateFourPartyCard from "@/components/taaruf/candidate-four-party-card";
import DynamicActionPanel from "@/components/taaruf/dynamic-action-panel";
import StageStepper from "@/components/taaruf/stage-stepper";
import UserLayout from "@/layouts/user-layout";

interface TaarufStatusProps {
    interest: {
        id: number;
        current_stage: number;
        status: "LANJUT" | "JEDA" | "BERHENTI" | string;
        end_reason: string | null;
        days_elapsed: number;
        serious_proposed_at: string | null;
        is_stage4_approved: boolean;
        user_role: "sender" | "receiver";
        sender_name: string | null;
        receiver_name: string | null;
        chat_room: {
            id: number;
            status: string;
            expires_at: string | null;
        } | null;
        stage1_approvals: {
            sender: boolean;
            receiver: boolean;
            sender_guardian: boolean;
            receiver_guardian: boolean;
        };
        stage4_approvals: {
            sender: boolean;
            receiver: boolean;
            sender_guardian: boolean;
            receiver_guardian: boolean;
        };
    } | null;
}

export default function TaarufStatus({ interest }: TaarufStatusProps) {
    if (!interest) {
        return (
            <>
                <Head title="Status & Progres Taaruf" />

                <div className="mx-auto max-w-2xl px-4 py-16 text-center min-h-screen">
                    <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
                        <h1 className="text-xl font-bold text-gray-900">
                            Belum Ada Proses Taaruf
                        </h1>
                        <p className="mt-2 text-sm text-gray-600">
                            Saat ini kamu belum memiliki sesi taaruf yang sedang
                            berjalan.
                        </p>
                    </div>
                </div>
            </>
        );
    }

    const hasUserApprovedStage4 =
        interest.user_role === "sender"
            ? interest.stage4_approvals.sender
            : interest.stage4_approvals.receiver;

    return (
        <>
            <Head title="Status & Progres Taaruf" />

            <div className="mx-auto max-w-4xl space-y-6 px-2 pb-8">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">
                        Status & Progres Taaruf
                    </h1>
                    <p className="mt-1 text-sm text-gray-600">
                        Pantau perkembangan proses taaruf antara{" "}
                        <span className="font-medium text-gray-900">
                            {interest.sender_name ?? "Calon Pengaju"}
                        </span>{" "}
                        dan{" "}
                        <span className="font-medium text-gray-900">
                            {interest.receiver_name ?? "Calon Penerima"}
                        </span>
                        .
                    </p>
                </div>

                <StageStepper
                    currentStage={interest.current_stage}
                    status={interest.status}
                    daysElapsed={interest.days_elapsed}
                />

                <CandidateFourPartyCard
                    currentStage={interest.current_stage}
                    stage1Approvals={interest.stage1_approvals}
                    stage4Approvals={interest.stage4_approvals}
                />

                <DynamicActionPanel
                    interestId={interest.id}
                    currentStage={interest.current_stage}
                    status={interest.status}
                    endReason={interest.end_reason}
                    isStage4Approved={interest.is_stage4_approved}
                    hasUserApprovedStage4={hasUserApprovedStage4}
                    chatRoom={interest.chat_room}
                />
            </div>
        </>
    );
}
