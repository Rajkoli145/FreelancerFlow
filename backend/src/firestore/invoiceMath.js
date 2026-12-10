// Firestore has no schema hooks, so the invoice totals and status rules that
// used to live in the Mongoose pre-save hook are applied explicitly here.
const roundMoney = (value) => Math.round((Number(value) || 0) * 100) / 100;

const amountDueOf = (invoice) => roundMoney(
  Math.max(0, Number(invoice.totalAmount || 0) - Number(invoice.amountPaid || 0)),
);

const lineItemSubtotal = (items = []) => items.reduce((total, item) => {
  const quantity = Number(item.quantity ?? item.hours) || 0;
  const rate = Number(item.rate) || 0;
  const amount = item.amount === undefined || item.amount === null
    ? quantity * rate
    : Number(item.amount);
  return total + (Number.isFinite(amount) ? amount : 0);
}, 0);

const normalizeItems = (items = []) => items.map((item) => {
  const quantity = Number(item.quantity ?? item.hours) || 0;
  const rate = Number(item.rate) || 0;
  const amount = item.amount === undefined || item.amount === null
    ? quantity * rate
    : Number(item.amount);
  const normalized = {
    description: item.description || '',
    quantity,
    rate,
    amount: roundMoney(amount),
  };
  if (item.timeLogId) normalized.timeLogId = item.timeLogId;
  return normalized;
});

const calculateLateFee = (invoice, now = new Date()) => {
  const dueDate = new Date(invoice.dueDate);
  if (Number.isNaN(dueDate.getTime()) || dueDate >= now || invoice.status === 'paid') return 0;
  const daysOverdue = Math.floor((now - dueDate) / (1000 * 60 * 60 * 24));
  const rate = Number(invoice.lateFeeRate) || 0;
  if (daysOverdue <= 0 || rate === 0) return 0;
  const baseAmount = Number(invoice.subtotal || 0) + Number(invoice.taxAmount || 0)
    - Number(invoice.discountAmount || 0);
  const fee = invoice.lateFeeType === 'fixed' ? rate * daysOverdue
    : (baseAmount * rate / 100) * daysOverdue;
  return roundMoney(fee);
};

const statusFor = (invoice) => {
  const total = Number(invoice.totalAmount || 0);
  const paid = Number(invoice.amountPaid || 0);
  if (paid > 0 && paid >= total) return 'paid';
  if (paid > 0 && paid < total) return 'partial';
  if (paid === 0) {
    if (invoice.status === 'paid' || invoice.status === 'partial') return 'draft';
    if (invoice.status !== 'draft' && invoice.dueDate && new Date(invoice.dueDate) < new Date()) {
      return 'overdue';
    }
  }
  return invoice.status || 'draft';
};

// Returns the stored financial fields for an invoice, honouring the fields a
// caller was allowed to change. Ownership and identity are never recomputed.
const financialsFor = (invoice, now = new Date()) => {
  const subtotal = roundMoney(invoice.subtotal);
  const taxRate = Number(invoice.taxRate) || 0;
  const taxAmount = roundMoney((subtotal * taxRate) / 100);
  const discountAmount = roundMoney(invoice.discountAmount);
  const lateFeeAmount = calculateLateFee({ ...invoice, subtotal, taxAmount, discountAmount }, now);
  const totalAmount = Math.max(0, roundMoney(subtotal + taxAmount - discountAmount + lateFeeAmount));
  const amountPaid = roundMoney(invoice.amountPaid);
  return {
    subtotal,
    taxRate,
    taxAmount,
    discountAmount,
    lateFeeAmount,
    totalAmount,
    amountPaid,
    status: statusFor({ ...invoice, subtotal, taxAmount, discountAmount, totalAmount, amountPaid }),
  };
};

const withDerivedFields = (invoice) => ({
  ...invoice,
  amountDue: amountDueOf(invoice),
});

module.exports = {
  roundMoney,
  amountDueOf,
  lineItemSubtotal,
  normalizeItems,
  calculateLateFee,
  statusFor,
  financialsFor,
  withDerivedFields,
};
