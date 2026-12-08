import { Router } from "express";
import { z } from "zod";
import { wrap } from "../lib/http.js";
import { requireAuth } from "../lib/auth.js";
import { nearbyPlaces, searchPlaces } from "../lib/kakao.js";

const router = Router();
router.use(requireAuth);

const lat = z.coerce.number().min(-90).max(90);
const lng = z.coerce.number().min(-180).max(180);

// GET /api/places/search?query=한강공원&lat=..&lng=..
router.get(
  "/search",
  wrap(async (req, res) => {
    const q = z
      .object({ query: z.string().trim().min(1).max(100), lat: lat.optional(), lng: lng.optional() })
      .parse(req.query);
    res.json(await searchPlaces(q.query, q.lat, q.lng));
  }),
);

// GET /api/places/nearby?lat=..&lng=..
router.get(
  "/nearby",
  wrap(async (req, res) => {
    const q = z.object({ lat, lng }).parse(req.query);
    res.json(await nearbyPlaces(q.lat, q.lng));
  }),
);

export default router;
