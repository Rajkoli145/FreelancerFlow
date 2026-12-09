#!/usr/bin/env node
/**
 * Admin bootstrap CLI.
 *
 * Creates an admin account, or promotes an existing account to admin.
 *
 * Usage:
 *   cd backend
 *   ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=super-secret-1 npm run seed:admin
 *
 * Environment variables:
 *   ADMIN_EMAIL     Required. Email of the admin account.
 *   ADMIN_PASSWORD  Required when the account does not exist yet (min 8 chars).
 *   ADMIN_NAME      Optional display name for a new account.
 *   MONGO_URI       Database to connect to (falls back to backend/.env).
 */
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const mongoose = require('mongoose');
const { seedAdmin } = require('../src/utils/adminBootstrap');

const run = async () => {
  const { MONGO_URI, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } = process.env;

  if (!MONGO_URI) {
    console.error('❌ MONGO_URI is not set. Add it to backend/.env or the environment.');
    process.exit(1);
  }

  if (!ADMIN_EMAIL) {
    console.error('❌ ADMIN_EMAIL is required.');
    console.error('   Example: ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=super-secret-1 npm run seed:admin');
    process.exit(1);
  }

  await mongoose.connect(MONGO_URI);

  try {
    const result = await seedAdmin({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      fullName: ADMIN_NAME,
    });

    if (result.created) {
      console.log(`✅ Created admin account: ${result.user.email}`);
      console.log('   Sign in at /login — you will be redirected to /admin.');
    } else if (result.promoted) {
      console.log(`✅ Promoted existing account to admin: ${result.user.email}`);
      console.log('   It keeps its current password. Sign out and back in to refresh the session.');
    } else {
      console.log(`ℹ️  Already an admin: ${result.user.email}`);
    }
  } catch (error) {
    console.error(`❌ ${error.message}`);
    await mongoose.disconnect();
    process.exit(1);
  }

  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error('❌ Admin bootstrap failed:', error.message);
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  process.exit(1);
});
