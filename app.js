// =====================================================================
// Vistula Task Manager Extended
// Plain JavaScript + Supabase REST API (PostgREST). No backend server.
// =====================================================================

// Filled from config.json when the page loads.
let SUPABASE_URL = '';
let SUPABASE_KEY = '';

// Data kept in memory after loading it from Supabase.
let categories = [];
let tasks = [];
let editingTaskId = null; // id of the task that is currently being edited

// ---------------------------------------------------------------------
// 1. REST API helper
// ---------------------------------------------------------------------

// Sends one request to the Supabase REST API and returns the JSON response.
// path example: '/tasks?select=*,categories(name)'
async function api(method, path, body) {
  const headers = {
    apikey: SUPABASE_KEY,
    'Content-Type': 'application/json',
    // Ask Supabase to return the created/updated rows in the response.
    Prefer: 'return=representation'
  };
  // Legacy anon keys are JWTs (start with "eyJ") and are also sent as a Bearer token.
  if (SUPABASE_KEY.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${SUPABASE_KEY}`;
  }

  logRequest(method, path);

  const response = await fetch(`${SUPABASE_URL}/rest/v1${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  if (!response.ok) {
    let details = '';
    try {
      const error = await response.json();
      details = error.message || JSON.stringify(error);
    } catch (e) {
      details = response.statusText;
    }
    throw new Error(`${method} ${path} failed (${response.status}): ${details}`);
  }

  // DELETE without a body returns 204 No Content.
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

// ---------------------------------------------------------------------
// 2. Categories
// ---------------------------------------------------------------------

// GET /categories?select=*
async function loadCategories() {
  categories = await api('GET', '/categories?select=*&order=name.asc');
  renderCategories();
}

// POST /categories
async function createCategory(name) {
  await api('POST', '/categories', { name });
  await loadCategories();
}

// ---------------------------------------------------------------------
// 3. Tasks
// ---------------------------------------------------------------------

// Builds the tasks query from the selected filters, for example:
//   /tasks?select=*,categories(name)&category_id=eq.1&completed=eq.false&order=id.asc
function buildTasksQuery() {
  const categoryFilter = document.getElementById('filter-category').value;
  const statusFilter = document.getElementById('filter-status').value;

  // categories(name) = embedded resource: Supabase follows the foreign key
  // tasks.category_id -> categories.id and returns the category name.
  let query = '/tasks?select=*,categories(name)';

  if (categoryFilter !== 'all') {
    query += `&category_id=eq.${encodeURIComponent(categoryFilter)}`;
  }
  if (statusFilter !== 'all') {
    query += `&completed=eq.${statusFilter}`; // "true" or "false"
  }
  return query + '&order=id.asc';
}

// GET /tasks?select=*,categories(name) (+ optional filters)
async function loadTasks() {
  tasks = await api('GET', buildTasksQuery());
  renderTasks();
}

// POST /tasks
async function createTask(title, description, categoryId) {
  await api('POST', '/tasks', {
    title,
    description: description || null,
    category_id: Number(categoryId)
  });
  await loadTasks();
}

// PATCH /tasks?id=eq.{id}  (title, description, completed and/or category_id)
async function updateTask(id, changes) {
  await api('PATCH', `/tasks?id=eq.${id}`, changes);
  await loadTasks();
}

// DELETE /tasks?id=eq.{id}
async function deleteTask(id) {
  await api('DELETE', `/tasks?id=eq.${id}`);
  await loadTasks();
}

// ---------------------------------------------------------------------
// 4. Rendering (always uses textContent, so user text cannot inject HTML)
// ---------------------------------------------------------------------

function renderCategories() {
  // List in the left column
  const list = document.getElementById('category-list');
  list.innerHTML = '';
  categories.forEach(category => {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = category.name;
    const id = document.createElement('span');
    id.className = 'muted';
    id.textContent = `id ${category.id}`;
    li.append(name, id);
    list.appendChild(li);
  });

  // Category select in the "New task" form
  fillCategorySelect(document.getElementById('task-category'));

  // Category filter (keep the current choice if it still exists)
  const filter = document.getElementById('filter-category');
  const current = filter.value;
  filter.innerHTML = '<option value="all">All categories</option>';
  categories.forEach(category => {
    filter.appendChild(new Option(category.name, category.id));
  });
  filter.value = categories.some(c => String(c.id) === current) ? current : 'all';
}

function fillCategorySelect(select, selectedId) {
  select.innerHTML = '';
  categories.forEach(category => {
    select.appendChild(new Option(category.name, category.id));
  });
  if (selectedId !== undefined) {
    select.value = String(selectedId);
  }
}

function renderTasks() {
  const list = document.getElementById('task-list');
  list.innerHTML = '';

  const completedCount = tasks.filter(t => t.completed).length;
  document.getElementById('task-count').textContent =
    `${tasks.length} task(s) shown, ${completedCount} completed`;

  if (tasks.length === 0) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'No tasks match the selected filters.';
    list.appendChild(li);
    return;
  }

  tasks.forEach(task => {
    list.appendChild(task.id === editingTaskId ? renderEditRow(task) : renderTaskRow(task));
  });
}

function renderTaskRow(task) {
  const li = document.createElement('li');
  if (task.completed) li.classList.add('done');

  // Checkbox: mark completed / incomplete
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = task.completed;
  checkbox.title = 'Mark as completed / incomplete';
  checkbox.addEventListener('change', () =>
    run(() => updateTask(task.id, { completed: checkbox.checked })));

  // Title, category name and description
  const main = document.createElement('div');
  main.className = 'task-main';

  const title = document.createElement('span');
  title.className = 'task-title';
  title.textContent = task.title;

  const tag = document.createElement('span');
  tag.className = 'category-tag';
  tag.textContent = task.categories ? task.categories.name : 'No category';

  main.append(title, tag);

  if (task.description) {
    const description = document.createElement('div');
    description.className = 'task-description';
    description.textContent = task.description;
    main.appendChild(description);
  }

  // Edit and delete buttons
  const actions = document.createElement('div');
  actions.className = 'task-actions';

  const editButton = document.createElement('button');
  editButton.className = 'secondary';
  editButton.textContent = 'Edit';
  editButton.addEventListener('click', () => {
    editingTaskId = task.id;
    renderTasks();
  });

  const deleteButton = document.createElement('button');
  deleteButton.className = 'danger';
  deleteButton.textContent = 'Delete';
  deleteButton.addEventListener('click', () => {
    if (confirm(`Delete task "${task.title}"?`)) {
      run(() => deleteTask(task.id), 'Task deleted.');
    }
  });

  actions.append(editButton, deleteButton);
  li.append(checkbox, main, actions);
  return li;
}

function renderEditRow(task) {
  const li = document.createElement('li');

  const form = document.createElement('form');
  form.className = 'edit-form task-main';

  const title = document.createElement('input');
  title.value = task.title;
  title.required = true;
  title.maxLength = 120;

  const description = document.createElement('input');
  description.value = task.description || '';
  description.placeholder = 'Description (optional)';
  description.maxLength = 300;

  const category = document.createElement('select');
  fillCategorySelect(category, task.category_id);

  const actions = document.createElement('div');
  actions.className = 'task-actions';

  const save = document.createElement('button');
  save.type = 'submit';
  save.textContent = 'Save';

  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'secondary';
  cancel.textContent = 'Cancel';
  cancel.addEventListener('click', () => {
    editingTaskId = null;
    renderTasks();
  });

  actions.append(save, cancel);
  form.append(title, description, category, actions);

  form.addEventListener('submit', event => {
    event.preventDefault();
    const newTitle = title.value.trim();
    if (!newTitle) return;
    editingTaskId = null;
    run(() => updateTask(task.id, {
      title: newTitle,
      description: description.value.trim() || null,
      category_id: Number(category.value)
    }), 'Task updated.');
  });

  li.appendChild(form);
  return li;
}

// ---------------------------------------------------------------------
// 5. Messages and request log
// ---------------------------------------------------------------------

function showMessage(text, isError = false) {
  const box = document.getElementById('message');
  box.textContent = text;
  box.classList.toggle('error', isError);
  box.classList.remove('hidden');
  clearTimeout(showMessage.timer);
  showMessage.timer = setTimeout(() => box.classList.add('hidden'), isError ? 8000 : 3000);
}

// Runs an async action and shows a success or error message.
async function run(action, successText) {
  try {
    await action();
    if (successText) showMessage(successText);
  } catch (error) {
    console.error(error);
    showMessage(error.message, true);
  }
}

function logRequest(method, path) {
  const log = document.getElementById('api-log');
  const li = document.createElement('li');
  li.textContent = `${new Date().toLocaleTimeString()}  ${method} /rest/v1${decodeURIComponent(path)}`;
  log.prepend(li);
  while (log.children.length > 8) log.lastChild.remove();
}

// ---------------------------------------------------------------------
// 6. Start-up
// ---------------------------------------------------------------------

async function loadConfig() {
  const response = await fetch('config.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('config.json could not be loaded.');
  const config = await response.json();
  SUPABASE_URL = config.supabaseUrl.replace(/\/$/, '');
  SUPABASE_KEY = config.supabaseAnonKey;
}

async function loadInfo() {
  try {
    const response = await fetch('info.json', { cache: 'no-store' });
    const info = await response.json();
    document.getElementById('app-info').textContent =
      `${info.applicationName} v${info.version} | Student ID: ${info.studentId}`;
  } catch (e) {
    // info.json is only shown in the footer, the app works without it
  }
}

function setUpEvents() {
  document.getElementById('category-form').addEventListener('submit', event => {
    event.preventDefault();
    const input = document.getElementById('category-name');
    const name = input.value.trim();
    if (!name) return;
    run(async () => {
      await createCategory(name);
      input.value = '';
    }, `Category "${name}" created.`);
  });

  document.getElementById('task-form').addEventListener('submit', event => {
    event.preventDefault();
    const title = document.getElementById('task-title');
    const description = document.getElementById('task-description');
    const category = document.getElementById('task-category');
    if (!title.value.trim()) return;
    if (!category.value) {
      showMessage('Create a category first.', true);
      return;
    }
    run(async () => {
      await createTask(title.value.trim(), description.value.trim(), category.value);
      title.value = '';
      description.value = '';
    }, 'Task created.');
  });

  document.getElementById('filter-category').addEventListener('change', () => run(loadTasks));
  document.getElementById('filter-status').addEventListener('change', () => run(loadTasks));
  document.getElementById('clear-filters').addEventListener('click', () => {
    document.getElementById('filter-category').value = 'all';
    document.getElementById('filter-status').value = 'all';
    run(loadTasks);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  setUpEvents();
  loadInfo();
  run(async () => {
    await loadConfig();
    await loadCategories();
    await loadTasks();
  });
});
