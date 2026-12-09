const Invoice = require('../models/Invoice');

const generateInvoiceNumber = async (user) => {
  const year = new Date().getFullYear();
  const prefix = `INV-${year}-`;

  // Derive the next number from the highest existing number instead of a count:
  // counting reuses numbers after a deletion and collides with the unique index.
  const lastInvoice = await Invoice.findOne({
    userId: user._id,
    invoiceNumber: { $regex: `^${prefix}` },
  })
    .sort({ invoiceNumber: -1 })
    .select('invoiceNumber')
    .lean();

  const lastIndex = lastInvoice
    ? parseInt(lastInvoice.invoiceNumber.slice(prefix.length), 10)
    : 0;
  const nextIndex = Number.isNaN(lastIndex) ? 1 : lastIndex + 1;

  return `${prefix}${nextIndex.toString().padStart(4, '0')}`;
};

module.exports = generateInvoiceNumber;