jest.mock('../config/firestore', () => ({ getFirestore: jest.fn() }));

const { getFirestore } = require('../config/firestore');
const { getOwned, createOwned, updateOwned, fromSnapshot } = require('../firestore/store');

const snapshot = (id, data) => ({ id, exists: true, data: () => data });

describe('Firestore ownership helpers', () => {
  beforeEach(() => jest.clearAllMocks());

  it('does not return another user’s document', async () => {
    const ref = { get: jest.fn().mockResolvedValue(snapshot('abc', { userId: 'owner' })) };
    getFirestore.mockReturnValue({ collection: () => ({ doc: () => ref }) });

    await expect(getOwned('clients', 'abc', 'other')).resolves.toBeNull();
    await expect(getOwned('clients', 'abc', 'owner')).resolves.toEqual({
      userId: 'owner', _id: 'abc', id: 'abc',
    });
  });

  it('keeps ownership and identity immutable during an update', async () => {
    const ref = {};
    const transaction = {
      get: jest.fn().mockResolvedValue(snapshot('abc', { userId: 'owner', name: 'Old' })),
      update: jest.fn(),
    };
    getFirestore.mockReturnValue({
      collection: () => ({ doc: () => ref }),
      runTransaction: (callback) => callback(transaction),
    });

    const result = await updateOwned('clients', 'abc', 'owner', {
      name: 'New', userId: 'other', _id: 'changed', createdAt: new Date(0),
    });

    expect(result.userId).toBe('owner');
    expect(result._id).toBe('abc');
    expect(transaction.update).toHaveBeenCalledWith(ref, {
      name: 'New', updatedAt: expect.any(Date),
    });
  });

  it('creates a 24-character document ID with the authenticated owner', async () => {
    const create = jest.fn();
    getFirestore.mockReturnValue({ collection: () => ({ doc: () => ({ create }) }) });

    const result = await createOwned('clients', 'owner', { name: 'New' });

    expect(result._id).toMatch(/^[0-9a-f]{24}$/);
    expect(result.userId).toBe('owner');
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ name: 'New', userId: 'owner' }));
  });

  it('converts Firestore timestamps in nested fields', () => {
    const date = new Date('2026-01-01T00:00:00.000Z');
    expect(fromSnapshot(snapshot('abc', { items: [{ date: { toDate: () => date } }] })))
      .toEqual({ items: [{ date }], _id: 'abc', id: 'abc' });
  });
});
