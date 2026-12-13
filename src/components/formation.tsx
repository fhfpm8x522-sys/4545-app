import { PlayerPhoto } from "./player-photo";
import { useState } from "react";
import { normalizePosition, displayPlayerName, type Player } from "@/lib/app-types";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
const rows = [
  ["כנף שמאל", "חלוץ", "כנף ימין"],
  ["קשר שמאל", "קשר מרכזי", "קשר ימין"],
  ["מגן שמאל", "בלם שמאל", "בלם ימין", "מגן ימין"],
  ["שוער"],
];
const groups = ["forward", "midfielder", "defender", "goalkeeper"] as const;
const titles: Record<string, string> = {
  goalkeeper: "שוערים",
  defender: "הגנה",
  midfielder: "קישור",
  forward: "התקפה",
};
const labels: Record<string, string> = {
  goalkeeper: "שוער",
  defender: "הגנה",
  midfielder: "קישור",
  forward: "התקפה",
};
const slotGroups = rows.flatMap((row, i) => row.map(() => groups[i]!));
function role(p: Player) {
  const primary = normalizePosition(p.goal_position);
  return titles[primary] ? primary : normalizePosition(p.position);
}
export function Formation({
  players,
  initial,
  confirm,
}: {
  players: Player[];
  initial?: string[] | undefined;
  confirm: (ids: string[]) => void;
}) {
  const [slots, set] = useState(() =>
      Array.from({ length: 11 }, (_, i) =>
        players.some((p) => p.id === initial?.[i]) ? initial![i]! : "",
      ),
    ),
    [index, pick] = useState<number | null>(null),
    [search, find] = useState("");
  const valid = slots.map((id) => players.find((p) => p.id === id));
  const choices = players.filter(
    (p) =>
      !slots.includes(p.id) &&
      [p.name, p.name_he, p.shirt_number, p.number]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  function change(id: string) {
    set(slots.map((old, i) => (i === index ? id : old)));
    pick(null);
    find("");
  }
  if (index !== null) {
    const preferred = slotGroups[index]!;
    const sections = [
      { title: titles[preferred], items: choices.filter((p) => role(p) === preferred) },
      { title: "שאר הסגל", items: choices.filter((p) => role(p) !== preferred) },
    ];
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <strong>{rows.flat()[index]}</strong>
          <Button
            variant="ghost"
            onClick={() => {
              pick(null);
              find("");
            }}
          >
            חזרה למגרש
          </Button>
        </div>
        {slots[index] && (
          <Button variant="outline" onClick={() => change("")}>
            פינוי המשבצת
          </Button>
        )}
        <Input
          placeholder="חיפוש לפי שם או מספר"
          aria-label="חיפוש שחקן"
          value={search}
          onChange={(e) => find(e.target.value)}
        />
        {!search && !sections[0]?.items.length && (
          <p className="text-sm text-muted-foreground">
            אין עוד שחקנים זמינים בעמדה הזו. אפשר לבחור משאר הסגל.
          </p>
        )}
        <div key={search} className="max-h-[48vh] overflow-auto">
          {sections.map(
            ({ title, items }) =>
              items.length > 0 && (
                <section key={title}>
                  <h4 className="border-b bg-muted px-3 py-2 text-sm font-bold">
                    {title} · {items.length}
                  </h4>
                  {items.map((p) => (
                    <button
                      className="flex w-full items-center gap-3 border-b p-3 text-right hover:bg-muted"
                      key={p.id}
                      onClick={() => change(p.id)}
                    >
                      <PlayerPhoto
                        id={p.id}
                        src={p.image_url}
                        className="size-10 rounded-full object-cover object-top"
                      />
                      {p.shirt_number ?? p.number} {displayPlayerName(p)}{" "}
                      <small className="mr-auto text-muted-foreground">
                        {labels[role(p)] ?? "עמדה לא ידועה"}
                      </small>
                    </button>
                  ))}
                </section>
              ),
          )}
          {!choices.length && "אין שחקנים זמינים בחיפוש הזה"}
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm">
        <b dir="ltr">4-3-3</b>נבחרו {valid.filter(Boolean).length} מתוך 11
      </div>
      <div
        dir="ltr"
        className="relative space-y-3 rounded-xl border-2 border-white/60 bg-emerald-800 p-2 text-white"
        style={{
          backgroundImage: "repeating-linear-gradient(0deg,transparent 0 38px,#ffffff0b 38px 76px)",
        }}
      >
        <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-white/40">
          <div className="mx-auto size-20 -translate-y-1/2 rounded-full border border-white/40" />
        </div>
        {rows.map((row, r) => (
          <div key={r} className="relative flex justify-evenly">
            {row.map((label, j) => {
              const i = [0, 3, 6, 10][r]! + j,
                p = valid[i];
              return (
                <button
                  key={i}
                  dir="rtl"
                  aria-label={label + " · " + (p ? displayPlayerName(p) : "בחירת שחקן")}
                  className="flex w-1/4 flex-col items-center gap-1 text-[11px]"
                  onClick={() => pick(i)}
                >
                  {p ? (
                    <PlayerPhoto
                      key={p.id}
                      id={p.id}
                      src={p.image_url}
                      className="size-10 rounded-full bg-white object-cover object-top"
                    />
                  ) : (
                    <span className="grid size-10 place-items-center rounded-full border border-dashed bg-black/25 text-lg">
                      +
                    </span>
                  )}
                  <span className="rounded bg-black/40 px-1">
                    {p ? displayPlayerName(p) : label}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <Button
        className="w-full"
        variant="club"
        disabled={!valid.every(Boolean) || new Set(slots).size !== 11}
        onClick={() => confirm(slots)}
      >
        אישור 11 הפותחים
      </Button>
    </div>
  );
}
