const Student = require('../models/Student');

// Escape special regex characters for safe case-insensitive filtering.
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// CREATE STUDENT
exports.createStudent = async (req, res, next) => {
  try {
    const student = await Student.create(req.studentData || req.body);
    res.location(`${req.baseUrl}/${student.id}`).status(201).json(student);
  } catch (error) {
    next(error);
  }
};

// GET ALL STUDENTS (supports optional filtering and pagination query params)
exports.getStudents = async (req, res, next) => {
  try {
    const filter = {};

    if (typeof req.query.course === 'string' && req.query.course.trim()) {
      filter.course = new RegExp(escapeRegex(req.query.course.trim()), 'i');
    }

    if (typeof req.query.name === 'string' && req.query.name.trim()) {
      filter.name = new RegExp(escapeRegex(req.query.name.trim()), 'i');
    }

    if (typeof req.query.email === 'string' && req.query.email.trim()) {
      filter.email = new RegExp(escapeRegex(req.query.email.trim()), 'i');
    }

    if (req.query.yearLevel !== undefined && String(req.query.yearLevel).trim() !== '') {
      const year = Number(req.query.yearLevel);
      if (Number.isInteger(year)) {
        filter.yearLevel = year;
      }
    }

    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const pattern = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [
        { name: pattern },
        { course: pattern },
        { email: pattern },
        { contact: pattern }
      ];
    }

    let query = Student.find(filter).sort({ createdAt: -1, _id: -1 });

    // Optional pagination: ?page=1&limit=10
    if (req.query.page !== undefined || req.query.limit !== undefined) {
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
      query = query.skip((page - 1) * limit).limit(limit);
    }

    const students = await query;
    res.status(200).json(students);
  } catch (error) {
    next(error);
  }
};

// GET STUDENT BY ID
exports.getStudentById = async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) {
      return res.status(404).json({ message: 'Student not found.' });
    }
    res.status(200).json(student);
  } catch (error) {
    next(error);
  }
};

// UPDATE STUDENT
exports.updateStudent = async (req, res, next) => {
  try {
    const student = await Student.findByIdAndUpdate(
      req.params.id,
      { $set: req.studentData || req.body },
      { returnDocument: 'after', runValidators: true }
    );
    if (!student) {
      return res.status(404).json({ message: 'Student not found.' });
    }
    res.status(200).json(student);
  } catch (error) {
    next(error);
  }
};

// DELETE STUDENT
exports.deleteStudent = async (req, res, next) => {
  try {
    const student = await Student.findByIdAndDelete(req.params.id);
    if (!student) {
      return res.status(404).json({ message: 'Student not found.' });
    }
    res.status(204).end();
  } catch (error) {
    next(error);
  }
};
