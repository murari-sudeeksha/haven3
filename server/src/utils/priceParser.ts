/**
 * Parses Indian real-estate currency expressions into numeric INR values.
 * Examples:
 * - "80 lakhs" -> 8000000
 * - "1.2 crore" -> 12000000
 * - "₹75L" -> 7500000
 * - "50k" -> 50000
 */

const UNIT_MULTIPLIERS: Record<string, number> = {
  crore: 10_000_000,
  crores: 10_000_000,
  cr: 10_000_000,
  lakh: 100_000,
  lakhs: 100_000,
  lac: 100_000,
  lacs: 100_000,
  l: 100_000,
  thousand: 1_000,
  k: 1_000
};

export interface ParsedPriceRange {
  minPrice?: number;
  maxPrice?: number;
}

export function parseIndianAmount(numStr: string, unitRaw?: string): number | undefined {
  const cleanedNum = numStr.replace(/,/g, '').trim();
  const base = Number(cleanedNum);
  if (!Number.isFinite(base) || base <= 0) {
    return undefined;
  }

  if (!unitRaw) {
    return Math.round(base);
  }

  const key = unitRaw.toLowerCase().trim();
  const multiplier = UNIT_MULTIPLIERS[key];
  if (!multiplier) {
    return undefined;
  }
  return Math.round(base * multiplier);
}

const AMOUNT_PATTERN =
  '(?:₹|rs\\.?|inr)?\\s*(\\d+(?:,\\d+)*(?:\\.\\d+)?)\\s*(crores?|cr|lakhs?|lacs?|l|thousand|k)\\b';

export function extractIndianPriceRange(text: string): ParsedPriceRange {
  const normalized = text.toLowerCase();

  // 1. Explicit range: "between 50 lakhs and 1.2 crore" or "from 40L to 80L" or "50 lakhs - 80 lakhs"
  const betweenRegex = new RegExp(
    `(?:between|from)\\s+${AMOUNT_PATTERN}\\s+(?:and|to|-)\\s+${AMOUNT_PATTERN}`,
    'i'
  );
  const betweenMatch = normalized.match(betweenRegex);
  if (betweenMatch) {
    const first = parseIndianAmount(betweenMatch[1], betweenMatch[2]);
    const second = parseIndianAmount(betweenMatch[3], betweenMatch[4]);
    if (first !== undefined && second !== undefined) {
      return {
        minPrice: Math.min(first, second),
        maxPrice: Math.max(first, second)
      };
    }
  }

  const dashRangeRegex = new RegExp(
    `${AMOUNT_PATTERN}\\s*(?:-|to|–)\\s*${AMOUNT_PATTERN}`,
    'i'
  );
  const dashMatch = normalized.match(dashRangeRegex);
  if (dashMatch) {
    const first = parseIndianAmount(dashMatch[1], dashMatch[2]);
    const second = parseIndianAmount(dashMatch[3], dashMatch[4]);
    if (first !== undefined && second !== undefined) {
      return {
        minPrice: Math.min(first, second),
        maxPrice: Math.max(first, second)
      };
    }
  }

  const range: ParsedPriceRange = {};

  // 2. Upper bound: "under 80 lakhs", "below 1.2 crore", "max 90L", "within 1 cr", "upto 75 lakhs"
  const maxRegex = new RegExp(
    `(?:under|below|max(?:imum)?|up\\s*to|upto|less\\s+than|within|budget\\s+(?:of|is)?|<=?)\\s+${AMOUNT_PATTERN}`,
    'i'
  );
  const maxMatch = normalized.match(maxRegex);
  if (maxMatch) {
    range.maxPrice = parseIndianAmount(maxMatch[1], maxMatch[2]);
  }

  // 3. Lower bound: "above 50 lakhs", "over 1 crore", "min 60L", "starting at 45 lakhs", "more than 1 cr"
  const minRegex = new RegExp(
    `(?:above|over|min(?:imum)?|more\\s+than|at\\s+least|starting\\s+(?:at|from)|>=?)\\s+${AMOUNT_PATTERN}`,
    'i'
  );
  const minMatch = normalized.match(minRegex);
  if (minMatch) {
    range.minPrice = parseIndianAmount(minMatch[1], minMatch[2]);
  }

  // 4. Raw INR numbers with qualifier if no unit-based bound matched
  if (range.maxPrice === undefined) {
    const rawMax = normalized.match(
      /(?:under|below|max(?:imum)?|up\s*to|upto|less\s+than|within)\s+(?:₹|rs\.?|inr)?\s*(\d{1,3}(?:,\d{2,3})+|\d{5,})/i
    );
    if (rawMax) {
      range.maxPrice = parseIndianAmount(rawMax[1]);
    }
  }
  if (range.minPrice === undefined) {
    const rawMin = normalized.match(
      /(?:above|over|min(?:imum)?|more\s+than|at\s+least)\s+(?:₹|rs\.?|inr)?\s*(\d{1,3}(?:,\d{2,3})+|\d{5,})/i
    );
    if (rawMin) {
      range.minPrice = parseIndianAmount(rawMin[1]);
    }
  }

  // Sanity check: never return inverted range
  if (
    range.minPrice !== undefined &&
    range.maxPrice !== undefined &&
    range.minPrice > range.maxPrice
  ) {
    const tmp = range.minPrice;
    range.minPrice = range.maxPrice;
    range.maxPrice = tmp;
  }

  return range;
}

export function formatIndianPrice(amount: number): string {
  if (amount >= 10_000_000) {
    const cr = amount / 10_000_000;
    return `₹${Number(cr.toFixed(2))} crore`;
  }
  if (amount >= 100_000) {
    const lakhs = amount / 100_000;
    return `₹${Number(lakhs.toFixed(2))} lakhs`;
  }
  return `₹${amount.toLocaleString('en-IN')}`;
}
