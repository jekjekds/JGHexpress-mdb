// Validate and allow only teacher fields from req.body.
const validateTeacher = (req, res, next) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ message: 'Please provide teacher details.' });
  }

  for (const field of ['name', 'department', 'subject', 'email']) {
    if (typeof body[field] !== 'string' || !body[field].trim()) {
      return res.status(400).json({ message: `${field} is required and must be text.` });
    }
  }

  if (body.contact !== undefined && typeof body.contact !== 'string') {
    return res.status(400).json({ message: 'Contact must be text.' });
  }

  req.teacherData = {
    name: body.name.trim(),
    department: body.department.trim(),
    subject: body.subject.trim(),
    email: body.email.trim().toLowerCase(),
    contact: (body.contact || '').trim()
  };

  next();
};

module.exports = validateTeacher;
