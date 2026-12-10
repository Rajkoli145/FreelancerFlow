const { catchAsync } = require('../middleware/errorMiddleware');
const { NotFoundError, ValidationError } = require('../utils/errors');
const { getFirestore } = require('../config/firestore');
const { documentId, fromSnapshot, getOwned, listOwned } = require('./store');
const { createNotification } = require('./notificationController');
const { financialsFor, withDerivedFields } = require('./invoiceMath');

const paymentMethods = new Set([
  'bank_transfer', 'upi', 'cash', 'credit_card', 'debit_card', 'cheque', 'other',
]);

const withInvoice = (payment, invoices, clients = []) => {
  const invoice = invoices.find((row) => row._id === payment.invoiceId);
  if (!invoice) return payment;
  return {
    ...payment,
    invoiceId: {
      ...withDerivedFields(invoice),
      clientId: clients.find((client) => client._id === invoice.clientId) || invoice.clientId,
    },
  };
};

// Creates the payment and adds it to the invoice atomically so a concurrent
// payment can never push amountPaid past the invoice total.
const applyPayment = async ({ userId, invoiceId, amount, paymentDate, paymentMethod,
  referenceNumber, notes, stripePaymentIntentId }) => {
  const value = Number(amount);
  if (!invoiceId || !Number.isFinite(value)) {
    throw new ValidationError('Invoice ID and amount are required');
  }
  if (value <= 0) throw new ValidationError('Payment amount must be greater than 0');
  if (paymentMethod && !paymentMethods.has(paymentMethod)) {
    throw new ValidationError('Invalid payment method');
  }

  const db = getFirestore();
  const invoiceRef = db.collection('invoices').doc(String(invoiceId));
  const paymentRef = db.collection('payments').doc(documentId());
  const now = new Date();
  const paymentDateValue = paymentDate ? new Date(paymentDate) : now;

  return db.runTransaction(async (transaction) => {
    const invoice = fromSnapshot(await transaction.get(invoiceRef));
    if (!invoice || invoice.userId !== userId) throw new NotFoundError('Invoice not found');

    const amountDue = Math.max(0, Number(invoice.totalAmount || 0) - Number(invoice.amountPaid || 0));
    if (value > amountDue) {
      throw new ValidationError(`Payment amount (${value}) exceeds amount due (${amountDue})`);
    }

    const financials = financialsFor({
      ...invoice,
      amountPaid: Number(invoice.amountPaid || 0) + value,
    }, now);
    const invoiceChanges = {
      amountPaid: financials.amountPaid,
      status: financials.status,
      updatedAt: now,
    };
    transaction.update(invoiceRef, invoiceChanges);

    const payment = {
      userId,
      invoiceId: invoice._id,
      amount: value,
      paymentDate: paymentDateValue,
      paymentMethod: paymentMethod || 'other',
      referenceNumber: referenceNumber || null,
      notes: notes || null,
      createdAt: now,
      updatedAt: now,
    };
    if (stripePaymentIntentId) payment.stripePaymentIntentId = stripePaymentIntentId;
    transaction.set(paymentRef, payment);

    return {
      payment: { ...payment, _id: paymentRef.id, id: paymentRef.id },
      invoice: { ...invoice, ...invoiceChanges },
    };
  });
};

exports.createPayment = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const { invoiceId, amount, paymentDate, paymentMethod, referenceNumber, notes } = req.body;

  const { payment, invoice } = await applyPayment({
    userId, invoiceId, amount, paymentDate, paymentMethod, referenceNumber, notes,
  });

  try {
    const paid = invoice.status === 'paid';
    await createNotification(
      userId,
      paid ? 'invoice_paid' : 'payment_received',
      paid ? `Invoice ${invoice.invoiceNumber} marked as paid` : `Payment of ${payment.amount} received`,
      paid ? `Full payment received for invoice ${invoice.invoiceNumber}`
        : `Partial payment of ${payment.amount} received for invoice ${invoice.invoiceNumber}`,
      'Invoice',
      invoice._id,
    );
  } catch (error) {
    // A failed notification must not undo a recorded payment.
  }

  const [invoices, clients] = await Promise.all([
    listOwned('invoices', userId), listOwned('clients', userId),
  ]);
  res.status(201).json({
    success: true,
    data: withInvoice(payment, invoices, clients),
    invoice: {
      _id: invoice._id,
      invoiceNumber: invoice.invoiceNumber,
      totalAmount: invoice.totalAmount,
      amountPaid: invoice.amountPaid,
      amountDue: Math.max(0, invoice.totalAmount - invoice.amountPaid),
      status: invoice.status,
    },
  });
});

exports.getPayments = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const [payments, invoices, clients] = await Promise.all([
    listOwned('payments', userId),
    listOwned('invoices', userId),
    listOwned('clients', userId),
  ]);
  const { startDate, endDate, invoiceId, paymentMethod } = req.query;
  const filtered = payments.filter((payment) => (
    (!invoiceId || payment.invoiceId === invoiceId)
    && (!paymentMethod || payment.paymentMethod === paymentMethod)
    && (!startDate || new Date(payment.paymentDate) >= new Date(startDate))
    && (!endDate || new Date(payment.paymentDate) <= new Date(`${endDate}`.length === 10
      ? `${endDate}T23:59:59.999Z` : endDate))
  )).sort((a, b) => new Date(b.paymentDate) - new Date(a.paymentDate));

  res.json({ success: true, data: filtered.map((payment) => withInvoice(payment, invoices, clients)) });
});

exports.getPaymentById = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const payment = await getOwned('payments', req.params.id, userId);
  if (!payment) throw new NotFoundError('Payment not found');
  const [invoices, clients] = await Promise.all([
    listOwned('invoices', userId), listOwned('clients', userId),
  ]);
  res.json({ success: true, data: withInvoice(payment, invoices, clients) });
});

exports.deletePayment = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const db = getFirestore();
  const paymentRef = db.collection('payments').doc(req.params.id);

  const invoice = await db.runTransaction(async (transaction) => {
    const payment = fromSnapshot(await transaction.get(paymentRef));
    if (!payment || payment.userId !== userId) throw new NotFoundError('Payment not found');

    const invoiceRef = db.collection('invoices').doc(payment.invoiceId);
    const current = fromSnapshot(await transaction.get(invoiceRef));
    transaction.delete(paymentRef);
    if (!current) return null;

    const financials = financialsFor({
      ...current,
      amountPaid: Math.max(0, Number(current.amountPaid || 0) - Number(payment.amount || 0)),
    });
    const changes = {
      amountPaid: financials.amountPaid,
      status: financials.status,
      updatedAt: new Date(),
    };
    transaction.update(invoiceRef, changes);
    return { ...current, ...changes };
  });

  res.json({
    success: true,
    message: 'Payment deleted and invoice updated',
    invoice: invoice ? {
      _id: invoice._id,
      amountPaid: invoice.amountPaid,
      amountDue: Math.max(0, invoice.totalAmount - invoice.amountPaid),
      status: invoice.status,
    } : null,
  });
});

exports.getInvoicePayments = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const invoice = await getOwned('invoices', req.params.invoiceId, userId);
  if (!invoice) throw new NotFoundError('Invoice not found');
  const payments = (await listOwned('payments', userId))
    .filter((payment) => payment.invoiceId === invoice._id)
    .sort((a, b) => new Date(b.paymentDate) - new Date(a.paymentDate));

  res.json({
    success: true,
    data: payments,
    summary: {
      totalPaid: invoice.amountPaid,
      amountDue: Math.max(0, invoice.totalAmount - invoice.amountPaid),
      paymentCount: payments.length,
    },
  });
});

exports.applyPayment = applyPayment;
