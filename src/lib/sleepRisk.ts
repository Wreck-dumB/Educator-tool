/** The matters a sleep and rest risk assessment must consider (Reg 84C, per ACECQA's Aug 2026 template). */
export const SLEEP_RISK_MATTERS = [
  { key: "children", title: "Children: number, ages and development stages", hint: "How many children sleep or rest here, their ages, and any who are rolling, crawling or climbing." },
  { key: "needs", title: "Sleep and rest needs", hint: "Health care needs, cultural preferences, individual routines and families' requests about their child's sleep." },
  { key: "staffing", title: "Staffing and supervision", hint: "Can educators see and hear every sleeping child, respond promptly, and keep supervision during breaks?" },
  { key: "training", title: "Staff knowledge and training", hint: "Safe sleep training (e.g. Red Nose), who has done it, and how new and casual staff are inducted." },
  { key: "location", title: "Location and arrangement of sleep areas", hint: "Where the sleep rooms are, and how cots and beds are arranged (spacing, sight lines, exits)." },
  { key: "equipment", title: "Cots, beds and bedding", hint: "Do cots meet AS/NZS 2172? Firm, flat mattresses that fit? No pillows, bumpers, soft toys or loose bedding for babies?" },
  { key: "hazards", title: "Hazards in the area or on the child", hint: "Cords, blind strings, heaters, items within reach; bibs, necklaces, amber beads, hoods or dummy chains on the child." },
  { key: "environment", title: "Temperature, lighting and ventilation", hint: "Room temperature, enough light to check skin and lip colour, airflow, no overheating." },
  { key: "overnight", title: "Overnight care (if provided)", hint: "Only if children stay overnight: the extra risks and how they are managed." },
] as const;

export const RISK_LEVELS = ["Very low", "Low", "Moderate", "High", "Critical"] as const;

/** Due when there's no assessment or the last one is 12 months old. */
export function sleepRiskDue(lastAssessedOn: string | null, today: string) {
  if (!lastAssessedOn) return { due: true, overdue: true, nextDue: null as string | null };
  const d = new Date(lastAssessedOn + "T00:00:00Z");
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  const nextDue = d.toISOString().slice(0, 10);
  const soon = new Date(nextDue + "T00:00:00Z").getTime() - new Date(today + "T00:00:00Z").getTime() < 30 * 86400000;
  return { due: soon, overdue: nextDue <= today, nextDue };
}
