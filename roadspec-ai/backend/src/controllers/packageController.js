import { Package } from '../models/index.js';

// Admins see every package; engineers only see the ones they were granted.
export async function listPackages(req, res) {
  const query = req.user.role === 'admin' ? {} : { _id: { $in: req.user.packages } };
  res.json(await Package.find(query).sort('name').lean());
}

export async function createPackage(req, res) {
  const { name, description } = req.body || {};
  if (!name?.trim()) return res.status(400).json({ error: 'Package name is required' });
  if (await Package.exists({ name: name.trim() }))
    return res.status(409).json({ error: 'A package with this name already exists' });
  res.status(201).json(await Package.create({ name, description }));
}
