/**
 * Worker Retention Payment fee growth caps (education.gov.au, checked Dec 2026).
 * Increases are measured from when families are first charged the higher fee.
 * Services joining from 1 Dec 2026 are measured from 17 Jun 2026 for the 5.8% cap.
 * Future caps follow the Childcare Services Cost Index: add them here.
 */
export const WRP_CAPS = [
  { from: "2024-08-08", to: "2025-08-07", cap: 4.4 },
  { from: "2025-08-08", to: "2026-08-07", cap: 4.2 },
  { from: "2026-08-08", to: "2027-08-07", cap: 5.8 },
] as const;

export interface FeeRate {
  id: string;
  fee_name: string;
  unit: string;
  amount_cents: number;
  effective_from: string;
  families_notified_on: string | null;
  notes: string | null;
  created_at: string;
}

/** Rate in effect on a date (latest effective_from <= date). */
export function rateOn(rates: FeeRate[], date: string) {
  return [...rates].filter((r) => r.effective_from <= date).sort((a, b) => b.effective_from.localeCompare(a.effective_from))[0] ?? null;
}

const dayBefore = (d: string) => new Date(Date.parse(d + "T00:00:00Z") - 86400000).toISOString().slice(0, 10);

/** For one fee: increase within each cap period, vs the rate the day before the period began. */
export function capChecks(rates: FeeRate[]) {
  return WRP_CAPS.map((p) => {
    const base = rateOn(rates, dayBefore(p.from));
    const within = rates.filter((r) => r.effective_from >= p.from && r.effective_from <= p.to);
    if (!base || within.length === 0) return { ...p, base: base?.amount_cents ?? null, highest: null as number | null, pct: null as number | null, over: false };
    const highest = Math.max(...within.map((r) => r.amount_cents));
    const pct = base.amount_cents > 0 ? ((highest - base.amount_cents) / base.amount_cents) * 100 : null;
    return { ...p, base: base.amount_cents, highest, pct, over: pct !== null && pct > p.cap + 1e-9 };
  });
}

export const money = (c: number) => `$${(c / 100).toFixed(2)}`;
export const UNIT_LABEL: Record<string, string> = { day: "per day", half_day: "per half day", hour: "per hour", week: "per week", session: "per session" };
