import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { getOwnerDashboardCounts } from '../models/dashboardModel.js';
import { verifyCsrfToken } from '../middleware/csrf.js';
import { showUsers, updateRole } from '../controllers/owner/ownerUserController.js';
import { showActivity } from '../controllers/owner/ownerActivityController.js';
import {
  createCategoryPage,
  createInventoryVehiclePage,
  listCategories,
  listInventory,
  removeCategory,
  removeInventoryVehicle,
  saveCategoryEdit,
  saveInventoryVehicle,
  showEditCategory,
  showEditInventoryVehicle,
  showNewInventoryVehicle,
} from '../controllers/owner/ownerInventoryController.js';

const router = Router();
router.get('/vehicles/new', requireRole('owner'), showNewInventoryVehicle);
router.get('/vehicles', requireRole('owner'), listInventory);
router.post('/vehicles', requireRole('owner'), verifyCsrfToken, createInventoryVehiclePage);
router.get('/vehicles/:vehicleId/edit', requireRole('owner'), showEditInventoryVehicle);
router.post('/vehicles/:vehicleId', requireRole('owner'), verifyCsrfToken, saveInventoryVehicle);
router.post('/vehicles/:vehicleId/delete', requireRole('owner'), verifyCsrfToken, removeInventoryVehicle);
router.get('/categories', requireRole('owner'), (req, res) => listCategories(req, res));
router.post('/categories', requireRole('owner'), verifyCsrfToken, createCategoryPage);
router.get('/categories/:categoryId/edit', requireRole('owner'), showEditCategory);
router.post('/categories/:categoryId', requireRole('owner'), verifyCsrfToken, saveCategoryEdit);
router.post('/categories/:categoryId/delete', requireRole('owner'), verifyCsrfToken, removeCategory);
router.get('/users', requireRole('owner'), showUsers);
router.post('/users/:userId/role', requireRole('owner'), verifyCsrfToken, updateRole);
router.get('/activity', requireRole('owner'), showActivity);
router.get('/', requireRole('owner'), async (req, res) => {
  const counts = await getOwnerDashboardCounts();
  res.render('owner/dashboard', { title: 'Owner dashboard', ...counts });
});

export default router;
