import pool from '../models/db/pool.js';

export async function getRecentActivity(limit = 100) {
  const result = await pool.query(`
    SELECT al.id, al.actor_id, al.action, al.entity_type, al.entity_id,
           al.details, al.created_at, u.full_name AS actor_name
    FROM activity_logs AS al
    LEFT JOIN users AS u ON u.id = al.actor_id
    ORDER BY al.created_at DESC, al.id DESC
    LIMIT $1
  `, [limit]);
  return result.rows;
}
