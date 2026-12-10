/**
 * Helpers for the Firestore integration suite.
 *
 * The suite runs against the local Firestore emulator, started by
 * `npm run test:firestore` (see package.json). The emulator needs no real
 * credentials, which keeps the tests independent from the production project.
 */
const admin = require('firebase-admin');

const projectId = 'demo-freelancerflow';
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;

const initialize = () => {
  if (!admin.apps.length) {
    admin.initializeApp({ projectId });
  }
  return admin.firestore();
};

const clearFirestore = async () => {
  const url = `http://${emulatorHost}/emulator/v1/projects/${projectId}/databases/(default)/documents`;
  const response = await fetch(url, { method: 'DELETE' });
  if (!response.ok) {
    throw new Error(`Failed to clear Firestore emulator: ${response.status}`);
  }
};

module.exports = { initialize, clearFirestore, projectId };
