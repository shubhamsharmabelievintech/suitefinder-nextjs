import { readContent } from "../services/content/content.js";
import { query } from "../utils/request.js";

/** A page, an article or a page of an article list; null when there is none. */
export async function show(req, res) {
  const number = query(req, "page", 10);
  if (number && !/^[1-9]\d{0,3}$/.test(number)) return res.json({ data: null });
  return res.json({ data: await readContent(req.params.slug, number ? Number(number) : undefined) });
}
