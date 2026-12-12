import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

export function PushDevice({ userId, enabled, busy, reconnect }: { userId: string; enabled: boolean; busy: boolean; reconnect: () => void }) {
  const {data, isError, refetch} = useQuery({
    queryKey: ['push-device',userId,enabled,busy],
    enabled: !busy,
    staleTime: 0,
    queryFn: async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
      if (Notification.permission === 'denied') return 'blocked';
      if (Notification.permission !== 'granted') return 'off';
      const registration = await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL);
      const sub = await registration?.pushManager.getSubscription();
      if (!sub) return 'off';
      const {error,data} = await supabase.from('push_subscriptions').select('user_id').eq('user_id',userId).eq('endpoint',sub.endpoint).maybeSingle();
      if(error) throw error;
      return data ? 'ready' : 'off';
    }
  });
  async function preview() {
    try {
      const reg=await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL);
      if(!reg) throw Error();
      await reg.showNotification('45:45 — בדיקה מקומית',{body:'המכשיר יכול להציג התראות. הבדיקה לא עברה דרך השרת.',icon:import.meta.env.BASE_URL+'stadium-4545-192.png',tag:'4545-local-test',data:{url:new URL('me',reg.scope).href}});
    } catch { toast.error('הבדיקה נכשלה. בדקו את הרשאת ההתראות במכשיר.'); void refetch(); }
  }
  return <div className="mb-3 rounded-xl bg-muted/50 p-3 text-xs" aria-live="polite">
    {busy ? 'שומר…' : isError ? <button onClick={()=>void refetch()}>בדיקת הרישום נכשלה. נסו שוב</button> :
     data==='unsupported' ? 'באייפון יש לפתוח את 45:45 מהאייקון במסך הבית לאחר הוספה דרך Safari.' :
     data==='blocked' ? 'ההתראות חסומות. אפשר לאפשר אותן בהגדרות המכשיר.' :
     data==='ready' && enabled ? <>המכשיר רשום להתראות. <button className="font-bold underline" onClick={preview}>בדיקה מקומית במכשיר</button></> :
     data==='off' && enabled ? <>המכשיר הזה לא רשום. <button className="font-bold underline" onClick={reconnect}>רישום המכשיר</button></> :
     !enabled ? 'כדי לקבל התראות גם כשהאתר סגור, הפעילו Push במכשיר הזה.' : 'בודק רישום…'}
  </div>;
}
