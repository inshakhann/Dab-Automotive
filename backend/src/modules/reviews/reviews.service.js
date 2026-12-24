const { analyzeWithBert } = require("../../integrations/sentiment.service");
const { translateText } = require("../../integrations/translate.service");
const { createNotification } = require("../notifications/notifications.service");
const reviewsRepo = require("./reviews.repository");

async function createReview({
  userId,
  targetType,
  productId,
  bookingId,
  rating,
  comment,
}) {
  const db=require('../../config/db');
  const {httpError}=require('../../common/errors');
  if(targetType==='SERVICE'){
    if(!bookingId||productId)throw httpError(400,'A service review requires only booking_id.');
    const booking=await db.query("SELECT b.booking_id FROM service_bookings b JOIN customers c ON c.customer_id=b.customer_id WHERE b.booking_id=$1 AND c.user_id=$2 AND b.status='completed'",[bookingId,userId]);
    if(!booking.rowCount)throw httpError(403,'Review your own completed booking.');
  }else{
    if(!productId||bookingId)throw httpError(400,'A product review requires only product_id.');
    const available=(await db.query("SELECT to_regclass('order_items') AS t")).rows[0].t;
    if(!available)throw httpError(503,'Product reviews require the store integration.');
    const purchase=await db.query("SELECT oi.id FROM order_items oi JOIN orders o ON o.id=oi.order_id JOIN customers c ON c.customer_id=o.customer_id WHERE oi.product_id=$1 AND c.user_id=$2 AND o.status='Delivered' LIMIT 1",[productId,userId]);
    if(!purchase.rowCount)throw httpError(403,'Review a product from your delivered order.');
  }
  let attempted = false;
  const sentiment = await analyzeWithBert(comment, () => { attempted = true; });

  const created = await reviewsRepo.insertReviewWithSentiment({
    userId,
    targetType,
    productId,
    bookingId,
    rating,
    comment,
    sentiment,
    queueAnalysis: attempted && !sentiment,
  });

  if (sentiment?.sentiment_label === "NEGATIVE" || rating <= 2) {
    const adminIds = await reviewsRepo.findActiveAdminIds();
    for (const adminId of adminIds) {
      await createNotification({
        userId: adminId,
        type: "NEGATIVE_REVIEW",
        title: `Negative ${targetType} Review (${rating}/5)`,
        message: sentiment ? `Review sentiment: ${sentiment.sentiment_label} (${sentiment.confidence_score}). Rating ${rating}/5.` : `Low rating ${rating}/5; sentiment analysis unavailable.`,
      });
    }
  }

  return created;
}

async function listReviews({ targetType, productId, bookingId, userId, lang, hidden, page }) {
  const rows = await reviewsRepo.findReviews({userId,hidden,page,
    targetType,
    productId,
    bookingId,
  });

  if (lang === "ur") {
    for (const row of rows) {
      row.translated_comment = await translateText(row.comment, "ur");
    }
  }

  return rows;
}

async function flagReview(reviewId, reason, actorUserId) {
  const flagged = await reviewsRepo.markReviewFlagged(
    reviewId,
    reason,
    actorUserId
  );
  if (!flagged) {
    const err = new Error("Review not found");
    err.status = 404;
    throw err;
  }
  return flagged;
}

async function deleteReview(reviewId, actorUserId) {
  const deleted = await reviewsRepo.deleteReviewById(reviewId, actorUserId);
  if (!deleted) {
    const err = new Error("Review not found");
    err.status = 404;
    throw err;
  }
  return deleted;
}

async function getSentimentInsights(filters) {
  return reviewsRepo.fetchSentimentStats(filters);
}

module.exports = {changeVisibility:reviewsRepo.changeVisibility,
  createReview,
  listReviews,
  flagReview,
  deleteReview,
  getSentimentInsights,
};