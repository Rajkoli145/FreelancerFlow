const fs = require('fs');
const path = require('path');
const { MongoMemoryServer } = require('mongodb-memory-server');

const URI_FILE = path.join(__dirname, '.mongo-uri');

/**
 * Starts one mongodb-memory-server for the entire test run.
 *
 * Starting a separate server per suite was slow enough to exceed the per-hook
 * timeouts; a single shared instance keeps the suite fast and deterministic.
 *
 * globalSetup runs in a different process from the test files, so the URI is
 * written to a file that setupFiles reads in every worker (see env.js).
 */
module.exports = async () => {
  const mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();

  fs.writeFileSync(URI_FILE, uri, 'utf8');

  // Readable from globalTeardown (Jest shares globals between the two).
  global.__MONGOD__ = mongoServer;
  global.__MONGOD_URI_FILE__ = URI_FILE;

  process.env.MONGO_URI_TEST = uri;
};
