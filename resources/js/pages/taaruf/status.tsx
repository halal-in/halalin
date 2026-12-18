import { Head } from "@inertiajs/react";
import { OnboardingFallback } from "@/components/onboarding-fallback";
import { PageHeader } from "@/components/pengajuan/shared/page-header";
import CandidateFourPartyCard from "@/components/taaruf/candidate-four-party-card";
import DynamicActionPanel from "@/components/taaruf/dynamic-action-panel";
import StageStepper from "@/components/taaruf/stage-stepper";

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

                <div className="mx-auto max-w-2xl px-4 py-16 min-h-screen">
                    <OnboardingFallback
                        title="Lengkapi Data Verifikasi Anda"
                        description="Lengkapi profil, verifikasi identitas, dan siapkan CV Anda untuk memulai proses ta'aruf."
                    />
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

            <div className="mx-auto max-w-4xl space-y-6 pb-8">
                <PageHeader
                    eyebrow="Progres Ta'aruf"
                    title="Status & Progres Ta'aruf"
                    subtitle={`Pantau perkembangan proses taaruf antara ${interest.sender_name ?? "Calon Pengaju"} dan ${interest.receiver_name ?? "Calon Penerima"}.`}
                />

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
