import bcrypt from 'bcryptjs';
import { User } from '../models/index.js';
import { publicUser } from '../utils/serializers.js';

export async function listUsers(_req, res) {
  res.json(await User.find().select('-passwordHash').populate('packages', 'name').lean());
}

export async function createUser(req, res) {
  const { name, email, password, role = 'engineer', packages = [] } = req.body || {};
  if (!name || !email || !password || password.length < 8)
    return res.status(400).json({ error: 'Name, email and a password of 8+ characters are required' });
  if (await User.exists({ email: email.toLowerCase() }))
    return res.status(409).json({ error: 'A user with this email already exists' });

  const user = await User.create({ name, email, role, packages, passwordHash: await bcrypt.hash(password, 10) });
  res.status(201).json(publicUser(user));
}

export async function updateUserPackages(req, res) {
  const user = await User.findByIdAndUpdate(req.params.id, { packages: req.body?.packages || [] }, { new: true });
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(publicUser(user));
}
