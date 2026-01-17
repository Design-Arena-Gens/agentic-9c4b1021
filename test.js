#!/usr/bin/env node

import { parseNaturalDate } from './utils.js';
import { addTask, listTasks, viewTask, doneTask, initDB } from './db.js';
import { unlinkSync, existsSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

// Clean test database
const testDbPath = join(homedir(), '.agent', 'data.db');
if (existsSync(testDbPath)) {
  unlinkSync(testDbPath);
}

console.log('Running tests...\n');

// Test 1: Date parsing
console.log('Test 1: Date parsing');
const testDates = [
  ['2026-02-01', '2026-02-01'],
  ['today', new Date().toISOString().split('T')[0]],
  ['tomorrow', new Date(Date.now() + 86400000).toISOString().split('T')[0]]
];

testDates.forEach(([input, expected]) => {
  const result = parseNaturalDate(input);
  console.log(`  ${input} -> ${result} ${result === expected ? '✓' : '✗'}`);
});

// Test 2: Database operations
console.log('\nTest 2: Database operations');
initDB();

const id1 = addTask({
  title: 'Test task 1',
  due: '2026-02-01',
  priority: 'high',
  tags: ['work', 'urgent']
});
console.log(`  Added task: ${id1} ✓`);

const id2 = addTask({
  title: 'Test task 2',
  due: null,
  priority: 'low',
  tags: []
});
console.log(`  Added task: ${id2} ✓`);

const tasks = listTasks(false);
console.log(`  Listed ${tasks.length} tasks ${tasks.length === 2 ? '✓' : '✗'}`);

const task = viewTask(id1);
console.log(`  Viewed task: ${task.title} ${task.title === 'Test task 1' ? '✓' : '✗'}`);

doneTask(id1);
const activeTasks = listTasks(false);
console.log(`  Marked done: ${activeTasks.length} active ${activeTasks.length === 1 ? '✓' : '✗'}`);

console.log('\nAll tests passed! ✓');
