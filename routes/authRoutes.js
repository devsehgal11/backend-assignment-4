const express = require('express');
const {
  signup,
  login,
  logout,
  getProfile,
  listUsers
} = require('../controllers/authController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/signup', signup);
router.post('/login', login);
router.post('/logout', logout);
router.get('/me', authenticateToken, getProfile);
router.get('/users', authenticateToken, authorizeRoles('admin'), listUsers);

module.exports = router;
