// Client presentation checks only. Source maps are curated separately; no map
// or home/away allocation is inferred from a ticket placeholder or club name.
export function safeStadiumMapUrl(value) {
  if (typeof value !== 'string' || /[\u0000-\u0020\u007f\\]/u.test(value.trim())) return null;
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase().replace(/\.$/, '');
    if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443')) return null;
    if (!host.includes('.') || /^[\d.]+$/.test(host) || /[:\[\]]/.test(host)) return null;
    if (/(^|\.)(localhost|local|localdomain|internal|intranet|lan|home|test|invalid|onion)$/i.test(host)) return null;
    if (/(?:^|\/)(?:no[-_]?image|placeholder|spacer)(?:[._/-]|$)/i.test(url.pathname)) return null;
    return url.href;
  } catch { return null; }
}

export function stadiumMapPresentation(stadium) {
  const sourceUrl = safeStadiumMapUrl(stadium?.seating_map_url);
  if (!sourceUrl) return null;
  const date = typeof stadium?.source_checked_at === 'string' ? new Date(stadium.source_checked_at) : null;
  return {
    sourceUrl,
    imageUrl: safeStadiumMapUrl(stadium?.seating_map_image_url),
    checkedAt: date && Number.isFinite(date.getTime()) ? date.toISOString() : null,
  };
}

export function clampStadiumMapZoom(value) {
  const zoom = Number(value);
  return Number.isFinite(zoom) ? Math.min(300, Math.max(100, Math.round(zoom / 25) * 25)) : 100;
}
