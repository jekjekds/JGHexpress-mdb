const Student = require('../models/Student');

// Validate and allow only student fields from req.body.
const validateStudent = (req, res, next) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ message: 'Please provide student details.' });
  }

  for (const field of ['name', 'course', 'email']) {
    if (typeof body[field] !== 'string' || !body[field].trim()) {
      return res.status(400).json({ message: `${field} is required and must be text.` });
    }
  }

  if (
    !['string', 'number'].includes(typeof body.yearLevel) ||
    !String(body.yearLevel).trim() ||
    !Number.isInteger(Number(body.yearLevel))
  ) {
    return res.status(400).json({ message: 'Year level must be a whole number from 1 to 6.' });
  }

  if (body.contact !== undefined && typeof body.contact !== 'string') {
    return res.status(400).json({ message: 'Contact must be text.' });
  }

  let status;
  if (body.status !== undefined && body.status !== '') {
    if (typeof body.status !== 'string' || !Student.ALLOWED_STATUSES.includes(body.status.trim())) {
      return res.status(400).json({
        message: `Status must be one of: ${Student.ALLOWED_STATUSES.join(', ')}.`
      });
    }
    status = body.status.trim();
  }

  let remarks;
  if (body.remarks !== undefined) {
    if (typeof body.remarks !== 'string') {
      return res.status(400).json({ message: 'Remarks must be text.' });
    }
    if (body.remarks.trim().length > 240) {
      return res.status(400).json({ message: 'Remarks must be 240 characters or fewer.' });
    }
    remarks = body.remarks.trim();
  }

  req.studentData = {
    name: body.name,
    course: body.course,
    yearLevel: Number(body.yearLevel),
    email: body.email,
    contact: body.contact || '',
    ...(status !== undefined ? { status } : {}),
    ...(remarks !== undefined ? { remarks } : {})
  };

  next();
};

module.exports = validateStudent;
