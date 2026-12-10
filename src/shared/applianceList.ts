export interface ApplianceListItem {
  name: string;
  periodKwh: string | number;
}

export function normalizeApplianceName(name: string): string {
  return name.normalize('NFKC').trim().toLocaleLowerCase('en-US');
}

export function filterAndSortAppliances<T extends ApplianceListItem>(
  appliances: readonly T[],
  searchTerm: string,
  sortOrder: 'highest' | 'lowest',
): T[] {
  const search = searchTerm.trim().toLocaleLowerCase('en-US');
  return appliances
    .filter((appliance) => appliance.name.trim().toLocaleLowerCase('en-US').includes(search))
    .sort((left, right) => {
      const leftKwh = Number(left.periodKwh);
      const rightKwh = Number(right.periodKwh);
      const byEnergy = sortOrder === 'highest' ? rightKwh - leftKwh : leftKwh - rightKwh;
      return byEnergy || left.name.localeCompare(right.name);
    });
}
