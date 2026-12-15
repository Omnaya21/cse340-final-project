import pool from '../models/db/pool.js';

export async function getInventory() {
  const result = await pool.query(`
    SELECT v.id, v.make, v.model, v.model_year, v.price, v.is_available,
           c.name AS category_name
    FROM vehicles AS v
    JOIN categories AS c ON c.id = v.category_id
    ORDER BY v.created_at DESC, v.id DESC
  `);
  return result.rows;
}

export async function getVehicleForManagement(vehicleId) {
  const vehicleResult = await pool.query('SELECT * FROM vehicles WHERE id = $1', [vehicleId]);
  if (!vehicleResult.rows[0]) return null;
  const imageResult = await pool.query(`
    SELECT id, image_url, alt_text, display_order
    FROM vehicle_images WHERE vehicle_id = $1
    ORDER BY display_order, id
  `, [vehicleId]);
  return { vehicle: vehicleResult.rows[0], images: imageResult.rows };
}

async function replaceVehicleImages(client, vehicleId, imageUrls) {
  await client.query('DELETE FROM vehicle_images WHERE vehicle_id = $1', [vehicleId]);
  for (const [index, imageUrl] of imageUrls.entries()) {
    await client.query(`
      INSERT INTO vehicle_images (vehicle_id, image_url, alt_text, display_order)
      VALUES ($1, $2, $3, $4)
    `, [vehicleId, imageUrl, null, index]);
  }
}

export async function createInventoryVehicle(vehicle, actorId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const inserted = await client.query(`
      INSERT INTO vehicles (
        category_id, make, model, model_year, price, mileage, vin,
        exterior_color, interior_color, transmission, fuel_type, description,
        is_available, is_featured
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      RETURNING id
    `, [
      vehicle.categoryId, vehicle.make, vehicle.model, vehicle.modelYear, vehicle.price,
      vehicle.mileage, vehicle.vin || null, vehicle.exteriorColor || null,
      vehicle.interiorColor || null, vehicle.transmission || null, vehicle.fuelType || null,
      vehicle.description, vehicle.isAvailable, vehicle.isFeatured,
    ]);
    const vehicleId = inserted.rows[0].id;
    await replaceVehicleImages(client, vehicleId, vehicle.imageUrls);
    await client.query(`
      INSERT INTO activity_logs (actor_id, action, entity_type, entity_id, details)
      VALUES ($1, 'vehicle.created', 'vehicle', $2, $3::jsonb)
    `, [actorId, vehicleId, JSON.stringify({ make: vehicle.make, model: vehicle.model, year: vehicle.modelYear })]);
    await client.query('COMMIT');
    return vehicleId;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function updateInventoryVehicle(vehicleId, vehicle, actorId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const updated = await client.query(`
      UPDATE vehicles SET
        category_id = $1, make = $2, model = $3, model_year = $4, price = $5,
        mileage = $6, vin = $7, exterior_color = $8, interior_color = $9,
        transmission = $10, fuel_type = $11, description = $12,
        is_available = $13, is_featured = $14, updated_at = NOW()
      WHERE id = $15
      RETURNING id
    `, [
      vehicle.categoryId, vehicle.make, vehicle.model, vehicle.modelYear, vehicle.price,
      vehicle.mileage, vehicle.vin || null, vehicle.exteriorColor || null,
      vehicle.interiorColor || null, vehicle.transmission || null, vehicle.fuelType || null,
      vehicle.description, vehicle.isAvailable, vehicle.isFeatured, vehicleId,
    ]);
    if (!updated.rows[0]) {
      await client.query('ROLLBACK');
      return false;
    }
    await replaceVehicleImages(client, vehicleId, vehicle.imageUrls);
    await client.query(`
      INSERT INTO activity_logs (actor_id, action, entity_type, entity_id, details)
      VALUES ($1, 'vehicle.updated', 'vehicle', $2, $3::jsonb)
    `, [actorId, vehicleId, JSON.stringify({ make: vehicle.make, model: vehicle.model })]);
    await client.query('COMMIT');
    return true;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function updateEmployeeVehicle(vehicleId, { price, description, isAvailable }, actorId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(`
      UPDATE vehicles
      SET price = $1, description = $2, is_available = $3, updated_at = NOW()
      WHERE id = $4
      RETURNING id
    `, [price, description, isAvailable, vehicleId]);
    if (!result.rows[0]) {
      await client.query('ROLLBACK');
      return false;
    }
    await client.query(`
      INSERT INTO activity_logs (actor_id, action, entity_type, entity_id, details)
      VALUES ($1, 'vehicle.details_updated_by_employee', 'vehicle', $2, $3::jsonb)
    `, [actorId, vehicleId, JSON.stringify({ price, isAvailable })]);
    await client.query('COMMIT');
    return true;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function deleteInventoryVehicle(vehicleId, actorId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existing = await client.query('SELECT make, model FROM vehicles WHERE id = $1 FOR UPDATE', [vehicleId]);
    if (!existing.rows[0]) {
      await client.query('ROLLBACK');
      return false;
    }
    await client.query(`
      INSERT INTO activity_logs (actor_id, action, entity_type, entity_id, details)
      VALUES ($1, 'vehicle.deleted', 'vehicle', $2, $3::jsonb)
    `, [actorId, vehicleId, JSON.stringify(existing.rows[0])]);
    await client.query('DELETE FROM vehicles WHERE id = $1', [vehicleId]);
    await client.query('COMMIT');
    return true;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
