import type Database from 'better-sqlite3';
import { LlmError, type LlmClient } from '../llm/types.js';
import { getCase } from '../repo/cases.js';
import { log } from '../logger.js';
import { buildModelInput } from './redact.js';
import { buildPrompt } from './prompt.js';
import { parseReply, type Reply } from './validate.js';

export type SummaryResult =
  | { kind: 'not_found' }
  | { kind: 'invalid_reply' }
  | { kind: 'error'; code: string; message: string }
  | { kind: 'ok'; cached: boolean; summary: Reply };

/** True if the reply contains the full owner name (any case) or the owner phone number (digits only). */
function leaksOwner(text: string, ownerName: string, ownerPhone: string): boolean {
  const name = ownerName.trim().toLowerCase();
  if (name && text.toLowerCase().includes(name)) return true;
  const phone = ownerPhone.replace(/\D/g, '');
  return phone !== '' && text.replace(/\D/g, '').includes(phone);
}

export async function summarise(db: Database.Database, llm: LlmClient, clinicId: string, caseId: string): Promise<SummaryResult> {
  const c = getCase(db, clinicId, caseId);
  if (!c) return { kind: 'not_found' };

  const stored = db
    .prepare('SELECT summary, follow_up_recommended AS f FROM summaries WHERE case_id = ? AND clinic_id = ?')
    .get(caseId, clinicId) as { summary: string; f: number } | undefined;
  if (stored) {
    log('summary', { caseId, clinicId, cached: true, outcome: 'ok' });
    return { kind: 'ok', cached: true, summary: { summary: stored.summary, followUpRecommended: stored.f === 1 } };
  }

  const record = (outcome: string, latencyMs: number, i = 0, o = 0) => {
    db.prepare(
      `INSERT INTO model_calls (case_id, clinic_id, provider, latency_ms, input_tokens, output_tokens, outcome, created_at)
       VALUES (?,?,?,?,?,?,?,?)`,
    ).run(caseId, clinicId, llm.provider, latencyMs, i, o, outcome, new Date().toISOString());
    log('model_call', { caseId, clinicId, latencyMs, inputTokens: i, outputTokens: o, outcome });
  };

  const start = Date.now();
  let out;
  try {
    out = await llm.generate(buildPrompt(buildModelInput(c)));
  } catch (e) {
    record('error', Date.now() - start);
    // Only LlmError messages are safe to surface; anything else gets a generic message.
    if (e instanceof LlmError) return { kind: 'error', code: e.code, message: e.message };
    return { kind: 'error', code: 'unavailable', message: 'Summary generation failed' };
  }
  const latency = Date.now() - start;

  let reply: Reply;
  try {
    reply = parseReply(out.text);
  } catch {
    record('invalid_reply', latency, out.inputTokens, out.outputTokens);
    return { kind: 'invalid_reply' };
  }
  if (leaksOwner(reply.summary, c.ownerName, c.ownerPhone)) {
    record('invalid_reply', latency, out.inputTokens, out.outputTokens);
    return { kind: 'invalid_reply' };
  }
  record('ok', latency, out.inputTokens, out.outputTokens);
  db.prepare(
    `INSERT OR IGNORE INTO summaries (case_id, clinic_id, summary, follow_up_recommended, created_at) VALUES (?,?,?,?,?)`,
  ).run(caseId, clinicId, reply.summary, reply.followUpRecommended ? 1 : 0, new Date().toISOString());
  return { kind: 'ok', cached: false, summary: reply };
}
