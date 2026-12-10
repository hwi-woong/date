/** 해시태그 정리 (서버 규칙과 같음): '#' 떼기, 기호 제거, 영어 소문자, 20자까지 */
export const cleanTag = (raw: string) =>
  raw.trim().replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "").toLowerCase().slice(0, 20);

export const MAX_TAGS = 10;

/** 처음 쓸 때 보여줄 추천 태그 */
export const DEFAULT_TAGS = ["데이트", "카페", "맛집", "여행", "산책", "영화", "기념일", "선물", "드라이브", "집데이트"];

export type Suggest = { tags: { tag: string; count: number }[]; places: { place: string; count: number }[] };
