import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/lib/session";
import { supabase } from "@/integrations/supabase/client";
import { removeAccount } from "@/lib/remove-account.mjs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: [{ title: "פרטיות ומחיקת חשבון | 45:45" }] }),
  component: Privacy,
});

function Privacy() {
  const { user, loading } = useSession();
  const qc = useQueryClient();
  const [challenge, setChallenge] = useState<{ uid: string; token: string } | null>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  function cancel() {
    setChallenge(null);
    setTyped("");
    setMessage("");
  }
  async function begin() {
    if (!user || busy) return;
    setBusy(true);
    cancel();
    try {
      const { data, error } = await supabase.rpc("begin_my_removal");
      if (error || !data) throw Error();
      setChallenge({ uid: user.id, token: data });
    } catch {
      setMessage("לא הצלחנו להתחיל במחיקה. בדקו את החיבור והתחברו מחדש.");
    } finally {
      setBusy(false);
    }
  }
  async function finish() {
    if (!user || challenge?.uid !== user.id || typed !== "מחיקה" || busy) return;
    setBusy(true);
    setMessage("");
    try {
      await removeAccount(supabase, user.id, challenge.token, typed);
    } catch {
      cancel();
      setMessage(
        "לא התקבל אישור שהמחיקה הושלמה. ייתכן שחלק מהתמונות כבר נמחקו. בדקו את החיבור ונסו שוב. אם הבעיה נמשכת, פנו לתמיכה.",
      );
      setBusy(false);
      return;
    }
    cancel();
    setDone(true);
    await qc.cancelQueries();
    qc.clear();
    try {
      const registration = await navigator.serviceWorker?.getRegistration(import.meta.env.BASE_URL);
      const sub = await registration?.pushManager.getSubscription();
      await sub?.unsubscribe();
    } catch {}
    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {}
    setBusy(false);
  }
  return (
    <main dir="rtl" className="mx-auto max-w-2xl space-y-5 px-5 py-8 text-sm leading-7">
      <Link to={user && !done ? "/me" : "/auth"} className="text-club underline">
        {user && !done ? "חזרה לפרופיל" : "למסך הכניסה"}
      </Link>
      <h1 className="mt-4 text-2xl font-bold">פרטיות ב־45:45</h1>
      <p className="text-muted-foreground">עדכון אחרון 12 בדצמבר 2026</p>
      <section className="panel space-y-3 p-5">
        <h2 className="text-lg font-bold">אילו פרטים נשמרים ולמה?</h2>
        <p>
          לצורך התחברות וניהול החשבון נשמרים כתובת המייל ומזהה החשבון. בהתחברות דרך Google מתקבלים
          גם פרטי הפרופיל שהסכמת לשתף. פרטי הפרופיל שהזנת, הקבוצה שבחרת והעדפותיך משמשים להתאמת
          התוכן.
        </p>
        <p>
          ניחושים, הצבעות, נוכחות, מועדפים ויומן משחקים משמשים להצגת הפעילות והדירוגים שלך. שם
          המשתמש, שם התצוגה, התמונה והפעילות במסכים קהילתיים עשויים להיות גלויים לאחרים. מנהלי
          המערכת יכולים לבדוק תוכן ודיווחים לצורכי בטיחות וניהול.
        </p>
        <p>
          תמונות באלבום האישי פרטיות. תמונות שנשלחו לפרסום עוברות בדיקה ויכולות להופיע בגלריה לאחר
          אישור. ניתן להסיר פרסום דרך הפרופיל.
        </p>
        <h2 className="text-lg font-bold">שירותים חיצוניים והמכשיר שלך</h2>
        <p>
          האתר מתארח ב־GitHub Pages. שירותי Supabase משמשים להתחברות, לאחסון ולעיבוד נתונים. טעינת
          תמונות וקישורים חיצוניים עשויה להעביר לספקים כתובת IP ופרטי דפדפן. פרטי ההתחברות נשמרים
          במכשיר כדי לאפשר כניסה חוזרת.
        </p>
        <p>
          בהפעלת התראות נשמר מזהה משלוח למכשיר. אפשר לכבות אותן במסך ״אני״ ובהגדרות המכשיר. התראות,
          ווידג׳טים ומעקב משחק שהפעלת עשויים להציג מידע במסך הנעילה.
        </p>
      </section>
      <section id="delete" className="panel space-y-3 p-5">
        <h2 className="text-lg font-bold">מחיקת חשבון</h2>
        <p>
          המידע נשמר לצורך מתן השירות כל עוד החשבון קיים. המחיקה מסירה את חשבון הכניסה, הפרופיל,
          הניחושים, ההצבעות, היומן, ההודעות, התמונות האישיות והציבוריות והגדרות ההתראות. תגובות של
          אחרים נשארות ללא קישור להודעה שנמחקה.
        </p>
        <p>
          תוכן מערכתי ורישומי ניהול עשויים להישאר ללא קישור לחשבון. עותקים בגיבויים עשויים להישמר עד
          להחלפתם. המחיקה אינה מוחקת חשבון Google, קבצים שהורדת או עותקים ששמרו אחרים.
        </p>
        <p>
          לפני המחיקה אפשר לייצא נתונים במסך ״אני״. הפעולה אוטומטית ובלתי הפיכה. התמונות נמחקות
          תחילה ולא ניתן לשחזר אותן גם אם התהליך נקטע.
        </p>
        {done ? (
          <p role="status" className="font-bold">
            החשבון נמחק בהצלחה.
          </p>
        ) : loading ? null : !user ? (
          <Link className="text-club underline" to="/auth">
            להתחברות לפני מחיקה
          </Link>
        ) : challenge?.uid === user.id ? (
          <div className="space-y-3 rounded-xl border border-red-500/50 p-4">
            <label htmlFor="confirm-delete">
              למחיקה לצמיתות של החשבון <bdi>{user.email}</bdi> יש להקליד <strong>מחיקה</strong>{" "}
              ולאשר תוך עשר דקות.
            </label>
            <Input
              id="confirm-delete"
              autoComplete="off"
              value={typed}
              disabled={busy}
              onChange={(e) => setTyped(e.target.value)}
            />
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" disabled={busy} onClick={cancel}>
                ביטול
              </Button>
              <Button variant="destructive" disabled={busy || typed !== "מחיקה"} onClick={finish}>
                {busy ? "המחיקה מתבצעת…" : "אישור מחיקה לצמיתות"}
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="outline" className="text-destructive" onClick={begin} disabled={busy}>
            {busy ? "רק רגע…" : "מחיקת החשבון שלי"}
          </Button>
        )}
        {message && <p role="alert">{message}</p>}
      </section>
      <p>
        לשאלות, תיקונים ובעיות מחיקה ניתן לפנות לצוות 45:45 בכתובת{" "}
        <a className="underline" href="mailto:leviamir41@gmail.com">
          <bdi>leviamir41@gmail.com</bdi>
        </a>
        .
      </p>
    </main>
  );
}
