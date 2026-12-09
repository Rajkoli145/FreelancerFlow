const bcrypt = require('bcryptjs');
const User = require('../models/user');

const MIN_ADMIN_PASSWORD_LENGTH = 8;

/**
 * Creates an admin account, or promotes an existing account to admin.
 *
 * Assumes a mongoose connection is already open — the CLI wrapper in
 * scripts/seedAdmin.js handles connecting. Kept separate so it can be tested
 * without spawning a process.
 *
 * @param {Object} options
 * @param {string} options.email      Email of the admin account (required)
 * @param {string} [options.password] Only needed when the account does not exist
 * @param {string} [options.fullName] Display name for a newly created account
 * @returns {Promise<{created: boolean, promoted: boolean, user: Object}>}
 */
const seedAdmin = async ({ email, password, fullName = 'Administrator' } = {}) => {
  if (!email || !String(email).trim()) {
    throw new Error('An email address is required to create an admin account');
  }

  const normalizedEmail = String(email).toLowerCase().trim();

  const existingUser = await User.findOne({ email: normalizedEmail });

  // Promote an existing account instead of overwriting its password: whoever
  // owns the account already knows how to sign in.
  if (existingUser) {
    if (existingUser.role === 'admin') {
      return { created: false, promoted: false, user: existingUser };
    }

    existingUser.role = 'admin';
    await existingUser.save();

    return { created: false, promoted: true, user: existingUser };
  }

  if (!password) {
    throw new Error(
      'A password is required to create a new admin account (set ADMIN_PASSWORD)'
    );
  }

  if (String(password).length < MIN_ADMIN_PASSWORD_LENGTH) {
    throw new Error(
      `Admin password must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters long`
    );
  }

  const passwordHash = await bcrypt.hash(String(password), 10);

  const user = await User.create({
    fullName: String(fullName).trim() || 'Administrator',
    email: normalizedEmail,
    passwordHash,
    role: 'admin',
    authProvider: 'email',
  });

  return { created: true, promoted: false, user };
};

module.exports = { seedAdmin, MIN_ADMIN_PASSWORD_LENGTH };
