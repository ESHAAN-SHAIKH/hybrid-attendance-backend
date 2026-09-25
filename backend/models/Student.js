const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const studentSchema = new mongoose.Schema({
  student_id: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  class: {
    type: String,
    required: true,
    trim: true
  },
  password_hash: {
    type: String,
    required: true,
    default: '$2a$12$G.H.I.J.K.L.M.N.O.P.Q.R.S.T.U.V.W.X.Y.Z.0.1.2.3.4.5' // Default placeholder hash
  },
  role: {
    type: String,
    default: 'student',
    immutable: true
  },
  RFID_uid: {
    type: String,
    unique: true,
    sparse: true,
    trim: true
  },
  face_encoding_id: {
    type: String,
    unique: true,
    sparse: true,
    trim: true
  },
  parent_contact: {
    type: String,
    trim: true
  },
  email: {
    type: String,
    unique: true,
    sparse: true,
    trim: true,
    lowercase: true
  },
  active: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Hash password before saving
studentSchema.pre('save', async function (next) {
  if (!this.isModified('password_hash')) return next();
  this.password_hash = await bcrypt.hash(this.password_hash, 12);
  next();
});

// Compare password method
studentSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password_hash);
};

// Index for faster queries
studentSchema.index({ student_id: 1, RFID_uid: 1 });

module.exports = mongoose.model('Student', studentSchema);