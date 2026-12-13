const stats: Record<string, string> = {
  attacks: "התקפות",
  ballpossession: "החזקה בכדור",
  possession: "החזקה בכדור",
  corners: "קרנות",
  cornerkicks: "קרנות",
  dangerousattacks: "התקפות מסוכנות",
  fouls: "עבירות",
  freekick: "בעיטות חופשיות",
  goalkick: "בעיטות שוער",
  offtarget: "בעיטות מחוץ למסגרת",
  offsides: "נבדלים",
  ontarget: "בעיטות למסגרת",
  passesaccurate: "מסירות מדויקות",
  passestotal: "סך המסירות",
  penalty: "בעיטות עונשין",
  saves: "הצלות",
  shotsblocked: "בעיטות שנחסמו",
  shotsinsidebox: "בעיטות מתוך הרחבה",
  shotsoffgoal: "בעיטות מחוץ למסגרת",
  shotsongoal: "בעיטות למסגרת",
  shotsoutsidebox: "בעיטות מחוץ לרחבה",
  shotstotal: "סך הבעיטות",
  substitution: "חילופים",
  throwin: "זריקות חוץ",
  yellowcards: "כרטיסים צהובים",
  redcards: "כרטיסים אדומים",
  expectedgoals: "שערים צפויים",
  xg: "שערים צפויים",
  totalshots: "סך הבעיטות",
  shotsontarget: "בעיטות למסגרת",
};
export function statLabel(raw: string) {
  return /[א-ת]/.test(raw) ? raw : stats[raw.toLowerCase().replace(/[^a-z]/g, "")] || "";
}
const teams: Record<string, string> = {
  "h beer sheva": "הפועל באר שבע",
  netanya: "מכבי נתניה",
  "az alkmaar": "אלקמאר",
  besiktas: "בשיקטאש",
  juventus: "יובנטוס",
  "ofi crete": "אופי כרתים",
  "royale union sg": "אוניון סן־ז׳ילואז",
  sakhnin: "בני סכנין",
  "bnei sakhnin": "בני סכנין",
  "beitar jerusalem": "בית״ר ירושלים",
  "ironi tiberias": "עירוני טבריה",
  "ironi kiryat shmona": "עירוני קריית שמונה",
  "kiryat shmona": "עירוני קריית שמונה",
  "hapoel beer sheva": "הפועל באר שבע",
};
for (const [en, he] of Object.entries({
  "tel aviv": "תל אביב",
  haifa: "חיפה",
  jerusalem: "ירושלים",
  netanya: "נתניה",
  "petah tikva": "פתח תקווה",
  "ramat gan": "רמת גן",
  "beer sheva": "באר שבע",
}))
  for (const [p, t] of Object.entries({
    hapoel: "הפועל",
    hap: "הפועל",
    h: "הפועל",
    maccabi: "מכבי",
    mac: "מכבי",
    m: "מכבי",
  }))
    teams[p + " " + en] = t + " " + he;
const actions: Record<string, string> = {
  "dangerous attack": "התקפה מסוכנת",
  "in possession": "החזקה בכדור",
  "goal kick": "בעיטת שוער",
  "free kick": "בעיטה חופשית",
  "kick off": "בעיטת פתיחה",
  "yellow card": "כרטיס צהוב",
  "red card": "כרטיס אדום",
  "goal disallowed": "שער שנפסל",
  "shot on goal": "בעיטה למסגרת",
  "shot off goal": "בעיטה מחוץ למסגרת",
  "shot on target": "בעיטה למסגרת",
  "shot off target": "בעיטה מחוץ למסגרת",
  "throw in": "זריקת חוץ",
  substitution: "חילוף",
  corner: "קרן",
  attack: "התקפה",
  goal: "שער",
  offside: "נבדל",
  penalty: "בעיטת עונשין",
  save: "הצלה",
  foul: "עבירה",
};
export function report(r: any) {
  const t = String(r.text ?? r.comment ?? r.commentary ?? r.description ?? "")
    .trim()
    .toLowerCase()
    .replace(/[.']/g, "")
    .replace(/gsoal/g, "goal");
  if (/^[^a-z]*[א-ת][^a-z]*$/.test(t)) return t;
  if (t === "2nd half start") return "המחצית השנייה יצאה לדרך";
  if (t === "half time") return "שריקת הסיום של המחצית הראשונה";
  if (t === "full time") return "שריקת הסיום של המשחק";
  for (const [key, label] of Object.entries(actions))
    if (t === key || t.endsWith(" " + key)) {
      const club = teams[t.slice(0, -key.length).trim()];
      if (!club) return label;
      if (key === "goal") return "שער ל" + club + "!";
      if (key === "dangerous attack") return club + " יוצאת להתקפה מסוכנת.";
      if (key === "attack") return club + " יוצאת להתקפה.";
      if (key === "in possession") return "הכדור ברגלי שחקני " + club + ".";
      if (key === "corner") return "קרן לזכות " + club + ".";
      if (key === "substitution") return "חילוף בשורות " + club + ".";
      if (key.startsWith("shot ")) return label + " של " + club + ".";
      return club + " · " + label;
    }
  return "";
}
export function minute80(match: any, events: any[], rows: any[]) {
  return (
    match.status === "finished" ||
    (match.status === "live" &&
      (Number(match.minute) >= 80 ||
        events.some((e) => Number(e.minute) >= 80) ||
        rows.some((r) => /^(8[0-9]|9[0-9]|1[01][0-9]|120)(:|$)/.test(String(r.time)))))
  );
}
