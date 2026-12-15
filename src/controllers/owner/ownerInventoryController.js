import {
  createInventoryVehicle,
  deleteInventoryVehicle,
  getInventory,
  getVehicleForManagement,
  updateInventoryVehicle,
} from '../../models/inventoryModel.js';
import {
  createCategory,
  deleteCategory,
  getCategoriesWithCounts,
  getCategoryById,
  updateCategory,
} from '../../models/categoryModel.js';

function validId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function field(body, name) {
  return typeof body[name] === 'string' ? body[name].trim() : '';
}

function collectVehicle(body) {
  const imageText = typeof body.image_urls === 'string' ? body.image_urls : '';
  return {
    categoryId: Number(field(body, 'category_id')),
    make: field(body, 'make'),
    model: field(body, 'model'),
    modelYear: Number(field(body, 'model_year')),
    price: field(body, 'price'),
    mileage: Number(field(body, 'mileage')),
    vin: field(body, 'vin').toUpperCase(),
    exteriorColor: field(body, 'exterior_color'),
    interiorColor: field(body, 'interior_color'),
    transmission: field(body, 'transmission'),
    fuelType: field(body, 'fuel_type'),
    description: field(body, 'description'),
    isAvailable: body.is_available === 'true',
    isFeatured: body.is_featured === 'true',
    imageUrls: imageText.split(/\r?\n/).map((url) => url.trim()).filter(Boolean),
  };
}

function validateVehicle(vehicle, categories) {
  if (!Number.isSafeInteger(vehicle.categoryId) || !categories.some((category) => Number(category.id) === vehicle.categoryId)) return 'Choose a valid category.';
  if (!vehicle.make || vehicle.make.length > 80 || !vehicle.model || vehicle.model.length > 100) return 'Enter a make and model within the length limits.';
  if (!Number.isInteger(vehicle.modelYear) || vehicle.modelYear < 1886 || vehicle.modelYear > 2100) return 'Enter a valid model year.';
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(vehicle.price)) return 'Enter a non-negative price with up to two decimal places.';
  if (!Number.isSafeInteger(vehicle.mileage) || vehicle.mileage < 0 || vehicle.mileage > 2147483647) return 'Enter a valid mileage.';
  if (vehicle.vin && !/^[A-Z0-9-]{5,17}$/.test(vehicle.vin)) return 'Enter a VIN between 5 and 17 letters or numbers, or leave it blank.';
  if (vehicle.exteriorColor.length > 50 || vehicle.interiorColor.length > 50 || vehicle.transmission.length > 40 || vehicle.fuelType.length > 40) return 'A vehicle detail is longer than its allowed length.';
  if (!vehicle.description || vehicle.description.length > 5000) return 'Enter a description up to 5,000 characters.';
  if (vehicle.imageUrls.length > 12) return 'Add no more than 12 images.';
  for (const imageUrl of vehicle.imageUrls) {
    try {
      const parsed = new URL(imageUrl);
      if (!['http:', 'https:'].includes(parsed.protocol) || imageUrl.length > 2048) return 'Each image must use an HTTP or HTTPS URL under 2,048 characters.';
    } catch {
      return 'Enter a valid HTTP or HTTPS URL for each image.';
    }
  }
  return '';
}

function vehicleFormData(vehicle) {
  return {
    category_id: vehicle.categoryId,
    make: vehicle.make,
    model: vehicle.model,
    model_year: vehicle.modelYear,
    price: vehicle.price,
    mileage: vehicle.mileage,
    vin: vehicle.vin,
    exterior_color: vehicle.exteriorColor,
    interior_color: vehicle.interiorColor,
    transmission: vehicle.transmission,
    fuel_type: vehicle.fuelType,
    description: vehicle.description,
    is_available: vehicle.isAvailable,
    is_featured: vehicle.isFeatured,
    image_urls: vehicle.imageUrls.join('\n'),
  };
}

function renderVehicleForm(res, { vehicle = null, images = [], categories, formAction, error = '', formData = {}, status = 200 }) {
  return res.status(status).render('owner/vehicle-form', {
    title: vehicle ? 'Edit vehicle' : 'Add vehicle', vehicle, images, categories, formAction, error, formData,
  });
}

export async function listInventory(req, res) {
  const vehicles = await getInventory();
  res.render('owner/vehicles', { title: 'Manage vehicles', vehicles });
}

export async function showNewInventoryVehicle(req, res) {
  const categories = await getCategoriesWithCounts();
  renderVehicleForm(res, { categories, formAction: '/owner/vehicles' });
}

export async function createInventoryVehiclePage(req, res) {
  const categories = await getCategoriesWithCounts();
  const vehicle = collectVehicle(req.body);
  const error = validateVehicle(vehicle, categories);
  if (error) return renderVehicleForm(res, { categories, formAction: '/owner/vehicles', error, formData: vehicleFormData(vehicle), status: 400 });

  try {
    await createInventoryVehicle(vehicle, req.session.user.id);
  } catch (dbError) {
    if (dbError.code === '23505') return renderVehicleForm(res, { categories, formAction: '/owner/vehicles', error: 'That VIN is already in the inventory.', formData: vehicleFormData(vehicle), status: 409 });
    if (dbError.code === '23503') return renderVehicleForm(res, { categories, formAction: '/owner/vehicles', error: 'The selected category is no longer available.', formData: vehicleFormData(vehicle), status: 400 });
    throw dbError;
  }
  res.redirect(303, '/owner/vehicles');
}

export async function showEditInventoryVehicle(req, res) {
  const vehicleId = validId(req.params.vehicleId);
  if (!vehicleId) return res.status(404).render('errors/404', { title: 'Vehicle not found' });
  const [record, categories] = await Promise.all([getVehicleForManagement(vehicleId), getCategoriesWithCounts()]);
  if (!record) return res.status(404).render('errors/404', { title: 'Vehicle not found' });
  renderVehicleForm(res, { ...record, categories, formAction: `/owner/vehicles/${vehicleId}` });
}

export async function saveInventoryVehicle(req, res) {
  const vehicleId = validId(req.params.vehicleId);
  if (!vehicleId) return res.status(404).render('errors/404', { title: 'Vehicle not found' });
  const [record, categories] = await Promise.all([getVehicleForManagement(vehicleId), getCategoriesWithCounts()]);
  if (!record) return res.status(404).render('errors/404', { title: 'Vehicle not found' });
  const vehicle = collectVehicle(req.body);
  const error = validateVehicle(vehicle, categories);
  const formAction = `/owner/vehicles/${vehicleId}`;
  if (error) return renderVehicleForm(res, { vehicle: record.vehicle, images: record.images, categories, formAction, error, formData: vehicleFormData(vehicle), status: 400 });

  try {
    const updated = await updateInventoryVehicle(vehicleId, vehicle, req.session.user.id);
    if (!updated) return res.status(404).render('errors/404', { title: 'Vehicle not found' });
  } catch (dbError) {
    if (dbError.code === '23505') return renderVehicleForm(res, { vehicle: record.vehicle, images: record.images, categories, formAction, error: 'That VIN is already in the inventory.', formData: vehicleFormData(vehicle), status: 409 });
    if (dbError.code === '23503') return renderVehicleForm(res, { vehicle: record.vehicle, images: record.images, categories, formAction, error: 'The selected category is no longer available.', formData: vehicleFormData(vehicle), status: 400 });
    throw dbError;
  }
  res.redirect(303, '/owner/vehicles');
}

export async function removeInventoryVehicle(req, res) {
  const vehicleId = validId(req.params.vehicleId);
  if (!vehicleId) return res.status(404).render('errors/404', { title: 'Vehicle not found' });
  const deleted = await deleteInventoryVehicle(vehicleId, req.session.user.id);
  if (!deleted) return res.status(404).render('errors/404', { title: 'Vehicle not found' });
  res.redirect(303, '/owner/vehicles');
}

function collectCategory(body) {
  return {
    name: field(body, 'name'),
    slug: field(body, 'slug').toLowerCase(),
    description: field(body, 'description'),
  };
}

function validateCategory(category) {
  if (!category.name || category.name.length > 80) return 'Enter a category name up to 80 characters.';
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(category.slug) || category.slug.length > 100) return 'Use a URL slug with lowercase letters, numbers, and single hyphens.';
  if (category.description.length > 2000) return 'Keep the description under 2,000 characters.';
  return '';
}

function categoryFormData(category) {
  return { name: category.name, slug: category.slug, description: category.description };
}

function renderCategoryForm(res, { category = null, formAction, error = '', formData = {}, status = 200 }) {
  return res.status(status).render('owner/category-form', {
    title: category ? 'Edit category' : 'Add category', category, formAction, error, formData,
  });
}

export async function listCategories(req, res, error = '') {
  const categories = await getCategoriesWithCounts();
  res.render('owner/categories', { title: 'Manage categories', categories, error });
}

export async function createCategoryPage(req, res) {
  const category = collectCategory(req.body);
  const error = validateCategory(category);
  if (error) return listCategories(req, res, error);
  try {
    await createCategory(category, req.session.user.id);
  } catch (dbError) {
    if (dbError.code === '23505') return listCategories(req, res, 'A category with that name or slug already exists.');
    throw dbError;
  }
  res.redirect(303, '/owner/categories');
}

export async function showEditCategory(req, res) {
  const categoryId = validId(req.params.categoryId);
  if (!categoryId) return res.status(404).render('errors/404', { title: 'Category not found' });
  const category = await getCategoryById(categoryId);
  if (!category) return res.status(404).render('errors/404', { title: 'Category not found' });
  renderCategoryForm(res, { category, formAction: `/owner/categories/${categoryId}` });
}

export async function saveCategoryEdit(req, res) {
  const categoryId = validId(req.params.categoryId);
  if (!categoryId) return res.status(404).render('errors/404', { title: 'Category not found' });
  const existing = await getCategoryById(categoryId);
  if (!existing) return res.status(404).render('errors/404', { title: 'Category not found' });
  const category = collectCategory(req.body);
  const formAction = `/owner/categories/${categoryId}`;
  const error = validateCategory(category);
  if (error) return renderCategoryForm(res, { category: existing, formAction, error, formData: categoryFormData(category), status: 400 });

  try {
    const updated = await updateCategory(categoryId, category, req.session.user.id);
    if (!updated) return res.status(404).render('errors/404', { title: 'Category not found' });
  } catch (dbError) {
    if (dbError.code === '23505') return renderCategoryForm(res, { category: existing, formAction, error: 'A category with that name or slug already exists.', formData: categoryFormData(category), status: 409 });
    throw dbError;
  }
  res.redirect(303, '/owner/categories');
}

export async function removeCategory(req, res) {
  const categoryId = validId(req.params.categoryId);
  if (!categoryId) return res.status(404).render('errors/404', { title: 'Category not found' });
  try {
    const deleted = await deleteCategory(categoryId, req.session.user.id);
    if (!deleted) return res.status(404).render('errors/404', { title: 'Category not found' });
  } catch (error) {
    if (error.code === '23503') return listCategories(req, res, 'This category still has vehicles. Move or remove those vehicles before deleting it.');
    throw error;
  }
  res.redirect(303, '/owner/categories');
}
