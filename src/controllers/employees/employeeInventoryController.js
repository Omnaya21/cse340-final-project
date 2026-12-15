import { getInventory, getVehicleForManagement, updateEmployeeVehicle } from '../../models/inventoryModel.js';

function validId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function renderEdit(res, { vehicle, error = '', formData = {}, status = 200 }) {
  return res.status(status).render('employee/vehicle-form', {
    title: 'Edit vehicle details', vehicle, error, formData,
  });
}

export async function listEmployeeVehicles(req, res) {
  const vehicles = await getInventory();
  res.render('employee/vehicles', { title: 'Edit vehicle details', vehicles });
}

export async function showEmployeeVehicle(req, res) {
  const vehicleId = validId(req.params.vehicleId);
  if (!vehicleId) return res.status(404).render('errors/404', { title: 'Vehicle not found' });
  const record = await getVehicleForManagement(vehicleId);
  if (!record) return res.status(404).render('errors/404', { title: 'Vehicle not found' });
  renderEdit(res, { vehicle: record.vehicle });
}

export async function saveEmployeeVehicle(req, res) {
  const vehicleId = validId(req.params.vehicleId);
  if (!vehicleId) return res.status(404).render('errors/404', { title: 'Vehicle not found' });
  const record = await getVehicleForManagement(vehicleId);
  if (!record) return res.status(404).render('errors/404', { title: 'Vehicle not found' });

  const price = typeof req.body.price === 'string' ? req.body.price.trim() : '';
  const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
  const isAvailable = req.body.is_available === 'true';
  const formData = { price, description, is_available: isAvailable };
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(price)) {
    return renderEdit(res, { vehicle: record.vehicle, error: 'Enter a non-negative price with up to two decimal places.', formData, status: 400 });
  }
  if (!description || description.length > 5000) {
    return renderEdit(res, { vehicle: record.vehicle, error: 'Enter a description up to 5,000 characters.', formData, status: 400 });
  }

  const updated = await updateEmployeeVehicle(vehicleId, { price, description, isAvailable }, req.session.user.id);
  if (!updated) return res.status(404).render('errors/404', { title: 'Vehicle not found' });
  res.redirect(303, '/employee/vehicles');
}
