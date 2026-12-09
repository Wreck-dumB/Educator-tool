// Regulation 168(2): policies and procedures every approved service must have.
// Matching is by keyword against each saved policy's category and title.
export const REQUIRED_POLICIES: { label: string; keywords: string[] }[] = [
  { label: "Health and safety (nutrition, food and drinks, sun protection, water safety)", keywords: ["health and safety", "nutrition", "food", "sun protection", "sun safety", "sunsmart", "water safety"] },
  { label: "Sleep and rest", keywords: ["sleep", "rest"] },
  { label: "Incident, injury, trauma and illness", keywords: ["incident", "injury", "trauma", "illness"] },
  { label: "Infectious diseases (incl. immunisation)", keywords: ["infectious", "immunis", "hygiene"] },
  { label: "Medical conditions (anaphylaxis, asthma, diabetes)", keywords: ["medical condition", "anaphylaxis", "asthma", "diabetes"] },
  { label: "Administration of medication", keywords: ["medication"] },
  { label: "Emergency and evacuation", keywords: ["emergenc", "evacuation"] },
  { label: "Delivery and collection of children", keywords: ["delivery", "collection", "arrival and departure", "arrivals and departures", "pick-up", "pickup", "pick up"] },
  { label: "Excursions", keywords: ["excursion"] },
  { label: "Transport (if the service transports children)", keywords: ["transport", "transportation"] },
  { label: "Safe arrival of children (if applicable)", keywords: ["safe arrival"] },
  { label: "Providing a child safe environment / child protection", keywords: ["child safe", "child protection", "safeguard", "child safety"] },
  { label: "Safe use of digital technologies and online environments (devices, images, CCTV)", keywords: ["digital", "devices", "device", "images", "photos", "photograph", "cctv", "online"] },
  { label: "Staffing (code of conduct, responsible person, volunteers and students)", keywords: ["staffing", "code of conduct", "responsible person", "volunteer", "volunteers", "students"] },
  { label: "Interactions with children", keywords: ["interactions", "interaction", "behaviour guidance", "behaviour"] },
  { label: "Enrolment and orientation", keywords: ["enrolment", "orientation"] },
  { label: "Governance and management (incl. confidentiality of records)", keywords: ["governance", "confidential", "confidentiality", "records management", "record keeping"] },
  { label: "Acceptance and refusal of authorisations", keywords: ["authorisation"] },
  { label: "Payment of fees", keywords: ["fee", "fees", "payment of fees"] },
  { label: "Dealing with complaints", keywords: ["complaint"] },
  { label: "Privacy", keywords: ["privacy"] },
];

// Whole words only (plurals allowed). Plain substring matching ticked
// "Governance and management" for an "Incident Management" policy and "Sleep
// and rest" for "Interests", so a required policy could look done when it
// wasn't. A few stems ("immunis" -> immunisation/immunise) match any ending.
const STEMS = new Set(["immunis", "emergenc"]);

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matches(hay: string, keyword: string): boolean {
  const k = escapeRegExp(keyword);
  const re = STEMS.has(keyword) ? new RegExp(`(^|[^a-z])${k}`) : new RegExp(`(^|[^a-z])${k}(s|es)?($|[^a-z])`);
  return re.test(hay);
}

export function policyCoverage(policies: { category: string; title: string }[]) {
  const hay = policies.map((p) => `${p.category} ${p.title}`.toLowerCase());
  return REQUIRED_POLICIES.map((r) => ({ ...r, covered: hay.some((h) => r.keywords.some((k) => matches(h, k))) }));
}
