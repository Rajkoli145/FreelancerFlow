const { initializeFirebase, admin } = require('./firebase');

let cachedDb = null;

const getFirestore = () => {
  if (!admin.apps.length) initializeFirebase();
  if (!admin.apps.length) {
    throw new Error('Firebase Admin is not configured');
  }
  if (!cachedDb) {
    cachedDb = admin.firestore();
    // Controllers build documents from request bodies, where optional fields
    // are routinely undefined; Firestore rejects those by default.
    cachedDb.settings({ ignoreUndefinedProperties: true });
  }
  return cachedDb;
};

module.exports = { getFirestore };
