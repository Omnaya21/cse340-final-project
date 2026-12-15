import pool from '../models/db/pool.js';

export async function getEmployeeDashboardCounts() {
  const [requests, messages] = await Promise.all([
    pool.query("SELECT COUNT(*) FROM service_requests WHERE status <> 'Completed'"),
    pool.query("SELECT COUNT(*) FROM contact_messages WHERE status <> 'Closed'"),
  ]);
  return {
    openRequestCount: Number(requests.rows[0].count),
    openMessageCount: Number(messages.rows[0].count),
  };
}

export async function getOwnerDashboardCounts() {
  const [vehicles, users, requests, messages] = await Promise.all([
    pool.query('SELECT COUNT(*) FROM vehicles'),
    pool.query('SELECT COUNT(*) FROM users'),
    pool.query("SELECT COUNT(*) FROM service_requests WHERE status <> 'Completed'"),
    pool.query("SELECT COUNT(*) FROM contact_messages WHERE status <> 'Closed'"),
  ]);
  return {
    vehicleCount: Number(vehicles.rows[0].count),
    userCount: Number(users.rows[0].count),
    openRequestCount: Number(requests.rows[0].count),
    openMessageCount: Number(messages.rows[0].count),
  };
}
