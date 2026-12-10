/** 해시태그 정리: '#' 떼기, 공백·기호 제거, 영어는 소문자, 20자까지, 중복 없이 최대 10개 */
export function cleanTag(raw: string) {
  return raw
    .trim()
    .replace(/^#+/, "")
    .replace(/[^\p{L}\p{N}_]/gu, "")
    .toLowerCase()
    .slice(0, 20);
}

/** 글 안의 #태그 뽑기 */
export const captionTags = (caption?: string | null) => [...(caption ?? "").matchAll(/#([\p{L}\p{N}_]+)/gu)].map((m) => m[1]);

export function normalizeTags(...lists: (string[] | undefined | null)[]) {
  const out: string[] = [];
  for (const list of lists)
    for (const t of list ?? []) {
      const c = cleanTag(t);
      if (c && !out.includes(c)) out.push(c);
    }
  return out.slice(0, 10);
}
