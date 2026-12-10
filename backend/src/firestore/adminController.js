const { catchAsync } = require('../middleware/errorMiddleware');
const { getFirestore } = require('../config/firestore');
const { fromSnapshot } = require('./store');

exports.getPlatformMetrics = catchAsync(async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, error: 'Forbidden: Admin access required' });
  }
  const db = getFirestore();
  const [users, invoices, projects] = await Promise.all([
    db.collection('users').get(), db.collection('invoices').get(), db.collection('projects').get(),
  ]);
  const freelancers = users.docs.map(fromSnapshot).filter((user) => !user.role || user.role === 'freelancer');
  const invoiceRows = invoices.docs.map(fromSnapshot);
  res.json({ success: true, data: {
    stats: {
      totalUsers: freelancers.length,
      totalInvoices: invoiceRows.length,
      totalProjects: projects.size,
      totalPlatformRevenue: invoiceRows.filter((invoice) => invoice.status === 'paid')
        .reduce((total, invoice) => total + Number(invoice.amountPaid || 0), 0),
    },
    recentUsers: freelancers.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5).map(({ fullName, email, createdAt }) => ({ fullName, email, createdAt })),
  } });
});
