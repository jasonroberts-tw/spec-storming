import { z } from "zod";

/**
 * The shape of an ISO 8601 date and time with a zone: `Z`, or an offset with or without its
 * colon. Seconds are optional, and so is their fraction.
 */
const ISO_TS =
  /^(\d{4})-(\d{2})-(\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/;

/**
 * Whether `value` is a timestamp POST /api/ingest/chunk takes: the ISO_TS shape, on a day its
 * month has. zod 4's own `datetime({ offset: true })` refuses an offset without a colon and a time
 * without seconds, both of which the route took under zod 3, so the check is written out here and
 * `chunkSchema.test.ts` holds each case.
 */
export function isIsoTimestamp(value: string): boolean {
  const match = ISO_TS.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const daysIn = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= daysIn[month - 1]!;
}

/** The body of POST /api/ingest/chunk: who spoke, what they said and, optionally, when. */
export const ingestChunkSchema = z.object({
  speaker: z.string().trim().min(1, "speaker required"),
  text: z.string().trim().min(1, "text required"),
  ts: z.string().refine(isIsoTimestamp, "Invalid datetime").optional(),
});
