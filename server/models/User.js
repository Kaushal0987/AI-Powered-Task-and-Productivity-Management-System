const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, trim: true, lowercase: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
  timeZone: { type: String, required: true },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
