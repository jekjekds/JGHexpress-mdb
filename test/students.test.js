const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const mongoose = require('mongoose');
const app = require('../app');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const User = require('../models/User');

test('role-based authentication and Student/Teacher CRUD persist in MongoDB', async t => {
  // A unique database keeps the assignment's JGH untouched.
  const database = `student_crud_test_${Date.now()}_${process.pid}`;
  await mongoose.connect(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017', {
    dbName: database, serverSelectionTimeoutMS: 5000
  });
  const server = app.listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await once(server, 'listening');
  await Promise.all([Student.init(), Teacher.init(), User.init()]);
  const base = `http://127.0.0.1:${server.address().port}`;

  // Static page and assets
  const home = await fetch(base);
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.match(html, /id="login-form"/);
  assert.match(html, /id="student-form"/);
  assert.match(html, /id="teacher-form"/);
  assert.doesNotMatch(html, /studentId|Student ID|name, ID/);
  for (const asset of ['/app.js', '/styles.css']) {
    assert.equal((await fetch(base + asset)).status, 200);
  }

  // Unauthenticated access should be rejected with 401
  assert.equal((await fetch(`${base}/students`)).status, 401);
  assert.equal((await fetch(`${base}/api/teachers`)).status, 401);

  // Register a Teacher (admin-level access) and two Students
  const regTeacher = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Prof. Maria', email: 'teacher@example.com', password: 'password123', role: 'teacher' })
  });
  assert.equal(regTeacher.status, 201);
  const teacherAuth = await regTeacher.json();
  assert.equal(teacherAuth.user.role, 'teacher');

  const regStudent1 = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Student One', email: 'student1@example.com', password: 'password123', role: 'student' })
  });
  assert.equal(regStudent1.status, 201);
  const student1Auth = await regStudent1.json();
  assert.equal(student1Auth.user.role, 'student');

  const regStudent2 = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Student Two', email: 'student2@example.com', password: 'password123', role: 'student' })
  });
  assert.equal(regStudent2.status, 201);
  const student2Auth = await regStudent2.json();

  async function api(url, method = 'GET', body, token) {
    const response = await fetch(`${base}${url}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    return { status: response.status, data: response.status === 204 ? null : await response.json() };
  }

  // Student 1 creates own student record
  const s1Input = { name: 'Student One', course: 'BSIT', yearLevel: 3, email: 'student1@example.com', contact: '09170001111' };
  const s1Created = await api('/api/students', 'POST', s1Input, student1Auth.token);
  assert.equal(s1Created.status, 201);

  // Student 2 cannot see, edit, or delete Student 1's record
  assert.deepEqual((await api('/api/students', 'GET', undefined, student2Auth.token)).data, []);
  assert.equal((await api(`/api/students/${s1Created.data._id}`, 'GET', undefined, student2Auth.token)).status, 403);
  assert.equal((await api(`/api/students/${s1Created.data._id}`, 'PUT', s1Input, student2Auth.token)).status, 403);
  assert.equal((await api(`/api/students/${s1Created.data._id}`, 'DELETE', undefined, student2Auth.token)).status, 403);

  // Teacher sees ALL students (admin view) and can update/create/delete any student
  const teacherView = await api('/api/students', 'GET', undefined, teacherAuth.token);
  assert.equal(teacherView.status, 200);
  assert.equal(teacherView.data.length, 1);

  const teacherUpdatedS1 = await api(
    `/api/students/${s1Created.data._id}`,
    'PUT',
    { ...s1Input, yearLevel: 4 },
    teacherAuth.token
  );
  assert.equal(teacherUpdatedS1.status, 200);
  assert.equal(teacherUpdatedS1.data.yearLevel, 4);

  // Teacher CRUD on /api/teachers (students can only read, not write)
  const tInput = {
    name: 'Prof. Maria Santos',
    department: 'College of Computer Studies',
    subject: 'Elective 3',
    email: 'maria@example.com',
    contact: '09171234567'
  };
  assert.equal((await api('/api/teachers', 'POST', tInput, student1Auth.token)).status, 403);

  const tCreated = await api('/api/teachers', 'POST', tInput, teacherAuth.token);
  assert.equal(tCreated.status, 201);
  assert.equal((await api('/api/teachers', 'GET', undefined, student1Auth.token)).data.length, 1);
  assert.equal((await api(`/api/teachers/${tCreated.data._id}`, 'PUT', tInput, student1Auth.token)).status, 403);
  assert.equal((await api(`/api/teachers/${tCreated.data._id}`, 'DELETE', undefined, student1Auth.token)).status, 403);

  const tUpdated = await api(
    `/api/teachers/${tCreated.data._id}`,
    'PUT',
    { ...tInput, subject: 'Web & Mobile 1' },
    teacherAuth.token
  );
  assert.equal(tUpdated.status, 200);
  assert.equal(tUpdated.data.subject, 'Web & Mobile 1');

  assert.equal((await api(`/api/teachers/${tCreated.data._id}`, 'DELETE', undefined, teacherAuth.token)).status, 204);
  assert.equal((await api(`/api/students/${s1Created.data._id}`, 'DELETE', undefined, student1Auth.token)).status, 204);
});
