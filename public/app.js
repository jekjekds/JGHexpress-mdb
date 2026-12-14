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

// Hero, Teacher switcher, insights & stats elements
const heroKicker = document.querySelector('#hero-kicker');
const heroTitle = document.querySelector('#hero-title');
const heroSubtitle = document.querySelector('#hero-subtitle');
const openAddStudentBtn = document.querySelector('#open-add-student');
const addStudentLabel = document.querySelector('#add-student-label');
const openAddTeacherBtn = document.querySelector('#open-add-teacher');
const exportCsvBtn = document.querySelector('#export-csv');
const teacherViewTabs = document.querySelector('#teacher-view-tabs');
const viewTabStudents = document.querySelector('#view-tab-students');
const viewTabTeachers = document.querySelector('#view-tab-teachers');
const tabStudentCount = document.querySelector('#tab-student-count');
const tabTeacherCount = document.querySelector('#tab-teacher-count');
const studentsPanel = document.querySelector('#students-panel');
const teachersPanel = document.querySelector('#teachers-panel');
const teacherInsights = document.querySelector('#teacher-insights');
const statusBreakdownEl = document.querySelector('#status-breakdown');
const yearDistributionEl = document.querySelector('#year-distribution');
const enrolledRateEl = document.querySelector('#enrolled-rate');

// KPI stats
const stat1Label = document.querySelector('#stat-1-label');
const stat1Value = document.querySelector('#student-count');
const stat1Hint = document.querySelector('#stat-1-hint');
const stat2Label = document.querySelector('#stat-2-label');
const stat2Value = document.querySelector('#course-count');
const stat2Hint = document.querySelector('#stat-2-hint');
const stat3Label = document.querySelector('#stat-3-label');
const stat3Value = document.querySelector('#year-summary');
const stat3Hint = document.querySelector('#year-hint');

// Student CRUD, filters & modal elements
const directoryTitle = document.querySelector('#directory-title');
const directorySub = document.querySelector('#directory-sub');
const form = document.querySelector('#student-form');
const teacherFieldsGroup = document.querySelector('#teacher-fields');
const list = document.querySelector('#student-list');
const message = document.querySelector('#message');
const saveButton = document.querySelector('#save-button');
const cancelButton = document.querySelector('#cancel-edit');
const search = document.querySelector('#search');
const filterCourse = document.querySelector('#filter-course');
const filterYear = document.querySelector('#filter-year');
const filterStatus = document.querySelector('#filter-status');
const sortSelect = document.querySelector('#sort-students');
const clearFiltersBtn = document.querySelector('#clear-filters');
const studentDialog = document.querySelector('#student-dialog');
const closeStudentButton = document.querySelector('#close-student-dialog');
const formMessage = document.querySelector('#form-message');

// Teacher CRUD, filters & modal elements
const teacherForm = document.querySelector('#teacher-form');
const teacherList = document.querySelector('#teacher-list');
const teacherSearch = document.querySelector('#teacher-search');
const filterDepartment = document.querySelector('#filter-department');
const sortTeachers = document.querySelector('#sort-teachers');
const clearTeacherFiltersBtn = document.querySelector('#clear-teacher-filters');
const teacherDialog = document.querySelector('#teacher-dialog');
const closeTeacherButton = document.querySelector('#close-teacher-dialog');
const cancelTeacherButton = document.querySelector('#cancel-teacher-edit');
const saveTeacherButton = document.querySelector('#save-teacher-button');
const teacherFormMessage = document.querySelector('#teacher-form-message');

// Detail & Delete modals
const detailDialog = document.querySelector('#detail-dialog');
const closeDetailBtn = document.querySelector('#close-detail-dialog');
const detailCloseFooterBtn = document.querySelector('#detail-close-btn');
const detailEditBtn = document.querySelector('#detail-edit-btn');
const dialog = document.querySelector('#delete-dialog');

const STATUS_LIST = ['Enrolled', 'Pending', 'Graduated', 'Dropped'];

let currentUser = null;
let activeView = 'students'; // 'students' | 'teachers' (teachers tab only accessible to Teacher role)
let students = [];
let teachers = [];
let editingId = null;
let editingTeacherId = null;
let deletingTarget = null; // { type: 'student' | 'teacher', id: string }
let viewingTarget = null; // { type: 'student' | 'teacher', id: string }
let busy = false;
let authBusy = false;
let loadSequence = 0;
let toastTimer = null;

const isTeacher = () => currentUser?.role === 'teacher';

function statusKey(status) {
  const value = String(status || 'Enrolled').toLowerCase();
  return ['enrolled', 'pending', 'graduated', 'dropped'].includes(value) ? value : 'enrolled';
}

function initials(name) {
  return String(name || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(word => word[0] || '')
    .join('')
    .toUpperCase() || 'U';
}

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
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

function setActiveView(view) {
  // Students can ONLY stay on the students view
  activeView = isTeacher() ? view : 'students';
  const teacher = isTeacher();
  const onStudents = activeView === 'students';

  viewTabStudents.classList.toggle('active', onStudents);
  viewTabTeachers.classList.toggle('active', !onStudents);
  viewTabStudents.setAttribute('aria-selected', String(onStudents));
  viewTabTeachers.setAttribute('aria-selected', String(!onStudents));

  studentsPanel.hidden = !onStudents;
  teachersPanel.hidden = onStudents;
  teacherInsights.hidden = !(teacher && onStudents);

  if (onStudents) {
    heroKicker.textContent = teacher ? 'TEACHER COMMAND CENTER' : 'STUDENT WORKSPACE';
    heroTitle.innerHTML = teacher
      ? 'Student records<span class="accent-dot">.</span>'
      : 'My student records<span class="accent-dot">.</span>';
    heroSubtitle.textContent = teacher
      ? 'Track enrollment status, add teacher remarks, analyze year levels, and export class lists.'
      : 'Create, view, update, and manage your own student records.';
    openAddStudentBtn.hidden = false;
    openAddTeacherBtn.hidden = true;
  } else {
    heroKicker.textContent = 'TEACHER MANAGEMENT';
    heroTitle.innerHTML = 'Teacher directory<span class="accent-dot">.</span>';
    heroSubtitle.textContent = 'Add, edit, and organize faculty records, departments, and subjects handled.';
    openAddStudentBtn.hidden = true;
    openAddTeacherBtn.hidden = false;
  }

  updateStats();
}

function updateRoleUI() {
  const teacher = isTeacher();
  roleBadge.className = `role-pill ${teacher ? 'teacher' : 'student'}`;
  roleBadgeText.textContent = teacher ? 'Teacher' : 'Student';

  teacherViewTabs.hidden = !teacher;
  exportCsvBtn.hidden = !teacher;
  teacherFieldsGroup.hidden = !teacher;
  filterStatus.hidden = !teacher;

  addStudentLabel.textContent = teacher ? 'Add student' : 'Add my record';
  directoryTitle.textContent = teacher ? 'Student directory' : 'My student records';
  directorySub.textContent = teacher
    ? 'All registered student records synced with MongoDB.'
    : 'Only your personal student records are shown here.';

  setActiveView('students');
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
  teachers = [];
  if (studentDialog.open) studentDialog.close();
  if (teacherDialog.open) teacherDialog.close();
  if (detailDialog.open) detailDialog.close();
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

function getFilteredStudents() {
  const term = search.value.trim().toLowerCase();
  const selectedCourse = filterCourse.value;
  const selectedYear = filterYear.value;
  const selectedStatus = isTeacher() ? filterStatus.value : '';

  const filtered = students.filter(student => {
    const status = student.status || 'Enrolled';
    if (selectedCourse && student.course.trim() !== selectedCourse) return false;
    if (selectedYear && String(student.yearLevel) !== selectedYear) return false;
    if (selectedStatus && status !== selectedStatus) return false;
    if (!term) return true;
    return [student.name, student.course, student.email, student.contact || '', student.remarks || '', status]
      .some(value => value.toLowerCase().includes(term));
  });

  const sortMode = sortSelect.value;
  if (sortMode === 'name-asc') {
    filtered.sort((a, b) => a.name.localeCompare(b.name));
  } else if (sortMode === 'year-asc') {
    filtered.sort((a, b) => (a.yearLevel - b.yearLevel) || a.name.localeCompare(b.name));
  } else if (sortMode === 'course-asc') {
    filtered.sort((a, b) => a.course.localeCompare(b.course) || a.name.localeCompare(b.name));
  }

  return filtered;
}

function getFilteredTeachers() {
  const term = teacherSearch.value.trim().toLowerCase();
  const selectedDept = filterDepartment.value;

  const filtered = teachers.filter(item => {
    if (selectedDept && item.department.trim() !== selectedDept) return false;
    if (!term) return true;
    return [item.name, item.department, item.subject, item.email, item.contact || '']
      .some(value => value.toLowerCase().includes(term));
  });

  const sortMode = sortTeachers.value;
  if (sortMode === 'name-asc') {
    filtered.sort((a, b) => a.name.localeCompare(b.name));
  } else if (sortMode === 'dept-asc') {
    filtered.sort((a, b) => a.department.localeCompare(b.department) || a.name.localeCompare(b.name));
  }

  return filtered;
}

function renderTeacherInsights() {
  if (!isTeacher()) return;

  const counts = Object.fromEntries(STATUS_LIST.map(s => [s, 0]));
  for (const student of students) {
    const st = STATUS_LIST.includes(student.status) ? student.status : 'Enrolled';
    counts[st] += 1;
  }

  const enrolledPct = students.length ? Math.round((counts.Enrolled / students.length) * 100) : 0;
  enrolledRateEl.textContent = `${enrolledPct}% Enrolled`;

  statusBreakdownEl.replaceChildren();
  for (const st of STATUS_LIST) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `status-stat-btn${filterStatus.value === st ? ' active' : ''}`;
    btn.dataset.filterStatus = st;

    const left = document.createElement('span');
    left.className = 'status-stat-left';
    const dot = document.createElement('span');
    dot.className = `status-dot-sm st-${statusKey(st)}`;
    left.append(dot, cell('span', st));

    const countEl = cell('span', String(counts[st]));
    countEl.className = 'status-stat-count';

    btn.append(left, countEl);
    statusBreakdownEl.append(btn);
  }

  const yearCounts = [1, 2, 3, 4, 5, 6].map(yr => ({
    year: yr,
    count: students.filter(s => Number(s.yearLevel) === yr).length
  }));
  const maxCount = Math.max(1, ...yearCounts.map(item => item.count));

  yearDistributionEl.replaceChildren();
  for (const item of yearCounts) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `year-bar-btn${filterYear.value === String(item.year) ? ' active' : ''}`;
    btn.dataset.filterYear = String(item.year);
    btn.title = `Year ${item.year}: ${item.count} student${item.count === 1 ? '' : 's'}`;

    const countEl = cell('span', String(item.count));
    countEl.className = 'year-bar-count';

    const track = document.createElement('span');
    track.className = 'year-bar-track';
    const fill = document.createElement('span');
    fill.className = `year-bar-fill${item.count === 0 ? ' zero' : ''}`;
    fill.style.height = item.count === 0 ? '0%' : `${Math.max(14, Math.round((item.count / maxCount) * 100))}%`;
    track.append(fill);

    const label = cell('span', `Yr ${item.year}`);
    label.className = 'year-bar-label';

    btn.append(countEl, track, label);
    yearDistributionEl.append(btn);
  }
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
    renderTeacherInsights();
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
    stat3Hint.textContent = 'Distinct subjects taught';
  }
}

function renderStudents() {
  const teacher = isTeacher();
  const term = search.value.trim();
  const selectedCourse = filterCourse.value;
  const selectedYear = filterYear.value;
  const selectedStatus = teacher ? filterStatus.value : '';
  const hasFilters = Boolean(term || selectedCourse || selectedYear || selectedStatus);
  clearFiltersBtn.hidden = !hasFilters;

  const filtered = getFilteredStudents();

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
    empty.colSpan = 5;
    empty.className = 'empty';
    row.append(empty);
    list.append(row);
    return;
  }

  for (const student of filtered) {
    const row = document.createElement('tr');
    const st = student.status || 'Enrolled';

    const identity = document.createElement('td');
    const profile = document.createElement('div');
    profile.className = 'student-profile';
    const avatar = cell('span', initials(student.name));
    avatar.className = `student-avatar tone-${student.name.length % 4}`;
    avatar.setAttribute('aria-hidden', 'true');
    const details = document.createElement('div');
    const nameBtn = document.createElement('button');
    nameBtn.type = 'button';
    nameBtn.className = 'student-name-btn';
    nameBtn.dataset.action = 'view';
    nameBtn.dataset.id = student._id;
    nameBtn.textContent = student.name;
    details.append(nameBtn);
    if (student.createdAt) {
      const sub = cell('span', `Added ${formatDate(student.createdAt)}`);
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

    const statusCol = document.createElement('td');
    const statusBadge = cell('span', st);
    statusBadge.className = `status-badge st-${statusKey(st)}`;
    statusCol.append(statusBadge);
    if (student.remarks && student.remarks.trim()) {
      const remarkEl = cell('span', student.remarks.trim());
      remarkEl.className = 'remark-preview';
      remarkEl.title = student.remarks.trim();
      statusCol.append(remarkEl);
    }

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
    const rowActions = [
      { label: 'View', action: 'view', iconName: 'eye', cls: 'action-view' },
      { label: 'Edit', action: 'edit', iconName: 'edit', cls: 'action-edit' },
      { label: 'Delete', action: 'delete', iconName: 'delete', cls: 'delete-button' }
    ];
    for (const item of rowActions) {
      const button = document.createElement('button');
      button.type = 'button';
      button.append(icon(item.iconName), cell('span', item.label));
      button.className = item.cls;
      button.dataset.id = student._id;
      button.dataset.action = item.action;
      button.setAttribute('aria-label', `${item.label} ${student.name}`);
      button.disabled = busy;
      buttons.append(button);
    }
    actions.append(buttons);

    row.append(identity, program, statusCol, contact, actions);
    list.append(row);
  }
}

function renderTeachers() {
  if (!isTeacher()) return;

  const term = teacherSearch.value.trim();
  const selectedDept = filterDepartment.value;
  const hasFilters = Boolean(term || selectedDept);
  clearTeacherFiltersBtn.hidden = !hasFilters;

  const filtered = getFilteredTeachers();

  teacherList.replaceChildren();
  document.querySelector('#teacher-result-count').textContent = hasFilters
    ? `Showing ${filtered.length} matching teacher${filtered.length === 1 ? '' : 's'} out of ${teachers.length} total`
    : `Showing ${teachers.length} registered teacher${teachers.length === 1 ? '' : 's'}`;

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
          : 'Select Add teacher to register your first teacher record into MongoDB.'
      )
    );
    if (!hasFilters) {
      const link = cell('a', 'Add your first teacher');
      link.href = '#teacher-form-title';
      link.dataset.openTeacher = '';
      link.className = 'empty-link';
      empty.append(link);
    }
    empty.colSpan = 4;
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
    const nameBtn = document.createElement('button');
    nameBtn.type = 'button';
    nameBtn.className = 'student-name-btn';
    nameBtn.dataset.action = 'view';
    nameBtn.dataset.id = teacher._id;
    nameBtn.textContent = teacher.name;
    details.append(nameBtn);
    if (teacher.createdAt) {
      const sub = cell('span', `Added ${formatDate(teacher.createdAt)}`);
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

    const actions = document.createElement('td');
    const buttons = document.createElement('div');
    buttons.className = 'row-actions';
    const teacherActions = [
      { label: 'View', action: 'view', iconName: 'eye', cls: 'action-view' },
      { label: 'Edit', action: 'edit', iconName: 'edit', cls: 'action-edit' },
      { label: 'Delete', action: 'delete', iconName: 'delete', cls: 'delete-button' }
    ];
    for (const item of teacherActions) {
      const button = document.createElement('button');
      button.type = 'button';
      button.append(icon(item.iconName), cell('span', item.label));
      button.className = item.cls;
      button.dataset.id = teacher._id;
      button.dataset.action = item.action;
      button.setAttribute('aria-label', `${item.label} ${teacher.name}`);
      button.disabled = busy;
      buttons.append(button);
    }
    actions.append(buttons);

    row.append(identity, deptCol, contact, actions);
    teacherList.append(row);
  }
}

function render() {
  updateStats();
  renderStudents();
  renderTeachers();
}

async function loadData() {
  const sequence = ++loadSequence;
  if (isTeacher()) {
    const [studentResult, teacherResult] = await Promise.all([
      request('/students'),
      request('/teachers')
    ]);
    if (sequence !== loadSequence) return;
    students = studentResult;
    teachers = teacherResult;
    syncCourseFilter();
    syncDepartmentFilter();
  } else {
    const studentResult = await request('/students');
    if (sequence !== loadSequence) return;
    students = studentResult;
    teachers = [];
    syncCourseFilter();
  }
  render();
}

function resetForm() {
  formMessage.hidden = true;
  formMessage.textContent = '';
  editingId = null;
  form.reset();
  if (form.elements.status) form.elements.status.value = 'Enrolled';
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
    "Register a teacher's department, subject handled, and contact info.";
  saveTeacherLabel(false);
}

function setBusy(value) {
  busy = value;
  form.querySelectorAll('input, select, button').forEach(el => { el.disabled = value; });
  teacherForm.querySelectorAll('input, select, button').forEach(el => { el.disabled = value; });
  document.querySelector('#refresh').disabled = value;
  exportCsvBtn.disabled = value;
  closeStudentButton.disabled = value;
  closeTeacherButton.disabled = value;
  openAddStudentBtn.disabled = value;
  openAddTeacherBtn.disabled = value;
  render();
}

function openDetailModal(student) {
  viewingTarget = { type: 'student', id: student._id };
  const st = student.status || 'Enrolled';
  const avatar = document.querySelector('#detail-avatar');
  avatar.textContent = initials(student.name);
  avatar.className = `student-avatar detail-avatar tone-${student.name.length % 4}`;
  document.querySelector('#detail-name').textContent = student.name;
  const badge = document.querySelector('#detail-status');
  badge.textContent = st;
  badge.className = `status-badge st-${statusKey(st)}`;
  document.querySelector('#detail-program').textContent = `${student.course} · Year ${student.yearLevel}`;
  document.querySelector('#detail-id').textContent = student._id;
  document.querySelector('#detail-email').textContent = student.email;
  document.querySelector('#detail-contact').textContent = student.contact || 'No contact number';
  document.querySelector('#detail-created').textContent = formatDate(student.createdAt);
  document.querySelector('#detail-updated').textContent = formatDate(student.updatedAt);
  document.querySelector('#detail-remarks-box').hidden = false;
  document.querySelector('#detail-remarks').textContent =
    student.remarks && student.remarks.trim() ? student.remarks.trim() : 'No teacher remarks added yet.';
  document.querySelector('#detail-edit-label').textContent = 'Edit student';
  detailDialog.showModal();
}

async function openTeacherDetailModal(id) {
  setBusy(true);
  try {
    const teacher = await request(`/teachers/${id}`);
    viewingTarget = { type: 'teacher', id: teacher._id };
    const avatar = document.querySelector('#detail-avatar');
    avatar.textContent = initials(teacher.name);
    avatar.className = `student-avatar detail-avatar tone-${(teacher.name.length + 1) % 4}`;
    document.querySelector('#detail-name').textContent = teacher.name;
    const badge = document.querySelector('#detail-status');
    badge.textContent = teacher.subject;
    badge.className = 'subject-badge';
    document.querySelector('#detail-program').textContent = teacher.department;
    document.querySelector('#detail-id').textContent = teacher._id;
    document.querySelector('#detail-email').textContent = teacher.email;
    document.querySelector('#detail-contact').textContent = teacher.contact || 'No contact number';
    document.querySelector('#detail-created').textContent = formatDate(teacher.createdAt);
    document.querySelector('#detail-updated').textContent = formatDate(teacher.updatedAt);
    document.querySelector('#detail-remarks-box').hidden = true;
    document.querySelector('#detail-edit-label').textContent = 'Edit teacher';
    detailDialog.showModal();
  } catch (error) {
    notify(error.message, true);
  } finally {
    setBusy(false);
  }
}

async function openEditTeacher(id) {
  setBusy(true);
  try {
    const teacher = await request(`/teachers/${id}`);
    editingTeacherId = id;
    for (const field of ['name', 'department', 'subject', 'email', 'contact']) {
      teacherForm.elements[field].value = teacher[field] ?? '';
    }
    document.querySelector('#teacher-form-title').textContent = 'Edit teacher';
    document.querySelector('#teacher-form-description').textContent =
      'Update the teacher details below and save your changes.';
    saveTeacherLabel(true);
    teacherDialog.showModal();
  } catch (error) {
    notify(error.message, true);
  } finally {
    setBusy(false);
  }
  if (editingTeacherId) teacherForm.elements.name.focus();
}

async function openEditStudent(id) {
  setBusy(true);
  try {
    const student = await request(`/students/${id}`);
    editingId = id;
    for (const field of ['name', 'course', 'yearLevel', 'email', 'contact']) {
      form.elements[field].value = student[field] ?? '';
    }
    if (isTeacher()) {
      form.elements.status.value = student.status || 'Enrolled';
      form.elements.remarks.value = student.remarks || '';
    }
    document.querySelector('#form-title').textContent = 'Edit student';
    document.querySelector('#form-description').textContent = isTeacher()
      ? 'Update academic details, enrollment status, or teacher remarks.'
      : 'Update the details below and save your changes.';
    saveLabel(true);
    studentDialog.showModal();
  } catch (error) {
    notify(error.message, true);
  } finally {
    setBusy(false);
  }
  if (editingId) form.elements.name.focus();
}

function exportFilteredCsv() {
  const escapeCsv = val => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const today = new Date().toISOString().slice(0, 10);

  if (activeView === 'teachers') {
    const rows = getFilteredTeachers();
    if (!rows.length) {
      notify('No teacher records to export.', true);
      return;
    }
    const headers = ['Name', 'Department', 'Subject', 'Email', 'Contact', 'Registered'];
    const lines = [
      headers.map(escapeCsv).join(','),
      ...rows.map(t => [t.name, t.department, t.subject, t.email, t.contact || '', formatDate(t.createdAt)].map(escapeCsv).join(','))
    ];
    downloadCsv(lines.join('\r\n'), `jgh-teachers-${today}.csv`);
    notify(`Exported ${rows.length} teacher record${rows.length === 1 ? '' : 's'} to CSV.`);
    return;
  }

  const rows = getFilteredStudents();
  if (!rows.length) {
    notify('No student records to export.', true);
    return;
  }
  const headers = ['Name', 'Course', 'Year Level', 'Status', 'Email', 'Contact', 'Teacher Remarks', 'Registered'];
  const lines = [
    headers.map(escapeCsv).join(','),
    ...rows.map(s => [
      s.name,
      s.course,
      s.yearLevel,
      s.status || 'Enrolled',
      s.email,
      s.contact || '',
      s.remarks || '',
      formatDate(s.createdAt)
    ].map(escapeCsv).join(','))
  ];
  downloadCsv(lines.join('\r\n'), `jgh-students-${today}.csv`);
  notify(`Exported ${rows.length} student record${rows.length === 1 ? '' : 's'} to CSV.`);
}

function downloadCsv(content, filename) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ============================================================================
// AUTH & INTERACTION LISTENERS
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

  const statusPillBtn = event.target.closest('[data-filter-status]');
  if (statusPillBtn && isTeacher()) {
    const target = statusPillBtn.dataset.filterStatus;
    filterStatus.value = filterStatus.value === target ? '' : target;
    render();
    return;
  }

  const yearBarBtn = event.target.closest('[data-filter-year]');
  if (yearBarBtn && isTeacher()) {
    const target = yearBarBtn.dataset.filterYear;
    filterYear.value = filterYear.value === target ? '' : target;
    render();
    return;
  }

  const studentTrigger = event.target.closest('[data-open-student], a[href="#form-title"]');
  if (studentTrigger) {
    event.preventDefault();
    if (busy || studentDialog.open) return;
    resetForm();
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
    await loadData();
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
    await loadData();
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
  if (!isTeacher()) {
    delete data.status;
    delete data.remarks;
  }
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
  const action = button.dataset.action;

  if (action === 'view') {
    const student = students.find(item => item._id === id);
    if (student) openDetailModal(student);
    return;
  }

  if (action === 'delete') {
    deletingTarget = { type: 'student', id };
    const student = students.find(item => item._id === id);
    document.querySelector('#delete-title').textContent = 'Remove student record?';
    document.querySelector('#delete-description').textContent =
      `${student.name} (${student.course}) will be removed from the student list.`;
    document.querySelector('#confirm-delete').textContent = 'Delete student';
    dialog.returnValue = 'cancel';
    dialog.showModal();
    return;
  }

  if (action === 'edit') {
    await openEditStudent(id);
  }
});

// ============================================================================
// TEACHER CRUD EVENT LISTENERS (Teacher role only)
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
    notify(isEditing ? 'Teacher details updated.' : 'Teacher added to list.');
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
  const action = button.dataset.action;

  if (action === 'view') {
    await openTeacherDetailModal(id);
    return;
  }

  if (action === 'delete') {
    deletingTarget = { type: 'teacher', id };
    const teacher = teachers.find(item => item._id === id);
    document.querySelector('#delete-title').textContent = 'Remove teacher record?';
    document.querySelector('#delete-description').textContent =
      `${teacher.name} (${teacher.department}) will be removed from the teacher list.`;
    document.querySelector('#confirm-delete').textContent = 'Delete teacher';
    dialog.returnValue = 'cancel';
    dialog.showModal();
    return;
  }

  if (action === 'edit') {
    await openEditTeacher(id);
  }
});

// ============================================================================
// DETAIL, DELETE, MODALS & FILTERS
// ============================================================================
detailEditBtn.addEventListener('click', async () => {
  const target = viewingTarget;
  if (!target) return;
  detailDialog.close();
  if (target.type === 'teacher') {
    await openEditTeacher(target.id);
  } else {
    await openEditStudent(target.id);
  }
});

closeDetailBtn.addEventListener('click', () => detailDialog.close());
detailCloseFooterBtn.addEventListener('click', () => detailDialog.close());

dialog.addEventListener('close', async () => {
  const target = deletingTarget;
  deletingTarget = null;
  if (dialog.returnValue !== 'delete' || !target) return;
  setBusy(true);
  try {
    if (target.type === 'student') {
      await request(`/students/${target.id}`, { method: 'DELETE' });
      ++loadSequence;
      students = students.filter(student => student._id !== target.id);
      syncCourseFilter();
      if (editingId === target.id) resetForm();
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
studentDialog.addEventListener('close', () => { if (!studentDialog.open) resetForm(); });

closeTeacherButton.addEventListener('click', closeTeacherDialog);
cancelTeacherButton.addEventListener('click', closeTeacherDialog);
teacherDialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
teacherDialog.addEventListener('close', () => { if (!teacherDialog.open) resetTeacherForm(); });

search.addEventListener('input', render);
filterCourse.addEventListener('change', render);
filterYear.addEventListener('change', render);
filterStatus.addEventListener('change', render);
sortSelect.addEventListener('change', render);
clearFiltersBtn.addEventListener('click', () => {
  search.value = '';
  filterCourse.value = '';
  filterYear.value = '';
  filterStatus.value = '';
  sortSelect.value = 'newest';
  render();
});

teacherSearch.addEventListener('input', render);
filterDepartment.addEventListener('change', render);
sortTeachers.addEventListener('change', render);
clearTeacherFiltersBtn.addEventListener('click', () => {
  teacherSearch.value = '';
  filterDepartment.value = '';
  sortTeachers.value = 'newest';
  render();
});

exportCsvBtn.addEventListener('click', exportFilteredCsv);

document.querySelector('#refresh').addEventListener('click', async () => {
  if (busy) return;
  setBusy(true);
  try {
    await loadData();
    notify('Records refreshed.');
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
    await loadData();
  } catch {
    handleUnauthenticated();
  }
}

bootstrap();
