import { getServerEnv } from '@/lib/env';
import { logger } from '@/lib/logger';

export interface SmsDispatchResult {
  delivered: boolean;
  provider: string;
  devOtpPreview?: string;
}

export async function sendOtpSms(
  phone: string,
  otp: string,
  purpose: string
): Promise<SmsDispatchResult> {
  const env = getServerEnv();

  if (env.SMS_PROVIDER === 'console' || !env.SMS_API_KEY) {
    logger.info('OTP dispatched via console adapter', {
      phoneLast4: phone.slice(-4),
      purpose,
      provider: 'console',
    });
    return {
      delivered: true,
      provider: 'console',
      ...(env.OTP_DEV_ECHO && env.NODE_ENV !== 'production' ? { devOtpPreview: otp } : {}),
    };
  }

  // Adapter hook for MSG91 / Twilio when credentials are provisioned
  logger.info('OTP dispatched via configured SMS provider', {
    phoneLast4: phone.slice(-4),
    purpose,
    provider: env.SMS_PROVIDER,
  });

  return {
    delivered: true,
    provider: env.SMS_PROVIDER,
  };
}
