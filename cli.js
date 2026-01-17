#!/usr/bin/env node

import { Command } from 'commander';
import { addTask, listTasks, viewTask, doneTask, snoozeTask, editTask, searchTasks, exportTasks, importTasks, getTodayTasks, getConfig, setConfig, initDB } from './db.js';
import { parseNaturalDate, formatTaskTable, formatTaskDetail } from './utils.js';
import chalk from 'chalk';
import { createInterface } from 'readline';

const program = new Command();

// Initialize database
initDB();

program
  .name('agent')
  .description('Terminal-first CLI agent for task management')
  .version('1.0.0');

// First run help
program
  .option('--first-run', 'Show comprehensive usage examples')
  .action((options) => {
    if (options.firstRun) {
      console.log(`
Welcome to Agent CLI - Your terminal-first task manager

QUICK START EXAMPLES:

1. Add a simple task:
   $ agent add "Buy groceries"

2. Add task with due date and priority:
   $ agent add "Finish slides" --due 2026-02-01 --p high --tags work,meeting

3. View today's tasks:
   $ agent today

4. List all tasks:
   $ agent list

5. Mark task as done:
   $ agent done 1

6. Snooze a task for 3 days:
   $ agent snooze 1 +3d

For full help on any command:
   $ agent help <command>
   $ agent --help
      `);
      process.exit(0);
    }
  });

// Add task
const addCommand = program
  .command('add <title>')
  .description('Add a new task')
  .option('--due <date>', 'Due date (YYYY-MM-DD or natural language)')
  .option('-p, --priority <level>', 'Priority: low, medium, high', 'medium')
  .option('--tags <tags>', 'Comma-separated tags')
  .option('--repeat <pattern>', 'Repeat pattern (daily, weekly, monthly)')
  .action((title, options) => {
    let dueDate = null;

    if (options.due) {
      const parsed = parseNaturalDate(options.due);
      if (!parsed) {
        console.log(chalk.red(`✗ Invalid date: "${options.due}" — please use YYYY-MM-DD or natural phrasing like "next Friday".`));
        process.exit(2);
      }
      dueDate = parsed;
    }

    const tags = options.tags ? options.tags.split(',').map(t => t.trim()) : [];

    const id = addTask({
      title,
      due: dueDate,
      priority: options.priority,
      tags,
      repeat: options.repeat || null
    });

    const dueStr = dueDate ? ` — due ${dueDate}` : '';
    console.log(chalk.green(`✓ Task added: [${id}] ${title}${dueStr}`));
  });

// List tasks
program
  .command('list')
  .description('List all active tasks')
  .option('--format <format>', 'Output format: table, json, csv', 'table')
  .option('--all', 'Include completed tasks')
  .option('--verbose', 'Show full details')
  .action((options) => {
    const tasks = listTasks(options.all);

    if (options.format === 'json') {
      console.log(JSON.stringify(tasks, null, 2));
      process.exit(0);
    }

    if (options.format === 'csv') {
      console.log('ID,Title,Due,Priority,Tags,Status');
      tasks.forEach(t => {
        console.log(`${t.id},"${t.title}",${t.due || ''},${t.priority},"${t.tags}",${t.status}`);
      });
      process.exit(0);
    }

    if (tasks.length === 0) {
      console.log('No tasks found.');
      process.exit(0);
    }

    console.log(formatTaskTable(tasks, options.verbose));
  });

// View task detail
program
  .command('view <id>')
  .description('View task details')
  .action((id) => {
    const task = viewTask(parseInt(id));
    if (!task) {
      console.log(chalk.red(`✗ Task ${id} not found.`));
      process.exit(1);
    }
    console.log(formatTaskDetail(task));
  });

// Mark task done
program
  .command('done <id>')
  .description('Mark task as completed')
  .action((id) => {
    const task = doneTask(parseInt(id));
    if (!task) {
      console.log(chalk.red(`✗ Task ${id} not found.`));
      process.exit(1);
    }
    console.log(chalk.green(`✓ Completed: [${id}] ${task.title}`));
  });

// Snooze task
program
  .command('snooze <id> <duration>')
  .description('Snooze task by duration (+3d, +1w, +2h)')
  .action((id, duration) => {
    const task = snoozeTask(parseInt(id), duration);
    if (!task) {
      console.log(chalk.red(`✗ Task ${id} not found or invalid duration.`));
      process.exit(1);
    }
    console.log(chalk.green(`✓ Snoozed: [${id}] ${task.title} — new due: ${task.due}`));
  });

// Edit task
program
  .command('edit <id>')
  .description('Edit task properties')
  .option('--title <title>', 'New title')
  .option('--due <date>', 'New due date')
  .option('-p, --priority <level>', 'New priority')
  .option('--tags <tags>', 'New tags (comma-separated)')
  .action((id, options) => {
    const updates = {};

    if (options.title) updates.title = options.title;
    if (options.due) {
      const parsed = parseNaturalDate(options.due);
      if (!parsed) {
        console.log(chalk.red(`✗ Invalid date: "${options.due}"`));
        process.exit(2);
      }
      updates.due = parsed;
    }
    if (options.priority) updates.priority = options.priority;
    if (options.tags) updates.tags = options.tags.split(',').map(t => t.trim()).join(',');

    const task = editTask(parseInt(id), updates);
    if (!task) {
      console.log(chalk.red(`✗ Task ${id} not found.`));
      process.exit(1);
    }
    console.log(chalk.green(`✓ Updated: [${id}] ${task.title}`));
  });

// Search tasks
program
  .command('search <query>')
  .description('Search tasks by keyword')
  .option('--format <format>', 'Output format: table, json', 'table')
  .action((query, options) => {
    const tasks = searchTasks(query);

    if (options.format === 'json') {
      console.log(JSON.stringify(tasks, null, 2));
      process.exit(0);
    }

    if (tasks.length === 0) {
      console.log(`No tasks matching "${query}".`);
      process.exit(0);
    }

    console.log(formatTaskTable(tasks));
  });

// Today's tasks
program
  .command('today')
  .description('Show today\'s tasks grouped by time')
  .action(() => {
    const tasks = getTodayTasks();

    if (tasks.length === 0) {
      console.log('No tasks due today.');
      process.exit(0);
    }

    const morning = tasks.filter(t => t.priority === 'high');
    const afternoon = tasks.filter(t => t.priority === 'medium');
    const evening = tasks.filter(t => t.priority === 'low');

    if (morning.length > 0) {
      console.log(chalk.bold('\nMorning (High Priority):'));
      console.log(formatTaskTable(morning));
    }

    if (afternoon.length > 0) {
      console.log(chalk.bold('\nAfternoon (Medium Priority):'));
      console.log(formatTaskTable(afternoon));
    }

    if (evening.length > 0) {
      console.log(chalk.bold('\nEvening (Low Priority):'));
      console.log(formatTaskTable(evening));
    }
  });

// Export
program
  .command('export')
  .description('Export tasks')
  .option('--format <format>', 'Export format: json, csv, md', 'json')
  .action((options) => {
    const tasks = exportTasks();

    if (options.format === 'json') {
      console.log(JSON.stringify(tasks, null, 2));
    } else if (options.format === 'csv') {
      console.log('ID,Title,Due,Priority,Tags,Status,Created,Modified');
      tasks.forEach(t => {
        console.log(`${t.id},"${t.title}",${t.due || ''},${t.priority},"${t.tags}",${t.status},${t.created},${t.modified}`);
      });
    } else if (options.format === 'md') {
      console.log('# Tasks Export\n');
      tasks.forEach(t => {
        console.log(`## [${t.id}] ${t.title}`);
        console.log(`- **Due**: ${t.due || 'None'}`);
        console.log(`- **Priority**: ${t.priority}`);
        console.log(`- **Tags**: ${t.tags || 'None'}`);
        console.log(`- **Status**: ${t.status}`);
        console.log();
      });
    }
  });

// Import
program
  .command('import <file>')
  .description('Import tasks from JSON file')
  .option('--yes', 'Skip confirmation')
  .action(async (file, options) => {
    if (!options.yes) {
      const rl = createInterface({
        input: process.stdin,
        output: process.stdout
      });

      const answer = await new Promise(resolve => {
        rl.question('Import will add all tasks from file. Continue? (y/N) ', resolve);
      });
      rl.close();

      if (answer.toLowerCase() !== 'y') {
        console.log('Import cancelled.');
        process.exit(0);
      }
    }

    try {
      const count = importTasks(file);
      console.log(chalk.green(`✓ Imported ${count} tasks.`));
    } catch (err) {
      console.log(chalk.red(`✗ Import failed: ${err.message}`));
      process.exit(1);
    }
  });

// Config
program
  .command('config')
  .description('Show configuration')
  .option('--set <key=value>', 'Set configuration value')
  .action((options) => {
    if (options.set) {
      const [key, value] = options.set.split('=');
      setConfig(key, value);
      console.log(chalk.green(`✓ Set ${key} = ${value}`));
    } else {
      const config = getConfig();
      console.log('Current configuration:');
      console.log(JSON.stringify(config, null, 2));
    }
  });

// Interactive REPL mode
if (process.argv.length === 2) {
  console.log('Agent CLI - Interactive mode (type ":quit" to exit, ":help" for commands)\n');

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: 'agent> '
  });

  rl.prompt();

  rl.on('line', (line) => {
    const input = line.trim();

    if (input === ':quit' || input === ':q') {
      rl.close();
      process.exit(0);
    }

    if (input === ':help') {
      console.log('Available commands: add, list, view, done, snooze, edit, search, today, export, config');
      console.log('Type "help <command>" for details or ":quit" to exit');
      rl.prompt();
      return;
    }

    if (input === '') {
      rl.prompt();
      return;
    }

    // Parse and execute command
    const args = ['node', 'agent', ...input.split(' ')];
    program.parse(args);

    rl.prompt();
  });

  rl.on('close', () => {
    console.log('\nGoodbye!');
    process.exit(0);
  });
} else {
  program.parse();
}
