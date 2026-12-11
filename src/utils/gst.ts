import { roundCurrency } from '@/utils/format';

export interface GstInput {
  amount: number;
  gstRatePercent: number;
  sellerStateCode: string;
  customerStateCode: string;
  isTaxInclusive?: boolean;
}

export interface GstBreakdown {
  taxableAmount: number;
  gstRatePercent: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTaxAmount: number;
  grossAmount: number;
  isInterstate: boolean;
}

export function calculateGstBreakdown(input: GstInput): GstBreakdown {
  const {
    amount,
    gstRatePercent,
    sellerStateCode,
    customerStateCode,
    isTaxInclusive = true,
  } = input;

  if (amount < 0 || gstRatePercent < 0) {
    throw new Error('Amount and GST rate must be non-negative');
  }

  const isInterstate =
    sellerStateCode.trim().toUpperCase() !== customerStateCode.trim().toUpperCase();

  let taxableAmount: number;
  let totalTaxAmount: number;
  let grossAmount: number;

  if (isTaxInclusive) {
    grossAmount = roundCurrency(amount);
    taxableAmount = roundCurrency((grossAmount * 100) / (100 + gstRatePercent));
    totalTaxAmount = roundCurrency(grossAmount - taxableAmount);
  } else {
    taxableAmount = roundCurrency(amount);
    totalTaxAmount = roundCurrency((taxableAmount * gstRatePercent) / 100);
    grossAmount = roundCurrency(taxableAmount + totalTaxAmount);
  }

  if (isInterstate) {
    return {
      taxableAmount,
      gstRatePercent,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: totalTaxAmount,
      totalTaxAmount,
      grossAmount,
      isInterstate: true,
    };
  }

  const cgstAmount = roundCurrency(totalTaxAmount / 2);
  const sgstAmount = roundCurrency(totalTaxAmount - cgstAmount);

  return {
    taxableAmount,
    gstRatePercent,
    cgstAmount,
    sgstAmount,
    igstAmount: 0,
    totalTaxAmount,
    grossAmount,
    isInterstate: false,
  };
}
