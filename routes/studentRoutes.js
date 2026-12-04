const express = require('express');
const router = express.Router();
const validateStudent = require('../middleware/validateStudent');
const {
  createStudent,
  getStudents,
  getStudentById,
  updateStudent,
  deleteStudent
} = require('../controllers/studentController');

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
