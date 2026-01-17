import { parse, format, addDays, addWeeks, addMonths, isValid, startOfDay } from 'date-fns';
import chalk from 'chalk';

export function parseNaturalDate(input) {
  // Try ISO format first
  const isoMatch = input.match(/^\d{4}-\d{2}-\d{2}$/);
  if (isoMatch) {
    const date = new Date(input);
    return isValid(date) ? format(date, 'yyyy-MM-dd') : null;
  }

  // Natural language patterns
  const now = new Date();
  const lower = input.toLowerCase();

  if (lower === 'today') {
    return format(now, 'yyyy-MM-dd');
  }

  if (lower === 'tomorrow') {
    return format(addDays(now, 1), 'yyyy-MM-dd');
  }

  if (lower === 'next week') {
    return format(addWeeks(now, 1), 'yyyy-MM-dd');
  }

  if (lower === 'next month') {
    return format(addMonths(now, 1), 'yyyy-MM-dd');
  }

  // "next Monday", "next Friday", etc.
  const nextDayMatch = lower.match(/^next (monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/);
  if (nextDayMatch) {
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const targetDay = dayNames.indexOf(nextDayMatch[1]);
    const currentDay = now.getDay();

    let daysToAdd = targetDay - currentDay;
    if (daysToAdd <= 0) daysToAdd += 7;

    return format(addDays(now, daysToAdd), 'yyyy-MM-dd');
  }

  // "+3d", "+2w", "+1m" patterns
  const relativeMatch = input.match(/^(\+)?(\d+)([dwm])$/);
  if (relativeMatch) {
    const amount = parseInt(relativeMatch[2]);
    const unit = relativeMatch[3];

    let result;
    switch (unit) {
      case 'd':
        result = addDays(now, amount);
        break;
      case 'w':
        result = addWeeks(now, amount);
        break;
      case 'm':
        result = addMonths(now, amount);
        break;
      default:
        return null;
    }

    return format(result, 'yyyy-MM-dd');
  }

  return null;
}

export function formatTaskTable(tasks, verbose = false) {
  if (tasks.length === 0) return 'No tasks.';

  const maxTitleLen = verbose ? 60 : 30;

  const rows = [
    ['ID', 'Title', 'Due', 'Pri', 'Tags', 'Status']
  ];

  tasks.forEach(task => {
    const title = task.title.length > maxTitleLen
      ? task.title.substring(0, maxTitleLen - 3) + '...'
      : task.title;

    const due = task.due || '—';
    const pri = task.priority.substring(0, 3).toUpperCase();
    const tags = task.tags || '—';
    const status = task.status === 'active' ? '○' : '✓';

    rows.push([
      task.id.toString(),
      title,
      due,
      pri,
      tags,
      status
    ]);
  });

  // Calculate column widths
  const colWidths = rows[0].map((_, colIndex) =>
    Math.max(...rows.map(row => row[colIndex].length))
  );

  // Format table
  const lines = [];
  rows.forEach((row, rowIndex) => {
    const cells = row.map((cell, colIndex) =>
      cell.padEnd(colWidths[colIndex])
    );

    const line = cells.join(' │ ');

    if (rowIndex === 0) {
      lines.push(chalk.bold(line));
      lines.push('─'.repeat(line.length));
    } else {
      // Color code by priority
      const task = tasks[rowIndex - 1];
      if (task.priority === 'high') {
        lines.push(chalk.red(line));
      } else if (task.priority === 'medium') {
        lines.push(chalk.yellow(line));
      } else {
        lines.push(line);
      }
    }
  });

  return lines.join('\n');
}

export function formatTaskDetail(task) {
  const lines = [];

  lines.push(chalk.bold(`\n[${task.id}] ${task.title}`));
  lines.push('─'.repeat(60));
  lines.push(`Due:        ${task.due || 'Not set'}`);
  lines.push(`Priority:   ${task.priority}`);
  lines.push(`Tags:       ${task.tags || 'None'}`);
  lines.push(`Status:     ${task.status}`);
  lines.push(`Repeat:     ${task.repeat_pattern || 'None'}`);
  lines.push('─'.repeat(60));
  lines.push(`Created:    ${task.created}`);
  lines.push(`Modified:   ${task.modified}`);
  lines.push('');

  return lines.join('\n');
}

export function truncate(str, maxLen) {
  if (str.length <= maxLen) return str;
  return str.substring(0, maxLen - 3) + '...';
}
