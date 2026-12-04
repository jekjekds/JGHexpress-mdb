const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const mongoose = require('mongoose');
const app = require('../app');
const Student = require('../models/Student');

test('student CRUD persists in MongoDB and validates requests', async t => {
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
  await Student.init();
  const base = `http://127.0.0.1:${server.address().port}`;
  async function api(path = '', method = 'GET', body) {
    const response = await fetch(`${base}/students${path}`, {
      method, headers: { 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    return { status: response.status, data: response.status === 204 ? null : await response.json() };
  }
  const home = await fetch(base);
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.match(html, /id="student-form"/);
  assert.doesNotMatch(html, /studentId|Student ID|name, ID/);
  for (const asset of ['/app.js', '/styles.css']) assert.equal((await fetch(base + asset)).status, 200);
  assert.deepEqual((await api()).data, []);
  const input = { name: 'Juan Dela Cruz', course: 'BSIT', yearLevel: '3', email: 'JUAN@example.com', contact: '09171234567' };
  const created = await api('', 'POST', input);
  assert.equal(created.status, 201);
  const id = created.data._id;
  assert.match(id, /^[a-f0-9]{24}$/);
  assert.equal(created.data.studentId, undefined);
  assert.equal(created.data.email, 'juan@example.com');
  assert.equal(created.data.yearLevel, 3);
  assert.equal((await Student.findById(id).lean()).name, input.name);
  assert.equal((await api(`/${id}`)).data._id, id);
  assert.equal((await api()).data.length, 1);
  assert.equal((await api('', 'POST', { ...input, name: '' })).status, 400);
  assert.equal((await api('', 'POST', { ...input, email: 'invalid' })).status, 400);
  assert.equal((await api('', 'POST', { ...input, yearLevel: 2.5 })).status, 400);
  assert.equal((await api('', 'POST', { ...input, yearLevel: 7 })).status, 400);
  assert.equal((await api('', 'POST', { ...input, name: { $ne: '' } })).status, 400);
  assert.equal((await api('/bad-id')).status, 400);
  assert.equal((await api(`/${new mongoose.Types.ObjectId()}`)).status, 404);
  const updated = await api(`/${id}`, 'PUT', { ...input, name: 'Juan Santos', yearLevel: 4, _id: new mongoose.Types.ObjectId().toString() });
  assert.equal(updated.status, 200);
  assert.equal(updated.data._id, id);
  assert.equal(updated.data.name, 'Juan Santos');
  assert.equal((await api(`/${id}`, 'PUT', { ...input, yearLevel: 9 })).status, 400);
  assert.equal((await api(`/${id}`)).data.yearLevel, 4);
  // Reconnect to prove records live in MongoDB, not in server memory.
  await mongoose.disconnect();
  await mongoose.connect(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017', { dbName: database });
  assert.equal((await api(`/${id}`)).data.name, 'Juan Santos');
  const formResponse = await fetch(`${base}/students`, {
    method: 'POST', body: new URLSearchParams(input)
  });
  assert.equal(formResponse.status, 201);
  const second = await formResponse.json();
  assert.match(second._id, /^[a-f0-9]{24}$/);
  assert.notEqual(second._id, id);
  const updatedSecond = await api(`/${second._id}`, 'PUT', { ...input, studentId: 'IGNORED' });
  assert.equal(updatedSecond.status, 200);
  assert.equal(updatedSecond.data.studentId, undefined);
  assert.equal((await api(`/${id}`, 'DELETE')).status, 204);
  assert.equal((await api(`/${id}`)).status, 404);
  assert.equal((await api(`/${id}`, 'DELETE')).status, 404);
  assert.equal((await api(`/${id}`, 'PUT', input)).status, 404);
  assert.equal((await api(`/${second._id}`, 'DELETE')).status, 204);
  assert.deepEqual((await api()).data, []);
  const malformed = await fetch(`${base}/students`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
  assert.equal(malformed.status, 400);
});
