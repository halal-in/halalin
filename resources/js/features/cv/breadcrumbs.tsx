import { ArrowLeft } from 'lucide-react';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';

/**
 * Plain anchors on purpose: a full navigation triggers the editor's
 * unsaved-changes prompt.
 */
export function CvBreadcrumbs({
    backHref,
    parentLabel,
    current,
}: {
    backHref: string;
    parentLabel: string;
    current?: string;
}) {
    return (
        <Breadcrumb className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <a
                href={backHref}
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-md text-sm font-medium text-foreground outline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-current"
            >
                <ArrowLeft aria-hidden className="size-4" /> Kembali
            </a>
            <span aria-hidden className="h-4 w-px bg-border" />
            <BreadcrumbList>
                <BreadcrumbItem className="hidden sm:inline-flex">
                    <BreadcrumbLink href={backHref}>
                        {parentLabel}
                    </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="hidden sm:block" />
                <BreadcrumbItem>
                    {current ? (
                        'CV Ta’aruf'
                    ) : (
                        <BreadcrumbPage>CV Ta’aruf</BreadcrumbPage>
                    )}
                </BreadcrumbItem>
                {current && (
                    <>
                        <BreadcrumbSeparator />
                        <BreadcrumbItem>
                            <BreadcrumbPage>{current}</BreadcrumbPage>
                        </BreadcrumbItem>
                    </>
                )}
            </BreadcrumbList>
        </Breadcrumb>
    );
}
