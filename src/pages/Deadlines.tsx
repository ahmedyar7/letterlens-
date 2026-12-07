import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, CalendarX2, Download, Lock, Trash2, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import DateTile, { type DateTone } from "@/components/DateTile";
import PageHeader from "@/components/PageHeader";
import RouteBadge from "@/components/RouteBadge";
import StateMessage from "@/components/StateMessage";
import { useCloud } from "@/hooks/useCloud";
import { toUserError } from "@/lib/analysis";
import { daysUntil, formatDe, relativeLabel } from "@/lib/dates";
import { deleteDeadline, restoreDeadline, setStatus, storedToEvent, watchDeadlines, type StoredDeadline } from "@/lib/deadlines";
import { downloadAllIcs, downloadIcs } from "@/lib/download";
import { auth, ensureSignedIn } from "@/lib/firebase";
import { formatAmount, LETTER_TYPE_LABEL } from "@/lib/labels";
import { chipClass } from "@/lib/chip";

type Load = { phase: "loading" } | { phase: "ready"; uid: string; items: StoredDeadline[] } | { phase: "error"; message: string };

function dueClass(days: number) {
  if (Number.isNaN(days)) return "text-muted-foreground";
  if (days < 0) return "text-red-700 font-semibold";
  if (days <= 7) return "text-amber-800 font-semibold";
  return "text-muted-foreground";
}

function dateTone(days: number, done: boolean): DateTone {
  if (done || Number.isNaN(days)) return "muted";
  if (days < 0) return "past";
  return days <= 7 ? "soon" : "normal";
}

export default function Deadlines() {
  const [load, setLoad] = useState<Load>({ phase: "loading" });
  // "in N days" is relative to this; renewed when the tab is shown again, so a tab left open overnight isn't a day off.
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && setToday(new Date());
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
  const cloud = useCloud();
  // No Firestore offline cache today: offline (or App Check stalled) before anything was loaded → explain instead
  // of showing an empty list.
  const offlineNoData = cloud !== "ready" && load.phase !== "ready";

  // Subscribes while cloud is ready; re-subscribes when the browser comes back online (offline sign-in can't work).
  useEffect(() => {
    if (cloud !== "ready") return;
    let unsubscribe: (() => void) | undefined;
    let alive = true;
    ensureSignedIn()
      .then((user) => {
        if (!alive) return;
        unsubscribe = watchDeadlines(
          user.uid,
          (items) => setLoad({ phase: "ready", uid: user.uid, items }),
          (e) => setLoad({ phase: "error", message: toUserError(e).message }),
        );
      })
      .catch((e: unknown) => alive && setLoad({ phase: "error", message: toUserError(e).message }));
    return () => {
      alive = false;
      unsubscribe?.();
    };
  }, [cloud]);

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <PageHeader title="Deadlines">
        The dates you saved from your letters. Add them to your calendar, and tick them off when they're done.
      </PageHeader>
      {offlineNoData ? (
        // No Firestore offline cache: without this, an offline load would look like "No saved deadlines yet".
        <StateMessage
          variant="info"
          icon={WifiOff}
          title={cloud === "offline" ? "You're offline." : "Reload to load your deadlines."}
          body={
            cloud === "offline"
              ? "Saved deadlines load when you're back online. Letters can still be read on this device."
              : "This page was opened offline, so it needs a reload before it can load your saved deadlines."
          }
          primary={cloud === "reload" ? { label: "Reload", onClick: () => window.location.reload() } : undefined}
        />
      ) : (
        <DeadlineList load={load} today={today} online={cloud !== "offline"} />
      )}
      <p className="flex items-start gap-1.5 border-t pt-4 text-xs text-muted-foreground">
        <Lock className="mt-0.5 size-3 shrink-0" aria-hidden />
        Saved anonymously in this browser. Only the date, title, sender, amount, letter type and whether the date was
        verified are stored — never the letter.
      </p>
    </div>
  );
}

function DeadlineList({ load, today, online }: { load: Load; today: Date; online: boolean }) {
  return (
    <>
      {!online && load.phase === "ready" && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <WifiOff className="size-3.5 shrink-0" aria-hidden />
          You're offline. This list was loaded earlier; changes are sent when you're back online.
        </p>
      )}
      {load.phase === "loading" && (
        <div className="space-y-2" aria-busy="true" aria-label="Loading deadlines">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      )}
      {load.phase === "error" && (
        <StateMessage
          variant="error"
          title="Couldn't load your saved deadlines."
          body={load.message}
          primary={{ label: "Reload", onClick: () => window.location.reload() }}
        />
      )}
      {load.phase === "ready" && <DeadlineSections uid={load.uid} items={load.items} today={today} />}
    </>
  );
}

function EmptyList() {
  const navigate = useNavigate();
  return (
    <StateMessage
      variant="empty"
      icon={CalendarX2}
      title="No saved deadlines yet."
      body="Read a letter, then use “Save deadline” to keep its date here."
      primary={{ label: "Read a letter", onClick: () => navigate("/") }}
    />
  );
}

function DeadlineSections({ uid, items, today }: { uid: string; items: StoredDeadline[]; today: Date }) {
  if (items.length === 0) {
    return <EmptyList />;
  }
  // watchDeadlines orders by dueDateIso, so both sections are already date-ascending.
  const open = items.filter((d) => d.status === "open");
  const done = items.filter((d) => d.status === "done");
  const days = open.map((d) => daysUntil(d.dueDateIso, today));
  const stats = [
    { label: "Open", value: open.length },
    { label: "Due in 7 days", value: days.filter((n) => n >= 0 && n <= 7).length },
    { label: "Overdue", value: days.filter((n) => n < 0).length },
  ];
  return (
    <>
      <KeepACopy items={items} />
      <dl className="grid grid-cols-3 divide-x rounded-xl border bg-card shadow-soft">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col-reverse px-4 py-4 sm:px-6">
            <dt className="text-sm text-muted-foreground">{s.label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{s.value}</dd>
          </div>
        ))}
      </dl>
      <Section title="Open" uid={uid} items={open} today={today} empty="Nothing open. Nice." />
      {done.length > 0 && <Section title="Done" uid={uid} items={done} today={today} />}
    </>
  );
}

/** LL-011: the list is tied to an anonymous sign-in in THIS browser. Say so, and offer a copy outside it. */
function KeepACopy({ items }: { items: StoredDeadline[] }) {
  if (auth.currentUser?.isAnonymous === false) return null; // P-20: linked to Google, kept in the account
  return (
    <div role="note" className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm sm:flex-row sm:items-center sm:justify-between dark:border-amber-800 dark:bg-amber-950/40">
      <p className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
        <span>
          <strong className="font-semibold">These deadlines are only in this browser.</strong> Clearing site data, using
          another browser profile or a new device starts an empty list, and these can&apos;t be recovered. Keep a copy in
          your calendar, or sign in with Google in Settings.
        </span>
      </p>
      <Button
        size="sm"
        variant="outline"
        className="shrink-0"
        onClick={() => downloadAllIcs(items.map((d) => ({ event: storedToEvent(d), uid: d.id })))}
      >
        <Download aria-hidden /> Download all as .ics
      </Button>
    </div>
  );
}

function Section({ title, uid, items, today, empty }: { title: string; uid: string; items: StoredDeadline[]; today: Date; empty?: string }) {
  return (
    <section aria-labelledby={`section-${title}`} className="space-y-2">
      <h2 id={`section-${title}`} className="text-lg font-semibold">
        {title} <span className="font-normal text-muted-foreground">({items.length})</span>
      </h2>
      {items.length === 0 && empty ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((d) => (
            <DeadlineItem key={d.id} uid={uid} d={d} today={today} />
          ))}
        </ul>
      )}
    </section>
  );
}

function DeadlineItem({ uid, d, today }: { uid: string; d: StoredDeadline; today: Date }) {
  const days = daysUntil(d.dueDateIso, today);
  const isDone = d.status === "done";
  const checkboxId = `done-${d.id}`;

  async function toggle(next: boolean) {
    try {
      await setStatus(uid, d.id, next ? "done" : "open");
    } catch (e) {
      toast.error(toUserError(e).message);
    }
  }

  async function remove() {
    try {
      const data = await deleteDeadline(uid, d.id);
      toast("Deadline deleted", {
        action: data
          ? {
              label: "Undo",
              onClick: () => void restoreDeadline(uid, d.id, data).catch((e: unknown) => toast.error(toUserError(e).message)),
            }
          : undefined,
      });
    } catch (e) {
      toast.error(toUserError(e).message);
    }
  }

  return (
    <li className={`flex items-start gap-3 rounded-xl border bg-card p-4 shadow-soft sm:gap-4 ${isDone ? "opacity-75" : ""}`}>
      <Checkbox
        id={checkboxId}
        checked={isDone}
        onCheckedChange={(v) => void toggle(v === true)}
        className="mt-1"
        aria-label={isDone ? `Mark "${d.title}" as open` : `Mark "${d.title}" as done`}
      />
      <DateTile dateIso={d.dueDateIso} tone={dateTone(days, isDone)} />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-semibold tabular-nums">{formatDe(d.dueDateIso)}</span>
          {!isDone && !Number.isNaN(days) && <span className={`text-sm ${dueClass(days)}`}>{relativeLabel(days)}</span>}
        </p>
        <label htmlFor={checkboxId} className={`block text-sm ${isDone ? "line-through" : ""}`}>
          {d.title}
        </label>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {d.senderName && <span>{d.senderName}</span>}
          {d.amount && <span className="font-medium text-foreground">{formatAmount(d.amount.value, d.amount.currency)}</span>}
          {!d.verified && (
            <span className={chipClass("warning", "sm")} title="LetterLens couldn't confirm this date in the letter. Check the original.">
              <AlertTriangle aria-hidden /> Please verify
            </span>
          )}
          <span className={chipClass("neutral", "sm")}>{LETTER_TYPE_LABEL[d.letterType]}</span>
          <RouteBadge source={d.inferenceSource} size="sm" />
        </div>
      </div>
      <div className="flex shrink-0 gap-1">
        <Button size="icon-sm" variant="ghost" aria-label={`Download calendar file for "${d.title}"`} onClick={() => downloadIcs(storedToEvent(d), d.letterType)}>
          <Download aria-hidden />
        </Button>
        <Button size="icon-sm" variant="ghost" aria-label={`Delete "${d.title}"`} onClick={() => void remove()}>
          <Trash2 aria-hidden />
        </Button>
      </div>
    </li>
  );
}
