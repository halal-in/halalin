import { ShieldCheck } from "lucide-react";

interface WaliSidebarProps {
    waliNames: string;
    presentCount: number;
    totalWali: number;
}

export function WaliSidebar({
    waliNames,
    presentCount,
    totalWali,
}: WaliSidebarProps) {
    return (
        <aside className="flex flex-col gap-4 lg:col-span-4">
            <div className="flex items-start gap-3.5 rounded-2xl border border-[#DCE6DF] bg-[#EEF3EE] p-5">
                <ShieldCheck
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#125B44]"
                    strokeWidth={2}
                />
                <div>
                    <h2 className="text-sm font-semibold text-[#125B44]">
                        {presentCount}/{totalWali} wali hadir · Hanya menyimak
                    </h2>
                    <p className="mt-1 text-xs text-gray-500">{waliNames}</p>
                </div>
            </div>

            <div className="rounded-2xl border border-[#DCE6DF] bg-[#EEF3EE] p-5">
                <h2 className="text-base font-bold text-[#1E322B]">
                    Pengawasan aktif · Hanya baca
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-gray-600">
                    Pesan calon terkunci otomatis jika salah satu wali
                    meninggalkan ruang.
                </p>
            </div>
        </aside>
    );
}
