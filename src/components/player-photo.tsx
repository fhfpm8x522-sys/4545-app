import { useState, type ReactNode } from "react";
import photos from "@/lib/association-photos.json";

const sources = new Map(
  Object.entries(photos).flatMap(
    ([id, p]) =>
      [
        [id, p.photo],
        [p.provider, p.photo],
      ] as const,
  ),
);
export function PlayerPhoto({
  id,
  src,
  className,
  children,
}: {
  id?: string | null | undefined;
  src?: string | null | undefined;
  className: string;
  children?: ReactNode;
}) {
  const photo = id ? sources.get(id) : undefined;
  const primary = photo
    ? "https://www.football.org.il/ImageServer/GetImage.ashx?type=2&id=" +
      photo +
      "&width=240&height=305"
    : null;
  const [failed, mark] = useState<string[]>([]);
  const url = [primary, src].find((u) => u && !failed.includes(u));
  if (!url)
    return (
      <>
        {children ?? (
          <span
            aria-hidden="true"
            className={className + " grid place-items-center bg-muted text-muted-foreground"}
          >
            ⚽
          </span>
        )}
      </>
    );
  return (
    <img
      key={url}
      src={url}
      referrerPolicy="no-referrer"
      alt=""
      className={className}
      onError={() => mark((old) => [...old, url])}
    />
  );
}
