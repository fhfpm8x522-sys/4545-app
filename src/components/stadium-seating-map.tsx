import { useId, useState } from 'react';
import { ExternalLink, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { clampStadiumMapZoom, stadiumMapPresentation, type StadiumMapItem } from '@/lib/stadium-map.mjs';

export function StadiumSeatingMap({ stadium }: { stadium: StadiumMapItem }) {
  const map = stadiumMapPresentation(stadium);
  const [zoom, setZoom] = useState(100);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const viewportId = useId();
  if (!map) return <p className="text-sm leading-relaxed text-muted-foreground">מפת יציעים מלאה ממקור רשמי עדיין אינה זמינה כאן. לפני רכישה יש לבדוק את פרסום המועדון ומוכר הכרטיסים הרשמי.</p>;
  const imageUrl = map.imageUrl && failedUrl !== map.imageUrl ? map.imageUrl : null;
  const buttonClass = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg border border-border bg-surface-2 px-3 text-xs font-bold disabled:opacity-40';
  return <div className="min-w-0 space-y-3">
    {imageUrl && <>
      <div className="flex flex-wrap items-center gap-2" aria-label="כלי הגדלת מפת היציעים">
        <button type="button" className={buttonClass} onClick={() => setZoom(z => clampStadiumMapZoom(z + 25))} disabled={zoom >= 300} aria-controls={viewportId} aria-label="הגדלת המפה"><ZoomIn className="size-4" aria-hidden="true" /> הגדלה</button>
        <button type="button" className={buttonClass} onClick={() => setZoom(z => clampStadiumMapZoom(z - 25))} disabled={zoom <= 100} aria-controls={viewportId} aria-label="הקטנת המפה"><ZoomOut className="size-4" aria-hidden="true" /> הקטנה</button>
        <button type="button" className={buttonClass} onClick={() => setZoom(100)} disabled={zoom === 100} aria-controls={viewportId}><RotateCcw className="size-4" aria-hidden="true" /> איפוס</button>
        <output className="text-xs tabular-nums text-muted-foreground" aria-live="polite">{zoom}%</output>
      </div>
      <p className="text-xs text-muted-foreground">אפשר להגדיל ולגלול במפה כדי לקרוא את מספרי היציעים.</p>
      <div id={viewportId} className="max-h-[65vh] w-full overflow-auto overscroll-contain rounded-xl border border-border bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-club" dir="ltr" tabIndex={0} role="region" aria-label={'מפת היציעים של ' + (stadium.name_he || 'האצטדיון')}>
        <div style={{ width: `${zoom}%` }}>
          <img src={imageUrl} alt={'מפת יציעים מלאה של ' + (stadium.name_he || 'האצטדיון') + ' כפי שפורסמה במקור הרשמי'} className="block h-auto w-full max-w-none" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailedUrl(imageUrl)} />
        </div>
      </div>
    </>}
    {!imageUrl && <p className="rounded-xl border border-border bg-surface-2 p-3 text-sm leading-relaxed text-muted-foreground">תמונת המפה אינה זמינה כרגע. אפשר לפתוח את המפה באתר הרשמי.</p>}
    <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs">
      <a href={map.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 text-club underline underline-offset-2">למפת היציעים במקור הרשמי <ExternalLink className="size-3" aria-hidden="true" /></a>
      {imageUrl && <a href={imageUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 underline underline-offset-2">פתיחת המפה בגודל מלא <ExternalLink className="size-3" aria-hidden="true" /></a>}
    </div>
    {map.checkedAt && <p className="text-[11px] text-muted-foreground">המקור נבדק ב־45:45 ב־<time dateTime={map.checkedAt}>{new Date(map.checkedAt).toLocaleDateString('he-IL')}</time>. פריסת המושבים עשויה להתעדכן; יש לבדוק את הפרסום למשחק שבחרת.</p>}
  </div>;
}
