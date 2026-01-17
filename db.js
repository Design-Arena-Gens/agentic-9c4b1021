import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';
import { addDays, addWeeks, addMonths, addHours, format, parseISO, isToday } from 'date-fns';

const APP_DIR = join(homedir(), '.agent');
const DB_PATH = join(APP_DIR, 'data.json');
const AUDIT_LOG = join(APP_DIR, 'audit.log');

let db = { tasks: [], config: {}, audit: [] };
let nextId = 1;

export function initDB() {
  // Create app directory if it doesn't exist
  if (!existsSync(APP_DIR)) {
    mkdirSync(APP_DIR, { recursive: true });
  }

  // Load existing database or create new
  if (existsSync(DB_PATH)) {
    const data = readFileSync(DB_PATH, 'utf-8');
    db = JSON.parse(data);
    if (db.tasks.length > 0) {
      nextId = Math.max(...db.tasks.map(t => t.id)) + 1;
    }
  } else {
    db = {
      tasks: [],
      config: { theme: 'minimal', sync_enabled: 'false' },
      audit: []
    };
    saveDB();
  }

  return db;
}

function saveDB() {
  writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf-8');
}

function logAudit(action, taskId = null) {
  db.audit.push({
    id: db.audit.length + 1,
    action,
    task_id: taskId,
    timestamp: new Date().toISOString()
  });
  saveDB();
}

export function addTask({ title, due, priority, tags, repeat }) {
  const tagsStr = Array.isArray(tags) ? tags.join(',') : tags || '';

  const task = {
    id: nextId++,
    title,
    due: due || null,
    priority: priority || 'medium',
    tags: tagsStr,
    status: 'active',
    repeat_pattern: repeat || null,
    created: new Date().toISOString(),
    modified: new Date().toISOString()
  };

  db.tasks.push(task);
  saveDB();

  logAudit(`ADD: ${title}`, task.id);

  return task.id;
}

export function listTasks(includeCompleted = false) {
  let tasks = includeCompleted
    ? db.tasks
    : db.tasks.filter(t => t.status === 'active');

  // Sort by due date, then priority
  const priorityOrder = { high: 3, medium: 2, low: 1 };
  tasks.sort((a, b) => {
    if (a.due && !b.due) return -1;
    if (!a.due && b.due) return 1;
    if (a.due && b.due) {
      const dateCompare = a.due.localeCompare(b.due);
      if (dateCompare !== 0) return dateCompare;
    }
    return priorityOrder[b.priority] - priorityOrder[a.priority];
  });

  return tasks;
}

export function viewTask(id) {
  return db.tasks.find(t => t.id === id);
}

export function doneTask(id) {
  const task = viewTask(id);
  if (!task) return null;

  task.status = 'completed';
  task.modified = new Date().toISOString();
  saveDB();

  logAudit(`DONE: ${task.title}`, id);

  return task;
}

export function snoozeTask(id, duration) {
  const task = viewTask(id);
  if (!task) return null;

  const match = duration.match(/^(\+)?(\d+)([dwhmDWHM])$/);
  if (!match) return null;

  const amount = parseInt(match[2]);
  const unit = match[3].toLowerCase();

  let newDue;
  const currentDue = task.due ? parseISO(task.due) : new Date();

  switch (unit) {
    case 'd':
      newDue = addDays(currentDue, amount);
      break;
    case 'w':
      newDue = addWeeks(currentDue, amount);
      break;
    case 'h':
      newDue = addHours(currentDue, amount);
      break;
    case 'm':
      newDue = addMonths(currentDue, amount);
      break;
    default:
      return null;
  }

  const newDueStr = format(newDue, 'yyyy-MM-dd');
  task.due = newDueStr;
  task.modified = new Date().toISOString();
  saveDB();

  logAudit(`SNOOZE: ${task.title} to ${newDueStr}`, id);

  return task;
}

export function editTask(id, updates) {
  const task = viewTask(id);
  if (!task) return null;

  Object.keys(updates).forEach(key => {
    task[key] = updates[key];
  });

  task.modified = new Date().toISOString();
  saveDB();

  logAudit(`EDIT: ${task.title}`, id);

  return task;
}

export function searchTasks(query) {
  const lowerQuery = query.toLowerCase();
  return db.tasks
    .filter(t =>
      t.status === 'active' &&
      (t.title.toLowerCase().includes(lowerQuery) ||
       (t.tags && t.tags.toLowerCase().includes(lowerQuery)))
    )
    .sort((a, b) => {
      if (a.due && !b.due) return -1;
      if (!a.due && b.due) return 1;
      if (a.due && b.due) return a.due.localeCompare(b.due);
      return 0;
    });
}

export function getTodayTasks() {
  const today = format(new Date(), 'yyyy-MM-dd');
  return db.tasks
    .filter(t => t.due === today && t.status === 'active')
    .sort((a, b) => {
      const priorityOrder = { high: 3, medium: 2, low: 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });
}

export function exportTasks() {
  return db.tasks;
}

export function importTasks(filePath) {
  const data = JSON.parse(readFileSync(filePath, 'utf-8'));
  const tasks = Array.isArray(data) ? data : [data];

  let count = 0;
  tasks.forEach(task => {
    const newTask = {
      id: nextId++,
      title: task.title,
      due: task.due || null,
      priority: task.priority || 'medium',
      tags: task.tags || '',
      status: task.status || 'active',
      repeat_pattern: task.repeat_pattern || null,
      created: task.created || new Date().toISOString(),
      modified: task.modified || new Date().toISOString()
    };
    db.tasks.push(newTask);
    count++;
  });

  saveDB();
  logAudit(`IMPORT: ${count} tasks`);

  return count;
}

export function getConfig() {
  return db.config;
}

export function setConfig(key, value) {
  db.config[key] = value;
  saveDB();
  logAudit(`CONFIG: ${key} = ${value}`);
}
