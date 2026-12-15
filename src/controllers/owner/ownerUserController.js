import { changeUserRole, getUsersForOwner } from '../../models/userAdminModel.js';

function validId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function messageFor(code) {
  const messages = {
    role: 'Choose either customer or employee.',
    owner: 'Owner accounts are managed through the trusted bootstrap command.',
    self: 'You cannot change your own owner access here.',
    permission: 'Your owner access is no longer active.',
  };
  return messages[code] ?? '';
}

export async function showUsers(req, res) {
  const users = await getUsersForOwner();
  res.render('owner/users', {
    title: 'Manage users', users,
    error: messageFor(req.query.error),
    success: req.query.updated === '1' ? 'User role updated.' : '',
  });
}

export async function updateRole(req, res) {
  const userId = validId(req.params.userId);
  if (!userId) return res.status(404).render('errors/404', { title: 'User not found' });
  const role = typeof req.body.role === 'string' ? req.body.role : '';
  if (!['customer', 'employee'].includes(role)) return res.redirect(303, '/owner/users?error=role');

  try {
    const updated = await changeUserRole({ targetUserId: userId, actorId: req.session.user.id, role });
    if (!updated) return res.status(404).render('errors/404', { title: 'User not found' });
  } catch (error) {
    if (error.code === 'OWNER_ROLE_LOCKED') return res.redirect(303, '/owner/users?error=owner');
    if (error.code === 'CANNOT_DEMOTE_SELF') return res.redirect(303, '/owner/users?error=self');
    if (error.code === 'ACTOR_NOT_OWNER') return res.status(403).render('errors/403', { title: 'Access denied' });
    throw error;
  }
  res.redirect(303, '/owner/users?updated=1');
}
