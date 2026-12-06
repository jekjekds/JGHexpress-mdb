const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/authMiddleware');
const validateTeacher = require('../middleware/validateTeacher');
const {
  createTeacher,
  getTeachers,
  getTeacherById,
  updateTeacher,
  deleteTeacher
} = require('../controllers/teacherController');

// Require login for all teacher endpoints
router.use(requireAuth);

// READ ALL & READ ONE (both teachers and students can view faculty directory)
router.get('/', getTeachers);
router.get('/:id', getTeacherById);

// CREATE, UPDATE, DELETE (restricted to teacher role)
router.post('/', requireRole('teacher'), validateTeacher, createTeacher);
router.put('/:id', requireRole('teacher'), validateTeacher, updateTeacher);
router.delete('/:id', requireRole('teacher'), deleteTeacher);

module.exports = router;
