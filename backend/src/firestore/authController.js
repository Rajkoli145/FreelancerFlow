const admin = require('firebase-admin');
const jwt = require('jsonwebtoken');
const { jwtSecret, jwtExpire } = require('../config/config');
const { getFirestore } = require('../config/firestore');
const { catchAsync } = require('../middleware/errorMiddleware');
const { AuthenticationError, ValidationError } = require('../utils/errors');
const { fromSnapshot } = require('./store');

const publicUser = (user) => ({
  id: user._id,
  fullName: user.fullName,
  email: user.email,
  role: user.role,
  currency: user.currency,
  defaultHourlyRate: user.defaultHourlyRate,
  profilePhoto: user.profilePhoto,
  profilePicture: user.profilePicture,
  authProvider: user.authProvider,
});

exports.firebaseAuth = catchAsync(async (req, res) => {
  if (!req.body.token) throw new AuthenticationError('Firebase ID Token is required');
  const decoded = await admin.auth().verifyIdToken(req.body.token);
  if (!decoded.uid || !decoded.email) {
    throw new AuthenticationError('Firebase account must provide an email address');
  }
  const provider = decoded.firebase?.sign_in_provider || 'password';
  const authProvider = provider.includes('github') ? 'github'
    : provider.includes('google') ? 'google' : 'email';
  const ref = getFirestore().collection('users').doc(decoded.uid);
  let snapshot = await ref.get();
  if (!snapshot.exists) {
    const requestedRate = Number(req.body.defaultHourlyRate);
    const now = new Date();
    const user = {
      fullName: decoded.name || String(req.body.fullName || '').trim() || decoded.email.split('@')[0],
      email: decoded.email.toLowerCase(),
      firebaseUid: decoded.uid,
      authProvider,
      role: 'freelancer',
      currency: 'INR',
      defaultHourlyRate: Number.isFinite(requestedRate) && requestedRate >= 0 ? requestedRate : 0,
      profilePhoto: decoded.picture || null,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await ref.create(user);
    } catch (error) {
      // Two concurrent first sign-ins may race to create the same profile.
      if (error.code !== 6 && error.code !== 'already-exists') throw error;
    }
    snapshot = await ref.get();
  }
  const user = fromSnapshot(snapshot);
  const token = jwt.sign({ id: decoded.uid }, jwtSecret, { expiresIn: jwtExpire });
  res.json({ success: true, data: { user: publicUser(user), token } });
});

exports.getMe = catchAsync(async (req, res) => {
  res.json({ success: true, data: publicUser(req.user) });
});

exports.updateProfile = catchAsync(async (req, res) => {
  const { fullName, email, defaultHourlyRate, profilePicture, currency } = req.body;
  if (email && email.toLowerCase() !== req.user.email) {
    throw new ValidationError('Change your email address through Firebase Authentication');
  }
  const changes = {};
  if (fullName) changes.fullName = fullName.trim();
  if (defaultHourlyRate !== undefined) changes.defaultHourlyRate = defaultHourlyRate;
  if (profilePicture !== undefined) changes.profilePicture = profilePicture;
  if (currency) changes.currency = currency;
  changes.updatedAt = new Date();
  const ref = getFirestore().collection('users').doc(String(req.user._id));
  await ref.update(changes);
  res.json({
    success: true,
    data: publicUser({ ...req.user, ...changes }),
    message: 'Profile updated successfully',
  });
});

exports.emailPasswordMoved = catchAsync(async () => {
  throw new ValidationError('Use Firebase Authentication for email sign-in and password changes');
});
