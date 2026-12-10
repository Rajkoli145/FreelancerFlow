const express = require('express');
const router = express.Router();
const logger = require('../utils/logger');
const { getFirestore } = require('../config/firestore');
const { applyPayment } = require('../firestore/paymentController');

// Stripe signs the exact request bytes, so this route is mounted before the
// JSON body parser and receives a raw Buffer.
router.post('/', express.raw({ type: 'application/json' }), async (req, res) => {
  const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
  const signature = req.headers['stripe-signature'];

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  } catch (error) {
    logger.warn(`Stripe webhook signature verification failed: ${error.message}`);
    return res.status(400).send(`Webhook Error: ${error.message}`);
  }

  if (event.type !== 'payment_intent.succeeded') {
    return res.json({ received: true });
  }

  const paymentIntent = event.data.object;
  const invoiceId = paymentIntent.metadata?.invoiceId;
  if (!invoiceId) {
    logger.warn(`Stripe payment ${paymentIntent.id} has no invoiceId metadata`);
    return res.status(400).json({ error: 'Missing invoiceId metadata' });
  }

  try {
    const db = getFirestore();
    const invoiceSnapshot = await db.collection('invoices').doc(String(invoiceId)).get();
    if (!invoiceSnapshot.exists) {
      return res.status(404).json({ error: 'Invoice not found' });
    }
    const invoice = invoiceSnapshot.data();

    // Stripe retries webhooks; recording the same payment intent twice would
    // double count it, so an existing record short-circuits the event.
    const existing = await db.collection('payments')
      .where('stripePaymentIntentId', '==', paymentIntent.id)
      .limit(1)
      .get();
    if (!existing.empty) {
      return res.json({ received: true, duplicate: true });
    }

    const { payment, invoice: updated } = await applyPayment({
      userId: invoice.userId,
      invoiceId: invoiceSnapshot.id,
      amount: paymentIntent.amount / 100,
      paymentDate: new Date(),
      paymentMethod: 'credit_card',
      referenceNumber: paymentIntent.id,
      notes: 'Payment via Stripe',
      stripePaymentIntentId: paymentIntent.id,
    });

    logger.info(`Stripe payment recorded for invoice ${invoiceId}`, {
      paymentId: payment._id,
      status: updated.status,
    });
    return res.json({ received: true });
  } catch (error) {
    logger.error(`Stripe webhook payment failed: ${error.message}`);
    return res.status(500).json({ error: error.message });
  }
});

module.exports = router;
