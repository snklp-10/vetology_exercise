import type { CaseRecord } from '../repo/cases.js';

export interface ModelInput { species: string; patientName: string; findings: string }

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Any run of 7+ digits/separators that starts and ends on a digit, optionally with a leading +.
const PHONE_LIKE = /\+?\d[\d\s().-]{5,}\d/g;

export function redactText(text: string, ownerName: string, ownerPhone: string): string {
  let out = text;
  const digits = ownerPhone.replace(/\D/g, '');
  if (ownerPhone.trim()) out = out.replace(new RegExp(esc(ownerPhone.trim()), 'gi'), '[REDACTED]');
  out = out.replace(PHONE_LIKE, (m) => (m.replace(/\D/g, '').length >= 7 || digits && m.includes(digits) ? '[REDACTED]' : m));
  const name = ownerName.trim();
  if (name) {
    out = out.replace(new RegExp(esc(name), 'gi'), '[REDACTED]');
    for (const part of name.split(/\s+/).filter((p) => (p.match(/\p{L}/gu) ?? []).length >= 2)) {
      out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${esc(part)}(?![\\p{L}\\p{N}])`, 'giu'), '[REDACTED]');
    }
  }
  return out;
}

/** The only place a case is turned into model input. Owner fields are used for scrubbing, never copied. */
export function buildModelInput(c: CaseRecord): ModelInput {
  return {
    species: redactText(c.species, c.ownerName, c.ownerPhone),
    patientName: redactText(c.patientName, c.ownerName, c.ownerPhone),
    findings: redactText(c.findings, c.ownerName, c.ownerPhone),
  };
}
