export type NavItem = {
  href: string;
  label: string;
  /** Manager-only tools (Director/2IC). Hidden from regular staff's menu.
   *  UX only — each page still enforces its own access check. */
  manager?: boolean;
  /** Director-only tools (also hidden from 2IC). */
  director?: boolean;
  /** Also shown to a regular staff member ticked as Responsible Person. */
  responsiblePerson?: boolean;
  /** Extra words people search for (regulation numbers, synonyms). */
  keywords?: string;
};

export type NavGroup = { id: string; label: string; icon: string; items: NavItem[] };

/**
 * One menu for the whole staff app. Groups follow how a day runs: arrive,
 * care, learn, keep everyone safe, run the centre. The command palette and
 * the page trail read this too, so a page added here shows up everywhere.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    id: "today",
    label: "Today",
    icon: "🏠",
    items: [
      { href: "/dashboard", label: "Dashboard", keywords: "home overview" },
      { href: "/digest", label: "Daily Digest", keywords: "summary" },
      { href: "/follow-ups", label: "Follow-ups", keywords: "tasks to do" },
      { href: "/day-plan", label: "Day Plan", keywords: "schedule routine" },
      { href: "/handover", label: "Shift Handover", keywords: "notes" },
    ],
  },
  {
    id: "front-desk",
    label: "Front Desk",
    icon: "🚪",
    items: [
      { href: "/signin", label: "Sign In / Out", keywords: "kiosk arrive depart collect drop off reg 158" },
      { href: "/onsite", label: "On Site Board", keywords: "who is here headcount" },
      { href: "/attendance", label: "Roll Call", keywords: "attendance register ccs session report" },
      { href: "/casual-days", label: "Casual Days", keywords: "booking extra day" },
      { href: "/visitor-log", label: "Visitor Log", keywords: "visitors volunteers students contractors" },
    ],
  },
  {
    id: "families",
    label: "Children & Families",
    icon: "👨‍👩‍👧",
    items: [
      { href: "/children", label: "Children", keywords: "enrolment records contacts allergies" },
      { href: "/rooms", label: "Rooms", keywords: "ratios" },
      { href: "/messages", label: "Messages", keywords: "parents chat" },
      { href: "/broadcasts", label: "Broadcasts", keywords: "announcement notice all parents infectious illness reg 88" },
      { href: "/wall", label: "Community Wall", keywords: "posts photos" },
      { href: "/permission-slips", label: "Permission Slips", keywords: "consent forms" },
      { href: "/occupancy", label: "Occupancy", manager: true, keywords: "vacancies capacity" },
      { href: "/waiting-list", label: "Waiting List", manager: true, keywords: "enquiries" },
    ],
  },
  {
    id: "care",
    label: "Daily Care",
    icon: "🍎",
    items: [
      { href: "/sleep", label: "Sleep Chart", keywords: "rest checks reg 84" },
      { href: "/food", label: "Food Chart", keywords: "meals eating" },
      { href: "/nappy", label: "Nappy Chart", keywords: "toileting" },
      { href: "/medication-log", label: "Medication Log", keywords: "medicine reg 92" },
      { href: "/health-plans", label: "Health Plans", keywords: "anaphylaxis asthma allergy medical management" },
      { href: "/behaviour-support", label: "Behaviour Support Plans", keywords: "bsp" },
      { href: "/physical-activity", label: "Physical Activity & Nutrition", keywords: "movement" },
    ],
  },
  {
    id: "learning",
    label: "Learning & Programming",
    icon: "🌱",
    items: [
      { href: "/observations", label: "Observations", keywords: "learning stories eylf photos" },
      { href: "/programs", label: "Programs", keywords: "planning" },
      { href: "/programming", label: "Programming Workspace", keywords: "planning cycle" },
      { href: "/generate", label: "Generate Activity", keywords: "ai ideas" },
      { href: "/activities", label: "Activities", keywords: "saved ideas" },
      { href: "/home-learning", label: "From Home", keywords: "sparkplay at home we tried it family photos partnerships qa6 home learning" },
      { href: "/milestones", label: "Milestones", keywords: "development" },
      { href: "/transitions", label: "Transition Statements", keywords: "school readiness" },
      { href: "/library", label: "Community Library", keywords: "shared" },
    ],
  },
  {
    id: "resources",
    label: "Resources",
    icon: "🎨",
    items: [
      { href: "/worksheets/ready", label: "Ready-to-print Sheets", keywords: "printables free" },
      { href: "/worksheets", label: "Printable Sheets", keywords: "worksheets tracing" },
      { href: "/posters", label: "Posters & Fliers" },
      { href: "/brain-breaks", label: "Brain Breaks", keywords: "movement games" },
      { href: "/materials", label: "Materials", keywords: "resources stock" },
      { href: "/recipes", label: "Recipes", keywords: "cooking" },
      { href: "/recipes/meal-planner", label: "Meal Planner", keywords: "menu" },
      { href: "/auslan", label: "Auslan Dictionary", keywords: "sign language" },
      { href: "/white-noise", label: "White Noise", keywords: "sleep sounds" },
    ],
  },
  {
    id: "safety",
    label: "Safety & Incidents",
    icon: "🛟",
    items: [
      { href: "/incident-reports", label: "Incidents", keywords: "injury trauma illness accident reg 87" },
      { href: "/notifications", label: "Regulator Notifications", keywords: "serious incident 24 hours nqa its reportable conduct mandatory report" },
      { href: "/drills", label: "Emergency Drills", keywords: "evacuation lockdown fire reg 97" },
      { href: "/safety-checks", label: "Safety Checks", keywords: "daily checklist hazards" },
      { href: "/risk-assessments", label: "Risk Assessments", keywords: "hazard" },
      { href: "/excursions", label: "Excursions", keywords: "outings trips reg 100" },
      { href: "/transport", label: "Transport", keywords: "bus vehicle headcount reg 102" },
      { href: "/complaints", label: "Complaints", keywords: "grievance feedback" },
    ],
  },
  {
    id: "compliance",
    label: "Compliance & Quality",
    icon: "📋",
    items: [
      { href: "/noticeboard", label: "Compliance Noticeboard", keywords: "responsible person in charge display reg 173" },
      { href: "/policies", label: "Policies", keywords: "procedures reg 168" },
      { href: "/safe-work-procedures", label: "Safe Work", keywords: "whs swp" },
      { href: "/qip", label: "QIP", keywords: "quality improvement plan" },
      { href: "/qip/checkin", label: "QIP Check-in" },
      { href: "/discussions", label: "For discussion", keywords: "proposals proposed changes team decision policy qip" },
      { href: "/nqs", label: "NQS Self-Assessment", manager: true, keywords: "national quality standard rating" },
      { href: "/compliance", label: "Compliance Tracker", manager: true, keywords: "wwcc first aid training certificates expiry" },
      { href: "/devices", label: "Centre Devices", keywords: "ipad tablet phones photos personal device" },
      { href: "/record-requests", label: "Record Requests", manager: true, keywords: "privacy access app 12" },
      { href: "/audit", label: "Audit Log", manager: true, director: true, keywords: "history who changed" },
      { href: "/forms", label: "Document Templates", manager: true, keywords: "forms" },
      { href: "/import", label: "Import & Review", manager: true, keywords: "upload documents" },
    ],
  },
  {
    id: "team",
    label: "Team",
    icon: "🧑‍🏫",
    items: [
      { href: "/staff", label: "Staff", manager: true, keywords: "educators team worker register educational leader recruitment induction referees screening" },
      { href: "/staff/roster", label: "Staff Roster", keywords: "shifts rota" },
      { href: "/staff/roster/leave", label: "Leave Calendar", keywords: "holidays" },
      { href: "/meetings", label: "Staff Meetings", keywords: "agenda minutes actions team meeting feedback follow ups goals" },
      { href: "/reflections", label: "Reflections", keywords: "critical reflection" },
      { href: "/pd-hours", label: "PD Hours", keywords: "professional development training" },
    ],
  },
  {
    id: "admin",
    label: "Administration",
    icon: "⚙️",
    items: [
      { href: "/closures", label: "Service Closures", keywords: "public holidays" },
      { href: "/invoices", label: "Invoices", manager: true, responsiblePerson: true, keywords: "fees payments" },
      { href: "/fees", label: "Fee Schedule", manager: true, responsiblePerson: true, keywords: "fees rates increase cap worker retention payment notice" },
      { href: "/ccs-estimator", label: "CCS Estimator", manager: true, keywords: "child care subsidy" },
      { href: "/settings/sparkplay-learning", label: "SparkPlay Learning", manager: true, keywords: "ai credits budget" },
      { href: "/billing", label: "Billing", manager: true, director: true, keywords: "subscription plan" },
      { href: "/settings", label: "Service Settings", manager: true, keywords: "centre details" },
      { href: "/security", label: "Login & notifications", keywords: "2fa mfa security authenticator password code phone notifications push alerts" },
    ],
  },
];

export const ALL_NAV_ITEMS: (NavItem & { group: NavGroup })[] = NAV_GROUPS.flatMap((g) =>
  g.items.map((item) => ({ ...item, group: g })),
);

/** The menu entry a path belongs to: the longest href that prefixes it. */
export function findNavItem(pathname: string) {
  let best: (typeof ALL_NAV_ITEMS)[number] | null = null;
  for (const item of ALL_NAV_ITEMS) {
    if (pathname === item.href || pathname.startsWith(item.href + "/")) {
      if (!best || item.href.length > best.href.length) best = item;
    }
  }
  return best;
}

export type NavRole = "director" | "2ic" | "staff" | null;

/** Whether a role sees a menu entry. A null role (the service owner without
 *  a membership row) sees everything, matching getShiftAccess. */
export function canSeeNavItem(item: NavItem, role: NavRole, isResponsiblePerson = false) {
  if (role === null || role === "director") return true;
  if (item.director) return false;
  if (item.responsiblePerson && isResponsiblePerson) return true;
  return role === "2ic" || !item.manager;
}

/** Simple ranked match over label, keywords and group name. */
export function matchNavItems(query: string, role: NavRole, isResponsiblePerson = false) {
  const q = query.trim().toLowerCase();
  const pool = ALL_NAV_ITEMS.filter((i) => canSeeNavItem(i, role, isResponsiblePerson));
  if (!q) return pool;
  const words = q.split(/\s+/);
  return pool
    .map((item) => {
      const label = item.label.toLowerCase();
      const hay = `${label} ${item.keywords ?? ""} ${item.group.label.toLowerCase()}`;
      if (!words.every((w) => hay.includes(w))) return null;
      const score = label.startsWith(q) ? 0 : label.includes(q) ? 1 : 2;
      return { item, score };
    })
    .filter((x): x is { item: (typeof ALL_NAV_ITEMS)[number]; score: number } => x !== null)
    .sort((a, b) => a.score - b.score)
    .map((x) => x.item);
}

export const RECENT_KEY = (email: string) => `sparkplay:nav-recent:${email}`;
