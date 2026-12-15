import {
  allowedNextStatuses,
  getServiceRequestById,
  getServiceRequestUpdates,
  getServiceRequests,
  requestStatuses,
  updateServiceRequestStatus,
} from '../../models/serviceRequestModel.js';

function validId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function listServiceRequests(req, res) {
  const requestedStatus = typeof req.query.status === 'string' ? req.query.status : '';
  const selectedStatus = requestStatuses.includes(requestedStatus) ? requestedStatus : '';
  const requests = await getServiceRequests({ status: selectedStatus });
  res.render('employee/service-requests', { title: 'Service requests', requests, selectedStatus });
}

export async function showServiceRequest(req, res) {
  const requestId = validId(req.params.requestId);
  if (!requestId) return res.status(404).render('errors/404', { title: 'Request not found' });

  const serviceRequest = await getServiceRequestById(requestId);
  if (!serviceRequest) return res.status(404).render('errors/404', { title: 'Request not found' });
  const updates = await getServiceRequestUpdates(requestId);
  const allowedStatuses = allowedNextStatuses(serviceRequest.status);
  const errorMessages = {
    transition: 'Requests can move from Submitted to In Progress, then to Completed.',
    note: 'Add a note when saving without changing the status.',
    'note-length': 'Keep the update note under 2,000 characters.',
    status: 'Choose a valid status.',
  };
  const error = errorMessages[req.query.error] ?? '';

  res.render('employee/service-request-show', {
    title: `Manage request #${requestId}`, serviceRequest, updates, allowedStatuses, error,
  });
}

export async function changeServiceRequestStatus(req, res) {
  const requestId = validId(req.params.requestId);
  if (!requestId) return res.status(404).render('errors/404', { title: 'Request not found' });

  const status = typeof req.body.status === 'string' ? req.body.status : '';
  const note = typeof req.body.note === 'string' ? req.body.note.trim() : '';
  if (!requestStatuses.includes(status)) {
    return res.redirect(303, `/employee/service-requests/${requestId}?error=status`);
  }
  if (note.length > 2000) {
    return res.redirect(303, `/employee/service-requests/${requestId}?error=note-length`);
  }

  try {
    const updated = await updateServiceRequestStatus({
      requestId, status, note, authorId: req.session.user.id,
    });
    if (!updated) return res.status(404).render('errors/404', { title: 'Request not found' });
  } catch (error) {
    if (error.code === 'INVALID_STATUS_TRANSITION') {
      return res.redirect(303, `/employee/service-requests/${requestId}?error=transition`);
    }
    if (error.code === 'NOTE_REQUIRED_FOR_STATUS') {
      return res.redirect(303, `/employee/service-requests/${requestId}?error=note`);
    }
    throw error;
  }

  res.redirect(303, `/employee/service-requests/${requestId}`);
}
