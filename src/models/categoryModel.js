import pool from '../models/db/pool.js';

export async function getCategoriesWithCounts() {
  const result = await pool.query(`
    SELECT c.id, c.name, c.slug, c.description, COUNT(v.id)::INTEGER AS vehicle_count
    FROM categories AS c
    LEFT JOIN vehicles AS v ON v.category_id = c.id
    GROUP BY c.id
    ORDER BY c.name
  `);
  return result.rows;
}

export async function getCategoryById(categoryId) {
  const result = await pool.query('SELECT id, name, slug, description FROM categories WHERE id = $1', [categoryId]);
  return result.rows[0] ?? null;
}

export async function createCategory({ name, slug, description }, actorId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(`
      INSERT INTO categories (name, slug, description)
      VALUES ($1, $2, $3)
      RETURNING id
    `, [name, slug, description || null]);
    const categoryId = result.rows[0].id;
    await client.query(`
      INSERT INTO activity_logs (actor_id, action, entity_type, entity_id, details)
      VALUES ($1, 'category.created', 'category', $2, $3::jsonb)
    `, [actorId, categoryId, JSON.stringify({ name, slug })]);
    await client.query('COMMIT');
    return categoryId;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function updateCategory(categoryId, { name, slug, description }, actorId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const updated = await client.query(`
      UPDATE categories SET name = $1, slug = $2, description = $3, updated_at = NOW()
      WHERE id = $4
      RETURNING id
    `, [name, slug, description || null, categoryId]);
    if (!updated.rows[0]) {
      await client.query('ROLLBACK');
      return false;
    }
    await client.query(`
      INSERT INTO activity_logs (actor_id, action, entity_type, entity_id, details)
      VALUES ($1, 'category.updated', 'category', $2, $3::jsonb)
    `, [actorId, categoryId, JSON.stringify({ name, slug })]);
    await client.query('COMMIT');
    return true;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function deleteCategory(categoryId, actorId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const category = await client.query('SELECT name, slug FROM categories WHERE id = $1 FOR UPDATE', [categoryId]);
    if (!category.rows[0]) {
      await client.query('ROLLBACK');
      return false;
    }
    await client.query(`
      INSERT INTO activity_logs (actor_id, action, entity_type, entity_id, details)
      VALUES ($1, 'category.deleted', 'category', $2, $3::jsonb)
    `, [actorId, categoryId, JSON.stringify(category.rows[0])]);
    await client.query('DELETE FROM categories WHERE id = $1', [categoryId]);
    await client.query('COMMIT');
    return true;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
