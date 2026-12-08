import { describe, it, expect } from 'vitest';
import { parseReply } from './validate.js';

describe('parseReply', () => {
  it('accepts a valid reply', () => {
    expect(parseReply('{"summary":"All good.","followUpRecommended":false}')).toEqual({
      summary: 'All good.', followUpRecommended: false,
    });
  });
  it.each([
    ['non-JSON', 'hello'],
    ['prose-wrapped JSON', 'Sure! {"summary":"x","followUpRecommended":true}'],
    ['code-fenced JSON', '```json\n{"summary":"x","followUpRecommended":true}\n```'],
    ['missing key', '{"summary":"x"}'],
    ['wrong type summary', '{"summary":1,"followUpRecommended":true}'],
    ['wrong type boolean', '{"summary":"x","followUpRecommended":"yes"}'],
    ['extra key', '{"summary":"x","followUpRecommended":true,"phone":"555"}'],
    ['empty summary', '{"summary":"","followUpRecommended":true}'],
    ['array', '[{"summary":"x","followUpRecommended":true}]'],
    ['null', 'null'],
    ['oversize summary', JSON.stringify({ summary: 'a'.repeat(5000), followUpRecommended: true })],
  ])('rejects %s', (_n, text) => {
    expect(() => parseReply(text)).toThrow();
  });
});
