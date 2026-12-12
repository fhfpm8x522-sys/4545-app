const matches = [
  [
    "הפועל באר שבע",
    2016,
    "אינטר",
    "מפיגור של שני שערים לניצחון בטרנר",
    "אינטר הובילה בשני שערים במחצית. לוסיו וטוני וואקמה השוו, ובדקה ה־93 בן שהר קבע 3:2 לבאר שבע בליגה האירופית.",
    "uefaeuropaleague/match/2019494--h-beer-sheva-vs-inter/",
  ],
  [
    "מכבי חיפה",
    2022,
    "יובנטוס",
    "ניצחון ביתי על יובנטוס",
    "בשלב הבתים של ליגת האלופות ניצחה מכבי חיפה את יובנטוס 2:0 בחיפה.",
    "uefachampionsleague/match/2035703–m-haifa-vs-juventus/",
  ],
  [
    "מכבי תל אביב",
    2004,
    "אייאקס",
    "ניצחון ראשון בשלב הבתים של ליגת האלופות",
    "ברוך דגו כבש פעמיים בתוך תשע דקות במחצית השנייה. אייאקס צימקה, ומכבי ניצחה 2:1.",
    "uefachampionsleague/news/01a3-0ea7332f82f6-201b9872c2d2-1000--dego-makes-history-for-maccabi/",
  ],
  [
    "הפועל תל אביב",
    2006,
    "פריז",
    "ארבעה שערים בפריז",
    "צמד מוקדם של סלים טועמה הוביל את הפועל לניצחון חוץ 4:2 על פריז סן ז׳רמן בגביע אופ״א.",
    "news-media/news/01bb-0e6dbfc48cf8-6ca89bc020a3-1000--psg-punished-by-vibrant-hapoel/",
  ],
] as const;
type EventRow = {
  event_year: number | string | null;
  title: string | null;
  body: string | null;
  source_url: string | null;
};
export function EuropeanHistory({ name, events }: { name: string; events: EventRow[] }) {
  const match = matches.find(([team]) => team === name.replace(/[-־]/g, " ").trim());
  if (!match) return null;
  const [, year, rival, title, body, path] = match;
  if (
    events.some(
      (e) =>
        e.source_url?.includes(path) ||
        (e.title !== "שני ניצחונות על אינטר" &&
          Number(e.event_year) === year &&
          [e.title, e.body].join(" ").includes(rival)),
    )
  )
    return null;
  return (
    <article className="panel p-4 text-sm">
      <p className="text-xs text-club">רגעים באירופה · {year}</p>
      <h3 className="font-semibold">{title}</h3>
      <p className="text-muted-foreground">{body}</p>
      <a
        className="mt-2 inline-block text-xs text-club underline"
        href={"https://www.uefa.com/" + path}
        target="_blank"
        rel="noreferrer"
      >
        פרטי המשחק באתר אופ״א
      </a>
    </article>
  );
}
