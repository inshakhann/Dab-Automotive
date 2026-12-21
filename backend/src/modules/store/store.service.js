const crypto=require('node:crypto');
const db=require('../../config/db');
const {transaction,audit}=require('../../common/database');
const {httpError}=require('../../common/errors');
const {toMinor,fromMinor}=require('../../common/money');
const {ledger,lowStock}=require('../inventory/inventory.service');
const staff=user=>['owner','administrator','store_manager'].includes(user.role);
async function customer(user,c=db){const row=(await c.query('SELECT customer_id FROM customers WHERE user_id=$1',[user.id])).rows[0];if(!row)throw httpError(400,'Create your customer profile first.');return row.customer_id;}
async function listProducts(filters={},user){
 if(Number(filters.min_price)>Number(filters.max_price))throw httpError(400,'Invalid price range.');
 if(filters.vehicle_id){
  const vehicle=(await db.query('SELECT make,model,year FROM vehicles WHERE vehicle_id=$1 AND customer_id=$2 AND NOT is_deleted',[filters.vehicle_id,await customer(user)])).rows[0];
  if(!vehicle)throw httpError(404,'Vehicle not found.');
  filters={...filters,...vehicle};
 }
 const {search='',make=null,model=null,year=null,category_id=null}=filters;
 return (await db.query(`SELECT p.*,i.web_qty AS available_stock,pc.name AS category FROM products p JOIN parts part ON part.id=p.part_id JOIN inventory i ON i.part_id=p.part_id JOIN product_categories pc ON pc.id=p.category_id WHERE p.is_active AND part.is_active AND p.name ILIKE $1 AND ($2::int IS NULL OR p.category_id=$2) AND (($3::text IS NULL AND $4::text IS NULL AND $5::int IS NULL) OR EXISTS(SELECT 1 FROM product_compatibility f WHERE f.product_id=p.id AND ($3::text IS NULL OR lower(f.make)=lower($3)) AND ($4::text IS NULL OR lower(f.model)=lower($4)) AND ($5::int IS NULL OR $5 BETWEEN f.year_from AND f.year_to))) AND p.price>=COALESCE($6::numeric,0) AND p.price<=COALESCE($7::numeric,p.price) ORDER BY p.id LIMIT $8 OFFSET $9`,[`%${search}%`,category_id,make,model,year,filters.min_price,filters.max_price,filters.limit||100,filters.offset||0])).rows;
}
async function getProduct(id){const row=(await db.query('SELECT p.*,i.web_qty AS available_stock FROM products p JOIN parts part ON part.id=p.part_id JOIN inventory i ON i.part_id=p.part_id WHERE p.id=$1 AND p.is_active AND part.is_active',[id])).rows[0];if(!row)throw httpError(404,'Product not found.');row.compatibility=(await db.query('SELECT * FROM product_compatibility WHERE product_id=$1 ORDER BY id',[id])).rows;return row;}
async function saveProduct(id,d,user){return transaction(async c=>{
 let product;
 if(id){
  product=(await c.query(`UPDATE products SET category_id=COALESCE($2,category_id),name=COALESCE($3,name),slug=COALESCE($4,slug),description=COALESCE($5,description),price=COALESCE($6,price),image_url=COALESCE($7,image_url),is_active=COALESCE($8,is_active),updated_at=now() WHERE id=$1 RETURNING *`,[id,d.category_id,d.name,d.slug,d.description,d.price,d.image_url,d.is_active])).rows[0];
  if(!product)throw httpError(404,'Product not found.');
 }else{
  product=(await c.query(`INSERT INTO products(category_id,part_id,name,slug,sku,description,price,image_url) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,[d.category_id,d.part_id,d.name,d.slug,d.sku,d.description||null,d.price,d.image_url||null])).rows[0];
 }
 if(d.compatibility){
  await c.query('DELETE FROM product_compatibility WHERE product_id=$1',[product.id]);
  for(const f of d.compatibility){if(f.year_to<f.year_from)throw httpError(400,'Invalid compatibility year range.');await c.query('INSERT INTO product_compatibility(product_id,make,model,year_from,year_to) VALUES($1,$2,$3,$4,$5)',[product.id,f.make,f.model,f.year_from,f.year_to]);}
 }
 await audit(c,user.id,id?'store.product.update':'store.product.create','product',product.id,{fields:Object.keys(d)});return product;
});}
async function categories({limit=100,offset=0}={}){return (await db.query('SELECT * FROM product_categories ORDER BY name,id LIMIT $1 OFFSET $2',[limit,offset])).rows;}
async function saveCategory(id,d){if(id){const r=(await db.query('UPDATE product_categories SET name=COALESCE($2,name),slug=COALESCE($3,slug),description=COALESCE($4,description) WHERE id=$1 RETURNING *',[id,d.name,d.slug,d.description])).rows[0];if(!r)throw httpError(404,'Category not found.');return r;}return (await db.query('INSERT INTO product_categories(name,slug,description) VALUES($1,$2,$3) RETURNING *',[d.name,d.slug,d.description||null])).rows[0];}
async function getCart(user){const cid=await customer(user);return (await db.query('SELECT ci.product_id,ci.quantity,p.name,p.price,(p.price*ci.quantity)::numeric(14,2) AS total,sum(p.price*ci.quantity) OVER() AS cart_total,i.web_qty AS available_stock FROM carts c JOIN cart_items ci ON ci.cart_id=c.id JOIN products p ON p.id=ci.product_id JOIN inventory i ON i.part_id=p.part_id WHERE c.customer_id=$1 ORDER BY ci.product_id',[cid])).rows;}
async function cartTotal(c,id){
 return (await c.query('SELECT coalesce(sum(p.price*i.quantity),0)::numeric(16,2) AS total FROM cart_items i JOIN products p ON p.id=i.product_id WHERE i.cart_id=$1',[id])).rows[0].total;
}
async function setCart(user,productId,quantity){return transaction(async c=>{
 const cid=await customer(user,c);await c.query('SELECT pg_advisory_xact_lock(874243,$1)',[cid]);
 const cart=(await c.query('INSERT INTO carts(customer_id) VALUES($1) ON CONFLICT(customer_id) DO UPDATE SET updated_at=now() RETURNING id',[cid])).rows[0];
 if(quantity===0){await c.query('DELETE FROM cart_items WHERE cart_id=$1 AND product_id=$2',[cart.id,productId]);return {removed:true,cart_total:await cartTotal(c,cart.id)};}
 const p=(await c.query('SELECT p.id,i.web_qty FROM products p JOIN parts part ON part.id=p.part_id JOIN inventory i ON i.part_id=p.part_id WHERE p.id=$1 AND p.is_active AND part.is_active FOR SHARE',[productId])).rows[0];if(!p)throw httpError(404,'Active product not found.');
 if(quantity>p.web_qty)throw httpError(409,'Insufficient web stock.');
 await c.query('INSERT INTO cart_items(cart_id,product_id,quantity) VALUES($1,$2,$3) ON CONFLICT(cart_id,product_id) DO UPDATE SET quantity=EXCLUDED.quantity',[cart.id,productId,quantity]);return {product_id:productId,quantity,cart_total:await cartTotal(c,cart.id)};
});}
async function checkout(user,d){return transaction(async c=>{
 const cid=await customer(user,c);await c.query('SELECT pg_advisory_xact_lock(874243,$1)',[cid]);
 const previous=(await c.query('SELECT * FROM orders WHERE customer_id=$1 AND idempotency_key=$2',[cid,d.idempotency_key])).rows[0];if(previous){if(previous.delivery_address!==d.delivery_address||previous.payment_method!==d.payment_method)throw httpError(409,'This idempotency key was used for different order details.');return previous;}
 const cart=(await c.query('SELECT id FROM carts WHERE customer_id=$1 FOR UPDATE',[cid])).rows[0];if(!cart)throw httpError(400,'Cart is empty.');
 const items=(await c.query(`SELECT ci.quantity,p.id AS product_id,p.part_id,p.price,p.is_active,part.is_active AS part_active FROM cart_items ci JOIN products p ON p.id=ci.product_id JOIN parts part ON part.id=p.part_id WHERE ci.cart_id=$1 ORDER BY p.part_id FOR SHARE OF p,part`,[cart.id])).rows;
 if(!items.length)throw httpError(400,'Cart is empty.');
 let total=0n;
 for(const i of items){if(!i.is_active||!i.part_active)throw httpError(409,'A product in your cart is inactive.');const stock=(await c.query('SELECT web_qty FROM inventory WHERE part_id=$1 FOR UPDATE',[i.part_id])).rows[0];if(stock.web_qty<i.quantity)throw httpError(409,'Insufficient web stock.');total+=toMinor(i.price)*BigInt(i.quantity);}
 const amount=fromMinor(total);if(total>99999999999999n)throw httpError(400,'Order amount is too large.');
 const order=(await c.query(`INSERT INTO orders(order_number,customer_id,subtotal,total_amount,delivery_address,payment_method,notes,idempotency_key) VALUES($1,$2,$3,$3,$4,$5,$6,$7) RETURNING *`,['ORD-'+crypto.randomBytes(8).toString('hex').toUpperCase(),cid,amount,d.delivery_address,d.payment_method,d.notes||null,d.idempotency_key])).rows[0];
 for(const i of items){
  await c.query('INSERT INTO order_items(order_id,product_id,part_id,quantity,unit_price,total_price) VALUES($1,$2,$3,$4,$5,$6)',[order.id,i.product_id,i.part_id,i.quantity,i.price,fromMinor(toMinor(i.price)*BigInt(i.quantity))]);
  await c.query('UPDATE inventory SET web_qty=web_qty-$2,reserved_qty=reserved_qty+$2,updated_at=now() WHERE part_id=$1',[i.part_id,i.quantity]);await ledger(c,i.part_id,'Reserve',i.quantity,user.id,'web','reserved','Order',order.id);await lowStock(c,i.part_id);
 }
 await c.query('DELETE FROM cart_items WHERE cart_id=$1',[cart.id]);await c.query("INSERT INTO order_status_history(order_id,status,changed_by) VALUES($1,'Placed',$2)",[order.id,user.id]);await audit(c,user.id,'store.order.create','order',order.id,{total:amount});return order;
});}
async function getOrder(id,user,c=db,lock=false){const row=(await c.query(`SELECT o.*,cu.user_id FROM orders o JOIN customers cu ON cu.customer_id=o.customer_id WHERE o.id=$1 ${lock?'FOR UPDATE OF o':''}`,[id])).rows[0];if(!row)throw httpError(404,'Order not found.');if(!staff(user)&&row.user_id!==user.id)throw httpError(403,'You cannot access this order.');return row;}
async function orderDetail(id,user){const order=await getOrder(id,user);return {...order,items:(await db.query('SELECT oi.*, p.name AS product_name FROM order_items oi LEFT JOIN products p ON p.id=oi.product_id WHERE oi.order_id=$1 ORDER BY oi.id',[id])).rows,history:(await db.query('SELECT status,created_at FROM order_status_history WHERE order_id=$1 ORDER BY id',[id])).rows,payments:(await db.query('SELECT amount,kind,created_at FROM store_payments WHERE order_id=$1 ORDER BY id',[id])).rows};}
async function listOrders(user,{limit=100,offset=0}={}){return (await db.query('SELECT o.* FROM orders o JOIN customers c ON c.customer_id=o.customer_id WHERE $1::boolean OR c.user_id=$2 ORDER BY id DESC LIMIT $3 OFFSET $4',[staff(user),user.id,limit,offset])).rows;}
async function transition(id,newStatus,user){return transaction(async c=>{
 const o=await getOrder(id,user,c,true);
 if(!staff(user)&&(newStatus!=='Cancelled'||!['Placed','Packed'].includes(o.status)))throw httpError(403,'Customers can cancel only undispatched orders.');
 const allowed={Placed:['Packed','Cancelled'],Packed:['Dispatched','Cancelled'],Dispatched:['Delivered'],Delivered:[],Cancelled:[]};
 if(!allowed[o.status].includes(newStatus))throw httpError(409,'Invalid order status transition.');
 if(o.payment_status==='Refunded'&&newStatus!=='Cancelled')throw httpError(409,'Cancel the refunded order.');
 if(newStatus==='Cancelled'&&o.payment_status==='Paid')throw httpError(409,'Record the refund before cancelling a paid order.');
 if(['Packed','Dispatched','Cancelled'].includes(newStatus)){
  const items=(await c.query('SELECT * FROM order_items WHERE order_id=$1 ORDER BY part_id',[id])).rows;
  for(const i of items){
   const stock=(await c.query('SELECT reserved_qty FROM inventory WHERE part_id=$1 FOR UPDATE',[i.part_id])).rows[0];if(!stock||stock.reserved_qty<i.quantity)throw httpError(409,'Reserved stock is inconsistent.');
   if(newStatus==='Packed')continue;
   await c.query('UPDATE inventory SET reserved_qty=reserved_qty-$2,web_qty=web_qty+$3,updated_at=now() WHERE part_id=$1',[i.part_id,i.quantity,newStatus==='Cancelled'?i.quantity:0]);
   await ledger(c,i.part_id,newStatus==='Cancelled'?'Release':'Sale',i.quantity,user.id,'reserved',newStatus==='Cancelled'?'web':'customer','Order',id);
  }
 }
 const updated=(await c.query('UPDATE orders SET status=$2,updated_at=now() WHERE id=$1 RETURNING *',[id,newStatus])).rows[0];
 await c.query('INSERT INTO order_status_history(order_id,status,changed_by) VALUES($1,$2,$3)',[id,newStatus,user.id]);
 await c.query("INSERT INTO notifications(user_id,type,title,message) VALUES($1,'ORDER_STATUS',$2,$3)",[o.user_id,`Order ${o.order_number}`,`Your order is now ${newStatus}.`]);await audit(c,user.id,'store.order.status','order',Number(id),{from:o.status,to:newStatus});return updated;
});}
async function payment(id,kind,user){return transaction(async c=>{
 const o=await getOrder(id,user,c,true);
 if(kind==='Payment'&&(o.payment_status!=='Pending'||o.status==='Cancelled'))throw httpError(409,'Payment cannot be recorded for this order.');
 if(kind==='Refund'&&(o.payment_status!=='Paid'||!['Placed','Packed'].includes(o.status)))throw httpError(409,'Refunds are supported only before dispatch, for paid orders.');
 if(toMinor(o.total_amount)===0n)throw httpError(400,'There is no amount to collect.');
 const r=(await c.query('INSERT INTO store_payments(order_id,amount,kind,received_by) VALUES($1,$2,$3,$4) RETURNING *',[id,o.total_amount,kind,user.id])).rows[0];
 await c.query('UPDATE orders SET payment_status=$2,updated_at=now() WHERE id=$1',[id,kind==='Payment'?'Paid':'Refunded']);await audit(c,user.id,'store.payment.record','order',Number(id),{kind,amount:o.total_amount});return r;
});}
module.exports={listProducts,getProduct,saveProduct,categories,saveCategory,getCart,setCart,checkout,listOrders,orderDetail,transition,payment};
