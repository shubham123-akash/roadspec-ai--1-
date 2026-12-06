import bcrypt from 'bcryptjs';
import { connectDb } from './db.js';
import { Package, User } from './models/index.js';

await connectDb();
const pkgA = await Package.findOneAndUpdate({ name: 'Package A – Main Carriageway' }, {}, { upsert: true, new: true });
const pkgB = await Package.findOneAndUpdate({ name: 'Package B – Structures' }, {}, { upsert: true, new: true });

const users = [
  { name: 'Admin', email: 'admin@roadspec.test', password: 'Admin@12345', role: 'admin', packages: [] },
  { name: 'Engineer A', email: 'engineer.a@roadspec.test', password: 'Engineer@123', role: 'engineer', packages: [pkgA._id] },
  { name: 'Engineer B', email: 'engineer.b@roadspec.test', password: 'Engineer@123', role: 'engineer', packages: [pkgB._id] },
];
for (const u of users) {
  const { password, ...rest } = u;
  await User.findOneAndUpdate({ email: u.email }, { ...rest, passwordHash: await bcrypt.hash(password, 10) }, { upsert: true });
}
console.log('Seeded packages and users:\n' + users.map((u) => `  ${u.email} / ${u.password}`).join('\n'));
process.exit(0);
