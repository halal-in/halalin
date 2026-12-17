import {
    assignments,
    destroy,
    show,
} from "@/actions/App/Http/Controllers/PendampingAssociationController";

export type Mode = "participant" | "pendamping";

export type Assignment = {
    eligible: boolean;
    id: number;
    acceptedAt: string;
    name: string | null;
};

type Capacity = {
    limit: number;
    used: number;
    available: number;
};

export type AssociationRead =
    | { status: "participant"; association: Assignment | null }
    | { status: "pendamping"; assignments: Assignment[]; capacity: Capacity }
    | {
          status:
              | "account-changed"
              | "signed-out"
              | "forbidden"
              | "unavailable";
      };

function object(value: unknown): Record<string, unknown> | undefined {
    return value && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function nonnegativeInteger(value: unknown): value is number {
    return (
        typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    );
}

function readAssignment(
    value: unknown,
    nameKey: "pendamping_name" | "participant_name",
): Assignment | null {
    const row = object(value);
    if (
        !row ||
        (row.status !== "pending_eligibility" && row.status !== "eligible") ||
        !nonnegativeInteger(row.assignment_id) ||
        row.assignment_id === 0 ||
        typeof row.accepted_at !== "string" ||
        !Number.isFinite(Date.parse(row.accepted_at))
    ) {
        return null;
    }

    const name = row[nameKey];
    if (name !== null && typeof name !== "string") return null;

    return { eligible: row.status === "eligible", id: row.assignment_id, acceptedAt: row.accepted_at, name };
}

function readSnapshot(
    mode: Mode,
    payload: Record<string, unknown> | undefined,
): AssociationRead {
    const unavailable = { status: "unavailable" } as const;

    if (!payload) return unavailable;
    if (mode === "participant") {
        if (payload.association === null) {
            return { status: "participant", association: null };
        }

        const association = readAssignment(
            payload.association,
            "pendamping_name",
        );
        return association
            ? { status: "participant", association }
            : unavailable;
    }

    const capacity = object(payload.capacity);
    if (
        !Array.isArray(payload.assignments) ||
        !capacity ||
        !nonnegativeInteger(capacity.limit) ||
        !nonnegativeInteger(capacity.used) ||
        !nonnegativeInteger(capacity.available)
    ) {
        return unavailable;
    }

    const rows: Assignment[] = [];
    for (const value of payload.assignments as unknown[]) {
        const row = readAssignment(value, "participant_name");
        if (!row) return unavailable;
        rows.push(row);
    }

    return {
        status: "pendamping",
        assignments: rows,
        capacity: {
            limit: capacity.limit,
            used: capacity.used,
            available: capacity.available,
        },
    };
}

export async function readAssociation(
    mode: Mode,
    accountContext: string,
    signal: AbortSignal,
): Promise<AssociationRead> {
    try {
        const route = mode === "participant" ? show() : assignments();
        const response = await fetch(route.url, {
            method: route.method,
            mode: "same-origin",
            credentials: "same-origin",
            redirect: "error",
            cache: "no-store",
            referrerPolicy: "no-referrer",
            headers: {
                Accept: "application/json",
                "X-Requested-With": "XMLHttpRequest",
                "X-Pendamping-Redemption-Account": accountContext,
            },
            signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
        });

        if (response.status === 401) return { status: "signed-out" };
        if (response.status === 403) return { status: "forbidden" };
        const payload = object(await response.json());
        if (
            response.status === 409 &&
            payload?.code === "account_context_changed"
        ) {
            return { status: "account-changed" };
        }

        return response.ok
            ? readSnapshot(mode, payload)
            : { status: "unavailable" };
    } catch {
        return { status: "unavailable" };
    }
}

export async function terminateAssociation(id: number, account: string) {
    const xsrf = document.cookie.split("; ").find(cookie => cookie.startsWith("XSRF-TOKEN="))?.slice("XSRF-TOKEN=".length);
    const response = await fetch(destroy(id).url, {
        method: "DELETE",
        credentials: "same-origin",
        redirect: "error",
        cache: "no-store",
        headers: {
            Accept: "application/json",
            "X-Account-Context": account,
            "X-Requested-With": "XMLHttpRequest",
            ...(xsrf ? { "X-XSRF-TOKEN": decodeURIComponent(xsrf) } : {}),
        },
    });
    return response.status;
}
