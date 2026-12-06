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

// Workspace tabs & hero elements
const heroKicker = document.querySelector('#hero-kicker');
const heroTitle = document.querySelector('#hero-title');
const heroSubtitle = document.querySelector('#hero-subtitle');
const openAddStudentBtn = document.querySelector('#open-add-student');
const addStudentLabel = document.querySelector('#add-student-label');
const openAddTeacherBtn = document.querySelector('#open-add-teacher');
const readonlyPill = document.querySelector('#readonly-pill');
const viewTabStudents = document.querySelector('#view-tab-students');
const viewTabTeachers = document.querySelector('#view-tab-teachers');
const tabStudentsLabel = document.querySelector('#tab-students-label');
const tabTeachersLabel = document.querySelector('#tab-teachers-label');
const tabStudentCount = document.querySelector('#tab-student-count');
const tabTeacherCount = document.querySelector('#tab-teacher-count');
const studentsPanel = document.querySelector('#students-panel');
const teachersPanel = document.querySelector('#teachers-panel');

// KPI stat elements
const stat1Label = document.querySelector('#stat-1-label');
const stat1Value = document.querySelector('#student-count');
const stat1Hint = document.querySelector('#stat-1-hint');
const stat2Label = document.querySelector('#stat-2-label');
const stat2Value = document.querySelector('#course-count');
const stat2Hint = document.querySelector('#stat-2-hint');
const stat3Label = document.querySelector('#stat-3-label');
const stat3Value = document.querySelector('#year-summary');
const stat3Hint = document.querySelector('#year-hint');

// Student directory & modal elements
const form = document.querySelector('#student-form');
const list = document.querySelector('#student-list');
const directoryTitle = document.querySelector('#directory-title');
const directorySub = document.querySelector('#directory-sub');
const message = document.querySelector('#message');
const saveButton = document.querySelector('#save-button');
const cancelButton = document.querySelector('#cancel-edit');
const search = document.querySelector('#search');
const filterCourse = document.querySelector('#filter-course');
const filterYear = document.querySelector('#filter-year');
const clearFiltersBtn = document.querySelector('#clear-filters');
const studentDialog = document.querySelector('#student-dialog');
const closeStudentButton = document.querySelector('#close-student-dialog');
const formMessage = document.querySelector('#form-message');

// Teacher directory & modal elements
const teacherForm = document.querySelector('#teacher-form');
const teacherList = document.querySelector('#teacher-list');
const teacherDirectoryTitle = document.querySelector('#teacher-directory-title');
const teacherDirectorySub = document.querySelector('#teacher-directory-sub');
const teacherActionsHead = document.querySelector('#teacher-actions-head');
const teacherSearch = document.querySelector('#teacher-search');
const filterDepartment = document.querySelector('#filter-department');
const clearTeacherFiltersBtn = document.querySelector('#clear-teacher-filters');
const teacherDialog = document.querySelector('#teacher-dialog');
const closeTeacherButton = document.querySelector('#close-teacher-dialog');
const cancelTeacherButton = document.querySelector('#cancel-teacher-edit');
const saveTeacherButton = document.querySelector('#save-teacher-button');
const teacherFormMessage = document.querySelector('#teacher-form-message');

// Shared delete confirmation modal
const dialog = document.querySelector('#delete-dialog');

let currentUser = null;
let activeView = 'students'; // 'students' | 'teachers'
let students = [];
let teachers = [];
let editingStudentId = null;
let editingTeacherId = null;
let deletingTarget = null; // { type: 'student' | 'teacher', id: string }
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
  if (error && teacherDialog.open) {
    teacherFormMessage.textContent = text;
    teacherFormMessage.hidden = false;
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
    ? 'Choose Student or Teacher role to open your dedicated portal.'
    : 'Sign in as a student or teacher to open your workspace.';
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

function updateRoleChrome() {
  const teacher = isTeacher();
  roleBadge.className = `role-pill ${teacher ? 'teacher' : 'student'}`;
  roleBadgeText.textContent = teacher ? 'Teacher · Admin' : 'Student';

  tabStudentsLabel.textContent = teacher ? 'Students Directory' : 'My Student Records';
  tabTeachersLabel.textContent = teacher ? 'Teachers Directory' : 'Faculty Directory';

  directoryTitle.textContent = teacher ? 'Student directory' : 'My student records';
  directorySub.textContent = teacher
    ? 'Admin view — manage all registered student records synced with MongoDB.'
    : 'Manage your own student profile and enrollment records.';

  teacherDirectoryTitle.textContent = teacher ? 'Teacher directory' : 'Faculty directory';
  teacherDirectorySub.textContent = teacher
    ? 'Manage faculty profiles, departments, and handled subjects.'
    : 'Browse instructors and their departments (read-only for students).';

  teacherActionsHead.hidden = !teacher;
  addStudentLabel.textContent = teacher ? 'Add student' : 'Add my record';
}

function setActiveView(view) {
  activeView = view;
  const onStudents = view === 'students';
  const teacher = isTeacher();

  viewTabStudents.classList.toggle('active', onStudents);
  viewTabTeachers.classList.toggle('active', !onStudents);
  viewTabStudents.setAttribute('aria-selected', String(onStudents));
  viewTabTeachers.setAttribute('aria-selected', String(!onStudents));

  studentsPanel.hidden = !onStudents;
  teachersPanel.hidden = onStudents;

  if (onStudents) {
    heroKicker.textContent = teacher ? 'TEACHER ADMIN WORKSPACE' : 'STUDENT SELF-SERVICE';
    heroTitle.innerHTML = teacher
      ? 'Student records<span class="accent-dot">.</span>'
      : 'My student records<span class="accent-dot">.</span>';
    heroSubtitle.textContent = teacher
      ? 'Full admin CRUD access over all registered students in the directory.'
      : 'Create, update, and manage your own student information securely.';
    openAddStudentBtn.hidden = false;
    openAddTeacherBtn.hidden = true;
    readonlyPill.hidden = true;
  } else {
    heroKicker.textContent = teacher ? 'FACULTY MANAGEMENT' : 'FACULTY DIRECTORY';
    heroTitle.innerHTML = teacher
      ? 'Teacher directory<span class="accent-dot">.</span>'
      : 'Faculty directory<span class="accent-dot">.</span>';
    heroSubtitle.textContent = teacher
      ? 'Add, update, and organize faculty members, departments, and assigned subjects.'
      : 'View registered teachers, departments, and contact information.';
    openAddStudentBtn.hidden = true;
    openAddTeacherBtn.hidden = !teacher;
    readonlyPill.hidden = teacher;
  }

  updateStats();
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
  updateRoleChrome();
  setActiveView('students');
}

function handleUnauthenticated(notice = '', isSuccess = false) {
  currentUser = null;
  students = [];
  teachers = [];
  if (studentDialog.open) studentDialog.close();
  if (teacherDialog.open) teacherDialog.close();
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

function saveTeacherLabel(editing = false) {
  const span = cell('span', editing ? 'Save changes' : 'Add teacher');
  saveTeacherButton.replaceChildren(icon(editing ? 'save' : 'add'), span);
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

function syncDepartmentFilter() {
  const previous = filterDepartment.value;
  const departments = [...new Set(teachers.map(t => t.department.trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b)
  );
  filterDepartment.replaceChildren(new Option('All departments', ''));
  for (const dept of departments) {
    filterDepartment.append(new Option(dept, dept));
  }
  filterDepartment.value = departments.includes(previous) ? previous : '';
}

function updateStats() {
  tabStudentCount.textContent = students.length;
  tabTeacherCount.textContent = teachers.length;

  if (activeView === 'students') {
    stat1Label.textContent = isTeacher() ? 'TOTAL STUDENTS' : 'MY RECORDS';
    stat1Value.textContent = students.length;
    stat1Hint.textContent = isTeacher() ? 'Registered in directory' : 'Linked to your account';

    const uniqueCourses = new Set(students.map(s => s.course.trim().toLowerCase()).filter(Boolean));
    stat2Label.textContent = 'ACTIVE PROGRAMS';
    stat2Value.textContent = uniqueCourses.size;
    stat2Hint.textContent = 'Distinct academic courses';

    stat3Label.textContent = 'YEAR COVERAGE';
    if (!students.length) {
      stat3Value.textContent = '0';
      stat3Hint.textContent = 'No records registered yet';
    } else {
      const years = [...new Set(students.map(s => Number(s.yearLevel)).filter(Boolean))].sort((a, b) => a - b);
      stat3Value.textContent = years.length === 1 ? `Year ${years[0]}` : `Yr ${years[0]}–${years[years.length - 1]}`;
      stat3Hint.textContent = `${years.length} year level${years.length === 1 ? '' : 's'} represented`;
    }
  } else {
    stat1Label.textContent = 'TOTAL TEACHERS';
    stat1Value.textContent = teachers.length;
    stat1Hint.textContent = 'Registered faculty members';

    const uniqueDepts = new Set(teachers.map(t => t.department.trim().toLowerCase()).filter(Boolean));
    stat2Label.textContent = 'DEPARTMENTS';
    stat2Value.textContent = uniqueDepts.size;
    stat2Hint.textContent = 'Active academic departments';

    const uniqueSubjects = new Set(teachers.map(t => t.subject.trim().toLowerCase()).filter(Boolean));
    stat3Label.textContent = 'SUBJECTS HANDLED';
    stat3Value.textContent = uniqueSubjects.size;
    stat3Hint.textContent = 'Distinct courses & subjects';
  }
}

function renderStudents() {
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
    : `Showing ${students.length} ${isTeacher() ? 'registered' : 'personal'} student record${students.length === 1 ? '' : 's'}`;

  if (!filtered.length) {
    const row = document.createElement('tr');
    const empty = document.createElement('td');
    const illustration = icon(hasFilters ? 'search' : 'folder');
    illustration.classList.add('empty-icon');
    empty.append(
      illustration,
      cell('strong', hasFilters ? 'No matching students found' : (isTeacher() ? 'No student records yet' : 'You have no student record yet')),
      cell(
        'p',
        hasFilters
          ? 'Try adjusting your search keywords or clearing active filters.'
          : (isTeacher()
            ? 'Select Add student to register your first student record into MongoDB.'
            : 'Select Add my record to register your student details.')
      )
    );
    if (!hasFilters) {
      const link = cell('a', isTeacher() ? 'Register your first student' : 'Create my student record');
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

function renderTeachers() {
  const teacherCanEdit = isTeacher();
  const term = teacherSearch.value.trim().toLowerCase();
  const selectedDept = filterDepartment.value;
  const hasFilters = Boolean(term || selectedDept);
  clearTeacherFiltersBtn.hidden = !hasFilters;

  const filtered = teachers.filter(item => {
    if (selectedDept && item.department.trim() !== selectedDept) return false;
    if (!term) return true;
    return [item.name, item.department, item.subject, item.email, item.contact || '']
      .some(value => value.toLowerCase().includes(term));
  });

  teacherList.replaceChildren();
  document.querySelector('#teacher-result-count').textContent = hasFilters
    ? `Showing ${filtered.length} matching teacher${filtered.length === 1 ? '' : 's'} out of ${teachers.length} total`
    : `Showing ${teachers.length} registered teacher${teachers.length === 1 ? '' : 's'}`;

  const colSpan = teacherCanEdit ? 4 : 3;

  if (!filtered.length) {
    const row = document.createElement('tr');
    const empty = document.createElement('td');
    const illustration = icon(hasFilters ? 'search' : 'briefcase');
    illustration.classList.add('empty-icon');
    empty.append(
      illustration,
      cell('strong', hasFilters ? 'No matching teachers found' : 'No teachers registered yet'),
      cell(
        'p',
        hasFilters
          ? 'Try adjusting your search keywords or clearing the department filter.'
          : (teacherCanEdit
            ? 'Select Add teacher to register your first faculty member.'
            : 'Faculty members added by teachers will appear here.')
      )
    );
    if (!hasFilters && teacherCanEdit) {
      const link = cell('a', 'Add your first teacher');
      link.href = '#teacher-form-title';
      link.dataset.openTeacher = '';
      link.className = 'empty-link';
      empty.append(link);
    }
    empty.colSpan = colSpan;
    empty.className = 'empty';
    row.append(empty);
    teacherList.append(row);
    return;
  }

  for (const teacher of filtered) {
    const row = document.createElement('tr');

    const identity = document.createElement('td');
    const profile = document.createElement('div');
    profile.className = 'student-profile';
    const avatar = cell('span', initials(teacher.name));
    avatar.className = `student-avatar tone-${(teacher.name.length + 1) % 4}`;
    avatar.setAttribute('aria-hidden', 'true');
    const details = document.createElement('div');
    const nameEl = cell('span', teacher.name);
    nameEl.className = 'student-name';
    details.append(nameEl);
    if (teacher.createdAt) {
      const addedDate = new Date(teacher.createdAt).toLocaleDateString(undefined, {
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

    const deptCol = document.createElement('td');
    const deptEl = cell('span', teacher.department);
    deptEl.className = 'course-name';
    const subjBadge = cell('span', teacher.subject);
    subjBadge.className = 'subject-badge';
    deptCol.append(deptEl, subjBadge);

    const contact = document.createElement('td');
    const emailLink = cell('a', teacher.email);
    emailLink.href = `mailto:${teacher.email}`;
    emailLink.className = 'contact-email';
    const phoneEl = cell('span', teacher.contact || 'No contact number');
    phoneEl.className = 'contact-phone';
    contact.append(emailLink, phoneEl);

    row.append(identity, deptCol, contact);

    if (teacherCanEdit) {
      const actions = document.createElement('td');
      const buttons = document.createElement('div');
      buttons.className = 'row-actions';
      for (const action of ['Edit', 'Delete']) {
        const button = document.createElement('button');
        button.type = 'button';
        button.append(icon(action.toLowerCase()), cell('span', action));
        button.className = action === 'Edit' ? 'action-edit' : 'delete-button';
        button.dataset.id = teacher._id;
        button.dataset.action = action.toLowerCase();
        button.setAttribute('aria-label', `${action} ${teacher.name}`);
        button.disabled = busy;
        buttons.append(button);
      }
      actions.append(buttons);
      row.append(actions);
    }

    teacherList.append(row);
  }
}

function render() {
  updateStats();
  renderStudents();
  renderTeachers();
}

async function loadAllData() {
  const sequence = ++loadSequence;
  const [studentResult, teacherResult] = await Promise.all([
    request('/students'),
    request('/teachers')
  ]);
  if (sequence !== loadSequence) return;
  students = studentResult;
  teachers = teacherResult;
  syncCourseFilter();
  syncDepartmentFilter();
  render();
}

function resetStudentForm() {
  formMessage.hidden = true;
  formMessage.textContent = '';
  editingStudentId = null;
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

function resetTeacherForm() {
  teacherFormMessage.hidden = true;
  teacherFormMessage.textContent = '';
  editingTeacherId = null;
  teacherForm.reset();
  document.querySelector('#teacher-form-title').textContent = 'Add a teacher';
  document.querySelector('#teacher-form-description').textContent =
    "Register a faculty member's department, subject, and contact info.";
  saveTeacherLabel(false);
}

function setBusy(value) {
  busy = value;
  form.querySelectorAll('input, button').forEach(el => { el.disabled = value; });
  teacherForm.querySelectorAll('input, button').forEach(el => { el.disabled = value; });
  document.querySelector('#refresh').disabled = value;
  closeStudentButton.disabled = value;
  closeTeacherButton.disabled = value;
  openAddStudentBtn.disabled = value;
  openAddTeacherBtn.disabled = value;
  render();
}

// ============================================================================
// AUTH & GLOBAL CLICK LISTENERS
// ============================================================================
tabLogin.addEventListener('click', () => setAuthMode('login'));
tabRegister.addEventListener('click', () => setAuthMode('register'));
viewTabStudents.addEventListener('click', () => setActiveView('students'));
viewTabTeachers.addEventListener('click', () => setActiveView('teachers'));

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

  const studentTrigger = event.target.closest('[data-open-student], a[href="#form-title"]');
  if (studentTrigger) {
    event.preventDefault();
    if (busy || studentDialog.open) return;
    resetStudentForm();
    studentDialog.showModal();
    form.elements.name.focus();
    return;
  }

  const teacherTrigger = event.target.closest('[data-open-teacher]');
  if (teacherTrigger) {
    event.preventDefault();
    if (busy || !isTeacher() || teacherDialog.open) return;
    resetTeacherForm();
    teacherDialog.showModal();
    teacherForm.elements.name.focus();
  }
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
    await loadAllData();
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
    await loadAllData();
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
// STUDENT CRUD LISTENERS
// ============================================================================
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || !form.reportValidity()) return;
  const data = Object.fromEntries(new FormData(form));
  const isEditing = Boolean(editingStudentId);
  formMessage.hidden = true;
  setBusy(true);
  try {
    const saved = await request(editingStudentId ? `/students/${editingStudentId}` : '/students', {
      method: editingStudentId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    ++loadSequence;
    students = isEditing
      ? students.map(student => (student._id === saved._id ? saved : student))
      : [saved, ...students];
    syncCourseFilter();
    resetStudentForm();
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
    deletingTarget = { type: 'student', id };
    const student = students.find(item => item._id === id);
    document.querySelector('#delete-title').textContent = 'Remove student record?';
    document.querySelector('#delete-description').textContent =
      `${student.name} (${student.course}) will be removed from the student directory.`;
    document.querySelector('#confirm-delete').textContent = 'Delete student';
    dialog.returnValue = 'cancel';
    dialog.showModal();
    return;
  }

  setBusy(true);
  try {
    const student = await request(`/students/${id}`);
    editingStudentId = id;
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
  if (editingStudentId) form.elements.name.focus();
});

// ============================================================================
// TEACHER CRUD LISTENERS
// ============================================================================
teacherForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || !isTeacher() || !teacherForm.reportValidity()) return;
  const data = Object.fromEntries(new FormData(teacherForm));
  const isEditing = Boolean(editingTeacherId);
  teacherFormMessage.hidden = true;
  setBusy(true);
  try {
    const saved = await request(editingTeacherId ? `/teachers/${editingTeacherId}` : '/teachers', {
      method: editingTeacherId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    ++loadSequence;
    teachers = isEditing
      ? teachers.map(item => (item._id === saved._id ? saved : item))
      : [saved, ...teachers];
    syncDepartmentFilter();
    resetTeacherForm();
    teacherDialog.close();
    notify(isEditing ? 'Teacher details updated.' : 'Teacher added to directory.');
  } catch (error) {
    notify(error.message, true);
  } finally {
    setBusy(false);
  }
});

teacherList.addEventListener('click', async event => {
  const button = event.target.closest('button[data-action]');
  if (!button || busy || !isTeacher()) return;
  const id = button.dataset.id;
  if (button.dataset.action === 'delete') {
    deletingTarget = { type: 'teacher', id };
    const teacher = teachers.find(item => item._id === id);
    document.querySelector('#delete-title').textContent = 'Remove teacher record?';
    document.querySelector('#delete-description').textContent =
      `${teacher.name} (${teacher.department}) will be removed from the faculty directory.`;
    document.querySelector('#confirm-delete').textContent = 'Delete teacher';
    dialog.returnValue = 'cancel';
    dialog.showModal();
    return;
  }

  setBusy(true);
  try {
    const teacher = await request(`/teachers/${id}`);
    editingTeacherId = id;
    for (const field of ['name', 'department', 'subject', 'email', 'contact']) {
      teacherForm.elements[field].value = teacher[field] ?? '';
    }
    document.querySelector('#teacher-form-title').textContent = 'Edit teacher';
    document.querySelector('#teacher-form-description').textContent =
      'Update the faculty details below and save your changes.';
    saveTeacherLabel(true);
    teacherDialog.showModal();
  } catch (error) {
    notify(error.message, true);
  } finally {
    setBusy(false);
  }
  if (editingTeacherId) teacherForm.elements.name.focus();
});

// ============================================================================
// SHARED DELETE DIALOG, MODAL CONTROLS, & FILTERS
// ============================================================================
dialog.addEventListener('close', async () => {
  const target = deletingTarget;
  deletingTarget = null;
  if (dialog.returnValue !== 'delete' || !target) return;
  setBusy(true);
  try {
    if (target.type === 'student') {
      await request(`/students/${target.id}`, { method: 'DELETE' });
      ++loadSequence;
      students = students.filter(item => item._id !== target.id);
      syncCourseFilter();
      if (editingStudentId === target.id) resetStudentForm();
      notify('Student record removed.');
    } else {
      await request(`/teachers/${target.id}`, { method: 'DELETE' });
      ++loadSequence;
      teachers = teachers.filter(item => item._id !== target.id);
      syncDepartmentFilter();
      if (editingTeacherId === target.id) resetTeacherForm();
      notify('Teacher record removed.');
    }
  } catch (error) {
    notify(error.message, true);
  } finally {
    setBusy(false);
  }
});

function closeStudentDialog() {
  if (!busy) studentDialog.close();
}
function closeTeacherDialog() {
  if (!busy) teacherDialog.close();
}

closeStudentButton.addEventListener('click', closeStudentDialog);
cancelButton.addEventListener('click', closeStudentDialog);
studentDialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
studentDialog.addEventListener('close', () => { if (!studentDialog.open) resetStudentForm(); });

closeTeacherButton.addEventListener('click', closeTeacherDialog);
cancelTeacherButton.addEventListener('click', closeTeacherDialog);
teacherDialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
teacherDialog.addEventListener('close', () => { if (!teacherDialog.open) resetTeacherForm(); });

search.addEventListener('input', render);
filterCourse.addEventListener('change', render);
filterYear.addEventListener('change', render);
clearFiltersBtn.addEventListener('click', () => {
  search.value = '';
  filterCourse.value = '';
  filterYear.value = '';
  render();
});

teacherSearch.addEventListener('input', render);
filterDepartment.addEventListener('change', render);
clearTeacherFiltersBtn.addEventListener('click', () => {
  teacherSearch.value = '';
  filterDepartment.value = '';
  render();
});

document.querySelector('#refresh').addEventListener('click', async () => {
  if (busy) return;
  setBusy(true);
  try {
    await loadAllData();
    notify('Directories refreshed.');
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
    await loadAllData();
  } catch {
    handleUnauthenticated();
  }
}

bootstrap();
