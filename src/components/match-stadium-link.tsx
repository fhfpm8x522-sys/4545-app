import { stadiumName } from "@/lib/venues";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
export function MatchStadiumLink({ name }: { name: string | null | undefined }) {
  const q = useQuery({
    queryKey: ["match-stadium-link", name],
    enabled: !!name,
    staleTime: 3600000,
    queryFn: async () => {
      const r = await supabase
        .from("stadiums")
        .select("id,name_he")
        .eq("provider_name", name!)
        .maybeSingle();
      if (r.error) throw r.error;
      return r.data;
    },
  });
  return q.data ? (
    <Link
      to="/stadium/$stadiumId"
      params={{ stadiumId: q.data.id }}
      className="panel block p-4 text-sm font-bold text-club"
    >
      🏟️ {name ? stadiumName(name) : q.data.name_he} · מפת יציעים וגלריית אוהדים ←
    </Link>
  ) : null;
}
