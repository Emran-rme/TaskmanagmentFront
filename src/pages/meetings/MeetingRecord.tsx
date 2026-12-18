import { presenterIds } from "../../lib/meetingDraft";
import { CalendarDays, Eye, MapPin, UserRound, Video } from "lucide-react";
import { fa, jalali } from "../../lib/jalali";
import {
  meetingStage,
  agendaOf,
  modes,
  stamp,
  type Row,
  type Data,
} from "./model";
export function MeetingRecord({
  meeting: m,
  data,
  me,
  readOnly,
  onSign,
  allow,
  action,
}: {
  meeting: Row;
  data: Data;
  me: number;
  readOnly: boolean;
  onSign?: () => void;
  allow: (k: string) => boolean;
  action: (k: "follow" | "approve", body: unknown) => void;
}) {
  const name = (id: number | null) =>
    id ? data.people[id] || "کاربر " + id : "—";
  const { draft, signatures, minutes, history } = m.doc;
  const stage = meetingStage(m);
  const signing = !!m.doc.sentForSignatureAt || signatures.length > 0;
  const complete = signatures.length === draft.members.length;
  return (
    <>
      <div className="record-heading">
        <div>
          <h2>{draft.title}</h2>
          <p>{m.company}</p>
        </div>
        <span className="meeting-state live">{modes[draft.mode]}</span>
      </div>
      <dl className="record-meta">
        <div>
          <dt>
            <CalendarDays />
            تاریخ و ساعت
          </dt>
          <dd>
            {draft.start && jalali(draft.start)}
            <span dir="ltr">
              {draft.start?.slice(11, 16)} – {draft.end?.slice(11, 16)}
            </span>
          </dd>
        </div>
        <div>
          <dt>
            <UserRound />
            دبیر جلسه
          </dt>
          <dd>{name(draft.secretary)}</dd>
        </div>
        {draft.observer && (
          <div>
            <dt>
              <Eye />
              ناظر
            </dt>
            <dd>{name(draft.observer)}</dd>
          </div>
        )}
        {draft.mode !== "online" && (
          <div>
            <dt>
              <MapPin />
              محل برگزاری
            </dt>
            <dd>{draft.place}</dd>
          </div>
        )}
        {draft.mode !== "onsite" && (
          <div>
            <dt>
              <Video />
              جلسه آنلاین
            </dt>
            <dd>
              <a href={draft.link} target="_blank" rel="noreferrer">
                ورود به جلسه
              </a>
            </dd>
          </div>
        )}
      </dl>
      {draft.description && (
        <p className="record-description">{draft.description}</p>
      )}
      <h3 className="record-members">
        اعضا و امضاها{" "}
        <small>
          {stage} · {fa(signatures.length)} از {fa(draft.members.length)} امضا
        </small>
      </h3>
      <div className="meet-scroll">
        <table>
          <thead>
            <tr>
              <th>عضو</th>
              <th>شرکت</th>
              <th>سمت</th>
              <th>امضا</th>
            </tr>
          </thead>
          <tbody>
            {draft.members.map((id) => {
              const s = signatures.find((x) => x.userId === id);
              return (
                <tr key={id}>
                  <td>{name(id)}</td>
                  <td>{data.contacts[id]?.company || m.company}</td>
                  <td>{data.contacts[id]?.position}</td>
                  <td>
                    {s ? (
                      <span className="meeting-state live">
                        {stamp(s.signedAt)}
                      </span>
                    ) : signing &&
                      !readOnly &&
                      me === id &&
                      allow("sign") &&
                      onSign ? (
                      <button
                        type="button"
                        className="primary"
                        onClick={onSign}
                      >
                        امضای صورت‌جلسه
                      </button>
                    ) : (
                      <span className="meeting-state">
                        {signing && me === id && !readOnly && !allow("sign")
                          ? "فاقد مجوز امضا"
                          : stage}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {agendaOf(draft).map((a, i) => {
        const text = minutes.find((x) => x.agendaId === a.id);
        const speakers = presenterIds(a).map(name);
        return (
          <article className="record-item" key={a.id}>
            <h3>
              <span>{fa(i + 1)}</span> {a.title}
            </h3>
            <small>
              {speakers.length > 0 && (
                <>{speakers.length === 1 ? "ارائه‌دهنده" : "ارائه‌دهندگان"} {speakers.join("، ")}</>
              )}{" "}
              {a.minutes && " · " + a.minutes + " دقیقه"}
            </small>
            {text?.summary && <p>{text.summary}</p>}
            {text?.decisions.map((r) => {
              const updates = history.filter((h) => h.decisionId === r.id),
                approved = updates.some((h) => h.approved);
              return (
                <section key={r.id}>
                  <b>{r.text}</b>
                  <p>
                    {name(r.responsible)} · مهلت {jalali(r.due)} ·{" "}
                    {approved ? "تأیید شده" : "باز"}
                  </p>
                  {updates.map((h, j) => (
                    <p key={j}>
                      {stamp(h.at)} · {name(h.secretary)} ·{" "}
                      {h.approved ? "تأیید" : "پیگیری"} · {h.note}
                    </p>
                  ))}
                  {!readOnly &&
                    complete &&
                    !approved &&
                    draft.secretary === me &&
                    (allow("follow") || allow("approve")) && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const button = (e.nativeEvent as SubmitEvent)
                            .submitter;
                          if (
                            !(button instanceof HTMLButtonElement) ||
                            (button.value !== "approve" &&
                              button.value !== "follow")
                          )
                            return;
                          action(button.value, {
                            decisionId: r.id,
                            note: new FormData(e.currentTarget).get("note"),
                          });
                        }}
                      >
                        <input name="note" placeholder="شرح پیگیری یا تأیید" />
                        {allow("follow") && (
                          <button value="follow">ثبت پیگیری</button>
                        )}
                        {allow("approve") && (
                          <button value="approve">تأیید مصوبه</button>
                        )}
                      </form>
                    )}
                </section>
              );
            })}
          </article>
        );
      })}
      {!!m.invitations?.length && (
        <details className="my-4 rounded-xl border border-line p-3 print:hidden">
          <summary className="cursor-pointer font-bold">
            تاریخچه دعوت‌ها ·{" "}
            {fa(
              m.invitations.filter((i) => i.acceptedAt && !i.revokedAt).length,
            )}{" "}
            پذیرش
          </summary>
          <div className="mt-3 divide-y divide-slate-200 dark:divide-slate-700">
            {m.invitations.map((i) => {
              const time = (value: string) =>
                stamp(/[Z+]|-\d\d:\d\d$/.test(value) ? value : value + "Z");
              const status = (id?: string, at?: string, sent?: boolean) =>
                !id
                  ? "غیرفعال"
                  : at
                    ? (sent ? "ارسال شد" : "ناموفق") + " · " + time(at)
                    : i.revokedAt
                      ? "لغو شد"
                      : Date.parse(i.expires + "Z") < Date.now()
                        ? "منقضی"
                        : "در صف";
              return (
                <article className="py-3 text-xs leading-6" key={i.id}>
                  <div className="flex flex-wrap justify-between gap-2 font-semibold">
                    <span>
                      {i.memberId
                        ? name(i.memberId)
                        : "مهمان بیرونی " + fa(i.guestNumber ?? 0)}
                    </span>
                    <span>دعوت · {time(i.createdAt)}</span>
                  </div>
                  <p>
                    ایمیل · {status(i.emailNoticeId, i.emailAt, i.emailSent)}
                  </p>
                  <p>پیامک · {status(i.smsNoticeId, i.smsAt, i.smsSent)}</p>
                  {i.acceptedAt && (
                    <p className="text-emerald-700 dark:text-emerald-300">
                      پذیرفت · {time(i.acceptedAt)}
                    </p>
                  )}
                  {i.revokedAt ? (
                    <p>لغو دعوت · {time(i.revokedAt)}</p>
                  ) : (
                    !i.acceptedAt && (
                      <p>
                        {Date.parse(i.expires + "Z") < Date.now()
                          ? "مهلت پایان یافت"
                          : "هنوز نپذیرفته است"}
                      </p>
                    )
                  )}
                </article>
              );
            })}
          </div>
        </details>
      )}
      <small className="record-id">
        شناسه جلسه <bdi>{m.id}</bdi>
      </small>
    </>
  );
}
