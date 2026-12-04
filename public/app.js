const form = document.querySelector('#student-form');
const list = document.querySelector('#student-list');
const message = document.querySelector('#message');
const saveButton = document.querySelector('#save-button');
const cancelButton = document.querySelector('#cancel-edit');
const search = document.querySelector('#search');
const dialog = document.querySelector('#delete-dialog');
const studentDialog = document.querySelector('#student-dialog');
const closeStudentButton = document.querySelector('#close-student-dialog');
const formMessage = document.querySelector('#form-message');
let students = [];
let editingId = null;
let deletingId = null;
let busy = false;
let loadSequence = 0;

function notify(text, error = false) {
  if (error && studentDialog.open) {
    formMessage.textContent = text;
    formMessage.hidden = false;
    return;
  }
  message.textContent = text;
  message.classList.toggle('error', error);
  message.hidden = false;
}

async function request(url, options) {
  const response = await fetch(url, options);
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'The request could not be completed.');
  return data;
}

function cell(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `/icons.svg#${name}`);
  svg.append(use);
  return svg;
}

function saveLabel(editing = false) {
  saveButton.replaceChildren(icon(editing ? 'save' : 'add'), document.createTextNode(editing ? 'Save changes' : 'Add student'));
}

function render() {
  const term = search.value.trim().toLowerCase();
  const filtered = students.filter(student =>
    [student.name, student.course, student.email, student.contact]
      .some(value => value.toLowerCase().includes(term)));
  list.replaceChildren();
  document.querySelector('#student-count').textContent = students.length;
  document.querySelector('#result-count').textContent = `Showing ${filtered.length} of ${students.length} students`;
  if (!filtered.length) {
    const row = document.createElement('tr');
    const empty = document.createElement('td');
    const illustration = icon(term ? 'search' : 'folder');
    illustration.classList.add('empty-icon');
    empty.append(illustration, cell('strong', term ? 'No matching students' : 'Your directory starts here'),
      cell('p', term ? 'Try a different name, course, or email.' : 'Select Add student to register your first student. Their details will appear here.'));
    if (!term) {
      const link = cell('a', 'Register your first student');
      link.href = '#form-title';
      link.className = 'empty-link';
      empty.append(link);
    }
    empty.colSpan = 4;
    empty.className = 'empty';
    row.append(empty);
    list.append(row);
  }
  for (const student of filtered) {
    const row = document.createElement('tr');
    const identity = document.createElement('td');
    const profile = document.createElement('div');
    profile.className = 'student-profile';
    const avatar = cell('span', student.name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase());
    avatar.className = `student-avatar tone-${student.name.length % 4}`;
    avatar.setAttribute('aria-hidden', 'true');
    const details = document.createElement('div');
    details.append(cell('strong', student.name));
    profile.append(avatar, details);
    identity.append(profile);
    const course = document.createElement('td');
    course.append(cell('strong', student.course), cell('small', `Year ${student.yearLevel}`));
    const contact = document.createElement('td');
    contact.append(cell('strong', student.email), cell('small', student.contact || 'No contact number'));
    const actions = document.createElement('td');
    const buttons = document.createElement('div');
    buttons.className = 'row-actions';
    for (const action of ['Edit', 'Delete']) {
      const button = cell('button', action);
      button.prepend(icon(action.toLowerCase()));
      button.type = 'button';
      button.className = action === 'Edit' ? 'secondary' : 'delete-button';
      button.dataset.id = student._id;
      button.dataset.action = action.toLowerCase();
      button.setAttribute('aria-label', `${action} ${student.name}`);
      button.disabled = busy;
      buttons.append(button);
    }
    actions.append(buttons);
    row.append(identity, course, contact, actions);
    list.append(row);
  }
}

async function loadStudents() {
  const sequence = ++loadSequence;
  const result = await request('/students');
  if (sequence !== loadSequence) return;
  students = result;
  render();
}

function resetForm() {
  formMessage.hidden = true;
  formMessage.textContent = '';
  editingId = null;
  form.reset();
  document.querySelector('#form-title').textContent = 'Add a student';
  document.querySelector('#form-description').textContent = 'Start with the details below.';
  saveLabel();
  cancelButton.hidden = false;
}

function setBusy(value) {
  busy = value;
  form.querySelectorAll('input, button').forEach(element => { element.disabled = value; });
  document.querySelector('#refresh').disabled = value;
  closeStudentButton.disabled = value;
  document.querySelector('#open-add-student').disabled = value;
  render();
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || !form.reportValidity()) return;
  const data = Object.fromEntries(new FormData(form));
  const isEditing = Boolean(editingId);
  formMessage.hidden = true;
  setBusy(true);
  try {
    const saved = await request(editingId ? `/students/${editingId}` : '/students', {
      method: editingId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    ++loadSequence;
    students = isEditing ? students.map(student => student._id === saved._id ? saved : student) : [saved, ...students];
    resetForm();
    studentDialog.close();
    notify(isEditing ? 'Student details updated.' : 'Student added to your directory.');
  } catch (error) { notify(error.message, true); }
  finally { setBusy(false); }
});

list.addEventListener('click', async event => {
  const button = event.target.closest('button[data-action]');
  if (!button || busy) return;
  const id = button.dataset.id;
  if (button.dataset.action === 'delete') {
    deletingId = id;
    const student = students.find(item => item._id === id);
    document.querySelector('#delete-description').textContent = `${student.name} will be removed from your directory.`;
    dialog.returnValue = 'cancel';
    dialog.showModal();
    return;
  }
  setBusy(true);
  try {
    // Fetch the latest saved values through the single-student READ endpoint.
    const student = await request(`/students/${id}`);
    editingId = id;
    for (const field of ['name', 'course', 'yearLevel', 'email', 'contact']) {
      form.elements[field].value = student[field];
    }
    document.querySelector('#form-title').textContent = 'Edit student';
    document.querySelector('#form-description').textContent = 'Update the details and save your changes.';
    saveLabel(true);
    cancelButton.hidden = false;
    studentDialog.showModal();
  } catch (error) { notify(error.message, true); }
  finally { setBusy(false); }
  if (editingId) form.elements.name.focus();
});

dialog.addEventListener('close', async () => {
  const id = deletingId;
  deletingId = null;
  if (dialog.returnValue !== 'delete' || !id) return;
  setBusy(true);
  try {
    await request(`/students/${id}`, { method: 'DELETE' });
    ++loadSequence;
    students = students.filter(student => student._id !== id);
    if (editingId === id) resetForm();
    notify('Student removed from your directory.');
  } catch (error) { notify(error.message, true); }
  finally { setBusy(false); }
});

document.addEventListener('click', event => {
  const trigger = event.target.closest('[data-open-student], a[href="#form-title"]');
  if (!trigger) return;
  event.preventDefault();
  if (busy || studentDialog.open) return;
  resetForm();
  studentDialog.showModal();
  form.elements.name.focus();
});

function closeStudentDialog() {
  if (!busy) studentDialog.close();
}
closeStudentButton.addEventListener('click', closeStudentDialog);
cancelButton.addEventListener('click', closeStudentDialog);
studentDialog.addEventListener('cancel', event => {
  if (busy) event.preventDefault();
});
studentDialog.addEventListener('close', () => {
  if (!studentDialog.open) resetForm();
});
search.addEventListener('input', render);
document.querySelector('#refresh').addEventListener('click', async () => {
  if (busy) return;
  setBusy(true);
  try { await loadStudents(); notify('Directory refreshed.'); }
  catch (error) { notify(error.message, true); }
  finally { setBusy(false); }
});
loadStudents().catch(error => {
  list.firstElementChild.firstElementChild.textContent = 'Could not load student records. Use Refresh to try again.';
  document.querySelector('#result-count').textContent = 'Directory unavailable';
  notify(error.message, true);
});
