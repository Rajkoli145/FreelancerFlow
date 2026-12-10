/**
 * Integration tests for the Firestore-backed invoice, payment, report and
 * Stripe webhook routes.
 *
 * They require the Firestore emulator and are skipped otherwise. Run them with:
 *   npm run test:firestore
 */
const emulatorAvailable = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

process.env.DATA_STORE = 'firestore';
process.env.FIREBASE_PROJECT_ID = 'demo-freelancerflow';
process.env.FIREBASE_CLIENT_EMAIL = 'emulator@demo-freelancerflow.iam.gserviceaccount.com';
process.env.FIREBASE_PRIVATE_KEY = 'emulator-private-key-not-used';
process.env.STRIPE_SECRET_KEY = 'sk_test_emulator';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_emulator';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const stripe = require('stripe')('sk_test_emulator');
const { clearFirestore, initialize } = require('./setup/firestoreEmulator');

const app = require('../index');

const describeFirestore = emulatorAvailable ? describe : describe.skip;

jest.setTimeout(30000);

const tokenFor = (userId) => jwt.sign({ id: userId }, process.env.JWT_SECRET);
const auth = (token) => ({ Authorization: `Bearer ${token}` });

describeFirestore('Firestore API', () => {
  let db;

  beforeAll(async () => {
    db = initialize();
    // The first Firestore call opens the gRPC channel; without this warm-up
    // that one-off latency can surface as a failed auth lookup.
    const { getFirestore } = require('../config/firestore');
    await getFirestore().collection('users').limit(1).get();
  });

  beforeEach(async () => {
    await clearFirestore();
    const now = new Date();
    await Promise.all([
      db.collection('users').doc('user-a').set({
        fullName: 'Ada Freelancer', email: 'ada@example.com', role: 'freelancer',
        currency: 'INR', defaultHourlyRate: 50, createdAt: now, updatedAt: now,
      }),
      db.collection('users').doc('user-b').set({
        fullName: 'Bob Freelancer', email: 'bob@example.com', role: 'freelancer',
        currency: 'INR', defaultHourlyRate: 10, createdAt: now, updatedAt: now,
      }),
    ]);
  });

  const createClient = async (token, overrides = {}) => {
    const response = await request(app).post('/api/client').set(auth(token)).send({
      name: 'Acme Corp', email: 'acme@example.com', company: 'Acme', ...overrides,
    });
    expect(response.status).toBe(201);
    return response.body.data;
  };

  const createProject = async (token, clientId, overrides = {}) => {
    const response = await request(app).post('/api/project').set(auth(token)).send({
      clientId, title: 'Website build', billingType: 'Hourly', hourlyRate: 50, ...overrides,
    });
    expect(response.status).toBe(201);
    return response.body.data;
  };

  const createTimeLog = async (token, projectId, hours = 2) => {
    const response = await request(app).post('/api/timelog').set(auth(token)).send({
      projectId, hours, description: `${hours}h of build work`, date: '2026-05-01',
    });
    expect(response.status).toBe(201);
    return response.body.data;
  };

  const createInvoice = async (token, payload) => request(app)
    .post('/api/invoice').set(auth(token)).send(payload);

  describe('invoices', () => {
    it('creates an invoice from unbilled time logs and marks those logs invoiced', async () => {
      const token = tokenFor('user-a');
      const client = await createClient(token);
      const project = await createProject(token, client._id);
      await createTimeLog(token, project._id, 2);
      await createTimeLog(token, project._id, 1.5);

      const response = await createInvoice(token, { clientId: client._id, projectId: project._id });

      expect(response.status).toBe(201);
      expect(response.body.data).toMatchObject({
        invoiceNumber: expect.stringMatching(/^INV-\d{4}-0001$/),
        status: 'draft',
        subtotal: 175,
        totalAmount: 175,
        amountPaid: 0,
        amountDue: 175,
      });
      expect(response.body.data.items).toHaveLength(2);
      expect(response.body.data.clientId).toBe(client._id);

      // Reads populate the client and project, matching the Mongo controllers.
      const single = await request(app)
        .get(`/api/invoice/${response.body.data._id}`).set(auth(token));
      expect(single.body.data.clientId).toMatchObject({ name: 'Acme Corp' });
      expect(single.body.data.projectId).toMatchObject({ title: 'Website build' });

      const unbilled = await request(app).get('/api/timelog/unbilled').set(auth(token));
      expect(unbilled.body.data).toHaveLength(0);

      const stored = await db.collection('timelogs').get();
      expect(stored.docs.every((doc) => doc.data().invoiced === true)).toBe(true);
    });

    it('applies tax and discount, and increments the invoice number', async () => {
      const token = tokenFor('user-a');
      const client = await createClient(token);
      await createInvoice(token, {
        clientId: client._id,
        items: [{ description: 'Design', quantity: 10, rate: 100 }],
      });

      const response = await createInvoice(token, {
        clientId: client._id,
        items: [{ description: 'Build', quantity: 4, rate: 100 }],
        taxRate: 10,
        discountAmount: 50,
      });

      expect(response.status).toBe(201);
      expect(response.body.data).toMatchObject({
        invoiceNumber: expect.stringMatching(/^INV-\d{4}-0002$/),
        subtotal: 400,
        taxAmount: 40,
        discountAmount: 50,
        totalAmount: 390,
      });
    });

    it('rejects a project that belongs to a different client', async () => {
      const token = tokenFor('user-a');
      const client = await createClient(token);
      const other = await createClient(token, { name: 'Other', email: 'other@example.com' });
      const project = await createProject(token, other._id);

      const response = await createInvoice(token, { clientId: client._id, projectId: project._id });
      expect(response.status).toBe(400);
      expect(response.body.message).toMatch(/does not belong/i);
    });

    it('downloads a generated PDF for the invoice', async () => {
      const token = tokenFor('user-a');
      const client = await createClient(token);
      const created = await createInvoice(token, {
        clientId: client._id,
        items: [{ description: 'Design', quantity: 2, rate: 100 }],
      });

      const response = await request(app)
        .get(`/api/invoice/${created.body.data._id}/pdf`)
        .set(auth(token))
        .buffer(true)
        .parse((res, callback) => {
          const chunks = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () => callback(null, Buffer.concat(chunks)));
        });

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toContain('application/pdf');
      expect(response.body.subarray(0, 4).toString()).toBe('%PDF');
    });

    it('updates totals when line items change and marks paid invoices', async () => {
      const token = tokenFor('user-a');
      const client = await createClient(token);
      const created = await createInvoice(token, {
        clientId: client._id,
        items: [{ description: 'Design', quantity: 2, rate: 100 }],
        taxRate: 5,
      });

      const updated = await request(app)
        .put(`/api/invoice/${created.body.data._id}`)
        .set(auth(token))
        .send({ items: [{ description: 'Design', quantity: 3, rate: 100 }], taxRate: 10 });
      expect(updated.status).toBe(200);
      expect(updated.body.data).toMatchObject({ subtotal: 300, taxAmount: 30, totalAmount: 330 });

      const paid = await request(app)
        .put(`/api/invoice/${created.body.data._id}/paid`)
        .set(auth(token));
      expect(paid.body.data).toMatchObject({ status: 'paid', amountPaid: 330, amountDue: 0 });
    });

    it('reports invoice statistics by status', async () => {
      const token = tokenFor('user-a');
      const client = await createClient(token);
      const first = await createInvoice(token, {
        clientId: client._id, items: [{ description: 'A', quantity: 1, rate: 100 }],
      });
      await createInvoice(token, { clientId: client._id, items: [{ description: 'B', quantity: 1, rate: 50 }] });
      await request(app).put(`/api/invoice/${first.body.data._id}/paid`).set(auth(token));

      const response = await request(app).get('/api/invoice/stats').set(auth(token));
      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({ total: 2, paid: 1, draft: 1, urgent: 0 });
    });
  });

  describe('payments', () => {
    const seedInvoice = async (token, total = 200) => {
      const client = await createClient(token);
      const created = await createInvoice(token, {
        clientId: client._id,
        items: [{ description: 'Work', quantity: total / 100, rate: 100 }],
      });
      return created.body.data;
    };

    it('records a partial payment and then settles the invoice', async () => {
      const token = tokenFor('user-a');
      const invoice = await seedInvoice(token);

      const partial = await request(app).post('/api/payment').set(auth(token)).send({
        invoiceId: invoice._id, amount: 50, paymentMethod: 'bank_transfer', referenceNumber: 'TX-1',
      });
      expect(partial.status).toBe(201);
      expect(partial.body.data.invoiceId).toMatchObject({ invoiceNumber: invoice.invoiceNumber });
      expect(partial.body.invoice).toMatchObject({ status: 'partial', amountPaid: 50, amountDue: 150 });

      const settle = await request(app).post('/api/payment').set(auth(token)).send({
        invoiceId: invoice._id, amount: 150, paymentMethod: 'upi',
      });
      expect(settle.status).toBe(201);
      expect(settle.body.invoice).toMatchObject({ status: 'paid', amountPaid: 200, amountDue: 0 });

      const list = await request(app).get(`/api/payment/invoice/${invoice._id}`).set(auth(token));
      expect(list.body.data).toHaveLength(2);
      expect(list.body.summary).toMatchObject({ totalPaid: 200, amountDue: 0, paymentCount: 2 });
    });

    it('rejects a payment larger than the amount due', async () => {
      const token = tokenFor('user-a');
      const invoice = await seedInvoice(token);

      const response = await request(app).post('/api/payment').set(auth(token)).send({
        invoiceId: invoice._id, amount: 500,
      });
      expect(response.status).toBe(400);
      expect(response.body.message).toMatch(/exceeds amount due/i);

      const stored = await db.collection('payments').get();
      expect(stored.size).toBe(0);
    });

    it('reverses the invoice balance when a payment is deleted', async () => {
      const token = tokenFor('user-a');
      const invoice = await seedInvoice(token);
      const payment = await request(app).post('/api/payment').set(auth(token)).send({
        invoiceId: invoice._id, amount: 80,
      });

      const response = await request(app)
        .delete(`/api/payment/${payment.body.data._id}`).set(auth(token));
      expect(response.status).toBe(200);
      expect(response.body.invoice).toMatchObject({ amountPaid: 0, amountDue: 200, status: 'draft' });
    });

    it('filters payments by method and date', async () => {
      const token = tokenFor('user-a');
      const invoice = await seedInvoice(token);
      await request(app).post('/api/payment').set(auth(token)).send({
        invoiceId: invoice._id, amount: 50, paymentMethod: 'cash', paymentDate: '2026-04-01',
      });
      await request(app).post('/api/payment').set(auth(token)).send({
        invoiceId: invoice._id, amount: 25, paymentMethod: 'upi', paymentDate: '2026-05-01',
      });

      const response = await request(app)
        .get('/api/payment?paymentMethod=upi&startDate=2026-04-15&endDate=2026-05-31')
        .set(auth(token));
      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].paymentMethod).toBe('upi');
    });
  });

  describe('reports', () => {
    const seedPaidWorkflow = async (token) => {
      const client = await createClient(token);
      const project = await createProject(token, client._id);
      await createTimeLog(token, project._id, 4);
      await request(app).post('/api/expense').set(auth(token)).send({
        category: 'Software & Tools', description: 'Editor licence', amount: 30,
        date: '2026-05-02', taxDeductible: true, projectId: project._id,
      });
      const invoice = await createInvoice(token, {
        clientId: client._id, projectId: project._id,
      });
      await request(app).post('/api/payment').set(auth(token)).send({
        invoiceId: invoice.body.data._id, amount: invoice.body.data.totalAmount,
      });
      return { client, project, invoice: invoice.body.data };
    };

    it('summarises revenue, expenses and outstanding amounts', async () => {
      const token = tokenFor('user-a');
      await seedPaidWorkflow(token);

      const response = await request(app).get('/api/report/financial').set(auth(token));
      expect(response.status).toBe(200);
      expect(response.body.data.summary).toMatchObject({
        totalRevenue: 200, totalExpenses: 30, netProfit: 170, invoiceCount: 1,
        taxDeductible: 30, outstandingAmount: 0,
      });
      expect(response.body.data.expenseByCategory[0]).toMatchObject({
        _id: 'Software & Tools', total: 30, count: 1,
      });
      const months = response.body.data.monthlyTrend;
      expect(months.find((month) => month.month === 'Dec')).toMatchObject({ revenue: 200, expenses: 0 });
      expect(months.find((month) => month.month === 'May')).toMatchObject({ revenue: 0, expenses: 30 });
    });

    it('reports hours by project and client', async () => {
      const token = tokenFor('user-a');
      const { client, project } = await seedPaidWorkflow(token);

      const response = await request(app).get('/api/report/time').set(auth(token));
      expect(response.status).toBe(200);
      expect(response.body.data.summary).toMatchObject({
        totalHours: 4, totalEntries: 1, billedHours: 4, unbilledHours: 0,
      });
      expect(response.body.data.hoursByProject[0]).toMatchObject({
        projectId: project._id, projectName: 'Website build', hours: 4,
      });
      expect(response.body.data.hoursByClient[0]).toMatchObject({
        clientId: client._id, clientName: 'Acme Corp', hours: 4,
      });
    });

    it('reports client revenue and project profitability', async () => {
      const token = tokenFor('user-a');
      const { client, project } = await seedPaidWorkflow(token);

      const clientReport = await request(app).get('/api/report/client').set(auth(token));
      expect(clientReport.body.data.revenueByClient[0]).toMatchObject({
        clientId: client._id, clientName: 'Acme Corp', revenue: 200, invoiceCount: 1,
      });
      expect(clientReport.body.data.activeProjects[0]).toMatchObject({
        clientId: client._id, projectCount: 1,
      });

      const projectReport = await request(app).get('/api/report/project').set(auth(token));
      expect(projectReport.body.data.projects[0]).toMatchObject({
        projectId: project._id, revenue: 200, expenses: 30, profit: 170, hours: 4,
      });
      expect(projectReport.body.data.summary).toMatchObject({
        totalProjects: 1, profitableProjects: 1, totalRevenue: 200, totalProfit: 170,
      });
    });

    it('builds a tax summary for the year', async () => {
      const token = tokenFor('user-a');
      await seedPaidWorkflow(token);

      const response = await request(app).get('/api/report/tax').set(auth(token));
      expect(response.status).toBe(200);
      expect(response.body.data.summary).toMatchObject({
        grossIncome: 200, totalDeductions: 30, taxableIncome: 170,
      });
      expect(response.body.data.deductibleExpenses[0]).toMatchObject({
        _id: 'Software & Tools', total: 30,
      });
    });
  });

  describe('access control', () => {
    it('does not expose another user’s invoice, PDF, or payments', async () => {
      const owner = tokenFor('user-a');
      const stranger = tokenFor('user-b');
      const client = await createClient(owner);
      const created = await createInvoice(owner, {
        clientId: client._id, items: [{ description: 'Private work', quantity: 1, rate: 100 }],
      });
      const invoiceId = created.body.data._id;

      expect((await request(app).get(`/api/invoice/${invoiceId}`).set(auth(stranger))).status).toBe(404);
      expect((await request(app).get(`/api/invoice/${invoiceId}/pdf`).set(auth(stranger))).status).toBe(404);
      expect((await request(app)
        .post('/api/payment').set(auth(stranger))
        .send({ invoiceId, amount: 10 })).status).toBe(404);
      expect((await request(app).get('/api/invoice').set(auth(stranger))).body.data).toHaveLength(0);
    });

    it('requires authentication on the new routes', async () => {
      expect((await request(app).get('/api/invoice')).status).toBe(401);
      expect((await request(app).get('/api/report/financial')).status).toBe(401);
      expect((await request(app).post('/api/payment').send({})).status).toBe(401);
    });
  });

  describe('Stripe webhook', () => {
    const postEvent = (event, options = {}) => {
      const payload = JSON.stringify(event);
      const signature = options.signature || stripe.webhooks.generateTestHeaderString({
        payload,
        secret: process.env.STRIPE_WEBHOOK_SECRET,
      });
      return request(app)
        .post('/api/webhook/stripe')
        .set('Content-Type', 'application/json')
        .set('stripe-signature', signature)
        .send(payload);
    };

    const succeededEvent = (invoiceId, intentId, amount) => ({
      id: `evt_${intentId}`,
      type: 'payment_intent.succeeded',
      data: { object: { id: intentId, amount, metadata: { invoiceId } } },
    });

    const createInvoiceFor = async (token) => {
      const client = await createClient(token);
      const created = await createInvoice(token, {
        clientId: client._id, items: [{ description: 'Work', quantity: 2, rate: 100 }],
      });
      return created.body.data;
    };

    it('records a Stripe payment in Firestore and is idempotent', async () => {
      const token = tokenFor('user-a');
      const invoice = await createInvoiceFor(token);
      const event = succeededEvent(invoice._id, 'pi_123', 10000);

      const first = await postEvent(event);
      expect(first.status).toBe(200);

      const payments = await db.collection('payments').get();
      expect(payments.size).toBe(1);
      const storedInvoice = await db.collection('invoices').doc(invoice._id).get();
      expect(storedInvoice.data()).toMatchObject({ amountPaid: 100, status: 'partial' });

      const second = await postEvent(event);
      expect(second.status).toBe(200);
      expect(second.body).toMatchObject({ duplicate: true });
      expect((await db.collection('payments').get()).size).toBe(1);
    });

    it('rejects an invalid signature', async () => {
      const token = tokenFor('user-a');
      const invoice = await createInvoiceFor(token);
      const response = await postEvent(
        succeededEvent(invoice._id, 'pi_456', 5000),
        { signature: 't=1,v1=not-a-real-signature' },
      );
      expect(response.status).toBe(400);
      expect((await db.collection('payments').get()).size).toBe(0);
    });
  });
});
