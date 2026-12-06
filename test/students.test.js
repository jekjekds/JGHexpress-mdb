const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const mongoose = require('mongoose');
const app = require('../app');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const User = require('../models/User');

test('Student and Teacher role registration, login, and CRUD persist in MongoDB', async t => {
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
  assert.doesNotMatch(html, /studentId|Student ID|name, ID/);
  for (const asset of ['/app.js', '/styles.css']) {
    assert.equal((await fetch(base + asset)).status, 200);
  }

  // Unauthenticated access rejected
  assert.equal((await fetch(`${base}/students`)).status, 401);

  // Register a Teacher and two Students
  const regTeacher = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Prof. Maria', email: 'teacher@jgh.edu', password: 'password123', role: 'teacher' })
  });
  assert.equal(regTeacher.status, 201);
  const teacherAuth = await regTeacher.json();
  assert.equal(teacherAuth.user.role, 'teacher');

  const regStudent1 = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Juan Dela Cruz', email: 'juan@jgh.edu', password: 'password123', role: 'student' })
  });
  assert.equal(regStudent1.status, 201);
  const student1Auth = await regStudent1.json();
  assert.equal(student1Auth.user.role, 'student');

  const regStudent2 = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Maria Clara', email: 'maria@jgh.edu', password: 'password123', role: 'student' })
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

  // Student 1 creates own record (teacher-only fields status/remarks are ignored for students)
  const s1Input = { name: 'Juan Dela Cruz', course: 'BSIT', yearLevel: 3, email: 'juan@jgh.edu', contact: '09171234567' };
  const s1Created = await api('/api/students', 'POST', { ...s1Input, status: 'Graduated', remarks: 'Self note' }, student1Auth.token);
  assert.equal(s1Created.status, 201);
  assert.equal(s1Created.data.status, 'Enrolled');
  assert.equal(s1Created.data.remarks, '');
  assert.equal((await api('/api/students', 'GET', undefined, student1Auth.token)).data.length, 1);

  // Student 2 cannot view, edit, or delete Student 1's record
  assert.deepEqual((await api('/api/students', 'GET', undefined, student2Auth.token)).data, []);
  assert.equal((await api(`/api/students/${s1Created.data._id}`, 'GET', undefined, student2Auth.token)).status, 403);
  assert.equal((await api(`/api/students/${s1Created.data._id}`, 'PUT', s1Input, student2Auth.token)).status, 403);
  assert.equal((await api(`/api/students/${s1Created.data._id}`, 'DELETE', undefined, student2Auth.token)).status, 403);

  // Teacher sees ALL students and can set Academic Status & Teacher Remarks
  const teacherList = await api('/api/students', 'GET', undefined, teacherAuth.token);
  assert.equal(teacherList.data.length, 1);

  const teacherUpdated = await api(
    `/api/students/${s1Created.data._id}`,
    'PUT',
    { ...s1Input, yearLevel: 4, status: 'Graduated', remarks: 'Dean Lister' },
    teacherAuth.token
  );
  assert.equal(teacherUpdated.status, 200);
  assert.equal(teacherUpdated.data.yearLevel, 4);
  assert.equal(teacherUpdated.data.status, 'Graduated');
  assert.equal(teacherUpdated.data.remarks, 'Dean Lister');

  const teacherAdded = await api(
    '/api/students',
    'POST',
    { name: 'Maria Clara', course: 'BSCS', yearLevel: 2, email: 'maria@jgh.edu', contact: '' },
    teacherAuth.token
  );
  assert.equal(teacherAdded.status, 201);
  assert.equal((await api('/api/students', 'GET', undefined, teacherAuth.token)).data.length, 2);

  // Student 2 can now see the record created for her email by the Teacher
  assert.equal((await api('/api/students', 'GET', undefined, student2Auth.token)).data.length, 1);

  // Teacher List CRUD is strictly Teacher-only (Students get 403 on all teacher routes)
  const tInput = {
    name: 'Prof. Maria Santos',
    department: 'College of Computer Studies',
    subject: 'Elective 3',
    email: 'maria.prof@jgh.edu',
    contact: '09171234567'
  };
  assert.equal((await api('/api/teachers', 'GET', undefined, student1Auth.token)).status, 403);
  assert.equal((await api('/api/teachers', 'POST', tInput, student1Auth.token)).status, 403);

  const tCreated = await api('/api/teachers', 'POST', tInput, teacherAuth.token);
  assert.equal(tCreated.status, 201);
  assert.equal((await api('/api/teachers', 'GET', undefined, teacherAuth.token)).data.length, 1);
  const tUpdated = await api(
    `/api/teachers/${tCreated.data._id}`,
    'PUT',
    { ...tInput, subject: 'Web & Mobile 1' },
    teacherAuth.token
  );
  assert.equal(tUpdated.status, 200);
  assert.equal(tUpdated.data.subject, 'Web & Mobile 1');
  assert.equal((await api(`/api/teachers/${tCreated.data._id}`, 'DELETE', undefined, teacherAuth.token)).status, 204);

  // Delete cleanup
  assert.equal((await api(`/api/students/${s1Created.data._id}`, 'DELETE', undefined, student1Auth.token)).status, 204);
  assert.equal((await api(`/api/students/${teacherAdded.data._id}`, 'DELETE', undefined, teacherAuth.token)).status, 204);
  assert.deepEqual((await api('/api/students', 'GET', undefined, teacherAuth.token)).data, []);
});
