const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/authMiddleware');
const validateStudent = require('../middleware/validateStudent');
const {
  createStudent,
  getStudents,
  getStudentById,
  updateStudent,
  deleteStudent
} = require('../controllers/studentController');

// Require authenticated session for all student CRUD operations
router.use(requireAuth);

// CREATE
router.post('/', validateStudent, createStudent);

// READ ALL
router.get('/', getStudents);

// READ ONE
router.get('/:id', getStudentById);

// UPDATE
router.put('/:id', validateStudent, updateStudent);

// DELETE
router.delete('/:id', deleteStudent);

module.exports = router;
