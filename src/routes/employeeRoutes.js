import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { getEmployeeDashboardCounts } from '../models/dashboardModel.js';
import { verifyCsrfToken } from '../middleware/csrf.js';
import { changeServiceRequestStatus, listServiceRequests, showServiceRequest } from '../controllers/employees/employeeServiceController.js';
import { listReviewsForModeration, removeReviewByEmployee } from '../controllers/reviewController.js';
import { listContactMessages, saveContactResponse, showContactMessage } from '../controllers/employees/employeeContactController.js';
import { listEmployeeVehicles, showEmployeeVehicle, saveEmployeeVehicle } from '../controllers/employees/employeeInventoryController.js';

const router = Router();
router.get('/reviews', requireRole('employee', 'owner'), listReviewsForModeration);
router.post('/reviews/:reviewId/delete', requireRole('employee', 'owner'), verifyCsrfToken, removeReviewByEmployee);
router.get('/contact-messages', requireRole('employee', 'owner'), listContactMessages);
router.get('/contact-messages/:messageId', requireRole('employee', 'owner'), showContactMessage);
router.post('/contact-messages/:messageId', requireRole('employee', 'owner'), verifyCsrfToken, saveContactResponse);
router.get('/service-requests', requireRole('employee', 'owner'), listServiceRequests);
router.get('/service-requests/:requestId', requireRole('employee', 'owner'), showServiceRequest);
router.post('/service-requests/:requestId/status', requireRole('employee', 'owner'), verifyCsrfToken, changeServiceRequestStatus);
router.get('/vehicles', requireRole('employee', 'owner'), listEmployeeVehicles);
router.get('/vehicles/:vehicleId/edit', requireRole('employee', 'owner'), showEmployeeVehicle);
router.post('/vehicles/:vehicleId', requireRole('employee', 'owner'), verifyCsrfToken, saveEmployeeVehicle);
router.get('/', requireRole('employee', 'owner'), async (req, res) => {
  const counts = await getEmployeeDashboardCounts();
  res.render('employee/dashboard', { title: 'Employee dashboard', ...counts });
});

export default router;
