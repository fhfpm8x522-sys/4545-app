import {userError} from '@/lib/user-errors.mjs';
export function QueryFeedback({ loading, error, retry }: { loading?: boolean; error?: unknown; retry?: () => unknown }) {
  if (error) return <div role="alert" className="panel mb-4 p-4 text-sm"><p>{userError(error,'הנתונים לא נטענו כרגע. אפשר לנסות טעינה מחדש.','load')}</p>{retry && <button type="button" className="mt-2 text-club underline" onClick={() => retry()}>טעינה מחדש</button>}</div>;
  if (loading) return <p role="status" className="panel mb-4 animate-pulse p-4 text-sm text-muted-foreground">טוען נתונים…</p>;
  return null;
}
