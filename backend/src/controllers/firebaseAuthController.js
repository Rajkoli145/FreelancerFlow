const admin = require('firebase-admin');
const jwt = require('jsonwebtoken');
const User = require('../models/user');
const { jwtSecret, jwtExpire } = require('../config/config');
const { catchAsync } = require('../middleware/errorMiddleware');
const { AuthenticationError } = require('../utils/errors');

/**
 * @swagger
 * /api/auth/firebase:
 *   post:
 *     summary: Login or Signup with Firebase OAuth (Google, GitHub)
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application: json
 *         schema:
 *           type: object
 *           required:
 *             - token
 *           properties:
 *             token:
 *               type: string
 *               description: Firebase ID Token obtained from frontend
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application: json
 *           schema:
 *             type: object
 *             properties:
 *               success:
 *                 type: boolean
 *               data:
 *                 type: object
 *                 properties:
 *                   user:
 *                     $ref: '#/components/schemas/User'
 *                   token:
 *                     type: string
 *       401:
 *         description: Authentication failed
 *         content:
 *           application: json
 *           schema:
 *             $ref: '#/components/schemas/Error'
 */
const firebaseAuth = catchAsync(async (req, res, next) => {
  const { token: idToken } = req.body;

  if (!idToken) {
    throw new AuthenticationError('Firebase ID Token is required');
  }

  try {
    // Verify the token with Firebase
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    const { uid, email, name, picture, email_verified: emailVerified, firebase } = decodedToken;
    if (!uid || !email) {
      throw new AuthenticationError('Firebase account must provide an email address');
    }
    const provider = firebase?.sign_in_provider || 'password';

    // Map firebase provider to our authProvider enum
    let authProvider = 'email';
    if (provider.includes('google')) authProvider = 'google';
    if (provider.includes('github')) authProvider = 'github';

    // Match the Firebase UID first. An unverified email/password account must
    // never take over an older MongoDB account with the same email address.
    let user = await User.findOne({ firebaseUid: uid });
    if (!user) user = await User.findOne({ email: email.toLowerCase() });

    if (user && user.firebaseUid && user.firebaseUid !== uid) {
      throw new AuthenticationError('This email is already linked to another account');
    }
    if (user && !user.firebaseUid && !emailVerified && String(user._id) !== uid) {
      throw new AuthenticationError('Verify your email before linking this account');
    }

    if (!user) {
      const requestedRate = Number(req.body.defaultHourlyRate);
      user = await User.create({
        fullName: name || req.body.fullName?.trim() || email.split('@')[0],
        email: email.toLowerCase(),
        firebaseUid: uid,
        authProvider,
        profilePhoto: picture,
        defaultHourlyRate: Number.isFinite(requestedRate) && requestedRate >= 0 ? requestedRate : 0,
        currency: req.body.currency || 'INR',
      });
    } else {
      // Update existing user with firebase info if not already present
      if (!user.firebaseUid) {
        user.firebaseUid = uid;
        user.authProvider = authProvider;
        if (picture) user.profilePhoto = picture;
        await user.save();
      }
    }

    // Generate our own JWT for the user
    const appToken = jwt.sign({ id: user._id }, jwtSecret, {
      expiresIn: jwtExpire,
    });

    res.status(200).json({
      success: true,
      data: {
        user: {
          id: user._id,
          fullName: user.fullName,
          email: user.email,
          profilePhoto: user.profilePhoto,
          role: user.role,
          authProvider: user.authProvider,
          currency: user.currency,
          defaultHourlyRate: user.defaultHourlyRate,
        },
        token: appToken,
      },
    });
  } catch (error) {
    console.error('Firebase Auth Error:', error);
    throw new AuthenticationError('Authentication failed: ' + error.message);
  }
});

module.exports = { firebaseAuth };
