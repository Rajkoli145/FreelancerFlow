const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { getDashboardStats } = process.env.DATA_STORE === 'firestore'
  ? require('../firestore/dashboardController')
  : require('../controllers/dashboardController');

// Get dashboard statistics
router.get('/stats', protect, getDashboardStats);

module.exports = router;
