/**
 * Word-level diff for showing tracked changes ("before" struck through in red,
 * "after" in green). Plain LCS over words + whitespace; policy lines are short
 * enough that this is instant. Very long texts fall back to whole-line
 * removed/added so it can never hang the page.
 */
export type DiffPart = { kind: "same" | "added" | "removed"; text: string };

const MAX_TOKENS = 1500;

export function wordDiff(before: string, after: string): DiffPart[] {
  if (before === after) return [{ kind: "same", text: before }];
  const a = before.split(/(\s+)/).filter((t) => t.length > 0);
  const b = after.split(/(\s+)/).filter((t) => t.length > 0);
  if (a.length > MAX_TOKENS || b.length > MAX_TOKENS) {
    return [
      ...(before ? [{ kind: "removed" as const, text: before }] : []),
      ...(after ? [{ kind: "added" as const, text: after }] : []),
    ];
  }
  // lcs[i][j] = LCS length of a[i:] and b[j:]
  const lcs: Uint16Array[] = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const out: DiffPart[] = [];
  const push = (kind: DiffPart["kind"], text: string) => {
    const last = out[out.length - 1];
    if (last && last.kind === kind) last.text += text;
    else out.push({ kind, text });
  };
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      push("same", a[i]);
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      push("removed", a[i++]);
    } else {
      push("added", b[j++]);
    }
  }
  while (i < a.length) push("removed", a[i++]);
  while (j < b.length) push("added", b[j++]);
  return groupChanges(out);
}

// "~~nominated~~ Responsible ~~supervisor~~ Person" reads badly. Pull changes
// separated only by whitespace into one removed run followed by one added run:
// "~~nominated supervisor~~ Responsible Person".
function groupChanges(parts: DiffPart[]): DiffPart[] {
  const out: DiffPart[] = [];
  let k = 0;
  while (k < parts.length) {
    if (parts[k].kind === "same") {
      out.push(parts[k++]);
      continue;
    }
    let removed = "";
    let added = "";
    while (k < parts.length) {
      const p = parts[k];
      if (p.kind === "removed") removed += p.text;
      else if (p.kind === "added") added += p.text;
      else if (/^\s+$/.test(p.text) && k + 1 < parts.length && parts[k + 1].kind !== "same") {
        removed += p.text;
        added += p.text;
      } else break;
      k++;
    }
    if (removed.trim()) out.push({ kind: "removed", text: removed });
    if (added.trim()) out.push({ kind: "added", text: added });
    if (removed.trim() && added.trim()) out.splice(out.length - 1, 0, { kind: "same", text: " " });
  }
  return out;
}
