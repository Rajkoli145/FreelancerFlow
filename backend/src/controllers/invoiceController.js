const mongoose = require('mongoose');
const Invoice = require("../models/Invoice");
const TimeLog = require("../models/TimeLog");
const Client = require("../models/Client");
const Project = require("../models/Project");
const generateInvoicePDF = require("../utils/pdfGenerator");
const generateInvoiceNumber = require("../utils/invoiceNumberHelper");
const { createNotification } = require("./notificationController");

// Create Invoice
exports.createInvoice = async (req, res) => {
  try {
    const {
      clientId,
      projectId,
      items,
      issueDate,
      dueDate,
      taxRate,
      discountAmount,
      lateFeeRate,
      lateFeeType,
      notes
    } = req.body;

    // Validate client exists
    const client = await Client.findOne({ _id: clientId, userId: req.user._id });
    if (!client) {
      return res.status(404).json({
        success: false,
        error: "Client not found"
      });
    }

    // If projectId provided, verify it belongs to the client
    if (projectId) {
      const project = await Project.findOne({
        _id: projectId,
        userId: req.user._id
      });

      if (!project) {
        return res.status(404).json({
          success: false,
          error: "Project not found"
        });
      }

      if (project.clientId.toString() !== clientId.toString()) {
        return res.status(400).json({
          success: false,
          error: "Project does not belong to the selected client"
        });
      }
    }

    let invoiceItems = [];
    let subtotal = 0;

    // If items are provided in request body, use them directly
    if (items && Array.isArray(items) && items.length > 0) {
      invoiceItems = items.map(item => {
        const quantity = item.quantity || item.hours || 1;
        const rate = item.rate || 0;
        const amount = item.amount || (quantity * rate);

        subtotal += amount;

        return {
          description: item.description || '',
          quantity: quantity,
          rate: rate,
          amount: amount,
          timeLogId: item.timeLogId || undefined
        };
      });
    } else if (projectId) {
      // Generate items from unbilled time logs
      const unbilledLogs = await TimeLog.find({
        projectId,
        userId: req.user._id,
        billable: true,
        invoiced: false
      });

      if (unbilledLogs.length === 0) {
        return res.status(400).json({
          success: false,
          error: "No unbilled time logs found for this project"
        });
      }

      // Get project for hourly rate
      const project = await Project.findById(projectId);
      const rate = project.hourlyRate || 0;

      // Convert logs into invoice items
      invoiceItems = unbilledLogs.map(log => {
        const amount = log.hours * rate;
        subtotal += amount;

        return {
          description: log.description,
          quantity: log.hours,
          rate: rate,
          amount: amount,
          timeLogId: log._id
        };
      });

      // Mark time logs as invoiced (will be updated after invoice creation)
    } else {
      return res.status(400).json({
        success: false,
        error: "Either items or projectId with unbilled hours must be provided"
      });
    }

    // Calculate financial breakdown
    const calculatedTaxRate = taxRate || 0;
    const taxAmount = (subtotal * calculatedTaxRate) / 100;
    const calculatedDiscountAmount = discountAmount || 0;
    const totalAmount = subtotal + taxAmount - calculatedDiscountAmount;

    // Generate invoice number
    const invoiceNumber = await generateInvoiceNumber(req.user);

    // Create invoice
    const invoice = await Invoice.create({
      userId: req.user._id,
      clientId,
      projectId: projectId || undefined,
      items: invoiceItems,
      subtotal,
      taxRate: calculatedTaxRate,
      taxAmount,
      discountAmount: calculatedDiscountAmount,
      totalAmount,
      amountPaid: 0,
      currency: client.currency || 'INR',
      issueDate: issueDate || new Date(),
      dueDate: dueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days default
      lateFeeRate: lateFeeRate || 0,
      lateFeeType: lateFeeType === 'fixed' ? 'fixed' : 'percentage',
      invoiceNumber,
      notes,
      status: 'draft'
    });

    // Mark time logs as invoiced
    if (projectId && invoiceItems.length > 0) {
      const timeLogIds = invoiceItems
        .map(item => item.timeLogId)
        .filter(Boolean);

      if (timeLogIds.length > 0) {
        await TimeLog.updateMany(
          { _id: { $in: timeLogIds } },
          {
            $set: {
              invoiced: true,
              invoiceId: invoice._id
            }
          }
        );
      }
    }

    res.status(201).json({ success: true, data: invoice });

  } catch (err) {
    console.error('Error creating invoice:', err);
    res.status(500).json({ success: false, error: err.message });
  }
};


// Get all invoices
exports.getInvoices = async (req, res) => {
  try {
    const { clientId, projectId, status } = req.query;

    const filter = { userId: req.user._id };
    if (clientId) filter.clientId = clientId;
    if (projectId) filter.projectId = projectId;
    if (status) filter.status = String(status).toLowerCase();

    const invoices = await Invoice.find(filter)
      .populate('clientId', 'name email company')
      .populate('projectId', 'title')
      .sort({ createdAt: -1 });

    // Check for overdue invoices and create notifications
    const now = new Date();
    for (const invoice of invoices) {
      if (invoice.status !== 'paid' && new Date(invoice.dueDate) < now) {
        // Check if notification already exists for this overdue invoice
        const Notification = require("../models/Notification");
        const existingNotification = await Notification.findOne({
          userId: req.user._id,
          type: 'invoice_overdue',
          relatedEntityType: 'Invoice',
          relatedEntityId: invoice._id
        });

        if (!existingNotification) {
          const clientName = invoice.clientId?.name || 'Unknown Client';
          await createNotification(
            req.user._id,
            'invoice_overdue',
            `Invoice ${invoice.invoiceNumber} is overdue`,
            `Payment from ${clientName} is overdue. Due date was ${new Date(invoice.dueDate).toLocaleDateString()}.`,
            'Invoice',
            invoice._id
          );
        }
      }
    }

    res.json({ success: true, data: invoices });

  } catch (err) {
    console.error('Error fetching invoices:', err);
    res.status(500).json({ success: false, error: err.message });
  }
};


// Get one invoice
exports.getInvoiceById = async (req, res) => {
  try {
    const invoice = await Invoice.findOne({
      _id: req.params.id,
      userId: req.user._id
    }).populate('clientId', 'name email company phone address')
      .populate('projectId', 'title hourlyRate');

    if (!invoice)
      return res.status(404).json({ success: false, error: "Invoice not found" });

    res.json({ success: true, data: invoice });

  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};


// Mark invoice paid manually
exports.markAsPaid = async (req, res) => {
  try {
    // Scope the lookup to the authenticated user so other users' invoices
    // cannot be located (or modified) by guessing an id.
    const invoice = await Invoice.findOne({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!invoice)
      return res.status(404).json({ success: false, error: "Invoice not found" });

    // Marking as paid means the full balance was settled.
    invoice.amountPaid = invoice.totalAmount;
    await invoice.save();

    res.json({ success: true, data: invoice });

  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};


// Fields a client may update on an existing invoice. Ownership, totals and
// payment bookkeeping are intentionally excluded so they cannot be forged.
const UPDATABLE_INVOICE_FIELDS = [
  'items',
  'issueDate',
  'dueDate',
  'taxRate',
  'discountAmount',
  'lateFeeRate',
  'lateFeeType',
  'notes',
  'status',
  'currency'
];

// Update invoice
exports.updateInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findOne({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!invoice) {
      return res.status(404).json({ success: false, error: "Invoice not found" });
    }

    UPDATABLE_INVOICE_FIELDS.forEach((field) => {
      if (req.body[field] !== undefined) {
        invoice[field] = req.body[field];
      }
    });

    // Keep the stored subtotal in sync with the (possibly new) line items.
    if (Array.isArray(req.body.items)) {
      invoice.subtotal = invoice.items.reduce((sum, item) => {
        const quantity = Number(item.quantity) || 0;
        const rate = Number(item.rate) || 0;
        return sum + (item.amount !== undefined ? Number(item.amount) : quantity * rate);
      }, 0);
    }

    await invoice.save();

    res.json({ success: true, data: invoice });

  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};


// Delete invoice
exports.deleteInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!invoice) {
      return res.status(404).json({ success: false, error: "Invoice not found" });
    }

    res.json({ success: true, message: "Invoice deleted" });

  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};


// Generate PDF
exports.downloadInvoice = async (req, res) => {
  try {
    // Scope to the authenticated user: an id alone must not grant access.
    const invoice = await Invoice.findOne({
      _id: req.params.id,
      userId: req.user._id
    });
    if (!invoice) return res.status(404).json({ success: false, error: "Invoice not found" });

    const client = await Client.findById(invoice.clientId);
    if (!client) {
      return res.status(404).json({ success: false, error: "Client not found for this invoice" });
    }

    // A project is optional on invoices; only load it when one is linked.
    const project = invoice.projectId ? await Project.findById(invoice.projectId) : null;

    const filePath = await generateInvoicePDF(invoice, client, project);

    res.download(filePath);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Get invoice statistics grouped by status
 */
exports.getInvoiceStats = async (req, res) => {
  try {
    const userId = req.user._id;

    const stats = await Invoice.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(userId) } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalAmount: { $sum: '$totalAmount' },
          paidAmount: { $sum: '$amountPaid' }
        }
      }
    ]);

    // Format response with all possible statuses
    const result = {
      total: 0,
      draft: 0,
      sent: 0,
      viewed: 0,
      partial: 0,
      paid: 0,
      overdue: 0,
      cancelled: 0,
      urgent: 0 // overdue + partial
    };

    stats.forEach(stat => {
      result[stat._id] = stat.count;
      result.total += stat.count;
    });

    // Calculate urgent count (overdue + partial)
    result.urgent = (result.overdue || 0) + (result.partial || 0);

    res.json({ success: true, data: result });
  } catch (err) {
    console.error('Error fetching invoice stats:', err);
    res.status(500).json({ success: false, error: err.message });
  }
};
