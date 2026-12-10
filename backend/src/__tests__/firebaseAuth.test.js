const request = require('supertest');
const admin = require('firebase-admin');
const app = require('../index');
const User = require('../models/user');
const { connect, closeDatabase, clearDatabase } = require('./setup/testDb');

beforeAll(async () => connect());
afterEach(async () => {
  jest.restoreAllMocks();
  await clearDatabase();
});
afterAll(async () => closeDatabase());

describe('Firebase token exchange', () => {
  it('creates a new email/password profile from a verified Firebase token', async () => {
    jest.spyOn(admin, 'auth').mockReturnValue({
      verifyIdToken: jest.fn().mockResolvedValue({
        uid: 'firebase-user-1',
        email: 'new@example.com',
        email_verified: false,
        firebase: { sign_in_provider: 'password' },
      }),
    });

    const response = await request(app).post('/api/auth/firebase').send({
      token: 'valid-token',
      fullName: 'New Person',
      defaultHourlyRate: 50,
    }).expect(200);

    expect(response.body.data.user.authProvider).toBe('email');
    expect(response.body.data.user.fullName).toBe('New Person');
    expect(response.body.data.token).toBeTruthy();
    const user = await User.findOne({ email: 'new@example.com' });
    expect(user.firebaseUid).toBe('firebase-user-1');
    expect(user.passwordHash).toBeUndefined();
  });

  it('does not link an unverified new Firebase account to an existing Mongo user', async () => {
    const user = await User.create({
      fullName: 'Existing',
      email: 'existing@example.com',
      passwordHash: 'old-hash',
    });
    jest.spyOn(admin, 'auth').mockReturnValue({
      verifyIdToken: jest.fn().mockResolvedValue({
        uid: 'different-firebase-uid',
        email: user.email,
        email_verified: false,
        firebase: { sign_in_provider: 'password' },
      }),
    });

    await request(app).post('/api/auth/firebase').send({ token: 'valid-token' }).expect(401);
    const unchanged = await User.findById(user._id);
    expect(unchanged.firebaseUid).toBeUndefined();
  });

  it('links an imported bcrypt account by its preserved Mongo ID', async () => {
    const user = await User.create({
      fullName: 'Imported',
      email: 'imported@example.com',
      passwordHash: 'old-hash',
    });
    jest.spyOn(admin, 'auth').mockReturnValue({
      verifyIdToken: jest.fn().mockResolvedValue({
        uid: String(user._id),
        email: user.email,
        email_verified: false,
        firebase: { sign_in_provider: 'password' },
      }),
    });

    await request(app).post('/api/auth/firebase').send({ token: 'valid-token' }).expect(200);
    expect((await User.findById(user._id)).firebaseUid).toBe(String(user._id));
  });
});
