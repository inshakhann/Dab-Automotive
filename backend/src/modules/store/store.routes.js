const router=require('express').Router();
const {body,param,query}=require('express-validator');
const validate=require('../../middleware/validate');
const auth=require('../../middleware/authenticate');
const roles=require('../../middleware/allow-roles');
const service=require('./store.service');
const staff=roles('store_manager');
const buyer=roles('customer');
const id=param('id').isInt({min:1,max:2147483647}).toInt();
const send=(fn,status=200)=>async(req,res,next)=>{try{res.status(status).json({success:true,data:await fn(req)});}catch(e){next(e);}};
const categoryRules=[body('name').isString().trim().isLength({min:1,max:100}),body('slug').isString().matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).isLength({max:120}),body('description').optional().isString().isLength({max:4000})];
const productRules=()=>[body('category_id').isInt({min:1}).toInt(),body('name').isString().trim().isLength({min:1,max:150}),body('slug').isString().matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).isLength({max:180}),body('price').matches(/^\d{1,10}(\.\d{1,2})?$/),body('description').optional().isString().isLength({max:4000}),body('image_url').optional().isURL({protocols:['http','https'],require_protocol:true}).isLength({max:2000}),body('is_active').optional().isBoolean().toBoolean(),body('compatibility').optional().isArray({max:100}),body('compatibility.*.make').isString().isLength({min:1,max:100}),body('compatibility.*.model').isString().isLength({min:1,max:100}),body('compatibility.*.year_from').isInt({min:1886,max:2100}).toInt(),body('compatibility.*.year_to').isInt({min:1886,max:2100}).toInt()];
function catalogue(req,res,next){
 if(!req.get('Authorization'))return next();
 return auth(req,res,err=>err?next(err):roles('owner','administrator','customer','store_manager')(req,res,next));
}
router.get('/categories',catalogue,send(req=>service.categories(req.pagination)));
router.post('/categories',auth,staff,...categoryRules,validate,send(req=>service.saveCategory(null,req.body),201));
router.put('/categories/:id',auth,staff,id,...categoryRules,validate,send(req=>service.saveCategory(req.params.id,req.body)));
router.get('/products',catalogue,
 (req,res,next)=>req.query.vehicle_id===undefined?next():req.user?buyer(req,res,next):res.status(401).json({success:false,message:'Login required.'}),
 query('vehicle_id').optional().isInt({min:1,max:2147483647}),
 ...['min_price','max_price'].map(k=>query(k).optional().isFloat({min:0,max:9999999999})),
 query('limit').optional().isInt({min:1,max:100}),query('offset').optional().isInt({min:0,max:1000000}),
 query('search').optional().isString().isLength({max:100}),...['make','model'].map(f=>query(f).optional().isString().isLength({max:100})),query('year').optional().isInt({min:1886,max:2100}).toInt(),query('category_id').optional().isInt({min:1}).toInt(),validate,send(req=>service.listProducts(req.query,req.user)));
router.get('/products/:id',catalogue,id,validate,send(req=>service.getProduct(req.params.id)));
router.post('/products',auth,staff,body('part_id').isInt({min:1}).toInt(),body('sku').isString().isLength({min:1,max:80}),...productRules(),validate,send(req=>service.saveProduct(null,req.body,req.user),201));
router.patch('/products/:id',auth,staff,id,...productRules().map(r=>r.optional()),validate,send(req=>service.saveProduct(req.params.id,req.body,req.user)));
router.get('/cart',auth,buyer,send(req=>service.getCart(req.user)));
router.put('/cart/items/:id',auth,buyer,id,body('quantity').isInt({min:1,max:10000}).toInt(),validate,send(req=>service.setCart(req.user,req.params.id,req.body.quantity)));
router.delete('/cart/items/:id',auth,buyer,id,validate,send(req=>service.setCart(req.user,req.params.id,0)));
router.post('/checkout',auth,buyer,body('delivery_address').isString().trim().isLength({min:5,max:1000}),body('payment_method').isIn(['COD','Bank Transfer']),body('idempotency_key').isString().isLength({min:8,max:100}),body('notes').optional().isString().isLength({max:1000}),validate,send(req=>service.checkout(req.user,req.body),201));
router.get('/orders',auth,roles('customer','owner','administrator','store_manager'),query('limit').optional().isInt({min:1,max:100}),query('offset').optional().isInt({min:0,max:1000000}),validate,send(req=>service.listOrders(req.user,req.query)));
router.get('/orders/:id',auth,roles('customer','owner','administrator','store_manager'),id,validate,send(req=>service.orderDetail(req.params.id,req.user)));
router.put('/orders/:id/status',auth,roles('customer','store_manager'),id,body('status').isIn(['Packed','Dispatched','Delivered','Cancelled']),validate,send(req=>service.transition(req.params.id,req.body.status,req.user)));
router.post('/orders/:id/payments',auth,staff,id,body('kind').isIn(['Payment','Refund']),validate,send(req=>service.payment(req.params.id,req.body.kind,req.user),201));
router.delete('/products/:id',auth,staff,id,validate,send(req=>service.saveProduct(req.params.id,{is_active:false},req.user)));
module.exports=router;
