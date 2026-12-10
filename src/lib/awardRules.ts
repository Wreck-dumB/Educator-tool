/**
 * Roster checks against the Children's Services Award 2010 [MA000120]
 * (text incl. amendments to 1 July 2026). Guidance for the person writing the
 * roster, not payroll advice: the roster doesn't record breaks, agreements or
 * pay, so these are prompts to check, not findings.
 */

export interface RosterShift {
  staff_user_id: string;
  roster_date: string; // YYYY-MM-DD
  shift_start: string; // HH:MM[:SS]
  shift_end: string;
  room_id: string | null;
  notes: string | null;
}

export interface AwardWarning {
  staffUserId: string;
  date: string | null; // null = whole week
  level: "warn" | "info";
  text: string;
  clause: string;
}

const mins = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
const hm = (m: number) => `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}`;
const dayDiff = (a: string, b: string) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);

/** True when the note marks programming / non-contact time. */
export function isNonContact(s: Pick<RosterShift, "room_id" | "notes">) {
  return !s.room_id && /programm|non.?contact|planning|documentation|ed(ucational)? leader/i.test(s.notes ?? "");
}

export function awardWarnings(
  shifts: RosterShift[],
  opts: { educationalLeaderIds?: string[]; previousDayShifts?: RosterShift[] } = {},
): AwardWarning[] {
  const out: AwardWarning[] = [];
  const all = [...(opts.previousDayShifts ?? []), ...shifts];
  const byStaff = new Map<string, RosterShift[]>();
  for (const s of all) {
    const arr = byStaff.get(s.staff_user_id) ?? [];
    arr.push(s);
    byStaff.set(s.staff_user_id, arr);
  }
  const inWeek = new Set(shifts.map((s) => s.roster_date));

  for (const [staff, list] of byStaff) {
    const days = new Map<string, RosterShift[]>();
    for (const s of list) {
      const arr = days.get(s.roster_date) ?? [];
      arr.push(s);
      days.set(s.roster_date, arr);
    }
    const dates = [...days.keys()].sort();
    let weekMinutes = 0;
    let prev: { date: string; end: number } | null = null;

    for (const date of dates) {
      const segs = days.get(date)!.map((s) => ({ start: mins(s.shift_start), end: mins(s.shift_end) })).sort((a, b) => a.start - b.start);
      const first = segs[0].start;
      const last = Math.max(...segs.map((s) => s.end));
      // Merge touching/overlapping segments (a room move is one continuous shift).
      const blocks: { start: number; end: number }[] = [];
      for (const s of segs) {
        const b = blocks[blocks.length - 1];
        if (b && s.start <= b.end) b.end = Math.max(b.end, s.end);
        else blocks.push({ ...s });
      }
      const worked = blocks.reduce((n, b) => n + (b.end - b.start), 0);
      const thisWeek = inWeek.has(date);

      if (thisWeek) {
        weekMinutes += worked;
        if (worked > 10 * 60) out.push({ staffUserId: staff, date, level: "warn", text: `${hm(worked)} rostered: over 10 hours in a day is overtime.`, clause: "cl 21.2" });
        else if (worked > 8 * 60) out.push({ staffUserId: staff, date, level: "info", text: `${hm(worked)} rostered: over 8 ordinary hours needs the employee's agreement (up to 10), otherwise it's overtime.`, clause: "cl 21.2" });
        if (first < 6 * 60 || last > 18 * 60 + 30) out.push({ staffUserId: staff, date, level: "info", text: "Outside the 6:00am–6:30pm span for ordinary hours (overtime or shift rates may apply).", clause: "cl 21.3" });
        if (worked < 120) out.push({ staffUserId: staff, date, level: "warn", text: `Only ${hm(worked)}: part-time and casual shifts are at least 2 hours (paid for 2 hours).`, clause: "cl 10.4(e), 10.5(c)" });
        if (blocks.length > 1) {
          const spread = last - first;
          out.push({
            staffUserId: staff,
            date,
            level: spread > 12 * 60 ? "warn" : "info",
            text: spread > 12 * 60 ? `Broken shift spread over ${hm(spread)}: the limit is 12 hours.` : "Broken shift: the broken shift allowance applies.",
            clause: spread > 12 * 60 ? "cl 21.3" : "cl 15.1",
          });
        }
      }
      if (prev && dayDiff(prev.date, date) === 1 && thisWeek) {
        const rest = 24 * 60 - prev.end + first;
        if (rest < 8 * 60) out.push({ staffUserId: staff, date, level: "warn", text: `Only ${hm(rest)} off since the previous shift: the minimum is 10 hours (8 by agreement).`, clause: "cl 22.3" });
        else if (rest < 10 * 60) out.push({ staffUserId: staff, date, level: "info", text: `${hm(rest)} off since the previous shift: under 10 hours needs the employee's agreement (minimum 8), otherwise overtime applies.`, clause: "cl 22.3" });
      }
      prev = { date, end: last };
    }

    if (weekMinutes > 38 * 60) {
      out.push({ staffUserId: staff, date: null, level: "info", text: `${hm(weekMinutes)} this week: full-time ordinary hours average 38 a week; casual hours over 38 are overtime.`, clause: "cl 21.1, 23.2" });
    }
  }

  // Non-contact time: at least 2 h/week for the educational leader (4 h if they also program).
  for (const el of opts.educationalLeaderIds ?? []) {
    const rostered = shifts.some((s) => s.staff_user_id === el);
    if (!rostered) continue;
    const nc = shifts.filter((s) => s.staff_user_id === el && isNonContact(s)).reduce((n, s) => n + mins(s.shift_end) - mins(s.shift_start), 0);
    if (nc < 120) {
      out.push({
        staffUserId: el,
        date: null,
        level: "warn",
        text: `Educational leader has ${hm(nc)} of non-contact time rostered: at least 2 hours a week (4 if they also do programming). Add a shift with no room and "non-contact" in the notes.`,
        clause: "cl 21.5",
      });
    }
  }
  return out;
}

/** Days of notice before a roster change for this date (7 needed, cl 21.7). */
export function noticeDays(rosterDate: string, today: string) {
  return dayDiff(today, rosterDate);
}

/**
 * "Four eyes" (Rapid Child Safety Review 2025, rec 14): periods when a room
 * has exactly one educator rostered, so that adult would be alone with the
 * children. Not a legal limit: a prompt to plan a second adult or sightlines.
 */
export function soloRoomPeriods(shifts: Pick<RosterShift, "roster_date" | "room_id" | "shift_start" | "shift_end" | "staff_user_id">[]) {
  const out: { date: string; roomId: string; from: string; to: string; staffUserId: string }[] = [];
  const groups = new Map<string, typeof shifts>();
  for (const s of shifts) {
    if (!s.room_id) continue;
    const k = `${s.roster_date}|${s.room_id}`;
    const arr = groups.get(k) ?? [];
    arr.push(s);
    groups.set(k, arr);
  }
  const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  for (const [k, list] of groups) {
    const [date, roomId] = k.split("|");
    const points = [...new Set(list.flatMap((s) => [mins(s.shift_start), mins(s.shift_end)]))].sort((a, b) => a - b);
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      const on = list.filter((s) => mins(s.shift_start) <= a && mins(s.shift_end) >= b);
      const people = new Set(on.map((s) => s.staff_user_id));
      if (people.size === 1) {
        const who = [...people][0];
        const last = out[out.length - 1];
        if (last && last.date === date && last.roomId === roomId && last.staffUserId === who && last.to === fmt(a)) last.to = fmt(b);
        else out.push({ date, roomId, from: fmt(a), to: fmt(b), staffUserId: who });
      }
    }
  }
  return out.sort((x, y) => (x.date + x.from).localeCompare(y.date + y.from));
}
