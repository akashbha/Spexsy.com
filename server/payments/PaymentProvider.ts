import crypto from 'node:crypto';

export interface ProviderOrderResult {
  providerOrderId: string;
  amountPaise: number;
  currency: 'INR';
  mode: 'razorpay_test' | 'dev_adapter';
  keyId?: string;
}

export interface PaymentProvider {
  createOrder(input: {
    orderReference: string;
    amountPaise: number;
    currency?: 'INR';
  }): Promise<ProviderOrderResult>;
  verifySignature(input: {
    providerOrderId: string;
    providerPaymentId: string;
    signature: string;
  }): boolean;
  verifyWebhookSignature(rawBody: string, signature: string): boolean;
}

export class RazorpayPaymentProvider implements PaymentProvider {
  private readonly keyId = process.env.RAZORPAY_KEY_ID || '';
  private readonly keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  private readonly webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';

  get isConfigured(): boolean {
    return Boolean(this.keyId && this.keySecret);
  }

  async createOrder(input: {
    orderReference: string;
    amountPaise: number;
    currency?: 'INR';
  }): Promise<ProviderOrderResult> {
    if (!this.isConfigured) {
      return {
        providerOrderId: `order_dev_${crypto.randomUUID().slice(0, 12)}`,
        amountPaise: input.amountPaise,
        currency: 'INR',
        mode: 'dev_adapter',
      };
    }

    const auth = Buffer.from(`${this.keyId}:${this.keySecret}`).toString('base64');
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: input.amountPaise,
        currency: input.currency ?? 'INR',
        receipt: input.orderReference,
      }),
    });

    if (!res.ok) {
      throw new Error(`Razorpay order creation failed with status ${res.status}`);
    }
    const data = (await res.json()) as { id: string; amount: number };
    return {
      providerOrderId: data.id,
      amountPaise: data.amount,
      currency: 'INR',
      mode: 'razorpay_test',
      keyId: this.keyId,
    };
  }

  verifySignature(input: {
    providerOrderId: string;
    providerPaymentId: string;
    signature: string;
  }): boolean {
    if (!this.keySecret) {
      // Dev adapter only accepts explicit dev_sig_ prefix in non-configured dev mode
      return input.signature.startsWith('dev_sig_');
    }
    const expected = crypto
      .createHmac('sha256', this.keySecret)
      .update(`${input.providerOrderId}|${input.providerPaymentId}`)
      .digest('hex');
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(input.signature));
  }

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    if (!this.webhookSecret) return false;
    const expected = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(rawBody)
      .digest('hex');
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  }
}

export const paymentProvider = new RazorpayPaymentProvider();
