import type { LucideProps } from 'lucide-react';
import type { ComponentType } from 'react';

/*
| Props sent by App\Http\Controllers\Admin\* (dummy data for now) and the
| `admin` prop shared by the admin.session middleware.
*/

export type SharedAdmin = {
    name: string;
    role: string;
    badges: { kyc: number; reports: number };
};

export type AdminNavItem = {
    label: string;
    icon: ComponentType<LucideProps>;
    /** null = section not built yet (rendered as an unavailable item). */
    href: string | null;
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
    kycRequests: { id: string; name: string; detail: string }[];
    reportRequests: {
        id: string;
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
    id: string;
    name: string;
    gender: Gender;
    age: number;
    city: string;
    kyc: { status: 'verified' | 'pending' | 'rejected'; label: string };
    wali: {
        status:
            | 'connected'
            | 'confirmed'
            | 'unreached'
            | 'verified'
            | 'unverified'
            | 'valid';
        label: string;
    };
    account: {
        status: 'active' | 'review' | 'warning' | 'reupload' | 'suspended';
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

export type UsersProps = {
    stats: UserStat[];
    totalUsers: number;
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
    id: string;
    name: string;
    nik: string;
    gender: Gender;
    age: number;
    city: string;
    submitted: string;
    priority: boolean;
    tag: string;
    email: string;
    phone: string;
    wali: { verified: boolean; name: string; relation: string };
    ktp: {
        ocr: number;
        nikMatch: boolean;
        name: string;
        birth: string;
        marital: string;
    };
    selfie: {
        liveness: number;
        similarity: number;
        code: string;
        aurat: string;
        manipulation: string;
    };
    checklist: KycChecklistItem[];
    audit: { time: string; title: string; detail: string }[];
};

export type KycProps = {
    shift: string;
    applicants: KycApplicant[];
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
    title: string;
    urgency: TicketUrgency;
    status: 'urgent' | 'investigation';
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
        gender: Gender;
        initials: string;
        warnings: number;
        identity: string;
        waliContact: string;
    };
    chronology: string;
    transcript: TranscriptEntry[];
    attachment: boolean;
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
    tickets: ReportTicket[];
};

/* ---------- Hak Akses & Keamanan ---------- */

export type RoleKey = 'super_admin' | 'ustaz' | 'reviewer' | 'aduan';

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
