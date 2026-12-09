import Link from "next/link";

type Room = { id: string; name: string };

/**
 * "All rooms / Babies / Toddlers / ..." links for a daily chart. A busy
 * centre has 80+ children, so an educator picks their own room instead of
 * scrolling past everyone. Keeps the other query values (like date).
 */
export function RoomPicker({
  path,
  rooms,
  selectedRoomId,
  keep = {},
}: {
  path: string;
  rooms: Room[];
  selectedRoomId: string | null;
  keep?: Record<string, string | undefined>;
}) {
  if (rooms.length < 2) return null;
  const href = (roomId: string | null) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(keep)) if (v) q.set(k, v);
    if (roomId) q.set("room", roomId);
    const s = q.toString();
    return s ? `${path}?${s}` : path;
  };
  const pill = (active: boolean) =>
    `rounded-full border px-3 py-1.5 font-medium transition-colors ${
      active ? "border-coral bg-coral-light text-coral-dark" : "border-coral-light text-ink/70 hover:bg-coral-light/40"
    }`;
  return (
    <nav aria-label="Room" className="mt-3 flex flex-wrap items-center gap-2 text-sm print:hidden">
      <span className="text-ink/70">Room:</span>
      <Link href={href(null)} className={pill(!selectedRoomId)} aria-current={!selectedRoomId ? "page" : undefined}>
        All rooms
      </Link>
      {rooms.map((r) => (
        <Link key={r.id} href={href(r.id)} className={pill(selectedRoomId === r.id)} aria-current={selectedRoomId === r.id ? "page" : undefined}>
          {r.name}
        </Link>
      ))}
    </nav>
  );
}

/** The room from the address, only if it's one of ours. */
export function pickRoom<R extends Room>(rooms: R[], roomParam: string | undefined): R | null {
  return rooms.find((r) => r.id === roomParam) ?? null;
}
