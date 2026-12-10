const { randomBytes } = require('crypto');
const { getFirestore } = require('../config/firestore');

const toPlain = (value) => {
  if (value == null || value instanceof Date) return value;
  if (typeof value.toDate === 'function') return value.toDate();
  if (Array.isArray(value)) return value.map(toPlain);
  if (typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, toPlain(item)]));
  }
  return value;
};

const fromSnapshot = (snapshot) => snapshot.exists
  ? { ...toPlain(snapshot.data()), _id: snapshot.id, id: snapshot.id }
  : null;

const documentId = () => randomBytes(12).toString('hex');

const getOwned = async (collection, id, userId) => {
  const snapshot = await getFirestore().collection(collection).doc(id).get();
  const document = fromSnapshot(snapshot);
  return document?.userId === userId ? document : null;
};

const listOwned = async (collection, userId) => {
  const snapshot = await getFirestore().collection(collection).where('userId', '==', userId).get();
  return snapshot.docs.map(fromSnapshot);
};

const createOwned = async (collection, userId, data) => {
  const id = documentId();
  const now = new Date();
  const document = { ...data, userId, createdAt: now, updatedAt: now };
  await getFirestore().collection(collection).doc(id).create(document);
  return { ...document, _id: id, id };
};

const updateOwned = async (collection, id, userId, changes) => {
  const db = getFirestore();
  const ref = db.collection(collection).doc(id);
  return db.runTransaction(async (transaction) => {
    const current = fromSnapshot(await transaction.get(ref));
    if (!current || current.userId !== userId) return null;
    const update = { ...changes, updatedAt: new Date() };
    delete update._id;
    delete update.id;
    delete update.userId;
    delete update.createdAt;
    transaction.update(ref, update);
    return { ...current, ...update };
  });
};

const deleteOwned = async (collection, id, userId) => {
  const db = getFirestore();
  const ref = db.collection(collection).doc(id);
  return db.runTransaction(async (transaction) => {
    const current = fromSnapshot(await transaction.get(ref));
    if (!current || current.userId !== userId) return null;
    transaction.delete(ref);
    return current;
  });
};

module.exports = {
  toPlain,
  fromSnapshot,
  documentId,
  getOwned,
  listOwned,
  createOwned,
  updateOwned,
  deleteOwned,
};
