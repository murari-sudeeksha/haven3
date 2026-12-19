export type FeaturedPlan = 'STANDARD_7D' | 'PREMIUM_30D' | 'SPOTLIGHT_90D';

export interface CreateFeaturedPaymentRequest {
  propertyId: string;
  sellerId: string;
  plan: FeaturedPlan;
}

export interface PaymentCheckoutResult {
  paymentId: string;
  propertyId: string;
  plan: FeaturedPlan;
  amount: number;
  currency: 'INR';
  status: 'SUCCEEDED' | 'PENDING' | 'FAILED';
  provider: string;
  providerReference: string;
  durationDays: number;
  createdAt: string;
  isMock: boolean;
  schemaNotice: string;
}

/**
 * Provider-independent payment gateway interface compatible with future
 * Razorpay or Stripe integrations.
 */
export interface PaymentGatewayAdapter {
  createFeaturedListingPayment(
    request: CreateFeaturedPaymentRequest
  ): Promise<PaymentCheckoutResult>;
}
