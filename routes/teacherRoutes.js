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

router.post('/', validateTeacher, createTeacher);
router.get('/', getTeachers);
router.get('/:id', getTeacherById);
router.put('/:id', validateTeacher, updateTeacher);
router.delete('/:id', deleteTeacher);

module.exports = router;
