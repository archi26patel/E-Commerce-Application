import crypto from 'crypto';
import Razorpay from 'razorpay';
import { getIntegrationStatus, getServerEnv } from '@/lib/env';
import { BusinessRuleError } from '@/lib/errors';

export interface GatewayOrderResult {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  mode: 'razorpay_sdk' | 'sandbox_awaiting_credentials';
}

export interface GatewayRefundResult {
  id: string;
  amount: number;
  status: string;
  mode: 'razorpay_sdk' | 'sandbox_awaiting_credentials';
}

function getSandboxOrderSecret(): string {
  const env = getServerEnv();
  return env.RAZORPAY_KEY_SECRET || env.SESSION_SECRET;
}

export class RazorpayAdapter {
  static isLiveSdkConfigured(): boolean {
    return getIntegrationStatus().razorpayConfigured;
  }

  private static getClient(): Razorpay | null {
    if (!this.isLiveSdkConfigured()) {
      return null;
    }
    const env = getServerEnv();
    return new Razorpay({
      key_id: env.RAZORPAY_KEY_ID,
      key_secret: env.RAZORPAY_KEY_SECRET,
    });
  }

  static async createGatewayOrder(params: {
    amountPaise: number;
    receipt: string;
    notes?: Record<string, string>;
  }): Promise<GatewayOrderResult> {
    const client = this.getClient();
    if (!client) {
      return {
        id: `order_sandbox_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
        amount: params.amountPaise,
        currency: 'INR',
        receipt: params.receipt,
        mode: 'sandbox_awaiting_credentials',
      };
    }

    const created = await client.orders.create({
      amount: params.amountPaise,
      currency: 'INR',
      receipt: params.receipt,
      notes: params.notes,
    });

    return {
      id: created.id,
      amount: Number(created.amount),
      currency: created.currency,
      receipt: created.receipt ?? params.receipt,
      mode: 'razorpay_sdk',
    };
  }

  static computePaymentSignature(orderId: string, paymentId: string, secretOverride?: string): string {
    const secret = secretOverride ?? getServerEnv().RAZORPAY_KEY_SECRET;
    if (!secret) {
      throw new BusinessRuleError(
        'RAZORPAY_KEY_SECRET is not configured for cryptographic payment signature verification'
      );
    }
    return crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  }

  static verifyPaymentSignature(params: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
    secretOverride?: string;
  }): boolean {
    const secret = params.secretOverride ?? getServerEnv().RAZORPAY_KEY_SECRET;
    if (!secret) {
      return false;
    }
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
      .digest('hex');

    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(params.razorpaySignature, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  static verifyWebhookSignature(
    rawBody: string,
    signatureHeader: string | null,
    secretOverride?: string
  ): boolean {
    if (!signatureHeader) return false;
    const secret = secretOverride ?? getServerEnv().RAZORPAY_WEBHOOK_SECRET;
    if (!secret) {
      return false;
    }
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(signatureHeader, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  static async createRefund(params: {
    paymentId: string;
    amountPaise: number;
    notes?: Record<string, string>;
  }): Promise<GatewayRefundResult> {
    const client = this.getClient();
    if (!client) {
      return {
        id: `rfnd_sandbox_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        amount: params.amountPaise,
        status: 'processed',
        mode: 'sandbox_awaiting_credentials',
      };
    }

    const res = await client.payments.refund(params.paymentId, {
      amount: params.amountPaise,
      notes: params.notes,
    });
    return {
      id: res.id,
      amount: Number(res.amount ?? params.amountPaise),
      status: res.status ?? 'processed',
      mode: 'razorpay_sdk',
    };
  }

  static getDiagnostics() {
    const env = getServerEnv();
    const configured = this.isLiveSdkConfigured();
    return {
      razorpayConfigured: configured,
      webhookSecretConfigured: Boolean(env.RAZORPAY_WEBHOOK_SECRET),
      keyIdPreview: configured ? `${env.RAZORPAY_KEY_ID.slice(0, 12)}...` : null,
      fallbackDevSecretAvailable: Boolean(getSandboxOrderSecret()) && env.NODE_ENV !== 'production',
    };
  }
}
