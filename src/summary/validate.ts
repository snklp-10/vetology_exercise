import { z } from 'zod';

export const ReplySchema = z
  .object({ summary: z.string().min(1).max(2000), followUpRecommended: z.boolean() })
  .strict();
export type Reply = z.infer<typeof ReplySchema>;

export class InvalidReplyError extends Error {
  constructor() { super('Model reply did not match the required shape'); }
}

/** Strict: the text must be exactly one JSON object of the required shape. No prose, no extra keys. */
export function parseReply(text: string): Reply {
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new InvalidReplyError(); }
  const r = ReplySchema.safeParse(json);
  if (!r.success) throw new InvalidReplyError();
  return r.data;
}
