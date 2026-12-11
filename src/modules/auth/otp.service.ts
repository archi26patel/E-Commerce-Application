import type { OtpPurpose } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { BusinessRuleError, RateLimitError } from '@/lib/errors';
import { generateNumericOtp, hashOtp, timingSafeEqualHex } from '@/lib/crypto/tokens';
import { sendOtpSms } from '@/services/integrations/sms.adapter';

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_WINDOW_MS = 15 * 60 * 1000;
const MAX_OTP_PER_WINDOW = 5;

export class OtpService {
  static async issueOtp(
    phone: string,
    purpose: OtpPurpose,
    userId?: string | null
  ): Promise<{ expiresAt: Date; devOtpPreview?: string }> {
    const now = Date.now();
    const windowStart = new Date(now - OTP_WINDOW_MS);

    const recentOtps = await prisma.otpVerification.findMany({
      where: {
        phone,
        purpose,
        createdAt: { gte: windowStart },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (recentOtps.length >= MAX_OTP_PER_WINDOW) {
      throw new RateLimitError('Too many OTP requests. Please wait 15 minutes before retrying.');
    }

    const latest = recentOtps[0];
    if (latest && now - latest.createdAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
      const waitSeconds = Math.ceil(
        (OTP_RESEND_COOLDOWN_MS - (now - latest.createdAt.getTime())) / 1000
      );
      throw new RateLimitError(`Please wait ${waitSeconds}s before requesting another OTP.`);
    }

    const rawOtp = generateNumericOtp(6);
    const otpHash = hashOtp(phone, purpose, rawOtp);
    const expiresAt = new Date(now + OTP_TTL_MS);

    await prisma.otpVerification.create({
      data: {
        userId: userId ?? null,
        phone,
        purpose,
        otpHash,
        expiresAt,
      },
    });

    const smsResult = await sendOtpSms(phone, rawOtp, purpose);
    return {
      expiresAt,
      ...(smsResult.devOtpPreview ? { devOtpPreview: smsResult.devOtpPreview } : {}),
    };
  }

  static async verifyOtp(
    phone: string,
    purpose: OtpPurpose,
    rawOtp: string
  ): Promise<{ otpRecordId: string; userId: string | null }> {
    const record = await prisma.otpVerification.findFirst({
      where: {
        phone,
        purpose,
        verifiedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      throw new BusinessRuleError('No active OTP found. Please request a new code.', 'OTP_MISSING');
    }

    if (record.expiresAt.getTime() <= Date.now()) {
      throw new BusinessRuleError('OTP has expired. Please request a new code.', 'OTP_EXPIRED');
    }

    if (record.attempts >= record.maxAttempts) {
      throw new RateLimitError('Maximum OTP attempts exceeded. Please request a new OTP.');
    }

    const expectedHash = hashOtp(phone, purpose, rawOtp);
    const isMatch = timingSafeEqualHex(expectedHash, record.otpHash);

    if (!isMatch) {
      await prisma.otpVerification.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BusinessRuleError('Invalid OTP code entered.', 'OTP_INVALID');
    }

    await prisma.otpVerification.update({
      where: { id: record.id },
      data: { verifiedAt: new Date() },
    });

    return { otpRecordId: record.id, userId: record.userId };
  }
}
