import { z } from 'zod';

const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    APP_URL: z.string().url().default('http://localhost:3000'),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    SESSION_SECRET: z
      .string()
      .min(32, 'SESSION_SECRET must be at least 32 characters')
      .default('dev-session-secret-change-in-production-min-32-chars'),
    ENCRYPTION_KEY: z
      .string()
      .min(32, 'ENCRYPTION_KEY must be at least 32 characters')
      .default('dev-encryption-key-change-in-production-32bytes'),
    OTP_PEPPER: z
      .string()
      .min(16, 'OTP_PEPPER must be at least 16 characters')
      .default('dev-otp-pepper-change-in-production-secret'),
    OTP_DEV_ECHO: z
      .enum(['true', 'false'])
      .default('true')
      .transform((val) => val === 'true'),

    RAZORPAY_KEY_ID: z.string().optional().default(''),
    RAZORPAY_KEY_SECRET: z.string().optional().default(''),
    RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(''),

    STORAGE_PROVIDER: z.enum(['local', 'cloudinary', 's3']).default('local'),
    CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
    CLOUDINARY_API_KEY: z.string().optional().default(''),
    CLOUDINARY_API_SECRET: z.string().optional().default(''),
    AWS_REGION: z.string().optional().default('ap-south-1'),
    AWS_S3_BUCKET: z.string().optional().default(''),
    AWS_ACCESS_KEY_ID: z.string().optional().default(''),
    AWS_SECRET_ACCESS_KEY: z.string().optional().default(''),

    GOOGLE_MAPS_SERVER_KEY: z.string().optional().default(''),

    SMS_PROVIDER: z.enum(['console', 'msg91', 'twilio']).default('console'),
    SMS_API_KEY: z.string().optional().default(''),
    SMS_SENDER_ID: z.string().optional().default('QCKORA'),

    EMAIL_PROVIDER: z.enum(['console', 'smtp', 'resend']).default('console'),
    EMAIL_FROM: z.string().default('QUICKORA <no-reply@quickora.local>'),
    SMTP_HOST: z.string().optional().default(''),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_USER: z.string().optional().default(''),
    SMTP_PASS: z.string().optional().default(''),
    RESEND_API_KEY: z.string().optional().default(''),

    REALTIME_SECRET: z.string().min(16).default('dev-realtime-secret-change-in-production'),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      if (data.SESSION_SECRET.startsWith('dev-')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['SESSION_SECRET'],
          message: 'Production SESSION_SECRET must not use dev fallback',
        });
      }
      if (data.ENCRYPTION_KEY.startsWith('dev-')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['ENCRYPTION_KEY'],
          message: 'Production ENCRYPTION_KEY must not use dev fallback',
        });
      }
      if (data.OTP_DEV_ECHO) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['OTP_DEV_ECHO'],
          message: 'OTP_DEV_ECHO must be false in production',
        });
      }
    }
  });

const clientEnvSchema = z.object({
  NEXT_PUBLIC_APP_NAME: z.string().default('QUICKORA'),
  NEXT_PUBLIC_RAZORPAY_KEY_ID: z.string().optional().default(''),
  NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: z.string().optional().default(''),
  NEXT_PUBLIC_REALTIME_URL: z.string().optional().default(''),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type ClientEnv = z.infer<typeof clientEnvSchema>;

let cachedServerEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (typeof window !== 'undefined') {
    throw new Error('getServerEnv() must never be invoked on the client');
  }
  if (cachedServerEnv) return cachedServerEnv;

  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  const parsed = serverEnvSchema.safeParse({
    ...process.env,
    APP_URL: process.env.APP_URL || (vercelHost ? `https://${vercelHost}` : undefined),
    OTP_DEV_ECHO:
      process.env.OTP_DEV_ECHO ?? (process.env.NODE_ENV === 'production' ? 'false' : 'true'),
  });
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  cachedServerEnv = parsed.data;
  return cachedServerEnv;
}

export function getClientEnv(): ClientEnv {
  return clientEnvSchema.parse({
    NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
    NEXT_PUBLIC_RAZORPAY_KEY_ID: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,
    NEXT_PUBLIC_REALTIME_URL: process.env.NEXT_PUBLIC_REALTIME_URL,
  });
}

export function getIntegrationStatus() {
  const env = getServerEnv();
  return {
    razorpayConfigured: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET),
    razorpayWebhookConfigured: Boolean(env.RAZORPAY_WEBHOOK_SECRET),
    razorpayMode: env.RAZORPAY_KEY_ID.startsWith('rzp_live_') ? 'live' : 'sandbox',
    storageProvider: env.STORAGE_PROVIDER,
    mapsConfigured: Boolean(env.GOOGLE_MAPS_SERVER_KEY),
    smsProvider: env.SMS_PROVIDER,
    emailProvider: env.EMAIL_PROVIDER,
  } as const;
}
