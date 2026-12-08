// Regulation 168(2): policies and procedures every approved service must have.
// Matching is by keyword against each saved policy's category and title.
export const REQUIRED_POLICIES: { label: string; keywords: string[] }[] = [
  { label: "Health and safety (nutrition, food and drinks, sun protection, water safety)", keywords: ["health", "nutrition", "food", "sun", "water safety"] },
  { label: "Sleep and rest", keywords: ["sleep", "rest"] },
  { label: "Incident, injury, trauma and illness", keywords: ["incident", "injury", "trauma", "illness"] },
  { label: "Infectious diseases (incl. immunisation)", keywords: ["infectious", "immunis", "hygiene"] },
  { label: "Medical conditions (anaphylaxis, asthma, diabetes)", keywords: ["medical condition", "anaphylaxis", "asthma", "diabetes"] },
  { label: "Administration of medication", keywords: ["medication"] },
  { label: "Emergency and evacuation", keywords: ["emergency", "evacuation"] },
  { label: "Delivery and collection of children", keywords: ["delivery", "collection", "arrival", "departure", "pick"] },
  { label: "Excursions", keywords: ["excursion"] },
  { label: "Transport (if the service transports children)", keywords: ["transport"] },
  { label: "Safe arrival of children (if applicable)", keywords: ["safe arrival"] },
  { label: "Providing a child safe environment / child protection", keywords: ["child safe", "child protection", "safeguard", "child safety"] },
  { label: "Safe use of digital technologies and online environments (devices, images, CCTV)", keywords: ["digital", "device", "image", "photo", "cctv", "online"] },
  { label: "Staffing (code of conduct, responsible person, volunteers and students)", keywords: ["staffing", "code of conduct", "responsible person", "volunteer", "student"] },
  { label: "Interactions with children", keywords: ["interaction", "behaviour"] },
  { label: "Enrolment and orientation", keywords: ["enrolment", "orientation"] },
  { label: "Governance and management (incl. confidentiality of records)", keywords: ["governance", "management", "confidential", "record"] },
  { label: "Acceptance and refusal of authorisations", keywords: ["authorisation"] },
  { label: "Payment of fees", keywords: ["fee", "payment"] },
  { label: "Dealing with complaints", keywords: ["complaint"] },
  { label: "Privacy", keywords: ["privacy"] },
];

export function policyCoverage(policies: { category: string; title: string }[]) {
  const hay = policies.map((p) => `${p.category} ${p.title}`.toLowerCase());
  return REQUIRED_POLICIES.map((r) => ({ ...r, covered: hay.some((h) => r.keywords.some((k) => h.includes(k))) }));
}
