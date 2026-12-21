const mongoose = require('mongoose');

function isCalendarDate(value) {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

const taskSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  title: {
    type: String,
    required: [true, 'Enter a title.'],
    trim: true,
    maxlength: [120, 'Use 120 characters or fewer for the title.'],
  },
  description: {
    type: String,
    trim: true,
    default: '',
    maxlength: [4000, 'Use 4,000 characters or fewer for the description.'],
  },
  category: {
    type: String,
    trim: true,
    default: '',
    maxlength: [60, 'Use 60 characters or fewer for the category.'],
  },
  dueDate: {
    type: String,
    default: null,
    validate: {
      validator: value => value === null || isCalendarDate(value),
      message: 'Enter a valid due date in YYYY-MM-DD format.',
    },
  },
  priority: {
    type: String,
    required: true,
    enum: { values: ['low', 'medium', 'high'], message: 'Choose low, medium, or high priority.' },
    default: 'medium',
  },
  status: {
    type: String,
    required: true,
    enum: { values: ['todo', 'in_progress', 'done'], message: 'Choose todo, in_progress, or done.' },
    default: 'todo',
  },
}, { timestamps: true });

taskSchema.index({ owner: 1, updatedAt: -1, _id: -1 });

module.exports = mongoose.model('Task', taskSchema);
