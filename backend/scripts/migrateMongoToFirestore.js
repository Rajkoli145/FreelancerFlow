/*
 * Copy MongoDB records and bcrypt email accounts to Firebase.
 *
 * Dry run: node scripts/migrateMongoToFirestore.js
 * Apply:   node scripts/migrateMongoToFirestore.js --apply
 * Verify:  node scripts/migrateMongoToFirestore.js --verify
 *
 * This script never deletes or updates MongoDB records. Existing Firestore
 * documents and Firebase Auth accounts are not overwritten.
 */
require('dotenv').config();

const mongoose = require('mongoose');
const admin = require('firebase-admin');

const models = [
  require('../src/models/user'),
  require('../src/models/Client'),
  require('../src/models/Project'),
  require('../src/models/TimeLog'),
  require('../src/models/Invoice'),
  require('../src/models/Payment'),
  require('../src/models/Expense'),
  require('../src/models/Notification'),
];

const collections = models.map((model) => model.collection.name);

const normalizeValue = (value) => {
  if (value == null || value instanceof Date) return value;
  if (value instanceof mongoose.Types.ObjectId) return value.toString();
  if (Array.isArray(value)) return value.map(normalizeValue);
  if (typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key, item]) => key !== '__v' && item !== undefined)
        .map(([key, item]) => [key, normalizeValue(item)])
    );
  }
  return value;
};

const getFirebaseApp = () => {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error('FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY are required');
  }
  return admin.apps[0] || admin.initializeApp({
    credential: admin.credential.cert({
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, '\n'),
    }),
  });
};

const existingAuthUser = async (auth, uid) => {
  try {
    return await auth.getUser(uid);
  } catch (error) {
    if (error.code === 'auth/user-not-found') return null;
    throw error;
  }
};

const copyAuthUser = async (auth, user) => {
  const uid = String(user.firebaseUid || user._id);
  const existing = await existingAuthUser(auth, uid);
  if (existing) {
    if (existing.email?.toLowerCase() !== user.email?.toLowerCase()) {
      throw new Error(`Firebase UID ${uid} belongs to a different email`);
    }
    return 'existing';
  }

  // OAuth accounts must already exist in Firebase before their Mongo profiles
  // can be copied. Recreating them would break the provider link.
  if (user.firebaseUid) {
    throw new Error(`OAuth user ${user._id} is missing from Firebase Auth`);
  }
  if (!user.passwordHash) {
    throw new Error(`Email user ${user._id} has no password hash`);
  }

  const byEmail = await auth.getUserByEmail(user.email).catch((error) => {
    if (error.code === 'auth/user-not-found') return null;
    throw error;
  });
  if (byEmail) {
    throw new Error(`Email ${user.email} already belongs to Firebase UID ${byEmail.uid}`);
  }

  const result = await auth.importUsers([{
    uid,
    email: user.email,
    displayName: user.fullName,
    passwordHash: Buffer.from(user.passwordHash),
  }], { hash: { algorithm: 'BCRYPT' } });
  if (result.failureCount) {
    throw new Error(`Could not import user ${user._id}: ${result.errors[0]?.error?.message}`);
  }
  return 'created';
};

const run = async (mode) => {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is required');
  getFirebaseApp();
  const firestore = admin.firestore();
  const auth = admin.auth();
  await mongoose.connect(process.env.MONGO_URI);

  try {
    for (const name of collections) {
      const source = await mongoose.connection.db.collection(name).find({}).toArray();
      let copied = 0;
      let existing = 0;
      let missing = 0;

      for (const record of source) {
        const id = String(record._id);
        const target = firestore.collection(name).doc(id);
        const snapshot = await target.get();

        if (mode === 'verify') {
          if (!snapshot.exists) missing += 1;
          if (name === models[0].collection.name) {
            const uid = String(record.firebaseUid || record._id);
            const account = await existingAuthUser(auth, uid);
            if (!account || account.email?.toLowerCase() !== record.email?.toLowerCase()) {
              throw new Error(`Firebase Auth account missing or mismatched for user ${record._id}`);
            }
          }
          continue;
        }
        if (mode === 'apply' && name === models[0].collection.name) {
          await copyAuthUser(auth, record);
        }
        if (snapshot.exists) {
          existing += 1;
          continue;
        }
        if (mode !== 'apply') {
          missing += 1;
          continue;
        }

        const data = normalizeValue(record);
        if (name === models[0].collection.name) {
          delete data.passwordHash;
          data.firebaseUid = String(record.firebaseUid || record._id);
        }
        await target.create(data);
        copied += 1;
      }

      console.log(`${name}: source=${source.length}, existing=${existing}, copied=${copied}, missing=${missing}`);
      if (mode === 'verify' && missing) process.exitCode = 1;
    }
  } finally {
    await mongoose.disconnect();
  }
};

if (require.main === module) {
  const mode = process.argv.includes('--apply') ? 'apply'
    : process.argv.includes('--verify') ? 'verify' : 'dry-run';
  run(mode).catch((error) => {
    console.error(`Migration ${mode} failed: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { normalizeValue, copyAuthUser, run };
