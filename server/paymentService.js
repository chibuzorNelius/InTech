import crypto from 'node:crypto';

export function generateBookingReference() {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `INT-${datePart}-${randomPart}`;
}

export function validateAndComputeTotals({ unitPrice, quantity, currency = 'NGN' }) {
  const parsedQty = Number(quantity);
  if (!Number.isInteger(parsedQty) || parsedQty < 1 || parsedQty > 10) {
    throw new Error('Ticket quantity must be a whole number between 1 and 10.');
  }

  const numericUnitPrice = Number(unitPrice);
  if (!Number.isFinite(numericUnitPrice) || numericUnitPrice < 0) {
    throw new Error('Invalid ticket price configuration.');
  }

  const totalAmount = Math.round(numericUnitPrice * parsedQty * 100) / 100;

  return {
    quantity: parsedQty,
    unitPrice: numericUnitPrice,
    totalAmount,
    currency: String(currency || 'NGN').toUpperCase(),
  };
}

/**
 * Isolated payment-service abstraction.
 * In this version, payments are explicitly simulated ('demo_paid') without collecting real card data.
 * Replace internals with a real gateway adapter (e.g., Paystack / Stripe) when ready for live billing.
 */
export async function processDemoPayment({ userId, eventId, amount, currency }) {
  if (!userId || !eventId) {
    throw new Error('Missing user or event identifier for simulated booking.');
  }
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('Invalid simulated payment amount.');
  }

  return {
    success: true,
    isSimulated: true,
    paymentStatus: 'demo_paid',
    provider: 'intech_demo_gateway',
    transactionNote: 'Simulated booking completed in test mode. No real money was charged.',
    currency,
    amount,
  };
}
