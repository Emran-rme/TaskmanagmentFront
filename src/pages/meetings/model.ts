import { jalali } from "../../lib/jalali";
export type Venue = { title: string; address: string };
export type Item = {
  id: string;
  title: string;
  presenter: number | null;
  presenters?: number[] | null;
  minutes: number | null;
};
export type Draft = {
  observer?: number | null;
  guests?: { name: string; mobile: string; email: string }[];
  title: string;
  description: string;
  startDay?: string | null;
  endDay?: string | null;
  startClock?: string | null;
  endClock?: string | null;
  start: string | null;
  end: string | null;
  mode: string;
  place: string;
  link: string;
  secretary: number | null;
  members: number[];
  agenda: Item[];
};
export type Decision = {
  id: string;
  text: string;
  responsible: number;
  due: string;
};
export type Minute = {
  agendaId: string;
  summary: string;
  decisions: Decision[];
};
export type Invitation = {
  id: string;
  memberId?: number;
  guestNumber?: number;
  createdAt: string;
  expires: string;
  emailNoticeId?: string;
  smsNoticeId?: string;
  emailAt?: string;
  smsAt?: string;
  emailSent: boolean;
  smsSent: boolean;
  acceptedAt?: string;
  revokedAt?: string;
};

export type Row = {
  invitations?: Invitation[];
  id: string;
  ownerId: number;
  revision: number;
  company: string;
  published: boolean;
  doc: {
    draft: Draft;
    minutes: Minute[];
    sentForSignatureAt?: string | null;
    signatures: { userId: number; signedAt: string }[];
    history: {
      decisionId: string;
      approved: boolean;
      note: string;
      at: string;
      secretary: number;
    }[];
  };
};
export type Data = {
  tree: { id: string; name: string; type: string; parentId?: string | null }[];
  venues: Venue[];
  contacts: Record<
    number,
    { name: string; phone: string; position: string; company: string }
  >;
  items: Row[];
  company: string;
  companies: string[];
  people: Record<number, string>;
};
export const modes: Record<string, string> = {
  onsite: "حضوری",
  online: "آنلاین",
  hybrid: "ترکیبی",
};
export const time = (s: string | null) =>
  s ? jalali(s.slice(0, 10)) + " • " + s.slice(11, 16) : "تعیین نشده";
export const stamp = (s: string) => new Date(s).toLocaleString("fa-IR");
export const agendaOf = (d: Draft) =>
  d.agenda.length
    ? d.agenda
    : [
        {
          id: "00000000-0000-0000-0000-000000000000",
          title: "جمع‌بندی کلی",
          minutes: null,
          presenter: null,
        },
      ];
export type MeetingAction =
  | "draft"
  | "agenda"
  | "publish"
  | "minutes"
  | "request-signatures"
  | "sign"
  | "follow"
  | "approve";

export function meetingStage({ published, doc }: Row) {
  if (!published) return "پیش‌نویس";
  if (!doc.minutes.length) return "در انتظار تدوین صورت‌جلسه";
  if (doc.signatures.length === doc.draft.members.length) return "نهایی شده";
  if (doc.sentForSignatureAt || doc.signatures.length) return "در انتظار امضا";
  return "در انتظار ارسال برای امضا";
}
