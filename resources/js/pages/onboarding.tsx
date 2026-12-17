import { Head, usePage } from "@inertiajs/react";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { progressSteps } from "@/features/onboarding/progress";
import type { AccountProgress } from "@/features/onboarding/progress";
import type { Auth } from "@/types";

export default function Onboarding({
    progress,
    testIdentity,
}: {
    testIdentity: string | null;
    progress: AccountProgress;
}) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const isVerified = Boolean(auth.user?.is_verified);

    return (
        <>
            <Head title="Langkah memulai" />
            <div className="mx-auto max-w-3xl">
                <h1 className="font-serif text-3xl font-semibold text-emerald-950 sm:text-4xl dark:text-emerald-100">
                    Langkah memulai
                </h1>
                <p className="mt-2 text-muted-foreground">
                    Anda dapat mengerjakan langkah yang tersedia sesuai
                    kebutuhan.
                </p>

                <Card className="mt-6 gap-0 py-0">
                    <ul className="divide-y">
                        {progressSteps(progress, isVerified, testIdentity).map((step) => (
                            <li
                                key={step.title}
                                className="flex gap-3 p-4 sm:gap-4 sm:p-5"
                            >
                                {step.complete ? (
                                    <CheckCircle2
                                        className="mt-0.5 size-5 shrink-0 text-emerald-700 dark:text-emerald-300"
                                        aria-hidden
                                    />
                                ) : (
                                    <Circle
                                        className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                                        aria-hidden
                                    />
                                )}
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                                        <h2 className="font-semibold">
                                            {step.title}
                                        </h2>
                                        <Badge
                                            variant="secondary"
                                            className="whitespace-normal"
                                        >
                                            {step.status}
                                        </Badge>
                                    </div>
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        {step.detail}
                                    </p>
                                    {step.action && (
                                        <Button
                                            asChild
                                            variant="outline"
                                            className="mt-3 min-h-11"
                                        >
                                            <a href={step.action.href}>
                                                {step.action.label}{" "}
                                                <ArrowRight aria-hidden />
                                            </a>
                                        </Button>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                </Card>
            </div>
        </>
    );
}
