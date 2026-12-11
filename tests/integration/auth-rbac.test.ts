// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/lib/prisma';
import { AuthService } from '@/modules/auth/auth.service';
import { SessionService } from '@/modules/auth/session.service';

const cookieStore = new Map<string, string>();

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieStore.get(name);
      return value ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      cookieStore.set(name, value);
    },
    delete: (name: string) => {
      cookieStore.delete(name);
    },
  }),
  headers: async () => new Headers(),
}));

const testPhone = '9811112233';
const testEmail = 'test.auth.user@quickora.in';

describe('Auth & RBAC Database Integration', () => {
  beforeAll(async () => {
    await prisma.user.deleteMany({ where: { phone: testPhone } });
    await prisma.otpVerification.deleteMany({ where: { phone: testPhone } });
    await prisma.loginAttempt.deleteMany({ where: { identifier: testPhone } });
    await prisma.loginAttempt.deleteMany({ where: { identifier: testEmail } });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { phone: testPhone } });
    await prisma.otpVerification.deleteMany({ where: { phone: testPhone } });
    await prisma.$disconnect();
  });

  it('registers customer, verifies OTP, creates DB session, enforces portal roles, and revokes on password reset', async () => {
    const reg = await AuthService.register({
      fullName: 'Test Integration User',
      phone: testPhone,
      email: testEmail,
      password: 'Password@123',
    });

    expect(reg.user.phone).toBe(testPhone);
    expect(reg.user.isPhoneVerified).toBe(false);
    expect(reg.devOtpPreview).toMatch(/^\d{6}$/);

    // Duplicate phone rejected
    await expect(
      AuthService.register({
        fullName: 'Dup User',
        phone: testPhone,
        password: 'Password@123',
      })
    ).rejects.toThrow(/already exists/i);

    // Invalid OTP rejected
    await expect(
      AuthService.verifyOtp({
        phone: testPhone,
        purpose: 'REGISTER',
        otp: '000000',
      })
    ).rejects.toThrow(/Invalid OTP/i);

    // Valid OTP activates user & issues session cookie
    const verified = await AuthService.verifyOtp({
      phone: testPhone,
      purpose: 'REGISTER',
      otp: reg.devOtpPreview!,
    });
    expect(verified.verified).toBe(true);

    const sessionUser = await SessionService.getCurrentUser();
    expect(sessionUser).not.toBeNull();
    expect(sessionUser?.roles).toContain('CUSTOMER');
    expect(sessionUser?.permissions).toContain('order.create');
    expect(sessionUser?.permissions).not.toContain('role.manage');

    // Customer blocked from Seller/Admin portals
    await expect(
      AuthService.login({
        identifier: testPhone,
        password: 'Password@123',
        portalRoles: ['SELLER'],
      })
    ).rejects.toThrow(/does not have access/i);

    // Customer login succeeds
    const loginRes = await AuthService.login({
      identifier: testEmail,
      password: 'Password@123',
      portalRoles: ['CUSTOMER'],
    });
    expect(loginRes.user.activeRole).toBe('CUSTOMER');
    expect(cookieStore.get('quickora_session')).toBeTruthy();

    // Wait-bypass: create a direct RESET_PASSWORD OTP in test or verify forgotPassword handles cooldown cleanly
    const forgot = await AuthService.forgotPassword({ phone: testPhone });
    expect(forgot.devOtpPreview).toMatch(/^\d{6}$/);

    const rawTokenBeforeReset = cookieStore.get('quickora_session')!;

    await AuthService.resetPassword({
      phone: testPhone,
      otp: forgot.devOtpPreview!,
      newPassword: 'NewPassword@456',
    });

    // Previous session token must be revoked in DB
    const staleSession = await SessionService.getSessionByRawToken(rawTokenBeforeReset);
    expect(staleSession).toBeNull();

    // Old password rejected, new password works
    await expect(
      AuthService.login({
        identifier: testPhone,
        password: 'Password@123',
      })
    ).rejects.toThrow(/Invalid credentials/i);

    const newLogin = await AuthService.login({
      identifier: testPhone,
      password: 'NewPassword@456',
    });
    expect(newLogin.user.phone).toBe(testPhone);
  });

  it('grants seeded SUPER_ADMIN role.manage and keeps ADMIN without role.manage', async () => {
    const superAdmin = await AuthService.login({
      identifier: 'superadmin@quickora.in',
      password: 'Quickora@123',
      portalRoles: ['SUPER_ADMIN'],
    });
    expect(superAdmin.user.permissions).toContain('role.manage');

    const opsAdmin = await AuthService.login({
      identifier: 'admin@quickora.in',
      password: 'Quickora@123',
      portalRoles: ['ADMIN'],
    });
    expect(opsAdmin.user.permissions).toContain('seller.approve');
    expect(opsAdmin.user.permissions).not.toContain('role.manage');
  });
});
