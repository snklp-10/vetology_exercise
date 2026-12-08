import { describe, it, expect } from 'vitest';
import { buildModelInput } from './redact.js';
import type { CaseRecord } from '../repo/cases.js';

const base: CaseRecord = {
  id: 'c1', clinicId: 'clinic-a', species: 'dog', patientName: 'Rex',
  ownerName: 'Jane Smith', ownerPhone: '555-0111', findings: 'Mild effusion.',
  status: 'final', createdAt: '2026-01-01T00:00:00.000Z',
};

describe('buildModelInput', () => {
  it('returns only species, patientName, findings', () => {
    expect(Object.keys(buildModelInput(base)).sort()).toEqual(['findings', 'patientName', 'species']);
  });
  it('never contains owner name or phone', () => {
    const s = JSON.stringify(buildModelInput(base));
    expect(s).not.toContain('Jane');
    expect(s).not.toContain('Smith');
    expect(s).not.toContain('555-0111');
  });
  it('redacts owner details that appear inside the findings', () => {
    const c = { ...base, findings: 'Owner Jane Smith (call 555-0111 or 5550111) says jane smith agrees.' };
    const out = buildModelInput(c).findings;
    expect(out).not.toMatch(/jane|smith|555-0111|5550111/i);
    expect(out).toContain('[REDACTED]');
  });
  it('redacts short name parts as whole words, ignoring case', () => {
    const c = { ...base, ownerName: 'Li Wei', findings: 'Owner li and WEI agree. Lipid panel and Wein normal.' };
    const out = buildModelInput(c).findings;
    expect(out).toBe('Owner [REDACTED] and [REDACTED] agree. Lipid panel and Wein normal.');
  });
  it('redacts owner details in species', () => {
    const out = buildModelInput({ ...base, species: 'dog of Jane Smith 555-0111' }).species;
    expect(out).not.toMatch(/jane|smith|555-0111/i);
    expect(out).toContain('[REDACTED]');
  });
  it('redacts other phone-like numbers', () => {
    const out = buildModelInput({ ...base, findings: 'Call +1 (415) 555-2671 now.' }).findings;
    expect(out).not.toContain('555-2671');
  });
  it('keeps clinical numbers', () => {
    expect(buildModelInput({ ...base, findings: 'Mass 2.5 cm, 12 mm.' }).findings).toBe('Mass 2.5 cm, 12 mm.');
  });
});
