import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
export function GalleryVideo({ item }: { item: any }) {
  const [play, setPlay] = useState(false),
    [url, setUrl] = useState(""),
    [loaded, setLoaded] = useState(0),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!play) return;
    let stop = false,
      src = "";
    setLoaded(0);
    setFailed(false);
    void (async () => {
      const parts: Blob[] = [];
      for (let i = 0; i < item.video_parts; i++) {
        const r = await supabase.storage
          .from("fan-video-parts")
          .download(item.storage_path + "/" + i);
        if (stop) return;
        if (!r.data || r.error) throw Error();
        parts.push(r.data);
        setLoaded(i + 1);
      }
      src = URL.createObjectURL(new Blob(parts, { type: item.video_type }));
      setUrl(src);
    })().catch(() => {
      if (!stop) {
        setFailed(true);
        setPlay(false);
      }
    });
    return () => {
      stop = true;
      if (src) URL.revokeObjectURL(src);
    };
  }, [play, item.storage_path, item.video_parts, item.video_type]);
  return url ? (
    <video
      className="aspect-video w-full bg-black"
      controls
      playsInline
      src={url}
      aria-label={item.caption || "סרטון אוהדים"}
    />
  ) : (
    <button
      className="aspect-video w-full bg-black p-2 text-sm text-white"
      onClick={() => setPlay(!play)}
    >
      {play
        ? "טעינה " + Math.floor((100 * loaded) / item.video_parts) + "% · ביטול"
        : failed
          ? "הטעינה נכשלה · נסו שוב"
          : "▶ טעינת סרטון · עד " + item.video_parts * 5 + " MB"}
    </button>
  );
}
