import { isNewSite } from 'utils/publishedSite';

const NOW = Date.parse('2026-06-30T12:00:00Z');

describe('isNewSite', () => {
  it('is true for the first 30 days', () => {
    expect(isNewSite('2026-06-30T11:00:00Z', NOW)).toBe(true);
    expect(isNewSite('2026-05-31T12:00:01Z', NOW)).toBe(true);
  });

  it('is false after 30 days', () => {
    expect(isNewSite('2026-05-31T12:00:00Z', NOW)).toBe(false);
    expect(isNewSite('2021-02-10T00:00:00Z', NOW)).toBe(false);
  });
});
