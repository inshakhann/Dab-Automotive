const db = require("../../config/db");
const { transaction } = require("../../common/database");
const { analyzeWithBert } = require("../../integrations/sentiment.service");

// Lease a single item atomically. Don't hold a connection while awaiting inference.
async function retryOne(predict = analyzeWithBert) {
  const { rows: [job] } = await db.query(`
    WITH next AS (
      SELECT review_id FROM review_analysis_queue
      WHERE attempts < 3 AND due_at <= now()
      ORDER BY due_at LIMIT 1 FOR UPDATE SKIP LOCKED
    )
    UPDATE review_analysis_queue q SET attempts=q.attempts+1,
      due_at=now() + interval '2 minutes' * (q.attempts+1)
    FROM next, reviews r WHERE next.review_id=q.review_id AND r.id=q.review_id
    RETURNING q.review_id,q.attempts,r.comment,r.rating,r.target_type`);
  if (!job) return false;
  const result = await predict(job.comment);
  if (!result) return false;
  return transaction(async client => {
    const id = job.review_id;
    const done = await client.query(
      "DELETE FROM review_analysis_queue WHERE review_id=$1 AND attempts=$2",
      [id, job.attempts]
    );
    if (!done.rowCount) return false;
    const saved = await client.query(`
      INSERT INTO review_sentiment(review_id,sentiment_label,confidence_score,model_version)
      VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
      [id,result.sentiment_label,result.confidence_score,result.model_version]);
    // Low ratings were already reported when the review was created.
    if (saved.rowCount && job.rating > 2 && result.sentiment_label === "NEGATIVE") {
      await client.query(`INSERT INTO notifications(user_id,type,title,message)
        SELECT u.id,'NEGATIVE_REVIEW',$1,$2 FROM users u JOIN roles r ON u.role_id=r.id
        WHERE u.status='active' AND r.name IN ('owner','administrator')`,
        ["Negative " + job.target_type + " Review", "Review " + id + " received negative sentiment after retry."]);
    }
    return Boolean(saved.rowCount);
  });
}

function start() {
  let busy = false;
  const timer = setInterval(async () => {
    if (busy) return;
    busy = true;
    try { await retryOne(); }
    catch (error) {
      console.warn(
        "Review analysis retry unavailable. Check database migrations.",
        error.code || error.name || "unknown error",
      );
    }
    finally { busy = false; }
  }, 15000);
  timer.unref();
  return () => clearInterval(timer);
}
module.exports = { retryOne, start };
