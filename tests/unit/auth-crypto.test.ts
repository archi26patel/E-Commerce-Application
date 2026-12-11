// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '@/lib/crypto/password';
import {
  decryptSensitiveText,
  encryptSensitiveText,
  generateNumericOtp,
  generateOpaqueToken,
  hashOtp,
  hashTokenSha256,
  timingSafeEqualHex,
} from '@/lib/crypto/tokens';

describe('Password Hashing & Cryptography', () => {
  it('hashes and verifies passwords via bcrypt without plaintext leakage', async () => {
    const hash = await hashPassword('Quickora@2026');
    expect(hash).not.toBe('Quickora@2026');
    expect(hash.startsWith('$2')).toBe(true);
    expect(await verifyPassword('Quickora@2026', hash)).toBe(true);
    expect(await verifyPassword('WrongPass@2026', hash)).toBe(false);
  });

  it('encrypts and decrypts sensitive KYC/bank text via AES-256-GCM', () => {
    const secret = '12345678901234';
    const cipher = encryptSensitiveText(secret);
    expect(cipher).not.toContain(secret);
    expect(decryptSensitiveText(cipher)).toBe(secret);
  });

  it('hashes tokens and OTPs deterministically and compares constant-time', () => {
    const raw = generateOpaqueToken();
    const h1 = hashTokenSha256(raw);
    const h2 = hashTokenSha256(raw);
    expect(h1).toHaveLength(64);
    expect(timingSafeEqualHex(h1, h2)).toBe(true);

    const otp = generateNumericOtp(6);
    expect(otp).toMatch(/^\d{6}$/);
    const otpHash = hashOtp('9876543210', 'REGISTER', otp);
    expect(timingSafeEqualHex(otpHash, hashOtp('9876543210', 'REGISTER', otp))).toBe(true);
    expect(timingSafeEqualHex(otpHash, hashOtp('9876543210', 'REGISTER', '000000'))).toBe(false);
  });
});
