import { describe, expect, it } from 'vitest';
import {
  calculateDiscountPercent,
  formatINR,
  fromPaise,
  maskBankAccount,
  maskPan,
  roundCurrency,
  toPaise,
} from '@/utils/format';
import { calculateGstBreakdown } from '@/utils/gst';
import { calculateDistanceKm, estimateDeliveryMinutes } from '@/utils/geo';

describe('Currency & Formatting Utils', () => {
  it('formats INR amounts with Indian numbering system', () => {
    expect(formatINR(125000)).toBe('₹1,25,000.00');
    expect(formatINR(49.5)).toBe('₹49.50');
  });

  it('converts between INR and paise accurately without floating drift', () => {
    expect(toPaise(199.99)).toBe(19999);
    expect(fromPaise(19999)).toBe(199.99);
    expect(roundCurrency(10.005)).toBe(10.01);
  });

  it('computes discount percentages and masks PII safely', () => {
    expect(calculateDiscountPercent(100, 75)).toBe(25);
    expect(calculateDiscountPercent(100, 120)).toBe(0);
    expect(maskBankAccount('123456789012')).toBe('XXXXXXXX9012');
    expect(maskPan('ABCDE1234F')).toBe('AB******4F');
  });
});

describe('Indian GST Calculation', () => {
  it('splits intra-state tax-inclusive GST equally into CGST and SGST', () => {
    const res = calculateGstBreakdown({
      amount: 118,
      gstRatePercent: 18,
      sellerStateCode: '27',
      customerStateCode: '27',
      isTaxInclusive: true,
    });
    expect(res.isInterstate).toBe(false);
    expect(res.taxableAmount).toBe(100);
    expect(res.cgstAmount).toBe(9);
    expect(res.sgstAmount).toBe(9);
    expect(res.igstAmount).toBe(0);
  });

  it('applies IGST for inter-state transactions', () => {
    const res = calculateGstBreakdown({
      amount: 105,
      gstRatePercent: 5,
      sellerStateCode: '27',
      customerStateCode: '29',
      isTaxInclusive: true,
    });
    expect(res.isInterstate).toBe(true);
    expect(res.taxableAmount).toBe(100);
    expect(res.cgstAmount).toBe(0);
    expect(res.sgstAmount).toBe(0);
    expect(res.igstAmount).toBe(5);
  });
});

describe('Geospatial Haversine & ETA', () => {
  it('calculates approximate distance and bounded ETA between coordinates', () => {
    const km = calculateDistanceKm(19.076, 72.8777, 19.0896, 72.8656);
    expect(km).toBeGreaterThan(1.5);
    expect(km).toBeLessThan(2.5);
    const eta = estimateDeliveryMinutes(km);
    expect(eta).toBeGreaterThanOrEqual(10);
    expect(eta).toBeLessThanOrEqual(45);
  });
});
