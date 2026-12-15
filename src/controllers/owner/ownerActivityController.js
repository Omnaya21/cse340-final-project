import { getRecentActivity } from '../../models/activityModel.js';

export async function showActivity(req, res) {
  const activity = await getRecentActivity();
  res.render('owner/activity', { title: 'System activity', activity });
}
