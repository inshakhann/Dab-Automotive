const pool = require("../../config/db");

async function insertReviewWithSentiment({
  userId,
  targetType,
  productId,
  bookingId,
  rating,
  comment,
  sentiment,
  queueAnalysis,
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const reviewRes = await client.query(
      `INSERT INTO reviews (user_id, target_type, product_id, booking_id, rating, comment)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, user_id, target_type, product_id, booking_id, rating, comment, is_flagged, created_at`,
      [
        userId,
        targetType,
        productId || null,
        bookingId || null,
        rating,
        comment,
      ]
    );
    const review = reviewRes.rows[0];

    const sentRes = sentiment ? await client.query(
      `INSERT INTO review_sentiment (review_id, sentiment_label, confidence_score, model_version)
       VALUES ($1, $2, $3, $4)
       RETURNING sentiment_label, confidence_score, model_version, analyzed_at`,
      [
        review.id,
        sentiment.sentiment_label,
        sentiment.confidence_score,
        sentiment.model_version,
      ]
    ) : {rows:[null]};

    if (queueAnalysis) {
      await client.query("INSERT INTO review_analysis_queue(review_id) VALUES ($1)", [review.id]);
    }
    await client.query("COMMIT");
    return { ...review, sentiment: sentRes.rows[0] };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function findActiveAdminIds() {
  const res = await pool.query(
    `SELECT u.id FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE r.name IN ('owner', 'administrator') AND u.status = 'active'`
  );
  return res.rows.map((r) => r.id);
}

async function findReviews({ hidden=false,page={limit:100,offset:0},userId, targetType, productId, bookingId }) {
  const conditions = [hidden?"r.is_hidden":"NOT r.is_hidden"];
  const params = [];

  if(userId){params.push(userId);conditions.push('r.user_id=$1');}
  if (targetType) {
    params.push(targetType);
    conditions.push(`r.target_type = $${params.length}`);
  }
  if (productId) {
    params.push(productId);
    conditions.push(`r.product_id = $${params.length}`);
  }
  if (bookingId) {
    params.push(bookingId);
    conditions.push(`r.booking_id = $${params.length}`);
  }

  params.push(page.limit,page.offset);
  const sql = `
    SELECT r.is_hidden,r.is_flagged,r.id, r.user_id, u.full_name AS author_name,
           r.target_type, r.product_id, r.booking_id,
           r.rating, r.comment, r.created_at,
           rs.sentiment_label, rs.confidence_score
    FROM reviews r
    JOIN users u ON u.id = r.user_id
    LEFT JOIN review_sentiment rs ON rs.review_id = r.id
    WHERE ${conditions.join(" AND ")}
    ORDER BY r.created_at DESC,r.id DESC
    LIMIT $${params.length-1} OFFSET $${params.length}
  `;

  const result = await pool.query(sql, params);
  return result.rows;
}

const {transaction,audit}=require('../../common/database');
const {httpError}=require('../../common/errors');
function moderate(id,value,actor,action){
  return transaction(async client=>{
    const sql=action==='flag'
      ?'UPDATE reviews SET is_flagged=true,flag_reason=$2 WHERE id=$1'
      :'UPDATE reviews SET is_hidden=$2 WHERE id=$1';
    const result=await client.query(sql+' RETURNING id,user_id,target_type,rating,comment,is_flagged,flag_reason,is_hidden',[id,value]);
    if(!result.rowCount)throw httpError(404,'Review not found.');
    await audit(client,actor,'review.'+action,'review',id,action==='flag'?{reason:value}:{hidden:value});
    return result.rows[0];
  });
}
function markReviewFlagged(id,reason,actor){return moderate(id,reason,actor,'flag');}
function changeVisibility(id,hidden,actor){return moderate(id,hidden,actor,hidden?'hide':'unhide');}

async function deleteReviewById(reviewId, actorUserId) {
  const result = await pool.query(
    `DELETE FROM reviews WHERE id = $1 RETURNING id`,
    [reviewId]
  );
  if (result.rowCount === 0) return null;

  await pool.query(
    `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, details)
     VALUES ($1, 'review.delete', 'review', $2, '{}'::jsonb)`,
    [actorUserId, reviewId]
  );

  return result.rows[0];
}

async function fetchSentimentStats({product_id,booking_id,start_date,end_date,sentiment}={}) {
  const params=[product_id,booking_id,start_date,end_date,sentiment];
  const filter=`WHERE ($1::int IS NULL OR r.product_id=$1) AND ($2::int IS NULL OR r.booking_id=$2)
    AND ($3::date IS NULL OR r.created_at>=($3::date::timestamp AT TIME ZONE 'Asia/Karachi'))
    AND ($4::date IS NULL OR r.created_at<(($4::date+1)::timestamp AT TIME ZONE 'Asia/Karachi'))
    AND ($5::text IS NULL OR rs.sentiment_label::text=$5)`;
  const [summaryRes, breakdownRes] = await Promise.all([
    pool.query(`
      SELECT
        COUNT(r.id)::int AS total_reviews,
        COALESCE(ROUND(AVG(r.rating), 2), 0) AS average_rating,
        COUNT(*) FILTER (WHERE r.is_flagged = TRUE)::int AS flagged_count
      FROM reviews r LEFT JOIN review_sentiment rs ON rs.review_id=r.id ${filter}
    `,params),
    pool.query(`
      SELECT
        rs.sentiment_label,
        COUNT(*)::int AS count,
        ROUND(AVG(rs.confidence_score), 4) AS avg_confidence
      FROM review_sentiment rs JOIN reviews r ON rs.review_id=r.id ${filter}
      GROUP BY rs.sentiment_label
    `,params),
  ]);

  return {
    summary: summaryRes.rows[0],
    sentimentBreakdown: breakdownRes.rows,
  };
}

module.exports = {changeVisibility,
  insertReviewWithSentiment,
  findActiveAdminIds,
  findReviews,
  markReviewFlagged,
  deleteReviewById,
  fetchSentimentStats,
};