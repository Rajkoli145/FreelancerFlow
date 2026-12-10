const express = require("express");
const router = express.Router();
const config = require('../config/config');
const legacyAuth = require('../controllers/authController');
const legacyFirebaseAuth = require('../controllers/firebaseAuthController');
const firestoreAuth = config.dataStore === 'firestore' ? require('../firestore/authController') : null;
const { signup, login, getMe, updateProfile, updatePassword } = firestoreAuth
  ? {
    signup: firestoreAuth.emailPasswordMoved,
    login: firestoreAuth.emailPasswordMoved,
    getMe: firestoreAuth.getMe,
    updateProfile: firestoreAuth.updateProfile,
    updatePassword: firestoreAuth.emailPasswordMoved,
  }
  : legacyAuth;
const firebaseAuth = firestoreAuth ? firestoreAuth.firebaseAuth : legacyFirebaseAuth.firebaseAuth;
const { protect } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validateMiddleware');

// Signup route
router.post("/signup", validate('signup'), signup);

// Login route
router.post("/login", validate('login'), login);

// Firebase OAuth route (Google, GitHub)
router.post('/firebase', firebaseAuth);

// Get current user
router.get('/me', protect, getMe);

// Update profile
router.put('/profile', protect, validate('updateProfile'), updateProfile);

// Update password
router.put('/password', protect, validate('updatePassword'), updatePassword);

module.exports = router;
