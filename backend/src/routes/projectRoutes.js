const express = require("express");
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const {
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  deleteProject,
  getProjectStats,
  getProjectStatsById
} = process.env.DATA_STORE === 'firestore'
  ? require('../firestore/projectController')
  : require('../controllers/projectController');

// Get project statistics (must be before /:id route)
router.get('/stats', protect, getProjectStats);

// Create a new project
router.post('/', protect, validate('createProject'), createProject);

// Get all projects for the authenticated user
router.get('/', protect, getProjects);

// Get a single project by ID
router.get('/:id', protect, getProjectById);

// Get project statistics by ID
router.get('/:id/stats', protect, getProjectStatsById);

// Update a project by ID
router.put('/:id', protect, validate('updateProject'), updateProject);

// Delete a project by ID
router.delete('/:id', protect, deleteProject);

module.exports = router;
