require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Department = require('./models/Department');

mongoose.connect(process.env.MONGO_URI).then(async () => {
  // Fix all dept_head assignments to match the correct departments
  const civil    = await Department.findOne({ category_tag: 'civil' });
  const elec     = await Department.findOne({ category_tag: 'electrical' });
  const water    = await Department.findOne({ category_tag: 'water' });

  // Vijay -> Civil
  await User.updateOne({ email: 'vijay@gmail.com' }, { department_id: civil._id });
  // Ramesh -> Electrical (should already be correct)
  await User.updateOne({ email: 'ramesh@gmail.com' }, { department_id: elec._id });
  // Suresh + Kamlesh -> Plumbing & Water (already correct)
  await User.updateOne({ email: 'suresh@gmail.com' }, { department_id: water._id });
  await User.updateOne({ email: 'kamlesh@gmail.com' }, { department_id: water._id });

  const heads = await User.find({ role: 'dept_head' }).populate('department_id', 'name').lean();
  heads.forEach(h => console.log(h.name, '->', h.department_id ? h.department_id.name : 'NONE'));

  console.log('All dept_head assignments fixed!');
  mongoose.disconnect();
  process.exit(0);
}).catch(e => { console.error(e.message); process.exit(1); });
