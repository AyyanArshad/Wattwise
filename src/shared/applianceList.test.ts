import { describe, expect, it } from 'vitest';
import { filterAndSortAppliances, normalizeApplianceName } from './applianceList';

const records = [
  { name: 'Heater', periodKwh: '18' },
  { name: 'fan', periodKwh: '18' },
  { name: 'Kitchen Light', periodKwh: '2.5' },
];

describe('appliance list behavior', () => {
  it('normalizes case and surrounding whitespace for household duplicate checks', () => {
    expect(normalizeApplianceName('  ＦＡＮ  ')).toBe('fan');
    expect(normalizeApplianceName('Fan')).toBe(normalizeApplianceName('fan'));
  });

  it('searches case-insensitively and ignores leading/trailing query spaces', () => {
    expect(filterAndSortAppliances(records, '  FAN ', 'highest').map((item) => item.name)).toEqual(['fan']);
  });

  it('sorts highest energy first and resolves ties alphabetically', () => {
    expect(filterAndSortAppliances(records, '', 'highest').map((item) => item.name)).toEqual(['fan', 'Heater', 'Kitchen Light']);
  });

  it('sorts lowest energy first without clearing the active search', () => {
    expect(filterAndSortAppliances(records, ' e ', 'lowest').map((item) => item.name)).toEqual(['Kitchen Light', 'Heater']);
  });
});
