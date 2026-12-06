const Student = require('../models/Student');

// Escape special regex characters for safe case-insensitive filtering.
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const isTeacher = req => req.user?.role === 'teacher';

const canAccessStudent = (req, student) => {
  if (isTeacher(req)) return true;
  if (!req.user || !student) return false;
  if (student.ownerId && String(student.ownerId) === req.user.id) return true;
  return student.email === req.user.email;
};

// Students cannot modify teacher-only fields (status, remarks).
const sanitizeForRole = (req, data) => {
  const payload = { ...data };
  if (!isTeacher(req)) {
    delete payload.status;
    delete payload.remarks;
  }
  return payload;
};

// CREATE STUDENT
exports.createStudent = async (req, res, next) => {
  try {
    const payload = {
      ...sanitizeForRole(req, req.studentData || req.body),
      ownerId: isTeacher(req) ? null : req.user.id
    };
    const student = await Student.create(payload);
    res.location(`${req.baseUrl}/${student.id}`).status(201).json(student);
  } catch (error) {
    next(error);
  }
};

// GET STUDENTS
// Teachers see ALL students; students see only their own records.
exports.getStudents = async (req, res, next) => {
  try {
    const conditions = [];

    if (!isTeacher(req)) {
      conditions.push({
        $or: [
          { ownerId: req.user.id },
          { email: req.user.email }
        ]
      });
    }

    if (typeof req.query.course === 'string' && req.query.course.trim()) {
      conditions.push({ course: new RegExp(escapeRegex(req.query.course.trim()), 'i') });
    }

    if (typeof req.query.name === 'string' && req.query.name.trim()) {
      conditions.push({ name: new RegExp(escapeRegex(req.query.name.trim()), 'i') });
    }

    if (typeof req.query.email === 'string' && req.query.email.trim()) {
      conditions.push({ email: new RegExp(escapeRegex(req.query.email.trim()), 'i') });
    }

    if (typeof req.query.status === 'string' && Student.ALLOWED_STATUSES.includes(req.query.status.trim())) {
      conditions.push({ status: req.query.status.trim() });
    }

    if (req.query.yearLevel !== undefined && String(req.query.yearLevel).trim() !== '') {
      const year = Number(req.query.yearLevel);
      if (Number.isInteger(year)) {
        conditions.push({ yearLevel: year });
      }
    }

    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const pattern = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      conditions.push({
        $or: [
          { name: pattern },
          { course: pattern },
          { email: pattern },
          { contact: pattern },
          { remarks: pattern }
        ]
      });
    }

    const filter = conditions.length > 1 ? { $and: conditions } : (conditions[0] || {});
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
    if (!canAccessStudent(req, student)) {
      return res.status(403).json({ message: 'You can only view your own student records.' });
    }
    res.status(200).json(student);
  } catch (error) {
    next(error);
  }
};

// UPDATE STUDENT
exports.updateStudent = async (req, res, next) => {
  try {
    const existing = await Student.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Student not found.' });
    }
    if (!canAccessStudent(req, existing)) {
      return res.status(403).json({ message: 'You can only update your own student records.' });
    }

    const updates = sanitizeForRole(req, req.studentData || req.body);
    const student = await Student.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { returnDocument: 'after', runValidators: true }
    );
    res.status(200).json(student);
  } catch (error) {
    next(error);
  }
};

// DELETE STUDENT
exports.deleteStudent = async (req, res, next) => {
  try {
    const existing = await Student.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Student not found.' });
    }
    if (!canAccessStudent(req, existing)) {
      return res.status(403).json({ message: 'You can only delete your own student records.' });
    }

    await Student.findByIdAndDelete(req.params.id);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
};
