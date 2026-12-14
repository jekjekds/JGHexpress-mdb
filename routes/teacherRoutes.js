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

// Teacher endpoints are strictly for Teacher accounts (Students get 403 Forbidden)
router.use(requireAuth, requireRole('teacher'));

// CREATE
router.post('/', validateTeacher, createTeacher);

// READ ALL
router.get('/', getTeachers);

// READ ONE (by ID)
router.get('/:id', getTeacherById);

// UPDATE
router.put('/:id', validateTeacher, updateTeacher);

// DELETE
router.delete('/:id', deleteTeacher);

module.exports = router;
