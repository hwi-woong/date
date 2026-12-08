import { z } from "zod";

/** 일정·게시물 공통 장소 필드 */
export const placeFields = {
  location: z.string().max(200).nullable().optional(),
  address: z.string().max(300).nullable().optional(),
  lat: z.coerce.number().min(-90).max(90).nullable().optional(),
  lng: z.coerce.number().min(-180).max(180).nullable().optional(),
  placeId: z.string().max(50).nullable().optional(),
};

/** multipart 폼은 빈 문자열이 오므로 undefined로 바꿔서 검증 */
export const emptyToUndefined = (body: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(body).map(([k, v]) => [k, v === "" ? undefined : v]));
