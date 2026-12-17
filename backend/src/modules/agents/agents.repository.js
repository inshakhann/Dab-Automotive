const pool = require("../../config/db");

async function createConversationWithWelcome(userId, agentType, welcomeText) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const convRes = await client.query(
      `INSERT INTO agent_conversations (user_id, agent_type, state)
       VALUES ($1, $2, '{}'::jsonb)
       RETURNING id, user_id, agent_type, state, created_at, updated_at`,
      [userId, agentType]
    );
    const conversation = convRes.rows[0];

    const msgRes = await client.query(
      `INSERT INTO agent_messages (conversation_id, sender, content, metadata)
       VALUES ($1, 'AGENT', $2, '{}'::jsonb)
       RETURNING id, sender, content, metadata, created_at`,
      [conversation.id, welcomeText]
    );

    await client.query("COMMIT");
    return { conversation, messages: [msgRes.rows[0]] };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function findConversationsByUser(userId,{limit=100,offset=0}={}) {
  const result = await pool.query(
    `SELECT id, agent_type, state, created_at, updated_at
     FROM agent_conversations
     WHERE user_id = $1
     ORDER BY updated_at DESC,id DESC LIMIT $2 OFFSET $3`,
    [userId,limit,offset]
  );
  return result.rows;
}

async function findConversationByIdAndUser(conversationId, userId) {
  const result = await pool.query(
    `SELECT id, user_id, agent_type, state, created_at, updated_at
     FROM agent_conversations
     WHERE id = $1 AND user_id = $2`,
    [conversationId, userId]
  );
  return result.rows[0] || null;
}

async function findMessagesByConversationId(conversationId,{limit=100,offset=0}={}) {
  const result = await pool.query(
    `SELECT id, sender, content, metadata, created_at
     FROM agent_messages
     WHERE conversation_id = $1
     ORDER BY created_at ASC, id ASC LIMIT $2 OFFSET $3`,
    [conversationId,limit,offset]
  );
  return result.rows;
}

async function appendTurnAndUpdateState({
  conversationId,
  userContent,
  agentReply,
  nextState,
  completed,
}, externalClient=null) {
  const client = externalClient || await pool.connect();
  try {
    if(!externalClient)await client.query("BEGIN");

    const userMsgRes = await client.query(
      `INSERT INTO agent_messages (conversation_id, sender, content, metadata)
       VALUES ($1, 'USER', $2, '{}'::jsonb)
       RETURNING id, sender, content, metadata, created_at`,
      [conversationId, userContent]
    );

    const agentMsgRes = await client.query(
      `INSERT INTO agent_messages (conversation_id, sender, content, metadata)
       VALUES ($1, 'AGENT', $2, $3::jsonb)
       RETURNING id, sender, content, metadata, created_at`,
      [conversationId, agentReply, JSON.stringify({ completed })]
    );

    const updatedConvRes = await client.query(
      `UPDATE agent_conversations
       SET state = $2::jsonb, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING id, user_id, agent_type, state, created_at, updated_at`,
      [conversationId, JSON.stringify(nextState)]
    );

    if(!externalClient)await client.query("COMMIT");
    return {
      conversation: updatedConvRes.rows[0],
      userMessage: userMsgRes.rows[0],
      agentMessage: agentMsgRes.rows[0],
    };
  } catch (err) {
    if(!externalClient)await client.query("ROLLBACK");
    throw err;
  } finally {
    if(!externalClient)client.release();
  }
}

// --- Service Reminders (004_reminders_and_chat.sql) ---
async function insertReminder({
  userId,
  vehicleInfo,
  serviceType,
  dueDate,
  notes,
}) {
  const result = await pool.query(
    `INSERT INTO service_reminders (user_id, vehicle_info, service_type, due_date, notes)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, user_id, vehicle_info, service_type, due_date, status, notes, created_at`,
    [userId, vehicleInfo || null, serviceType, dueDate, notes || null]
  );
  return result.rows[0];
}

async function findRemindersByUser(userId,{limit=100,offset=0}={}) {
  const result = await pool.query(
    `SELECT id, user_id, vehicle_info, service_type, due_date, status, notes, created_at
     FROM service_reminders
     WHERE user_id = $1
     ORDER BY due_date ASC,id ASC LIMIT $2 OFFSET $3`,
    [userId,limit,offset]
  );
  return result.rows;
}

async function deleteReminderById(reminderId, userId) {
  const result = await pool.query(
    `DELETE FROM service_reminders
     WHERE id = $1 AND user_id = $2
     RETURNING id`,
    [reminderId, userId]
  );
  return result.rows[0] || null;
}

async function findDuePendingReminders() {
  const result = await pool.query(
    `SELECT id, user_id, vehicle_info, service_type, due_date, notes
     FROM service_reminders
     WHERE status = 'PENDING' AND due_date <= CURRENT_DATE`
  );
  return result.rows;
}

async function markReminderTriggered(reminderId) {
  await pool.query(
    `UPDATE service_reminders
     SET status = 'SENT'
     WHERE id = $1`,
    [reminderId]
  );
}

module.exports = {
  createConversationWithWelcome,
  findConversationsByUser,
  findConversationByIdAndUser,
  findMessagesByConversationId,
  appendTurnAndUpdateState,
  insertReminder,
  findRemindersByUser,
  deleteReminderById,
  findDuePendingReminders,
  markReminderTriggered,
};