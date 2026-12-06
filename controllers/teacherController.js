const Teacher = require('../models/Teacher');

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// CREATE TEACHER (teacher role only)
exports.createTeacher = async (req, res, next) => {
  try {
    const teacher = await Teacher.create({
      ...(req.teacherData || req.body),
      ownerId: req.user.id
    });
    res.location(`${req.baseUrl}/${teacher.id}`).status(201).json(teacher);
  } catch (error) {
    next(error);
  }
};

// GET ALL TEACHERS
exports.getTeachers = async (req, res, next) => {
  try {
    const conditions = [];

    if (typeof req.query.department === 'string' && req.query.department.trim()) {
      conditions.push({ department: new RegExp(escapeRegex(req.query.department.trim()), 'i') });
    }

    if (typeof req.query.subject === 'string' && req.query.subject.trim()) {
      conditions.push({ subject: new RegExp(escapeRegex(req.query.subject.trim()), 'i') });
    }

    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const pattern = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      conditions.push({
        $or: [
          { name: pattern },
          { department: pattern },
          { subject: pattern },
          { email: pattern },
          { contact: pattern }
        ]
      });
    }

    const filter = conditions.length > 1 ? { $and: conditions } : (conditions[0] || {});
    let query = Teacher.find(filter).sort({ createdAt: -1, _id: -1 });

    if (req.query.page !== undefined || req.query.limit !== undefined) {
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
      query = query.skip((page - 1) * limit).limit(limit);
    }

    const teachers = await query;
    res.status(200).json(teachers);
  } catch (error) {
    next(error);
  }
};

// GET TEACHER BY ID
exports.getTeacherById = async (req, res, next) => {
  try {
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) {
      return res.status(404).json({ message: 'Teacher not found.' });
    }
    res.status(200).json(teacher);
  } catch (error) {
    next(error);
  }
};

// UPDATE TEACHER (teacher role only)
exports.updateTeacher = async (req, res, next) => {
  try {
    const teacher = await Teacher.findByIdAndUpdate(
      req.params.id,
      { $set: req.teacherData || req.body },
      { returnDocument: 'after', runValidators: true }
    );
    if (!teacher) {
      return res.status(404).json({ message: 'Teacher not found.' });
    }
    res.status(200).json(teacher);
  } catch (error) {
    next(error);
  }
};

// DELETE TEACHER (teacher role only)
exports.deleteTeacher = async (req, res, next) => {
  try {
    const teacher = await Teacher.findByIdAndDelete(req.params.id);
    if (!teacher) {
      return res.status(404).json({ message: 'Teacher not found.' });
    }
    res.status(204).end();
  } catch (error) {
    next(error);
  }
};
