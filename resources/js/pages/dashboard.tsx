import { Head, Link, usePage } from "@inertiajs/react";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { VisibilitySettings } from "@/features/cv/visibility-settings";
import { progressSteps } from "@/features/onboarding/progress";
import type { AccountProgress } from "@/features/onboarding/progress";
import { onboarding } from "@/routes";
import { edit as editProfile } from "@/routes/profile";
import type { Auth } from "@/types";

export default function Dashboard({
    progress,
    canRestrictCv,
}: {
    progress: AccountProgress | null;
    canRestrictCv: boolean;
}) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const steps = progress ? progressSteps(progress) : [];

    return (
        <>
            <Head title="Dasbor" />
            <div className="space-y-6">
                <header>
                    {progress && (
                        <p className="mb-1 text-sm font-medium text-emerald-800 dark:text-emerald-300">
                            {progress.role === "guardian"
                                ? "Pendamping"
                                : "Peserta"}
                        </p>
                    )}
                    <h1 className="font-serif text-3xl font-semibold wrap-break-word text-emerald-950 sm:text-4xl dark:text-emerald-100">
                        Assalamu’alaikum, {auth.user.name}
                    </h1>
                </header>

                {progress ? (
                    <>
                        <section
                            className="rounded-2xl bg-[#0e4d31] p-5 text-white sm:p-7"
                            aria-labelledby="next-step"
                        >
                            <h2
                                id="next-step"
                                className="text-xl font-semibold"
                            >
                                Langkah memulai
                            </h2>
                            <p className="mt-2 max-w-xl text-white/85">
                                {progress.role === "guardian"
                                    ? "Periksa data akun dan status penugasan Pendamping Anda."
                                    : "Periksa data akun, siapkan CV pribadi, atau kelola undangan Pendamping."}
                            </p>
                            <Button
                                asChild
                                variant="secondary"
                                className="mt-4 min-h-11 bg-white text-[#0e4d31] hover:bg-emerald-50"
                            >
                                <Link href={onboarding()}>
                                    Lihat langkah memulai{" "}
                                    <ArrowRight aria-hidden />
                                </Link>
                            </Button>
                        </section>

                        <section aria-labelledby="account-status">
                            <h2
                                id="account-status"
                                className="mb-3 text-xl font-semibold"
                            >
                                Status akun dan aktivitas
                            </h2>
                            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {steps.map((step) => (
                                    <li key={step.title}>
                                        <Card className="h-full py-0">
                                            <CardContent className="flex h-full flex-col items-start gap-2 p-4">
                                                <h3 className="font-semibold">
                                                    {step.title}
                                                </h3>
                                                <Badge
                                                    variant="secondary"
                                                    className="whitespace-normal"
                                                >
                                                    {step.status}
                                                </Badge>
                                                <p className="text-sm text-muted-foreground">
                                                    {step.detail}
                                                </p>
                                                {step.action && (
                                                    <Button
                                                        asChild
                                                        variant="link"
                                                        className="mt-auto min-h-11 px-0 text-emerald-800 dark:text-emerald-300"
                                                    >
                                                        <a
                                                            href={
                                                                step.action.href
                                                            }
                                                        >
                                                            {step.title ===
                                                            "CV pribadi"
                                                                ? "CV Saya"
                                                                : step.action
                                                                      .label}
                                                            <ArrowRight
                                                                aria-hidden
                                                            />
                                                        </a>
                                                    </Button>
                                                )}
                                            </CardContent>
                                        </Card>
                                    </li>
                                ))}
                            </ul>
                        </section>
                        {canRestrictCv && (
                            <VisibilitySettings owner={auth.user.id} />
                        )}
                    </>
                ) : (
                    <Button asChild variant="outline">
                        <Link href={editProfile()}>Buka pengaturan profil</Link>
                    </Button>
                )}
            </div>
        </>
    );
}
