const os = require('os');
const mongoose = require('mongoose');

// Set by env.js from the URI written by globalSetup.
const getUri = () => {
  const uri = process.env.MONGO_URI_TEST;

  if (!uri) {
    throw new Error(
      'In-memory MongoDB URI not found. Run the tests through Jest so globalSetup can start the shared server.'
    );
  }

  return uri;
};

const connect = async () => {
  await mongoose.connect(getUri(), {
    // Fail fast instead of buffering commands for 30s if the shared server dies.
    serverSelectionTimeoutMS: 10000,
    // MongoDB driver >=7.6 loads `os` with a dynamic import(), which Jest's
    // CommonJS runtime rejects. That leaves the handshake metadata without the
    // required `driver` sub-document, so the server refuses the connection.
    // Supplying the adapter explicitly avoids the dynamic import.
    runtimeAdapters: { os },
  });
};

const closeDatabase = async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
};

const clearDatabase = async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
};

module.exports = { connect, closeDatabase, clearDatabase };
