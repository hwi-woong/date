import type { PlaceFields } from "../lib/api";
import { mapLink } from "../lib/place";

/** 장소 이름 → 카카오맵 링크 */
export default function PlaceLink({ place, className }: { place: Partial<PlaceFields>; className?: string }) {
  const href = mapLink(place);
  if (!href) return null;
  return (
    <a className={`place-link ${className ?? ""}`} href={href} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
      📍{place.location}
    </a>
  );
}
