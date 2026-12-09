const request = require('supertest');
const app = require('../index');
const User = require('../models/user');
const { seedAdmin } = require('../utils/adminBootstrap');
const { connect, closeDatabase, clearDatabase } = require('./setup/testDb');

beforeAll(async () => await connect());
afterEach(async () => await clearDatabase());
afterAll(async () => await closeDatabase());

jest.setTimeout(30000);

describe('Admin bootstrap', () => {
    it('creates an admin who can sign in and read platform metrics', async () => {
        const result = await seedAdmin({
            email: ' Admin@Example.com ',
            password: 'super-secret-1',
            fullName: 'Boss',
        });

        expect(result.created).toBe(true);
        expect(result.promoted).toBe(false);
        expect(result.user.email).toBe('admin@example.com');
        expect(result.user.role).toBe('admin');
        expect(result.user.fullName).toBe('Boss');
        expect(result.user.passwordHash).not.toBe('super-secret-1');

        const login = await request(app)
            .post('/api/auth/login')
            .send({ email: 'admin@example.com', password: 'super-secret-1' });

        expect(login.status).toBe(200);
        expect(login.body.data.user.role).toBe('admin');

        const metrics = await request(app)
            .get('/api/admin/metrics')
            .set('Authorization', `Bearer ${login.body.data.token}`);

        expect(metrics.status).toBe(200);
        expect(metrics.body.success).toBe(true);
        expect(metrics.body.data.stats).toBeDefined();
    });

    it('promotes an existing account without changing its password', async () => {
        await request(app).post('/api/auth/signup').send({
            fullName: 'Existing Freelancer',
            email: 'freelancer@example.com',
            password: 'password123',
        });

        const before = await User.findOne({ email: 'freelancer@example.com' });
        expect(before.role).toBe('freelancer');

        const result = await seedAdmin({ email: 'freelancer@example.com' });

        expect(result.created).toBe(false);
        expect(result.promoted).toBe(true);
        expect(result.user.role).toBe('admin');

        const after = await User.findOne({ email: 'freelancer@example.com' });
        expect(after.passwordHash).toBe(before.passwordHash);

        const login = await request(app)
            .post('/api/auth/login')
            .send({ email: 'freelancer@example.com', password: 'password123' });

        expect(login.status).toBe(200);
        expect(login.body.data.user.role).toBe('admin');
    });

    it('is idempotent when the account is already an admin', async () => {
        await seedAdmin({ email: 'admin@example.com', password: 'super-secret-1' });

        const result = await seedAdmin({ email: 'admin@example.com' });

        expect(result.created).toBe(false);
        expect(result.promoted).toBe(false);
        await expect(User.countDocuments({ role: 'admin' })).resolves.toBe(1);
    });

    it('requires a password to create a new account', async () => {
        await expect(seedAdmin({ email: 'new@example.com' })).rejects.toThrow(
            /password is required/i
        );
    });

    it('rejects an admin password shorter than 8 characters', async () => {
        await expect(
            seedAdmin({ email: 'new@example.com', password: 'short' })
        ).rejects.toThrow(/at least 8/i);
    });

    it('requires an email address', async () => {
        await expect(seedAdmin({})).rejects.toThrow(/email address is required/i);
    });
});
