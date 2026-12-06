import mongoose from 'mongoose';

export const USER_ROLES = ['admin', 'engineer'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: USER_ROLES, default: 'engineer' },
    // Packages this user may read. Admins ignore this and can read everything.
    packages: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Package' }],
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
