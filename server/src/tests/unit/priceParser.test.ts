import { describe, expect, it } from 'vitest';
import {
  extractIndianPriceRange,
  formatIndianPrice,
  parseIndianAmount
} from '../../utils/priceParser';

describe('Indian price parser', () => {
  it('converts lakhs, crore, and thousand units to INR', () => {
    expect(parseIndianAmount('80', 'lakhs')).toBe(8_000_000);
    expect(parseIndianAmount('1.2', 'crore')).toBe(12_000_000);
    expect(parseIndianAmount('75', 'L')).toBe(7_500_000);
    expect(parseIndianAmount('2.5', 'cr')).toBe(25_000_000);
    expect(parseIndianAmount('50', 'k')).toBe(50_000);
  });

  it('extracts max, min, and between ranges from natural-language text', () => {
    expect(extractIndianPriceRange('3 BHK flat in Hyderabad under 80 lakhs')).toEqual({
      maxPrice: 8_000_000
    });
    expect(extractIndianPriceRange('villa above 1.2 crore in Pune')).toEqual({
      minPrice: 12_000_000
    });
    expect(extractIndianPriceRange('between 50 lakhs and 1.2 crore')).toEqual({
      minPrice: 5_000_000,
      maxPrice: 12_000_000
    });
    expect(extractIndianPriceRange('budget 60L - 90L')).toEqual({
      minPrice: 6_000_000,
      maxPrice: 9_000_000
    });
  });

  it('formats INR amounts clearly in lakhs and crore', () => {
    expect(formatIndianPrice(8_000_000)).toBe('₹80 lakhs');
    expect(formatIndianPrice(12_000_000)).toBe('₹1.2 crore');
  });
});
