const LOCATION_ALIAS_PATTERNS: Array<[RegExp, string]> = [
  [/\bbengaluru\b/g, 'bangalore'],
  [/\bbangaluru\b/g, 'bangalore'],
  [/\bbombay\b/g, 'mumbai'],
  [/\bcalcutta\b/g, 'kolkata'],
  [/\bgurugram\b/g, 'gurgaon'],
  [/\borissa\b/g, 'odisha'],
  [/\bpondicherry\b/g, 'puducherry'],
  [/\bnct of delhi\b/g, 'delhi'],
  [/\bnew delhi\b/g, 'delhi'],
];

export const normalizeLocationToken = (value?: string | null): string => {
  if (!value) return '';

  let normalized = value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  LOCATION_ALIAS_PATTERNS.forEach(([pattern, replacement]) => {
    normalized = normalized.replace(pattern, replacement);
  });

  return normalized;
};

export const sameLocationValue = (
  one?: string | null,
  two?: string | null,
): boolean => {
  const normalizedOne = normalizeLocationToken(one);
  const normalizedTwo = normalizeLocationToken(two);
  return Boolean(normalizedOne) && normalizedOne === normalizedTwo;
};

export const locationSort = <T extends { name: string }>(
  items: T[],
  preferredNames: string[] = [],
): T[] => {
  const preferred = preferredNames.map((item) => normalizeLocationToken(item));
  return [...items].sort((a, b) => {
    const aPreferred = preferred.indexOf(normalizeLocationToken(a.name));
    const bPreferred = preferred.indexOf(normalizeLocationToken(b.name));

    if (aPreferred !== -1 || bPreferred !== -1) {
      if (aPreferred === -1) return 1;
      if (bPreferred === -1) return -1;
      if (aPreferred !== bPreferred) return aPreferred - bPreferred;
    }

    return a.name.localeCompare(b.name);
  });
};
