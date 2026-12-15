import {
  getContactMessageById,
  getContactMessages,
  updateContactMessage,
} from '../../models/contactModel.js';

function validId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function listContactMessages(req, res) {
  const messages = await getContactMessages();
  res.render('employee/contact-messages', { title: 'Contact messages', messages });
}

export async function showContactMessage(req, res) {
  const messageId = validId(req.params.messageId);
  if (!messageId) return res.status(404).render('errors/404', { title: 'Message not found' });
  const message = await getContactMessageById(messageId);
  if (!message) return res.status(404).render('errors/404', { title: 'Message not found' });

  const error = req.query.error === 'transition'
    ? 'A message can move from Received to Replied, then to Closed.'
    : req.query.error === 'response'
      ? 'Keep the response under 3,000 characters.'
      : req.query.error === 'required'
        ? 'Add a response before marking the message Replied.'
      : '';
  const allowedStatuses = {
    Received: ['Received', 'Replied'],
    Replied: ['Replied', 'Closed'],
    Closed: ['Closed'],
  }[message.status] ?? [];
  res.render('employee/contact-message-show', { title: 'Respond to contact message', message, allowedStatuses, error });
}

export async function saveContactResponse(req, res) {
  const messageId = validId(req.params.messageId);
  if (!messageId) return res.status(404).render('errors/404', { title: 'Message not found' });
  const status = typeof req.body.status === 'string' ? req.body.status : '';
  const staffResponse = typeof req.body.staff_response === 'string' ? req.body.staff_response.trim() : '';
  if (staffResponse.length > 3000) {
    return res.redirect(303, `/employee/contact-messages/${messageId}?error=response`);
  }
  if (!['Received', 'Replied', 'Closed'].includes(status)) {
    return res.redirect(303, `/employee/contact-messages/${messageId}?error=transition`);
  }
  if (status === 'Replied' && !staffResponse) {
    return res.redirect(303, `/employee/contact-messages/${messageId}?error=required`);
  }

  try {
    const updated = await updateContactMessage({
      messageId, actorId: req.session.user.id, staffResponse, status,
    });
    if (!updated) return res.status(404).render('errors/404', { title: 'Message not found' });
  } catch (error) {
    if (error.code === 'INVALID_CONTACT_STATUS_TRANSITION') {
      return res.redirect(303, `/employee/contact-messages/${messageId}?error=transition`);
    }
    throw error;
  }

  res.redirect(303, `/employee/contact-messages/${messageId}`);
}
