const mongoose = require('mongoose');

const StaffUserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    designation: { type: String, required: true },
    phone: { type: String, required: true, unique: true },

    password: { type: String, required: true },

    profilePic: { type: String, default: '' },

    lastLogin: { type: Date },
    
    role: {
      type: String,
      enum: ['admin', 'staff'],
      default: 'staff',
    },

    features: {
      type: [String], // e.g., ['inventory', 'orders', 'reports']
      default: [],
    },

    isActive: { type: Boolean, default: true },
    isBanned: { type: Boolean, default: false },
  },
  {
    collection: 'Staff-Users',
    timestamps: true,
  }
);

// Prevent model overwrite issue in dev
mongoose.models = {};
const StaffUser = mongoose.model('StaffUser', StaffUserSchema);
module.exports = StaffUser;
