// Auth DOM elements
const authView = document.querySelector('#auth-view');
const appView = document.querySelector('#app-view');
const tabLogin = document.querySelector('#tab-login');
const tabRegister = document.querySelector('#tab-register');
const authTitle = document.querySelector('#auth-title');
const authSubtitle = document.querySelector('#auth-subtitle');
const authMessage = document.querySelector('#auth-message');
const loginForm = document.querySelector('#login-form');
const registerForm = document.querySelector('#register-form');
const logoutButton = document.querySelector('#logout-button');
const userAvatar = document.querySelector('#user-avatar');
const userNameEl = document.querySelector('#user-name');
const userEmailEl = document.querySelector('#user-email');
const roleBadge = document.querySelector('#role-badge');
const roleBadgeText = document.querySelector('#role-badge-text');

// Hero & directory elements
const heroKicker = document.querySelector('#hero-kicker');
const heroTitle = document.querySelector('#hero-title');
const heroSubtitle = document.querySelector('#hero-subtitle');
const addStudentLabel = document.querySelector('#add-student-label');
const stat1Label = document.querySelector('#stat-1-label');
const stat1Hint = document.querySelector('#stat-1-hint');
const directoryTitle = document.querySelector('#directory-title');
const directorySub = document.querySelector('#directory-sub');

// Student CRUD & modal elements
const form = document.querySelector('#student-form');
const list = document.querySelector('#student-list');
const message = document.querySelector('#message');
const saveButton = document.querySelector('#save-button');
const cancelButton = document.querySelector('#cancel-edit');
const search = document.querySelector('#search');
const filterCourse = document.querySelector('#filter-course');
const filterYear = document.querySelector('#filter-year');
const clearFiltersBtn = document.querySelector('#clear-filters');
const dialog = document.querySelector('#delete-dialog');
const studentDialog = document.querySelector('#student-dialog');
const closeStudentButton = document.querySelector('#close-student-dialog');
const formMessage = document.querySelector('#form-message');

let currentUser = null;
let students = [];
let editingId = null;
let deletingId = null;
let busy = false;
let authBusy = false;
let loadSequence = 0;
let toastTimer = null;

const isTeacher = () => currentUser?.role === 'teacher';

function initials(name) {
  return String(name || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(word => word[0] || '')
    .join('')
    .toUpperCase() || 'U';
}

function showAuthAlert(text, success = false) {
  if (!text) {
    authMessage.hidden = true;
    authMessage.textContent = '';
    authMessage.classList.remove('success');
    return;
  }
  authMessage.textContent = text;
  authMessage.classList.toggle('success', success);
  authMessage.hidden = false;
}

function notify(text, error = false) {
  if (error && studentDialog.open) {
    formMessage.textContent = text;
    formMessage.hidden = false;
    return;
  }
  clearTimeout(toastTimer);
  message.textContent = text;
  message.classList.toggle('error', error);
  message.hidden = false;
  toastTimer = setTimeout(() => {
    message.hidden = true;
  }, 4200);
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options
  });
  if (response.status === 204) return null;
  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  if (response.status === 401 && !url.startsWith('/api/auth/')) {
    handleUnauthenticated(data.message || 'Your session has ended. Please sign in again.');
    throw new Error(data.message || 'Please sign in to continue.');
  }
  if (!response.ok) {
    throw new Error(data.message || 'The request could not be completed.');
  }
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

function setAuthMode(mode) {
  const isRegister = mode === 'register';
  tabLogin.classList.toggle('active', !isRegister);
  tabRegister.classList.toggle('active', isRegister);
  tabLogin.setAttribute('aria-selected', String(!isRegister));
  tabRegister.setAttribute('aria-selected', String(isRegister));
  loginForm.hidden = isRegister;
  registerForm.hidden = !isRegister;
  authTitle.textContent = isRegister ? 'Create your account' : 'Welcome back';
  authSubtitle.textContent = isRegister
    ? 'Choose Student or Teacher role to start using your workspace.'
    : 'Sign in as a Student or Teacher to open your workspace.';
  showAuthAlert('');
  const firstInput = (isRegister ? registerForm : loginForm).querySelector('input:not([type="radio"])');
  if (firstInput) firstInput.focus();
}

function setAuthBusy(value) {
  authBusy = value;
  for (const el of authView.querySelectorAll('input, button')) {
    el.disabled = value;
  }
}

function updateRoleUI() {
  const teacher = isTeacher();
  roleBadge.className = `role-pill ${teacher ? 'teacher' : 'student'}`;
  roleBadgeText.textContent = teacher ? 'Teacher' : 'Student';

  heroKicker.textContent = teacher ? 'TEACHER WORKSPACE' : 'STUDENT WORKSPACE';
  heroTitle.innerHTML = teacher
    ? 'Student records<span class="accent-dot">.</span>'
    : 'My student records<span class="accent-dot">.</span>';
  heroSubtitle.textContent = teacher
    ? 'View, add, update, and manage all registered student records.'
    : 'Create, view, update, and manage your own student records.';

  addStudentLabel.textContent = teacher ? 'Add student' : 'Add my record';
  stat1Label.textContent = teacher ? 'TOTAL STUDENTS' : 'MY RECORDS';
  stat1Hint.textContent = teacher ? 'Registered in directory' : 'Linked to your account';
  directoryTitle.textContent = teacher ? 'Student directory' : 'My student records';
  directorySub.textContent = teacher
    ? 'All registered student records synced with MongoDB.'
    : 'Only your personal student records are shown here.';
}

function enterApp(user) {
  currentUser = user;
  userAvatar.textContent = initials(user.name);
  userNameEl.textContent = user.name;
  userEmailEl.textContent = user.email;
  authView.hidden = true;
  appView.hidden = false;
  showAuthAlert('');
  loginForm.reset();
  registerForm.reset();
  updateRoleUI();
}

function handleUnauthenticated(notice = '', isSuccess = false) {
  currentUser = null;
  students = [];
  if (studentDialog.open) studentDialog.close();
  if (dialog.open) dialog.close();
  appView.hidden = true;
  authView.hidden = false;
  setAuthMode('login');
  if (notice) showAuthAlert(notice, isSuccess);
}

function saveLabel(editing = false) {
  const span = cell('span', editing ? 'Save changes' : (isTeacher() ? 'Add student' : 'Save record'));
  saveButton.replaceChildren(icon(editing ? 'save' : 'add'), span);
}

function syncCourseFilter() {
  const previous = filterCourse.value;
  const courses = [...new Set(students.map(s => s.course.trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b)
  );
  filterCourse.replaceChildren(new Option('All courses', ''));
  for (const course of courses) {
    filterCourse.append(new Option(course, course));
  }
  filterCourse.value = courses.includes(previous) ? previous : '';
}

function updateStats() {
  document.querySelector('#student-count').textContent = students.length;
  const uniqueCourses = new Set(students.map(s => s.course.trim().toLowerCase()).filter(Boolean));
  document.querySelector('#course-count').textContent = uniqueCourses.size;

  const yearSummary = document.querySelector('#year-summary');
  const yearHint = document.querySelector('#year-hint');
  if (!students.length) {
    yearSummary.textContent = '0';
    yearHint.textContent = 'No records registered yet';
    return;
  }
  const years = [...new Set(students.map(s => Number(s.yearLevel)).filter(Boolean))].sort((a, b) => a - b);
  yearSummary.textContent = years.length === 1 ? `Year ${years[0]}` : `Yr ${years[0]}–${years[years.length - 1]}`;
  yearHint.textContent = `${years.length} year level${years.length === 1 ? '' : 's'} represented`;
}

function render() {
  updateStats();
  const teacher = isTeacher();
  const term = search.value.trim().toLowerCase();
  const selectedCourse = filterCourse.value;
  const selectedYear = filterYear.value;
  const hasFilters = Boolean(term || selectedCourse || selectedYear);
  clearFiltersBtn.hidden = !hasFilters;

  const filtered = students.filter(student => {
    if (selectedCourse && student.course.trim() !== selectedCourse) return false;
    if (selectedYear && String(student.yearLevel) !== selectedYear) return false;
    if (!term) return true;
    return [student.name, student.course, student.email, student.contact || '']
      .some(value => value.toLowerCase().includes(term));
  });

  list.replaceChildren();
  document.querySelector('#result-count').textContent = hasFilters
    ? `Showing ${filtered.length} matching student${filtered.length === 1 ? '' : 's'} out of ${students.length} total`
    : `Showing ${students.length} ${teacher ? 'registered' : 'personal'} student record${students.length === 1 ? '' : 's'}`;

  if (!filtered.length) {
    const row = document.createElement('tr');
    const empty = document.createElement('td');
    const illustration = icon(hasFilters ? 'search' : 'folder');
    illustration.classList.add('empty-icon');
    empty.append(
      illustration,
      cell('strong', hasFilters ? 'No matching students found' : (teacher ? 'No student records yet' : 'You have no student record yet')),
      cell(
        'p',
        hasFilters
          ? 'Try adjusting your search keywords or clearing active filters.'
          : (teacher
            ? 'Select Add student to register your first student record into MongoDB.'
            : 'Select Add my record to create your student details.')
      )
    );
    if (!hasFilters) {
      const link = cell('a', teacher ? 'Register your first student' : 'Create my student record');
      link.href = '#form-title';
      link.className = 'empty-link';
      empty.append(link);
    }
    empty.colSpan = 4;
    empty.className = 'empty';
    row.append(empty);
    list.append(row);
    return;
  }

  for (const student of filtered) {
    const row = document.createElement('tr');

    const identity = document.createElement('td');
    const profile = document.createElement('div');
    profile.className = 'student-profile';
    const avatar = cell('span', initials(student.name));
    avatar.className = `student-avatar tone-${student.name.length % 4}`;
    avatar.setAttribute('aria-hidden', 'true');
    const details = document.createElement('div');
    const nameEl = cell('span', student.name);
    nameEl.className = 'student-name';
    details.append(nameEl);
    if (student.createdAt) {
      const addedDate = new Date(student.createdAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
      const sub = cell('span', `Added ${addedDate}`);
      sub.className = 'student-meta-sub';
      details.append(sub);
    }
    profile.append(avatar, details);
    identity.append(profile);

    const program = document.createElement('td');
    const courseEl = cell('span', student.course);
    courseEl.className = 'course-name';
    const yearBadge = cell('span', `Year ${student.yearLevel}`);
    yearBadge.className = `year-badge y-${student.yearLevel}`;
    program.append(courseEl, yearBadge);

    const contact = document.createElement('td');
    const emailLink = cell('a', student.email);
    emailLink.href = `mailto:${student.email}`;
    emailLink.className = 'contact-email';
    const phoneEl = cell('span', student.contact || 'No contact number');
    phoneEl.className = 'contact-phone';
    contact.append(emailLink, phoneEl);

    const actions = document.createElement('td');
    const buttons = document.createElement('div');
    buttons.className = 'row-actions';
    for (const action of ['Edit', 'Delete']) {
      const button = document.createElement('button');
      button.type = 'button';
      button.append(icon(action.toLowerCase()), cell('span', action));
      button.className = action === 'Edit' ? 'action-edit' : 'delete-button';
      button.dataset.id = student._id;
      button.dataset.action = action.toLowerCase();
      button.setAttribute('aria-label', `${action} ${student.name}`);
      button.disabled = busy;
      buttons.append(button);
    }
    actions.append(buttons);

    row.append(identity, program, contact, actions);
    list.append(row);
  }
}

async function loadStudents() {
  const sequence = ++loadSequence;
  const result = await request('/students');
  if (sequence !== loadSequence) return;
  students = result;
  syncCourseFilter();
  render();
}

function resetForm() {
  formMessage.hidden = true;
  formMessage.textContent = '';
  editingId = null;
  form.reset();
  if (!isTeacher() && currentUser) {
    form.elements.name.value = currentUser.name;
    form.elements.email.value = currentUser.email;
  }
  document.querySelector('#form-title').textContent = isTeacher() ? 'Add a student' : 'Add my student record';
  document.querySelector('#form-description').textContent =
    "Fill in the student's academic and contact details below.";
  saveLabel(false);
}

function setBusy(value) {
  busy = value;
  form.querySelectorAll('input, button').forEach(el => { el.disabled = value; });
  document.querySelector('#refresh').disabled = value;
  closeStudentButton.disabled = value;
  document.querySelector('#open-add-student').disabled = value;
  render();
}

// ============================================================================
// AUTH EVENT LISTENERS
// ============================================================================
tabLogin.addEventListener('click', () => setAuthMode('login'));
tabRegister.addEventListener('click', () => setAuthMode('register'));

document.addEventListener('click', event => {
  const switchBtn = event.target.closest('[data-switch-auth]');
  if (switchBtn) {
    setAuthMode(switchBtn.dataset.switchAuth);
    return;
  }

  const toggleBtn = event.target.closest('[data-toggle-password]');
  if (toggleBtn) {
    const input = document.getElementById(toggleBtn.dataset.togglePassword);
    if (!input) return;
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    toggleBtn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
    const useEl = toggleBtn.querySelector('use');
    if (useEl) useEl.setAttribute('href', `/icons.svg#${showing ? 'eye' : 'eye-off'}`);
    return;
  }

  const trigger = event.target.closest('[data-open-student], a[href="#form-title"]');
  if (!trigger) return;
  event.preventDefault();
  if (busy || studentDialog.open) return;
  resetForm();
  studentDialog.showModal();
  form.elements.name.focus();
});

loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (authBusy) return;
  const email = loginForm.elements.email.value.trim();
  const password = loginForm.elements.password.value;
  if (!email || !password) {
    showAuthAlert('Please enter both your email address and password.');
    return;
  }
  showAuthAlert('');
  setAuthBusy(true);
  try {
    const data = await request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    enterApp(data.user);
    await loadStudents();
    notify(`Welcome back, ${data.user.name} (${data.user.role === 'teacher' ? 'Teacher' : 'Student'}).`);
  } catch (error) {
    showAuthAlert(error.message);
  } finally {
    setAuthBusy(false);
  }
});

registerForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (authBusy) return;
  const role = registerForm.elements.role.value || 'student';
  const name = registerForm.elements.name.value.trim();
  const email = registerForm.elements.email.value.trim();
  const password = registerForm.elements.password.value;
  const confirmPassword = registerForm.elements.confirmPassword.value;

  if (!name || !email || !password) {
    showAuthAlert('Please complete all required fields.');
    return;
  }
  if (password.length < 6) {
    showAuthAlert('Password must be at least 6 characters.');
    return;
  }
  if (password !== confirmPassword) {
    showAuthAlert('Passwords do not match. Please check and try again.');
    return;
  }

  showAuthAlert('');
  setAuthBusy(true);
  try {
    const data = await request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, role })
    });
    enterApp(data.user);
    await loadStudents();
    notify(`Account created as ${data.user.role === 'teacher' ? 'Teacher' : 'Student'}. Welcome, ${data.user.name}!`);
  } catch (error) {
    showAuthAlert(error.message);
  } finally {
    setAuthBusy(false);
  }
});

logoutButton.addEventListener('click', async () => {
  logoutButton.disabled = true;
  try {
    await request('/api/auth/logout', { method: 'POST' });
  } catch {
    // Proceed with local sign-out even if network request fails.
  } finally {
    logoutButton.disabled = false;
    handleUnauthenticated('You have been signed out.', true);
  }
});

// ============================================================================
// STUDENT CRUD EVENT LISTENERS
// ============================================================================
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
    students = isEditing
      ? students.map(student => (student._id === saved._id ? saved : student))
      : [saved, ...students];
    syncCourseFilter();
    resetForm();
    studentDialog.close();
    notify(isEditing ? 'Student details updated.' : 'Student record added.');
  } catch (error) {
    notify(error.message, true);
  } finally {
    setBusy(false);
  }
});

list.addEventListener('click', async event => {
  const button = event.target.closest('button[data-action]');
  if (!button || busy) return;
  const id = button.dataset.id;
  if (button.dataset.action === 'delete') {
    deletingId = id;
    const student = students.find(item => item._id === id);
    document.querySelector('#delete-description').textContent =
      `${student.name} (${student.course}) will be removed from your directory.`;
    dialog.returnValue = 'cancel';
    dialog.showModal();
    return;
  }

  setBusy(true);
  try {
    const student = await request(`/students/${id}`);
    editingId = id;
    for (const field of ['name', 'course', 'yearLevel', 'email', 'contact']) {
      form.elements[field].value = student[field] ?? '';
    }
    document.querySelector('#form-title').textContent = 'Edit student';
    document.querySelector('#form-description').textContent =
      'Update the details below and save your changes.';
    saveLabel(true);
    studentDialog.showModal();
  } catch (error) {
    notify(error.message, true);
  } finally {
    setBusy(false);
  }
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
    syncCourseFilter();
    if (editingId === id) resetForm();
    notify('Student record removed.');
  } catch (error) {
    notify(error.message, true);
  } finally {
    setBusy(false);
  }
});

function closeStudentDialog() {
  if (!busy) studentDialog.close();
}

closeStudentButton.addEventListener('click', closeStudentDialog);
cancelButton.addEventListener('click', closeStudentDialog);
studentDialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
studentDialog.addEventListener('close', () => { if (!studentDialog.open) resetForm(); });

search.addEventListener('input', render);
filterCourse.addEventListener('change', render);
filterYear.addEventListener('change', render);
clearFiltersBtn.addEventListener('click', () => {
  search.value = '';
  filterCourse.value = '';
  filterYear.value = '';
  render();
});

document.querySelector('#refresh').addEventListener('click', async () => {
  if (busy) return;
  setBusy(true);
  try {
    await loadStudents();
    notify('Directory refreshed.');
  } catch (error) {
    notify(error.message, true);
  } finally {
    setBusy(false);
  }
});

// ============================================================================
// INITIALIZE SESSION ON PAGE LOAD
// ============================================================================
async function bootstrap() {
  try {
    const data = await request('/api/auth/me');
    enterApp(data.user);
    await loadStudents();
  } catch {
    handleUnauthenticated();
  }
}

bootstrap();
