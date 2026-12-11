export function roundCurrency(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function formatINR(amount: number, showDecimals = true): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(safeAmount);
}

export function toPaise(amountInInr: number): number {
  return Math.round(roundCurrency(amountInInr) * 100);
}

export function fromPaise(amountInPaise: number): number {
  return roundCurrency(amountInPaise / 100);
}

export function calculateDiscountPercent(mrp: number, sellingPrice: number): number {
  if (mrp <= 0 || sellingPrice >= mrp) return 0;
  return Math.round(((mrp - sellingPrice) / mrp) * 100);
}

export function formatIndianDateTime(dateInput: Date | string): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

export function maskPhone(phone: string): string {
  if (phone.length < 4) return '****';
  return `${'*'.repeat(Math.max(0, phone.length - 4))}${phone.slice(-4)}`;
}

export function maskBankAccount(accountNumber: string): string {
  const cleaned = accountNumber.trim();
  if (cleaned.length <= 4) return '****';
  return `${'X'.repeat(cleaned.length - 4)}${cleaned.slice(-4)}`;
}

export function maskPan(pan: string): string {
  const cleaned = pan.trim().toUpperCase();
  if (cleaned.length !== 10) return '**********';
  return `${cleaned.slice(0, 2)}******${cleaned.slice(-2)}`;
}
