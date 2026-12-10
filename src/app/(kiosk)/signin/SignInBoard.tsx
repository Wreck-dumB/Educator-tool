"use client";

import { useState, useTransition, useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { ChildSignInRow, StaffSignInRow, VisitorSignInRow } from "@/lib/supabase/signinBoard";
import {
  signInChild,
  signOutChild,
  signInStaff,
  signOutStaff,
  addVisitor,
  signOutVisitor,
} from "./actions";
import HandoverDialog, { type HandoverInfo } from "./HandoverDialog";

type Tab = "children" | "staff" | "visitors";

type OfflineAction =
  | { type: "signInChild"; childId: string; ts: number; info?: HandoverInfo }
  | { type: "signOutChild"; childId: string; ts: number; info?: HandoverInfo }
  | { type: "signInStaff"; ts: number }
  | { type: "signOutStaff"; staffUserId: string; ts: number }
  | { type: "addVisitor"; name: string; company: string; reason: string; ts: number }
  | { type: "signOutVisitor"; visitorId: string; ts: number };

const QUEUE_KEY = "sparkplay-kiosk-queue";

// Online status via useSyncExternalStore so the server render (always
// "online") and the first client render agree. Reading navigator.onLine in a
// useState initialiser caused a hydration mismatch: Node has a `navigator`
// with no onLine, so the server rendered the "offline" banner.
function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function loadQueue(): OfflineAction[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveQueue(q: OfflineAction[]) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
}

function formatTime(ts: string | null): string {
  if (!ts) return "";
  return new Date(ts).toLocaleTimeString("en-AU", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Australia/Sydney",
  });
}


// ──────────────────────────────────────────────────────────────────────────────
// ChildCard
// ──────────────────────────────────────────────────────────────────────────────

interface ChildCardProps {
  child: ChildSignInRow;
  optimisticStatus: ChildSignInRow["attendance_status"] | undefined;
  isOnline: boolean;
  onQueueAction: (a: OfflineAction) => void;
  onOptimistic: (id: string, status: ChildSignInRow["attendance_status"]) => void;
}

function ChildCard({ child, optimisticStatus, isOnline, onQueueAction, onOptimistic }: ChildCardProps) {
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState("");
  const effectiveStatus = optimisticStatus ?? child.attendance_status;
  const signedIn = effectiveStatus === "signed_in";
  const absent = child.attendance_status === "absent";
  const [dialog, setDialog] = useState(false);

  function handleTap() {
    if (absent || pending) return;
    setDialog(true);
  }

  function handleConfirmed(info: HandoverInfo) {
    setDialog(false);
    const nextStatus = signedIn ? "signed_out" : "signed_in";
    onOptimistic(child.id, nextStatus);

    if (!isOnline) {
      onQueueAction(
        signedIn
          ? { type: "signOutChild", childId: child.id, ts: Date.now(), info }
          : { type: "signInChild", childId: child.id, ts: Date.now(), info },
      );
      return;
    }

    setFailed("");
    startTransition(async () => {
      // Never leave the card showing a sign-in/out that didn't save: this is
      // the centre's legal attendance record.
      let message = "";
      try {
        const result = signedIn ? await signOutChild(child.id, info) : await signInChild(child.id, info);
        message = result.error ?? "";
      } catch {
        message = "Couldn't save. Check the connection and tap again.";
      }
      if (message) {
        onOptimistic(child.id, effectiveStatus);
        setFailed(message);
      }
    });
  }

  const queued = optimisticStatus !== undefined;

  return (
    <>
    {dialog && (
      <HandoverDialog child={child} mode={signedIn ? "out" : "in"} onCancel={() => setDialog(false)} onConfirm={handleConfirmed} />
    )}
    <button
      type="button"
      onClick={handleTap}
      disabled={pending || absent}
      className={`flex min-h-[88px] w-full flex-col items-start justify-between rounded-2xl border-2 px-4 py-3 text-left transition-all active:scale-95 disabled:cursor-default ${
        absent
          ? "border-ink/10 bg-ink/5 opacity-50"
          : signedIn
          ? "border-sage bg-sage-light hover:bg-sage-light/70"
          : "border-coral-light bg-white hover:bg-coral-light/40"
      } ${pending ? "opacity-60" : ""}`}
    >
      <span className="font-display text-base font-semibold text-ink leading-tight">
        {child.first_name}
        {queued && !isOnline && (
          <span className="ml-1.5 text-[10px] font-normal text-amber-600">(queued)</span>
        )}
      </span>
      {signedIn && (
        <span className="mt-1 text-xs font-medium text-sage-dark">
          IN {formatTime(child.signed_in_at)}
        </span>
      )}
      {effectiveStatus === "signed_out" && (
        <span className="mt-1 text-xs text-ink/70">Was here · tap to re-sign in</span>
      )}
      {!effectiveStatus && !absent && (
        <span className="mt-1 text-xs text-ink/70">Tap to sign in</span>
      )}
      {absent && <span className="mt-1 text-xs text-ink/70">Marked absent</span>}
      {failed && (
        <span role="alert" className="mt-1 text-xs font-medium text-red-600">
          {failed}
        </span>
      )}
      <span
        className={`mt-auto rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${
          absent
            ? "bg-ink/10 text-ink/70"
            : signedIn
            ? "bg-sage-dark text-white"
            : "bg-coral-light text-coral-dark"
        }`}
      >
        {absent ? "Absent" : signedIn ? "Sign Out" : "Sign In"}
      </span>
    </button>
    </>
  );
}

// ──────────────────────────────────────────────────────────────────────────────
// StaffCard
// ──────────────────────────────────────────────────────────────────────────────

interface StaffCardProps {
  staff: StaffSignInRow;
  currentUserId: string;
  isOnline: boolean;
  onQueueAction: (a: OfflineAction) => void;
  optimisticSignedIn: boolean | undefined;
  onOptimistic: (userId: string, signedIn: boolean) => void;
}

function StaffCard({ staff, currentUserId, isOnline, onQueueAction, optimisticSignedIn, onOptimistic }: StaffCardProps) {
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState("");
  const effectiveSignedIn = optimisticSignedIn ?? (!!staff.signed_in_at && !staff.signed_out_at);
  const signedOut = optimisticSignedIn === false || (optimisticSignedIn === undefined && !!staff.signed_out_at);
  const isMe = staff.user_id === currentUserId;
  const canTap = isMe || effectiveSignedIn;
  const queued = optimisticSignedIn !== undefined;

  function handleTap() {
    if (!canTap || pending) return;
    const next = !effectiveSignedIn;
    onOptimistic(staff.user_id, next);

    if (!isOnline) {
      onQueueAction(
        effectiveSignedIn
          ? { type: "signOutStaff", staffUserId: staff.user_id, ts: Date.now() }
          : { type: "signInStaff", ts: Date.now() },
      );
      return;
    }

    setFailed("");
    const before = effectiveSignedIn;
    startTransition(async () => {
      // A refused sign-in (e.g. a WWCC bar) must not look like it worked:
      // the staff list feeds the ratio count on the On Site board.
      let message = "";
      try {
        const result = before ? await signOutStaff(staff.user_id) : await signInStaff();
        message = result.error ?? "";
      } catch {
        message = "Couldn't save. Check the connection and tap again.";
      }
      if (message) {
        onOptimistic(staff.user_id, before);
        setFailed(message);
      }
    });
  }

  return (
    <button
      type="button"
      onClick={handleTap}
      disabled={pending || !canTap}
      className={`flex min-h-[88px] w-full flex-col items-start justify-between rounded-2xl border-2 px-4 py-3 text-left transition-all active:scale-95 disabled:opacity-40 ${
        effectiveSignedIn
          ? "border-sage bg-sage-light hover:bg-sage-light/70"
          : signedOut
          ? "border-ink/10 bg-ink/5"
          : "border-coral-light bg-white hover:bg-coral-light/40"
      } ${pending ? "opacity-60" : ""}`}
    >
      <div className="flex w-full items-start justify-between gap-2">
        <span className="font-display text-base font-semibold text-ink leading-tight">
          {staff.display_name}
          {queued && !isOnline && (
            <span className="ml-1.5 text-[10px] font-normal text-amber-600">(queued)</span>
          )}
        </span>
        <span className="shrink-0 rounded-full bg-ink/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-ink/70">
          {staff.role}
        </span>
      </div>
      {effectiveSignedIn && (
        <span className="mt-1 text-xs font-medium text-sage-dark">
          IN {formatTime(staff.signed_in_at)}
        </span>
      )}
      {signedOut && !effectiveSignedIn && (
        <span className="mt-1 text-xs text-ink/70">Left {formatTime(staff.signed_out_at)}</span>
      )}
      {!effectiveSignedIn && !signedOut && isMe && (
        <span className="mt-1 text-xs text-ink/70">Tap to sign yourself in</span>
      )}
      {!effectiveSignedIn && !signedOut && !isMe && (
        <span className="mt-1 text-xs text-ink/70">Not signed in</span>
      )}
      {failed && (
        <span role="alert" className="mt-1 text-xs font-semibold text-coral-dark">{failed}</span>
      )}
      {canTap && (
        <span
          className={`mt-auto rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${
            effectiveSignedIn ? "bg-sage-dark text-white" : "bg-coral-light text-coral-dark"
          }`}
        >
          {effectiveSignedIn ? "Sign Out" : "Sign In"}
        </span>
      )}
    </button>
  );
}

// ──────────────────────────────────────────────────────────────────────────────
// VisitorForm
// ──────────────────────────────────────────────────────────────────────────────

interface VisitorFormProps {
  onDone: () => void;
  isOnline: boolean;
  onQueueAction: (a: OfflineAction) => void;
}

function VisitorForm({ onDone, isOnline, onQueueAction }: VisitorFormProps) {
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!isOnline) {
      onQueueAction({ type: "addVisitor", name: name.trim(), company: company.trim(), reason: reason.trim(), ts: Date.now() });
      setName(""); setCompany(""); setReason("");
      onDone();
      return;
    }

    startTransition(async () => {
      const result = await addVisitor(name, company, reason);
      if (result.error) {
        setError(result.error);
      } else {
        setName(""); setCompany(""); setReason("");
        onDone();
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-coral-light bg-white p-4 mb-4">
      <p className="mb-3 text-sm font-semibold text-ink">Sign in a visitor</p>
      <div className="flex flex-col gap-2">
        <input type="text" placeholder="Full name *" value={name} onChange={(e) => setName(e.target.value)} required className="rounded-xl border border-coral-light px-3 py-2.5 text-sm text-ink placeholder-ink/30 focus:border-coral focus:outline-none" />
        <input type="text" placeholder="Company / organisation (optional)" value={company} onChange={(e) => setCompany(e.target.value)} className="rounded-xl border border-coral-light px-3 py-2.5 text-sm text-ink placeholder-ink/30 focus:border-coral focus:outline-none" />
        <input type="text" placeholder="Reason for visit *" value={reason} onChange={(e) => setReason(e.target.value)} required className="rounded-xl border border-coral-light px-3 py-2.5 text-sm text-ink placeholder-ink/30 focus:border-coral focus:outline-none" />
        {error && <p className="text-xs text-coral-dark">{error}</p>}
        <button type="submit" disabled={pending || !name.trim() || !reason.trim()} className="rounded-full bg-coral-dark py-2.5 text-sm font-semibold text-white hover:bg-coral-deep disabled:opacity-50 transition-colors">
          {pending ? "Signing in…" : "Sign In Visitor"}
        </button>
      </div>
    </form>
  );
}

// ──────────────────────────────────────────────────────────────────────────────
// VisitorCard
// ──────────────────────────────────────────────────────────────────────────────

interface VisitorCardProps {
  visitor: VisitorSignInRow;
  isOnline: boolean;
  onQueueAction: (a: OfflineAction) => void;
}

function VisitorCard({ visitor, isOnline, onQueueAction }: VisitorCardProps) {
  const [pending, startTransition] = useTransition();
  const [showDetail, setShowDetail] = useState(false);
  const [optimisticOut, setOptimisticOut] = useState(false);
  const [failed, setFailed] = useState("");
  const signedOut = optimisticOut || !!visitor.signed_out_at;

  function handleSignOut() {
    setOptimisticOut(true);
    if (!isOnline) {
      onQueueAction({ type: "signOutVisitor", visitorId: visitor.id, ts: Date.now() });
      return;
    }
    setFailed("");
    startTransition(async () => {
      let message = "";
      try {
        message = (await signOutVisitor(visitor.id)).error ?? "";
      } catch {
        message = "Couldn't save. Check the connection and tap again.";
      }
      if (message) {
        setOptimisticOut(false);
        setFailed(message);
      }
    });
  }

  return (
    <div className={`rounded-2xl border-2 px-4 py-3 transition-all ${signedOut ? "border-ink/10 bg-ink/5 opacity-60" : "border-amber-200 bg-amber-50"}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <button type="button" onClick={() => setShowDetail(!showDetail)} className="font-display text-base font-semibold text-ink text-left leading-tight hover:text-coral-dark">
            {visitor.name}
          </button>
          {visitor.company && <p className="text-xs text-ink/70 mt-0.5">{visitor.company}</p>}
          {showDetail && <p className="mt-1 text-sm text-ink/70 bg-white/70 rounded-lg px-2 py-1">{visitor.reason}</p>}
          {failed && <p role="alert" className="mt-1 text-xs font-semibold text-coral-dark">{failed}</p>}
          <p className="mt-1 text-xs text-ink/70">
            {signedOut
              ? `In ${formatTime(visitor.signed_in_at)} · Out ${formatTime(visitor.signed_out_at)}`
              : `In ${formatTime(visitor.signed_in_at)}`}
          </p>
        </div>
        {!signedOut && (
          <button type="button" onClick={handleSignOut} disabled={pending} className="shrink-0 rounded-full bg-ink/10 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-coral-light hover:text-coral-dark disabled:opacity-50 transition-colors">
            {pending ? "…" : "Sign Out"}
          </button>
        )}
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────────────
// Main SignInBoard
// ──────────────────────────────────────────────────────────────────────────────

interface Props {
  children: ChildSignInRow[];
  staff: StaffSignInRow[];
  visitors: VisitorSignInRow[];
  currentUserId: string;
  today: string;
  /** Staff login that isn't on shift: the database hides children until they sign in. */
  childrenHidden?: boolean;
}

export default function SignInBoard({ children, staff, visitors, currentUserId, today, childrenHidden }: Props) {
  const [tab, setTab] = useState<Tab>("children");
  const router = useRouter();
  const isOnline = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  // Starts empty on both server and client; the stored queue is read after mount.
  const [offlineQueue, setOfflineQueue] = useState<OfflineAction[]>([]);
  const [replaying, setReplaying] = useState(false);
  // Queued taps the server refused when they were sent. Shown until dismissed:
  // this is the legal attendance record, so a lost tap must be fixed by hand.
  const [replayFailures, setReplayFailures] = useState<string[]>([]);
  // Optimistic overrides: child/staff IDs → expected state
  const [childOptimistic, setChildOptimistic] = useState<Map<string, ChildSignInRow["attendance_status"]>>(new Map());
  const [staffOptimistic, setStaffOptimistic] = useState<Map<string, boolean>>(new Map());
  const replayedRef = useRef(false);

  const refresh = useCallback(() => router.refresh(), [router]);

  // 30-second auto-refresh
  useEffect(() => {
    const interval = setInterval(refresh, 30_000);
    return () => clearInterval(interval);
  }, [refresh]);

  // Pick up anything queued in an earlier offline session.
  useEffect(() => {
    const stored = loadQueue();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of localStorage after mount
    if (stored.length > 0) setOfflineQueue(stored);
  }, []);

  // Replay queue when we come back online
  useEffect(() => {
    if (!isOnline || replaying) return;
    const queue = loadQueue();
    if (queue.length === 0) return;
    if (replayedRef.current) return;
    replayedRef.current = true;

    const childName = (id: string) => children.find((c) => c.id === id)?.first_name ?? "A child";
    const staffName = (id: string) => staff.find((s) => s.user_id === id)?.display_name ?? "A staff member";
    const visitorName = (id: string) => visitors.find((v) => v.id === id)?.name ?? "A visitor";
    const label = (a: OfflineAction): string => {
      switch (a.type) {
        case "signInChild": return `Sign in ${childName(a.childId)}`;
        case "signOutChild": return `Sign out ${childName(a.childId)}`;
        case "signInStaff": return "Your staff sign-in";
        case "signOutStaff": return `Sign out ${staffName(a.staffUserId)}`;
        case "addVisitor": return `Visitor ${a.name}`;
        case "signOutVisitor": return `Sign out ${visitorName(a.visitorId)}`;
      }
    };

    (async () => {
      setReplaying(true);
      const failures: string[] = [];
      for (const action of queue) {
        let result: { error?: string } = {};
        try {
          switch (action.type) {
            case "signInChild": result = await signInChild(action.childId, action.info, action.ts); break;
            case "signOutChild": result = await signOutChild(action.childId, action.info, action.ts); break;
            case "signInStaff": result = await signInStaff(); break;
            case "signOutStaff": result = await signOutStaff(action.staffUserId); break;
            case "addVisitor": result = await addVisitor(action.name, action.company, action.reason, action.ts); break;
            case "signOutVisitor": result = await signOutVisitor(action.visitorId, action.ts); break;
          }
        } catch {
          result = { error: "Couldn't reach the server." };
        }
        // Signing in someone already signed in is harmless; anything else is a lost record.
        if (result.error && !/already signed in/i.test(result.error)) {
          failures.push(`${label(action)}: ${result.error}`);
        } else if (!result.error && (action.type === "signInStaff" || action.type === "signOutStaff") && Date.now() - action.ts > 5 * 60_000) {
          // Staff times can only be set to "now" by the kiosk (no back-dating your own hours).
          const tapped = new Date(action.ts).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" });
          failures.push(`${label(action)}: tapped at ${tapped} while offline but saved at the time the connection came back. Ask the Director or 2IC to correct the time.`);
        }
      }
      if (failures.length > 0) setReplayFailures((prev) => [...prev, ...failures]);
      localStorage.removeItem(QUEUE_KEY);
      setOfflineQueue([]);
      setChildOptimistic(new Map());
      setStaffOptimistic(new Map());
      setReplaying(false);
      replayedRef.current = false;
      router.refresh();
    })();
  }, [isOnline, replaying, router, children, staff, visitors]);

  function queueAction(action: OfflineAction) {
    const next = [...offlineQueue, action];
    setOfflineQueue(next);
    saveQueue(next);
  }

  function handleChildOptimistic(id: string, status: ChildSignInRow["attendance_status"]) {
    setChildOptimistic((prev) => new Map(prev).set(id, status));
  }

  function handleStaffOptimistic(userId: string, signedIn: boolean) {
    setStaffOptimistic((prev) => new Map(prev).set(userId, signedIn));
  }

  const signedInCount = children.filter((c) => (childOptimistic.get(c.id) ?? c.attendance_status) === "signed_in").length;
  const staffInCount = staff.filter((s) => staffOptimistic.has(s.user_id) ? staffOptimistic.get(s.user_id) : (!!s.signed_in_at && !s.signed_out_at)).length;
  const visitorsInCount = visitors.filter((v) => !v.signed_out_at).length;

  // Group children by room
  const roomGroups: { roomId: string | null; roomName: string; children: ChildSignInRow[] }[] = [];
  const addedRooms = new Set<string | null>();
  children.forEach((c) => {
    const key = c.room_id ?? null;
    if (!addedRooms.has(key)) {
      addedRooms.add(key);
      roomGroups.push({
        roomId: key,
        roomName: key ? (c.room_name ?? "Unknown Room") : "Unassigned",
        children: children.filter((ch) => (ch.room_id ?? null) === key),
      });
    }
  });

  const TAB_ITEMS: { id: Tab; label: string; count: number; color: string }[] = [
    { id: "children", label: "Children", count: signedInCount, color: "text-coral-dark" },
    { id: "staff", label: "Staff", count: staffInCount, color: "text-sage-dark" },
    { id: "visitors", label: "Visitors", count: visitorsInCount, color: "text-amber-700" },
  ];

  return (
    <div className="flex flex-col gap-0 h-full">
      {/* Offline banner */}
      {!isOnline && (
        <div className="mb-3 flex items-center gap-3 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3">
          <span className="text-xl" aria-hidden>⚠️</span>
          <div>
            <p className="text-sm font-semibold text-amber-800">You&apos;re offline</p>
            <p className="text-xs text-amber-700">
              Sign-ins are being saved locally{offlineQueue.length > 0 ? ` (${offlineQueue.length} queued)` : ""} and will sync automatically when the connection returns.
            </p>
          </div>
        </div>
      )}

      {/* Syncing banner */}
      {replaying && (
        <div className="mb-3 flex items-center gap-3 rounded-2xl bg-sage-light border border-sage px-4 py-3">
          <span className="text-xl" aria-hidden>🔄</span>
          <p className="text-sm font-semibold text-sage-dark">Syncing {offlineQueue.length} queued sign-ins…</p>
        </div>
      )}

      {replayFailures.length > 0 && (
        <div role="alert" className="mb-3 rounded-2xl border border-coral bg-coral/10 px-4 py-3">
          <p className="text-sm font-semibold text-coral-dark">
            {replayFailures.length === 1 ? "1 offline tap needs checking" : `${replayFailures.length} offline taps need checking`}:
          </p>
          <ul className="mt-1 list-disc pl-5 text-xs text-ink/80">
            {replayFailures.map((f, i) => <li key={i}>{f}</li>)}
          </ul>
          <button type="button" onClick={() => setReplayFailures([])} className="mt-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-coral-dark">
            Done, I&apos;ve fixed them
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Sign In / Out</h1>
          <p className="text-sm text-ink/70">
            {new Date(today + "T00:00:00").toLocaleDateString("en-AU", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </p>
        </div>
        <div className="flex gap-3 text-sm">
          <span className="rounded-full bg-coral-light px-3 py-1 font-semibold text-coral-dark">{signedInCount} {signedInCount === 1 ? "child" : "children"}</span>
          <span className="rounded-full bg-sage-light px-3 py-1 font-semibold text-sage-dark">{staffInCount} staff</span>
          {visitorsInCount > 0 && (
            <span className="rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-700">{visitorsInCount} visitors</span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-4 flex gap-1 rounded-2xl border border-coral-light bg-white p-1">
        {TAB_ITEMS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`flex-1 rounded-xl py-2.5 text-sm font-semibold transition-colors ${
              tab === t.id ? "bg-coral-dark text-white" : "text-ink/70 hover:bg-coral-light/50 hover:text-ink"
            }`}
          >
            {t.label}
            <span className={`ml-1.5 text-xs ${tab === t.id ? "text-white" : t.color}`}>
              {t.count} in
            </span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {/* Children tab */}
        {tab === "children" && (
          <div className="flex flex-col gap-4">
            {roomGroups.length === 0 ? (
              childrenHidden ? (
                <div className="mx-auto max-w-md rounded-2xl border border-coral-light bg-white p-5 text-center">
                  <p className="font-semibold text-ink">Children appear once you&apos;re signed in for a shift.</p>
                  <p className="mt-1 text-sm text-ink/70">
                    For privacy, the account logged in here only sees children while on shift. Open the Staff tab and sign in, or log this screen in with the Director&apos;s or a Responsible Person&apos;s account.
                  </p>
                  <button type="button" onClick={() => setTab("staff")} className="mt-3 rounded-full bg-coral-dark px-4 py-2 text-sm font-semibold text-white">
                    Go to Staff
                  </button>
                </div>
              ) : (
                <p className="text-center text-sm text-ink/70 py-8">No children enrolled yet.</p>
              )
            ) : (
              roomGroups.map((group) => (
                <div key={group.roomId ?? "unassigned"}>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-ink/70">
                    {group.roomName}
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                    {group.children.map((child) => (
                      <ChildCard
                        key={child.id}
                        child={child}
                        optimisticStatus={childOptimistic.get(child.id)}
                        isOnline={isOnline}
                        onQueueAction={queueAction}
                        onOptimistic={handleChildOptimistic}
                      />
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Staff tab */}
        {tab === "staff" && (
          <div className="flex flex-col gap-3">
            {staff.length === 0 ? (
              <p className="text-center text-sm text-ink/70 py-8">No staff members found. Add staff via Team → Staff.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {staff.map((s) => (
                  <StaffCard
                    key={s.user_id}
                    staff={s}
                    currentUserId={currentUserId}
                    isOnline={isOnline}
                    onQueueAction={queueAction}
                    optimisticSignedIn={staffOptimistic.get(s.user_id)}
                    onOptimistic={handleStaffOptimistic}
                  />
                ))}
              </div>
            )}
            <p className="text-xs text-ink/70 text-center pt-2">
              You can only sign yourself in. 2IC/Director can sign anyone out.
            </p>
          </div>
        )}

        {/* Visitors tab */}
        {tab === "visitors" && (
          <div className="flex flex-col gap-3">
            <VisitorForm onDone={refresh} isOnline={isOnline} onQueueAction={queueAction} />
            {visitors.length === 0 ? (
              <p className="text-center text-sm text-ink/70 py-4">No visitors today.</p>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="text-xs font-semibold uppercase tracking-widest text-ink/70">Today&apos;s visitors</p>
                {visitors.map((v) => (
                  <VisitorCard key={v.id} visitor={v} isOnline={isOnline} onQueueAction={queueAction} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
