const mongoose = require('mongoose');
const { normalizeValue, copyAuthUser } = require('../../scripts/migrateMongoToFirestore');

describe('MongoDB to Firebase migration helpers', () => {
  it('preserves dates and relationships while converting ObjectIds to strings', () => {
    const id = new mongoose.Types.ObjectId();
    const date = new Date('2026-01-01T00:00:00.000Z');
    const record = normalizeValue({
      _id: id,
      userId: id,
      createdAt: date,
      items: [{ projectId: id }],
      __v: 1,
    });

    expect(record).toEqual({
      _id: id.toString(),
      userId: id.toString(),
      createdAt: date,
      items: [{ projectId: id.toString() }],
    });
  });

  it('imports a bcrypt email account without changing its MongoDB ID', async () => {
    const auth = {
      getUser: jest.fn().mockRejectedValue({ code: 'auth/user-not-found' }),
      getUserByEmail: jest.fn().mockRejectedValue({ code: 'auth/user-not-found' }),
      importUsers: jest.fn().mockResolvedValue({ failureCount: 0 }),
    };
    const user = {
      _id: new mongoose.Types.ObjectId(),
      email: 'person@example.com',
      fullName: 'Person',
      passwordHash: '$2b$10$example',
    };

    await expect(copyAuthUser(auth, user)).resolves.toBe('created');
    expect(auth.importUsers).toHaveBeenCalledWith([{
      uid: user._id.toString(),
      email: user.email,
      displayName: user.fullName,
      passwordHash: Buffer.from(user.passwordHash),
    }], { hash: { algorithm: 'BCRYPT' } });
  });

  it('refuses an email already owned by a different Firebase account', async () => {
    const auth = {
      getUser: jest.fn().mockRejectedValue({ code: 'auth/user-not-found' }),
      getUserByEmail: jest.fn().mockResolvedValue({ uid: 'other-user' }),
      importUsers: jest.fn(),
    };

    await expect(copyAuthUser(auth, {
      _id: new mongoose.Types.ObjectId(),
      email: 'person@example.com',
      passwordHash: '$2b$10$example',
    })).rejects.toThrow('already belongs to Firebase UID');
    expect(auth.importUsers).not.toHaveBeenCalled();
  });
});
