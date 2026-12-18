import type { LucideProps } from 'lucide-react';
import type { ComponentType } from 'react';

/*
| Props sent by App\Http\Controllers\Admin\* (dummy data for now) and the
| `admin` prop shared by the admin.session middleware.
*/

export type AdminPermission =
    | 'dashboard'
    | 'kyc_view'
    | 'kyc_decide'
    | 'chat_companion'
    | 'nadhor'
    | 'reports'
    | 'sanctions'
    | 'rbac';

export type AdminNotificationItem = {
    id: string;
    type: 'kyc' | 'report';
    title: string;
    body: string;
    url: string;
    createdAt: string;
};

export type SharedAdmin = {
    name: string;
    role: string;
    permissions: AdminPermission[];
    badges: { kyc: number; reports: number };
    notifications?: AdminNotificationItem[];
};

export type AdminNavItem = {
    label: string;
    icon: ComponentType<LucideProps>;
    /** null = section not built yet (rendered as an unavailable item). */
    href: string | null;
    permission?: AdminPermission;
    badge?: { value: number; tone: 'amber' | 'red' };
};

export type AdminLoginProps = {
    demoCredentials: { email: string; password: string } | null;
};

/* ---------- Dashboard ---------- */

export type DashboardStat = {
    label: string;
    value: string;
    pill: string;
    pillTone: 'up' | 'warning' | 'danger';
    icon: 'users' | 'id-card' | 'flag' | 'heart';
    tone: 'deep' | 'amber' | 'red' | 'green';
};

export type GrowthRange = {
    key: string;
    label: string;
    labels: string[];
    ikhwan: number[];
    akhwat: number[];
    totals: { ikhwan: number; akhwat: number };
    average: number;
};

export type TaarufStage = {
    label: string;
    pairs: number;
    color: 'blue' | 'green' | 'amber' | 'deep';
};

export type DashboardActivity = {
    initials: string | null;
    actor: string;
    text: string;
    time: string;
    tag: string;
    tone: 'green' | 'amber' | 'red';
};

export type DashboardProps = {
    stats: DashboardStat[];
    growth: { verifiedPhone: number; ranges: GrowthRange[] };
    taarufStages: TaarufStage[];
    taarufSummary: { akadThisMonth: number; averageDays: number };
    activities: DashboardActivity[];
    kycRequests: { id: number; name: string; detail: string }[];
    reportRequests: {
        id: number;
        title: string;
        detail: string;
        priority: boolean;
    }[];
    kycReviewHours: number;
};

/* ---------- Manajemen Pengguna ---------- */

export type Gender = 'ikhwan' | 'akhwat';

export type UserStat = {
    label: string;
    value: string;
    note: string;
    icon: 'users' | 'male' | 'female' | 'check' | 'chat' | 'gavel';
    tone: 'plain' | 'green' | 'amber' | 'red';
};

export type ManagedUser = {
    id: number;
    code: string;
    name: string;
    gender: Gender | null;
    age: number;
    city: string;
    kyc: { status: 'verified' | 'pending' | 'rejected'; label: string };
    wali: { status: 'verified' | 'unverified'; label: string };
    account: {
        status: 'active' | 'review' | 'warning' | 'suspended' | 'banned';
        label: string;
    };
    taaruf: {
        title: string;
        subtitle: string | null;
        tone: 'room' | 'plain' | 'muted' | 'warning' | 'danger';
    };
    registered: string;
    lastSeen: string;
    note: string;
    action: 'detail' | 'review';
};

export type UserFilters = {
    q: string;
    status: 'all' | ManagedUser['account']['status'];
    gender: 'all' | Gender;
    wali: 'all' | 'verified' | 'unverified';
};

export type UsersProps = {
    stats: UserStat[];
    filters: UserFilters;
    pagination: {
        currentPage: number;
        lastPage: number;
        total: number;
        from: number;
        to: number;
    };
    users: ManagedUser[];
};

/* ---------- Verifikasi KYC ---------- */

export type KycChecklistItem = {
    key: string;
    label: string;
    description: string;
    checked: boolean;
};

export type KycApplicant = {
    id: number;
    code: string;
    name: string;
    nik: string;
    synthetic: boolean;
    gender: Gender | null;
    age: number;
    city: string;
    submitted: string;
    priority: boolean;
    tag: string;
    email: string;
    phone: string;
    wali: { verified: boolean; name: string; relation: string };
    ktp: {
        ocr: number | null;
        nikMatch: boolean;
        name: string;
        birth: string;
        marital: string;
    };
    selfie: {
        liveness: number | null;
        similarity: number | null;
        ktpInSelfie?: boolean | null;
        code: string;
        aurat: string;
        manipulation: string;
    };
    checklist: KycChecklistItem[];
    audit: { time: string; title: string; detail: string }[];
    note: string | null;
    ktpImageUrl?: string | null;
    selfieImageUrl?: string | null;
    autoCheckNotes?: string[];
};

export type KycProps = {
    shift: string;
    canDecide: boolean;
    applicants: KycApplicant[];
    approved: KycApplicant[];
};

/* ---------- Laporan Pengguna ---------- */

export type TicketUrgency = 'kritis' | 'tinggi' | 'sedang' | 'rendah';

export type TranscriptEntry =
    | {
          kind: 'message';
          author: string;
          time: string;
          text: string;
          flagged: boolean;
      }
    | { kind: 'system'; text: string; source: string };

export type ReportTicket = {
    id: string;
    reportId: number;
    title: string;
    urgency: TicketUrgency;
    status: 'urgent' | 'investigation';
    escalated: boolean;
    resolution: string | null;
    time: string;
    category: string;
    room: string | null;
    sla: string;
    companion: string | null;
    reporter: {
        id: string | null;
        name: string;
        gender: Gender | null;
        initials: string;
        credible: number | null;
        anonymous: boolean;
    };
    reported: {
        id: string;
        name: string;
        gender: Gender | null;
        initials: string;
        warnings: number;
        identity: string;
        waliContact: string;
    };
    chronology: string;
    transcript: TranscriptEntry[];
    attachment: boolean;
    attachmentUrl?: string | null;
};

export type ReportsProps = {
    stats: {
        key: 'open' | 'done' | 'response' | 'top';
        label: string;
        value: string;
        unit: string | null;
        note: string | null;
        share: number | null;
    }[];
    closedTotal: number;
    canSanction: boolean;
    tickets: ReportTicket[];
    closed: ReportTicket[];
};

/* ---------- Hak Akses & Keamanan ---------- */

export type RoleKey = string;

export type AccessRole = {
    key: RoleKey;
    short: string;
    name: string;
    tier: string;
    accounts: number;
    tone: 'deep' | 'green' | 'amber' | 'red';
    description: string;
    scope: string;
};

export type AccessPermission = {
    key: string;
    label: string;
    description: string;
    grants: RoleKey[];
};

export type SecuritySetting = {
    key: string;
    label: string;
    description: string;
    value: string;
    kind: 'value' | 'pill';
    editable: boolean;
};

export type AuditEntry = {
    icon: 'kyc' | 'role' | 'login';
    title: string;
    time: string;
    actor: string | null;
    actorId: string | null;
    text: string;
    target: string | null;
    tone: 'plain' | 'red';
};

export type AccessProps = {
    securityStatus: { label: string; encryption: string; fail2ban: number };
    roles: AccessRole[];
    permissions: AccessPermission[];
    securitySettings: SecuritySetting[];
    auditTrail: AuditEntry[];
    streamId: string;
};
