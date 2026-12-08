import { z } from "zod";

/** 일정·게시물 공통 장소 필드 */
export const placeFields = {
  location: z.string().max(200).nullable().optional(),
  address: z.string().max(300).nullable().optional(),
  lat: z.coerce.number().min(-90).max(90).nullable().optional(),
  lng: z.coerce.number().min(-180).max(180).nullable().optional(),
  placeId: z.string().max(50).nullable().optional(),
};

