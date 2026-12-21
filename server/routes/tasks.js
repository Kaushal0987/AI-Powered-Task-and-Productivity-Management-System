const express = require('express');
const mongoose = require('mongoose');
const requireUser = require('../middleware/requireUser');
const { requireSessionRequestHeader } = require('../middleware/session');
const Task = require('../models/Task');

const router = express.Router();
const editableFields = new Set(['title', 'description', 'category', 'dueDate', 'priority', 'status']);
const readTaskJson = express.json({ limit: '32kb' });
const priorities = Task.schema.path('priority').enumValues;
const statuses = Task.schema.path('status').enumValues;

function taskResponse(task) {
  return {
    id: task._id.toString(),
    title: task.title,
    description: task.description,
    category: task.category,
    dueDate: task.dueDate,
    priority: task.priority,
    status: task.status,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
}

function readPositiveInteger(value, fallback, max) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null;
  const number = Number(value);
  return number <= max ? number : null;
}

function readText(value, maxLength) {
  if (value === undefined) return '';
  if (typeof value !== 'string' || value.trim().length > maxLength) return null;
  return value.trim();
}

function literalPattern(value) {
  return value.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
}

function sortTasks(sort, direction) {
  if (sort === 'priority') {
    return [
      { $set: { priorityRank: { $indexOfArray: [priorities, '$priority'] } } },
      { $sort: { priorityRank: direction, updatedAt: -1, _id: -1 } },
    ];
  }
  if (sort === 'dueDate') {
    return [
      { $set: { undated: { $eq: [{ $ifNull: ['$dueDate', ''] }, ''] } } },
      { $sort: { undated: 1, dueDate: direction, updatedAt: -1, _id: -1 } },
    ];
  }
  return [{ $sort: { updatedAt: direction, _id: direction } }];
}

router.use((request, response, next) => {
  response.set('Cache-Control', 'no-store');
  return next();
});
router.use(requireUser);

router.get('/', async (request, response) => {
  const { status, priority, sort = 'updatedAt', order = sort === 'dueDate' ? 'asc' : 'desc' } = request.query;
  const page = readPositiveInteger(request.query.page, 1, 1_000_000);
  const limit = readPositiveInteger(request.query.limit, 20, 100);
  const search = readText(request.query.q, 120);
  const category = readText(request.query.category, 60);
  const fields = {};
  if (page === null) fields.page = 'Use a whole number from 1 to 1,000,000.';
  if (limit === null) fields.limit = 'Use a whole number from 1 to 100.';
  if (search === null) fields.q = 'Use search text of up to 120 characters.';
  if (category === null) fields.category = 'Use a category of up to 60 characters.';
  if (status !== undefined && !statuses.includes(status)) fields.status = 'Choose a valid task status.';
  if (priority !== undefined && !priorities.includes(priority)) fields.priority = 'Choose a valid task priority.';
  if (!['updatedAt', 'dueDate', 'priority'].includes(sort)) fields.sort = 'Choose a valid sort field.';
  if (!['asc', 'desc'].includes(order)) fields.order = 'Choose asc or desc.';
  if (Object.keys(fields).length) {
    const onlyPagination = Object.keys(fields).every(field => field === 'page' || field === 'limit');
    return response.status(400).json({
      message: onlyPagination ? 'Check the pagination parameters.' : 'Check the task list filters.',
      fields,
    });
  }

  const filter = { owner: request.user._id };
  if (status !== undefined) filter.status = status;
  if (priority !== undefined) filter.priority = priority;
  if (category) filter.category = { $regex: '^' + literalPattern(category) + '$', $options: 'i' };
  if (search) {
    filter.$and = search.split(/\s+/u).map(term => {
      const containsTerm = { $regex: literalPattern(term), $options: 'i' };
      return { $or: [{ title: containsTerm }, { description: containsTerm }] };
    });
  }

  const tasks = await Task.aggregate([
    { $match: filter },
    ...sortTasks(sort, order === 'asc' ? 1 : -1),
    { $skip: (page - 1) * limit },
    { $limit: limit + 1 },
  ]);

  return response.json({
    tasks: tasks.slice(0, limit).map(taskResponse),
    pagination: { page, limit, hasNext: tasks.length > limit },
  });
});

router.get('/categories', async (request, response) => {
  const labels = await Task.distinct('category', {
    owner: request.user._id,
    category: { $type: 'string', $ne: '' },
  });
  labels.sort((left, right) => left.localeCompare(right));
  const categories = [...new Map(labels.map(label => [label.toLowerCase(), label])).values()];
  return response.json({ categories });
});

router.get('/stats', async (request, response) => {
  const date = new Intl.DateTimeFormat('en', {
    timeZone: request.user.timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const { year, month, day } = Object.fromEntries(
    date.formatToParts().map(({ type, value }) => [type, value]),
  );
  const today = `${year}-${month}-${day}`;
  const statusCounts = await Task.aggregate([
    { $match: { owner: request.user._id } },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        pastDue: {
          $sum: {
            $cond: [
              { $and: [{ $gt: ['$dueDate', ''] }, { $lt: ['$dueDate', today] }] },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);

  const byStatus = { todo: 0, in_progress: 0, done: 0 };
  let total = 0;
  let overdue = 0;
  for (const { _id: status, count, pastDue } of statusCounts) {
    total += count;
    if (Object.hasOwn(byStatus, status)) byStatus[status] = count;
    if (status === 'todo' || status === 'in_progress') overdue += pastDue;
  }

  return response.json({
    total,
    byStatus,
    overdue,
    completionPercentage: total ? Math.round((byStatus.done / total) * 100) : 0,
  });
});

function validateTaskFields(request, response, next) {
  if (!request.body || Array.isArray(request.body)) {
    return response.status(400).json({ message: 'Send the task as a JSON object.' });
  }

  const taskFields = {};
  for (const [key, value] of Object.entries(request.body)) {
    if (!editableFields.has(key)) {
      return response.status(400).json({ message: 'The request contains an unsupported task field.' });
    }
    if (typeof value !== 'string' && !(key === 'dueDate' && value === null)) {
      return response.status(400).json({
        message: 'Check the task fields.',
        fields: { [key]: key === 'dueDate' ? 'Use a date string or null.' : 'Use a text value.' },
      });
    }
    taskFields[key] = value;
  }

  response.locals.taskFields = taskFields;
  return next();
}

function scopeTask(request, response, next) {
  if (!mongoose.isObjectIdOrHexString(request.params.id)) {
    return response.status(400).json({ message: 'Enter a valid task ID.' });
  }
  response.locals.taskFilter = { _id: request.params.id, owner: request.user._id };
  return next();
}

router.post('/', requireSessionRequestHeader, readTaskJson, validateTaskFields, async (request, response) => {
  const task = await Task.create({ ...response.locals.taskFields, owner: request.user._id });
  return response.status(201).json({ task: taskResponse(task) });
});

router.patch('/:id', requireSessionRequestHeader, scopeTask, readTaskJson, validateTaskFields, async (request, response) => {
  const { taskFields, taskFilter } = response.locals;
  if (!Object.keys(taskFields).length) {
    return response.status(400).json({ message: 'Send at least one task field to update.' });
  }

  const task = await Task.findOneAndUpdate(taskFilter, { $set: taskFields }, {
    runValidators: true,
    returnDocument: 'after',
  });
  if (!task) return response.status(404).json({ message: 'Task not found.' });
  return response.json({ task: taskResponse(task) });
});

router.delete('/:id', requireSessionRequestHeader, scopeTask, async (request, response) => {
  const result = await Task.deleteOne(response.locals.taskFilter);
  if (!result.deletedCount) return response.status(404).json({ message: 'Task not found.' });
  return response.status(204).end();
});

router.use((error, request, response, next) => {
  if (response.headersSent) return next(error);
  if (error instanceof mongoose.Error.ValidationError) {
    const fields = Object.fromEntries(
      Object.entries(error.errors).map(([name, issue]) => [name, issue.message]),
    );
    return response.status(400).json({ message: 'Check the task fields.', fields });
  }
  if (error.type === 'entity.parse.failed') {
    return response.status(400).json({ message: 'Send a valid JSON request.' });
  }
  if (error.type === 'entity.too.large') {
    return response.status(413).json({ message: 'The task request is too large.' });
  }
  if (error.status === 415) {
    return response.status(415).json({ message: 'Unsupported request encoding.' });
  }
  console.error('Task request failed', { name: error.name, code: error.code });
  return response.status(500).json({ message: 'Unable to complete the task request. Try again later.' });
});

module.exports = router;
