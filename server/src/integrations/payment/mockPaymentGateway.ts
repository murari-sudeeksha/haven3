import crypto from 'crypto';
import type {
  CreateFeaturedPaymentRequest,
  FeaturedPlan,
  PaymentCheckoutResult,
  PaymentGatewayAdapter
} from './paymentGateway.interface';

const PLAN_PRICING_INR: Record<FeaturedPlan, { amount: number; durationDays: number }> = {
  STANDARD_7D: { amount: 499, durationDays: 7 },
  PREMIUM_30D: { amount: 1499, durationDays: 30 },
  SPOTLIGHT_90D: { amount: 3499, durationDays: 90 }
};

/**
 * Mock payment gateway for featured/premium listings.
 * Requires no external API keys and does not alter or invent database columns.
 */
export class MockPaymentGateway implements PaymentGatewayAdapter {
  async createFeaturedListingPayment(
    request: CreateFeaturedPaymentRequest
  ): Promise<PaymentCheckoutResult> {
    const planMeta = PLAN_PRICING_INR[request.plan];
    const paymentId = crypto.randomUUID();

    return {
      paymentId,
      propertyId: request.propertyId,
      plan: request.plan,
      amount: planMeta.amount,
      currency: 'INR',
      status: 'SUCCEEDED',
      provider: 'mock',
      providerReference: `mock_pay_${paymentId.replace(/-/g, '').slice(0, 16)}`,
      durationDays: planMeta.durationDays,
      createdAt: new Date().toISOString(),
      isMock: true,
      schemaNotice:
        'Mock checkout only: the existing schema has no featured_payments or is_featured column. Payment state is not persisted in PostgreSQL.'
    };
  }
}

export const paymentGatewayAdapter: PaymentGatewayAdapter = new MockPaymentGateway();
