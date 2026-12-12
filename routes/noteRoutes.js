const express = require('express');
const {
  createNote,
  getNotes,
  getAllNotesAdmin,
  getNoteById,
  updateNote,
  deleteNote
} = require('../controllers/noteController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/all', authorizeRoles('admin'), getAllNotesAdmin);
router.post('/', createNote);
router.get('/', getNotes);
router.get('/:id', getNoteById);
router.put('/:id', updateNote);
router.delete('/:id', deleteNote);

module.exports = router;
