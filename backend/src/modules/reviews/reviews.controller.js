const reviewsService = require("./reviews.service");

async function submitReview(req, res, next) {
  try {
    const review = await reviewsService.createReview({
      userId: req.user.id,
      targetType: req.body.target_type,
      productId: req.body.product_id,
      bookingId: req.body.booking_id,
      rating: req.body.rating,
      comment: req.body.comment,
    });
    return res.status(201).json({
      success: true,
      review,
    });
  } catch (error) {
    return next(error);
  }
}

async function getReviews(req, res, next) {
  try {
    const reviews = await reviewsService.listReviews({
      hidden:req.user.role==="owner" && req.query.hidden==="true",page:req.pagination,
      userId:req.user.role==="customer"?req.user.id:null,
      targetType: req.query.target_type,
      productId: req.query.product_id,
      bookingId: req.query.booking_id,
      lang: req.query.lang,
    });
    return res.status(200).json({
      success: true,
      count: reviews.length,
      reviews,
    });
  } catch (error) {
    return next(error);
  }
}

async function moderateReview(req, res, next) {
  try {
    const review = await reviewsService.flagReview(
      req.params.id,
      req.body.reason,
      req.user.id
    );
    return res.status(200).json({
      success: true,
      review,
    });
  } catch (error) {
    return next(error);
  }
}

async function removeReview(req, res, next) {
  try {
    await reviewsService.deleteReview(req.params.id, req.user.id);
    return res.status(200).json({
      success: true,
      message: "Review deleted successfully",
    });
  } catch (error) {
    return next(error);
  }
}

async function getInsights(req, res, next) {
  try {
    const insights = await reviewsService.getSentimentInsights(req.query);
    return res.status(200).json({
      success: true,
      ...insights,
    });
  } catch (error) {
    return next(error);
  }
}

async function changeVisibility(req,res,next){
  try{
    const review=await reviewsService.changeVisibility(req.params.id,req.body.hidden,req.user.id);
    res.json({success:true,review});
  }catch(e){next(e);}
}
module.exports = {changeVisibility,
  submitReview,
  getReviews,
  moderateReview,
  removeReview,
  getInsights,
};