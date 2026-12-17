import { useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  ArrowUpLeft,
  ClipboardCheck,
  ListTodo,
  Search,
  Clock3,
  FolderKanban,
  X,
} from "lucide-react";
import { RootState, can, useMyWorkQuery } from "../store";
import { ErrorBox, Loading, input, secondary } from "../components/ui";
import { TagBadge } from "../components/Tags";
import { useTagsQuery, type Tag } from "../lib/tags";
import {
  workTabs,
  workTabItems,
  indexWorkTags,
  normalizeWorkSearch,
  workItemMatches,
  workItemTaskId,
} from "../lib/myWorkSearch";
import { errorText } from "../store";
import { fa, jalali } from "../lib/jalali";

const kinds: Record<string, string> = {
  "project-task": "تسک پروژه",
  "standalone-task": "وظیفه مستقل",
  todo: "کار روزانه",
  approval: "تأیید خروجی",
  extension: "درخواست تمدید",
};
export default function MyWork() {
  const user = useSelector((s: RootState) => s.auth.user);
  const { data, error, isFetching } = useMyWorkQuery(undefined, {
    pollingInterval: 60000,
    refetchOnFocus: true,
  });
  const { data: tagData } = useTagsQuery(undefined, {
    skip: !can(user, "tasks.read"),
    refetchOnFocus: true,
  });
  const [tab, setTab] = useState<(typeof workTabs)[number][0]>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(0);
  const searchId = useId();
  const listId = useId();
  const searchInput = useRef<HTMLInputElement>(null);
  const tagIndex = useMemo(
    () => indexWorkTags(data?.items || [], tagData),
    [data?.items, tagData],
  );
  const suggestions = tagIndex.suggestions
    .filter((tag) =>
      normalizeWorkSearch(tag.name).includes(normalizeWorkSearch(search)),
    )
    .slice(0, 8);
  const selectedTag = tagData?.tags.find((tag) => tag.id === selectedTagId);
  const selectTag = (tag: Tag) => {
    setSelectedTagId(tag.id);
    setSearch("");
    setPage(1);
    setSuggestionsOpen(false);
    searchInput.current?.focus();
  };
  if (error) return <ErrorBox message={errorText(error)} />;
  if (!data) return <Loading />;
  const groups = workTabItems(data.items, data.today);
  const reviews = groups.reviews.length;
  const sameTasks = groups.tasks.length === groups.all.length;
  const activeTab = sameTasks && tab === "tasks" ? "all" : tab;
  const filtered = groups[activeTab].filter((item) =>
    workItemMatches(item, search, selectedTagId, tagIndex.byTask),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 20));
  const current = Math.min(page, pages);
  return (
    <div className="inbox-page">
      <section className="mywork-hero rounded-2xl border border-sky-200 bg-gradient-to-l from-sky-50 via-white to-indigo-50 p-6 dark:border-slate-700 dark:from-slate-800 dark:via-slate-900 dark:to-indigo-950">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">کارهای من</h1>
            <p className="mt-1 text-xs text-slate-500">
              {user?.company === "*" ? "همه شرکت‌های مجاز" : user?.company} ·{" "}
              {jalali(data.today)}
            </p>
          </div>
          <Link className={secondary} to="/todos">
            <ListTodo size={16} /> ثبت کار روزانه
          </Link>
        </div>
        <div className="mywork-summary mt-6 grid gap-3 sm:grid-cols-3">
          {[
            ["all", "کار باز", data.total, ListTodo],
            ["reviews", "نیازمند بررسی", reviews, ClipboardCheck],
            ["overdue", "با تأخیر", data.overdue, Clock3],
          ].map(([key, label, count, Icon]) => {
            const Symbol = Icon as typeof ListTodo;
            return (
              <button
                type="button"
                key={String(key)}
                aria-pressed={activeTab === key}
                onClick={() => {
                  setTab(key === "reviews" || key === "overdue" ? key : "all");
                  setPage(1);
                }}
                className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white/80 p-4 text-right transition hover:border-sky-400 dark:border-slate-700 dark:bg-slate-900/70"
              >
                <Symbol size={21} className="text-sky-600 dark:text-sky-400" />
                <div>
                  <b className="block text-xl">{fa(Number(count))}</b>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {String(label)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
      <section className="mywork-list rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
        <div className="mywork-toolbar flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 p-4 dark:border-slate-700">
          <div className="flex flex-wrap gap-2" aria-label="فیلتر کارهای من">
            {workTabs
              .filter(([key]) => key !== "tasks" || !sameTasks)
              .map(([key, label]) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={activeTab === key}
                  onClick={() => {
                    setTab(key);
                    setPage(1);
                  }}
                  className={`rounded-lg px-3 py-2 text-sm ${activeTab === key ? "bg-sky-600 text-white" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}
                >
                  {key === "all" && sameTasks && data.total > 0
                    ? "وظایف من"
                    : label}{" "}
                  <small>{fa(groups[key].length)}</small>
                </button>
              ))}
          </div>
          <div
            className="relative min-w-56"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget))
                setSuggestionsOpen(false);
            }}
          >
            <label htmlFor={searchId} className="sr-only">
              جست‌وجوی کارهای من
            </label>
            <Search
              className="absolute right-3 top-3 text-slate-400"
              size={16}
            />
            <input
              id={searchId}
              ref={searchInput}
              className={`${input} pr-10`}
              placeholder="جست‌وجوی عنوان، پروژه یا تگ…"
              value={search}
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={suggestionsOpen && suggestions.length > 0}
              aria-controls={listId}
              aria-activedescendant={
                suggestionsOpen && suggestions.length
                  ? `${listId}-${Math.min(activeSuggestion, suggestions.length - 1)}`
                  : undefined
              }
              onFocus={() => {
                setSuggestionsOpen(true);
                setActiveSuggestion(0);
              }}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
                setSuggestionsOpen(true);
                setActiveSuggestion(0);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setSuggestionsOpen(false);
                  return;
                }
                if (!suggestions.length) return;
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  event.preventDefault();
                  setSuggestionsOpen(true);
                  setActiveSuggestion(
                    (current) =>
                      (current +
                        (event.key === "ArrowDown" ? 1 : -1) +
                        suggestions.length) %
                      suggestions.length,
                  );
                } else if (event.key === "Enter" && suggestionsOpen) {
                  event.preventDefault();
                  selectTag(
                    suggestions[
                      Math.min(activeSuggestion, suggestions.length - 1)
                    ],
                  );
                }
              }}
            />
            {suggestionsOpen && suggestions.length > 0 && (
              <div
                id={listId}
                role="listbox"
                aria-label="تگ‌های پیشنهادی"
                className="absolute right-0 top-full z-20 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-800"
              >
                {suggestions.map((tag, index) => (
                  <button
                    key={tag.id}
                    id={`${listId}-${index}`}
                    type="button"
                    role="option"
                    aria-selected={index === activeSuggestion}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActiveSuggestion(index)}
                    onClick={() => selectTag(tag)}
                    className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-right text-sm ${index === activeSuggestion ? "bg-slate-100 dark:bg-slate-700" : "hover:bg-slate-50 dark:hover:bg-slate-700"}`}
                  >
                    <span
                      className="h-3 w-3 shrink-0 rounded-full border border-black/10"
                      style={{ backgroundColor: tag.color }}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1 truncate">{tag.name}</span>
                    <span className="text-xs text-slate-400">تگ</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          {selectedTagId && (
            <div className="flex w-full items-center gap-2 text-xs text-slate-500">
              فیلتر تگ:
              <button
                type="button"
                onClick={() => {
                  setSelectedTagId(null);
                  setPage(1);
                }}
                aria-label={`حذف فیلتر ${selectedTag?.name || "تگ"}`}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200"
              >
                {selectedTag?.name || "تگ انتخاب‌شده"}
                <X size={13} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
        <div
          aria-live="polite"
          className={
            search || selectedTagId || isFetching
              ? "px-4 pt-3 text-xs text-slate-500"
              : "sr-only"
          }
        >
          {fa(filtered.length)} مورد {isFetching && "· در حال به‌روزرسانی…"}
        </div>
        {!filtered.length ? (
          <div role="status" className="px-6 py-14 text-center">
            <ClipboardCheck className="mx-auto mb-4 text-sky-500" size={34} />
            <h2 className="font-bold">
              {search || selectedTagId
                ? "نتیجه‌ای پیدا نشد"
                : "کاری در این فهرست ندارید"}
            </h2>
            {(search || selectedTagId) && (
              <button
                className="reset-filters"
                onClick={() => {
                  setSearch("");
                  setSelectedTagId(null);
                  setPage(1);
                }}
              >
                پاک کردن جستجو
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.slice((current - 1) * 20, current * 20).map((item) => (
              <Link
                key={item.key}
                to={item.href}
                className="mywork-row flex flex-wrap items-center gap-4 p-5 transition hover:bg-sky-50/60 focus-visible:outline focus-visible:outline-sky-500 dark:hover:bg-slate-800"
              >
                <span className="rounded-xl bg-slate-100 p-3 text-sky-600 dark:bg-slate-800">
                  {["approval", "extension"].includes(item.kind) ? (
                    <ClipboardCheck size={21} />
                  ) : item.kind === "project-task" ? (
                    <FolderKanban size={21} />
                  ) : (
                    <ListTodo size={21} />
                  )}
                </span>
                <div className="min-w-48 flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="text-xs text-sky-700 dark:text-sky-400">
                      {kinds[item.kind] || item.kind}
                    </span>
                    {item.code && (
                      <span className="text-xs text-slate-400" dir="ltr">
                        {item.code}
                      </span>
                    )}
                  </div>
                  <h2 className="font-semibold">{item.title}</h2>
                  {(() => {
                    const taskId = workItemTaskId(item);
                    const tags = taskId
                      ? tagIndex.byTask.get(taskId)
                      : undefined;
                    return tags?.length ? (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {tags.map((tag) => (
                          <TagBadge key={tag.id} tag={tag} />
                        ))}
                      </div>
                    ) : null;
                  })()}
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {item.projectName}
                    {item.company && ` · ${item.company}`}
                  </p>
                </div>
                <div className="space-y-2 text-xs">
                  <p
                    className={
                      item.actionable
                        ? "text-sky-700 dark:text-sky-400"
                        : "text-slate-500"
                    }
                  >
                    {item.status}
                  </p>
                  <p
                    className={
                      item.actionable && item.due && item.due < data.today
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-slate-500"
                    }
                  >
                    {item.due ? `مهلت: ${jalali(item.due)}` : "بدون مهلت"} ·{" "}
                    {item.priority}
                  </p>
                </div>
                <span className="flex items-center gap-1 text-xs text-slate-500">
                  {item.actionable ? "رسیدگی" : "مشاهده"}
                  <ArrowUpLeft size={15} />
                </span>
              </Link>
            ))}
          </div>
        )}
        {pages > 1 && (
          <div className="flex items-center justify-center gap-4 border-t border-slate-200 p-4 dark:border-slate-700">
            <button
              className={secondary}
              disabled={current <= 1}
              onClick={() => setPage(current - 1)}
            >
              قبلی
            </button>
            <span className="text-sm">
              {fa(current)} از {fa(pages)}
            </span>
            <button
              className={secondary}
              disabled={current >= pages}
              onClick={() => setPage(current + 1)}
            >
              بعدی
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
