import { OtpPurpose, UserStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import type { SystemRoleCode } from '@/constants';
import {
  BusinessRuleError,
  ConflictError,
  ForbiddenError,
  RateLimitError,
  UnauthorizedError,
} from '@/lib/errors';
import { hashPassword, verifyPassword } from '@/lib/crypto/password';
import { AuditService } from '@/modules/audit/audit.service';
import { OtpService } from '@/modules/auth/otp.service';
import { SessionService, type RequestMeta } from '@/modules/auth/session.service';
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  SendOtpInput,
  VerifyOtpInput,
} from '@/schemas/auth';

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_LOGINS = 10;

function normalizeIdentifier(identifier: string): { isEmail: boolean; value: string } {
  const trimmed = identifier.trim();
  if (trimmed.includes('@')) {
    return { isEmail: true, value: trimmed.toLowerCase() };
  }
  const phone = trimmed.startsWith('+91') ? trimmed.slice(3) : trimmed;
  return { isEmail: false, value: phone };
}

export class AuthService {
  static async register(input: RegisterInput, meta?: RequestMeta) {
    const normalizedEmail = input.email ? input.email.toLowerCase() : null;

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ phone: input.phone }, ...(normalizedEmail ? [{ email: normalizedEmail }] : [])],
      },
      select: { id: true, phone: true, email: true },
    });

    if (existing) {
      if (existing.phone === input.phone) {
        throw new ConflictError(
          'An account with this mobile number already exists.',
          'PHONE_EXISTS'
        );
      }
      throw new ConflictError('An account with this email already exists.', 'EMAIL_EXISTS');
    }

    const passwordHash = await hashPassword(input.password);
    const customerRole = await prisma.role.findUnique({ where: { code: 'CUSTOMER' } });
    if (!customerRole) {
      throw new BusinessRuleError(
        'System roles are not initialized. Run database seed.',
        'RBAC_UNINITIALIZED'
      );
    }

    const user = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          phone: input.phone,
          email: normalizedEmail,
          passwordHash,
          status: UserStatus.PENDING_VERIFICATION,
          profile: {
            create: {
              fullName: input.fullName,
            },
          },
          userRoles: {
            create: {
              roleId: customerRole.id,
            },
          },
        },
        include: {
          profile: true,
        },
      });
      return createdUser;
    });

    const otpResult = await OtpService.issueOtp(user.phone, OtpPurpose.REGISTER, user.id);

    await AuditService.log({
      actorId: user.id,
      actorRole: 'CUSTOMER',
      action: 'AUTH_REGISTER',
      resourceType: 'user',
      resourceId: user.id,
      afterState: { phone: user.phone, email: user.email },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return {
      user: {
        id: user.id,
        phone: user.phone,
        email: user.email,
        fullName: user.profile?.fullName ?? input.fullName,
        isPhoneVerified: user.isPhoneVerified,
        status: user.status,
      },
      otpExpiresAt: otpResult.expiresAt.toISOString(),
      ...(otpResult.devOtpPreview ? { devOtpPreview: otpResult.devOtpPreview } : {}),
    };
  }

  static async login(input: LoginInput, meta?: RequestMeta) {
    const { isEmail, value } = normalizeIdentifier(input.identifier);
    const windowStart = new Date(Date.now() - LOGIN_WINDOW_MS);

    const recentFailures = await prisma.loginAttempt.count({
      where: {
        identifier: value,
        success: false,
        createdAt: { gte: windowStart },
      },
    });

    if (recentFailures >= MAX_FAILED_LOGINS) {
      throw new RateLimitError('Too many failed login attempts. Try again in 15 minutes.');
    }

    const user = await prisma.user.findUnique({
      where: isEmail ? { email: value } : { phone: value },
      include: {
        profile: true,
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: { include: { permission: true } },
              },
            },
          },
        },
      },
    });

    const passwordValid = user ? await verifyPassword(input.password, user.passwordHash) : false;

    if (!user || !passwordValid) {
      await prisma.loginAttempt.create({
        data: {
          identifier: value,
          ipAddress: meta?.ipAddress ?? null,
          success: false,
          failureReason: !user ? 'USER_NOT_FOUND' : 'INVALID_PASSWORD',
        },
      });
      throw new UnauthorizedError('Invalid credentials provided.', 'INVALID_CREDENTIALS');
    }

    if (user.status === UserStatus.SUSPENDED) {
      await prisma.loginAttempt.create({
        data: {
          identifier: value,
          ipAddress: meta?.ipAddress ?? null,
          success: false,
          failureReason: 'ACCOUNT_SUSPENDED',
        },
      });
      throw new ForbiddenError(
        'Your account has been suspended. Contact customer support.',
        'ACCOUNT_SUSPENDED'
      );
    }

    const roles = user.userRoles.map((ur) => ur.role.code as SystemRoleCode);
    if (input.portalRoles && input.portalRoles.length > 0) {
      const matched = input.portalRoles.find((r) => roles.includes(r));
      if (!matched) {
        throw new ForbiddenError(
          `This account does not have access to this portal.`,
          'PORTAL_ROLE_MISMATCH'
        );
      }
    }

    const preferredRole = input.portalRoles?.find((r) => roles.includes(r));
    const activeRole: SystemRoleCode = preferredRole ?? roles[0] ?? 'CUSTOMER';

    const { rawToken, expiresAt } = await SessionService.createSession(user.id, activeRole, meta);
    await SessionService.setSessionCookie(rawToken, expiresAt);

    await prisma.loginAttempt.create({
      data: {
        identifier: value,
        ipAddress: meta?.ipAddress ?? null,
        success: true,
      },
    });

    const permissions = Array.from(
      new Set(
        user.userRoles.flatMap((ur) => ur.role.rolePermissions.map((rp) => rp.permission.code))
      )
    );

    return {
      user: {
        id: user.id,
        phone: user.phone,
        email: user.email,
        fullName: user.profile?.fullName ?? 'QUICKORA User',
        isPhoneVerified: user.isPhoneVerified,
        status: user.status,
        roles,
        activeRole,
        permissions,
      },
      sessionExpiresAt: expiresAt.toISOString(),
    };
  }

  static async sendOtp(input: SendOtpInput) {
    const user = await prisma.user.findUnique({
      where: { phone: input.phone },
      select: { id: true, status: true },
    });

    if (input.purpose === 'LOGIN' && !user) {
      throw new BusinessRuleError(
        'No account registered with this mobile number.',
        'USER_NOT_FOUND'
      );
    }

    if (user?.status === UserStatus.SUSPENDED) {
      throw new ForbiddenError('Suspended account cannot request OTP.', 'ACCOUNT_SUSPENDED');
    }

    const result = await OtpService.issueOtp(
      input.phone,
      input.purpose as OtpPurpose,
      user?.id ?? null
    );

    return {
      sent: true,
      phone: input.phone,
      purpose: input.purpose,
      expiresAt: result.expiresAt.toISOString(),
      ...(result.devOtpPreview ? { devOtpPreview: result.devOtpPreview } : {}),
    };
  }

  static async verifyOtp(input: VerifyOtpInput, meta?: RequestMeta) {
    await OtpService.verifyOtp(input.phone, input.purpose as OtpPurpose, input.otp);

    const user = await prisma.user.findUnique({
      where: { phone: input.phone },
      include: {
        profile: true,
        userRoles: { include: { role: true } },
      },
    });

    if (!user) {
      throw new BusinessRuleError('Associated user account not found.', 'USER_NOT_FOUND');
    }

    if (input.purpose === 'REGISTER' || !user.isPhoneVerified) {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          isPhoneVerified: true,
          status: user.status === UserStatus.PENDING_VERIFICATION ? UserStatus.ACTIVE : user.status,
        },
      });
    }

    const roles = user.userRoles.map((ur) => ur.role.code as SystemRoleCode);
    const activeRole = roles[0] ?? 'CUSTOMER';

    if (input.purpose === 'REGISTER' || input.purpose === 'LOGIN') {
      const { rawToken, expiresAt } = await SessionService.createSession(user.id, activeRole, meta);
      await SessionService.setSessionCookie(rawToken, expiresAt);
    }

    return {
      verified: true,
      phone: user.phone,
      isPhoneVerified: true,
      activeRole,
    };
  }

  static async forgotPassword(input: ForgotPasswordInput): Promise<{
    sent: boolean;
    message: string;
    expiresAt?: string;
    devOtpPreview?: string;
  }> {
    const user = await prisma.user.findUnique({
      where: { phone: input.phone },
      select: { id: true, status: true },
    });

    if (!user || user.status === UserStatus.SUSPENDED) {
      return {
        sent: true,
        message: 'If an active account exists for this mobile number, an OTP has been sent.',
      };
    }

    const result = await OtpService.issueOtp(input.phone, OtpPurpose.RESET_PASSWORD, user.id);
    return {
      sent: true,
      message: 'If an active account exists for this mobile number, an OTP has been sent.',
      expiresAt: result.expiresAt.toISOString(),
      ...(result.devOtpPreview ? { devOtpPreview: result.devOtpPreview } : {}),
    };
  }

  static async resetPassword(input: ResetPasswordInput, meta?: RequestMeta) {
    await OtpService.verifyOtp(input.phone, OtpPurpose.RESET_PASSWORD, input.otp);

    const user = await prisma.user.findUnique({
      where: { phone: input.phone },
      select: { id: true },
    });

    if (!user) {
      throw new BusinessRuleError('Account not found.', 'USER_NOT_FOUND');
    }

    const newPasswordHash = await hashPassword(input.newPassword);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash: newPasswordHash, isPhoneVerified: true, status: UserStatus.ACTIVE },
      });
      await tx.session.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    await SessionService.clearSessionCookie();

    await AuditService.log({
      actorId: user.id,
      action: 'AUTH_PASSWORD_RESET',
      resourceType: 'user',
      resourceId: user.id,
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return { reset: true };
  }
}
