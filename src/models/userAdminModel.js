import pool from '../models/db/pool.js';

export async function getUsersForOwner() {
  const result = await pool.query(`
    SELECT id, full_name, email, role, created_at
    FROM users
    ORDER BY CASE role WHEN 'owner' THEN 0 WHEN 'employee' THEN 1 ELSE 2 END,
             full_name, id
  `);
  return result.rows;
}

export async function changeUserRole({ targetUserId, actorId, role }) {
  if (!['customer', 'employee'].includes(role)) {
    const error = new Error('INVALID_ROLE');
    error.code = 'INVALID_ROLE';
    throw error;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Serialize role changes so two owners cannot demote the final owner at once.
    await client.query('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE');
    const actorResult = await client.query('SELECT role FROM users WHERE id = $1', [actorId]);
    if (actorResult.rows[0]?.role !== 'owner') {
      const error = new Error('ACTOR_NOT_OWNER');
      error.code = 'ACTOR_NOT_OWNER';
      throw error;
    }

    const targetResult = await client.query('SELECT role FROM users WHERE id = $1', [targetUserId]);
    const target = targetResult.rows[0];
    if (!target) {
      await client.query('ROLLBACK');
      return false;
    }
    if (targetUserId === Number(actorId)) {
      const error = new Error('CANNOT_DEMOTE_SELF');
      error.code = 'CANNOT_DEMOTE_SELF';
      throw error;
    }
    if (target.role === 'owner') {
      const error = new Error('OWNER_ROLE_LOCKED');
      error.code = 'OWNER_ROLE_LOCKED';
      throw error;
    }

    await client.query('UPDATE users SET role = $1, updated_at = NOW() WHERE id = $2', [role, targetUserId]);
    await client.query(`
      INSERT INTO activity_logs (actor_id, action, entity_type, entity_id, details)
      VALUES ($1, 'user.role_changed', 'user', $2, $3::jsonb)
    `, [actorId, targetUserId, JSON.stringify({ fromRole: target.role, toRole: role })]);
    await client.query('COMMIT');
    return true;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
