const { initializeFirebase, admin } = require('./firebase');

const getFirestore = () => {
  if (!admin.apps.length) initializeFirebase();
  if (!admin.apps.length) {
    throw new Error('Firebase Admin is not configured');
  }
  return admin.firestore();
};

module.exports = { getFirestore };
