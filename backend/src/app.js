const express = require("express");
const helmet = require("helmet");
const healthRoutes = require("./routes/health.routes");
const authRoutes = require("./modules/auth/auth.routes");
const userRoutes = require("./modules/users/users.routes");
const passwordResetRoutes = require("./modules/auth/password-reset.routes");
const auditRoutes = require("./modules/audit/audit.routes");
const settingsRoutes = require("./modules/settings/settings.routes");
const expenseRoutes = require("./modules/expenses/expenses.routes");
const reportRoutes = require("./modules/reports/reports.routes");
const dashboardRoutes = require("./modules/dashboard/dashboard.routes");
const swaggerUi = require("swagger-ui-express");
const openapi = require("../docs/openapi.json");
const app = express();
// Forwarded headers remain untrusted unless the immediate proxy is allowlisted.
const configuredTrustedProxies = process.env.TRUSTED_PROXY_CIDRS?.trim();
const trustedProxies = configuredTrustedProxies
  ? configuredTrustedProxies.split(",").map((proxy) => proxy.trim())
  : [];
if (trustedProxies.some((proxy) => !proxy)) {
  throw new Error("TRUSTED_PROXY_CIDRS must be a comma-separated list of proxy IPs or CIDRs.");
}
if (process.env.TRUST_PROXY_HOPS?.trim()) {
  throw new Error("TRUST_PROXY_HOPS is no longer supported; configure TRUSTED_PROXY_CIDRS.");
}
try {
  app.set("trust proxy", trustedProxies.length ? trustedProxies : false);
} catch {
  throw new Error("TRUSTED_PROXY_CIDRS must contain valid proxy IPs or CIDRs.");
}
app.disable("x-powered-by");
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
}));
// Permit only the explicitly configured frontend origin.
app.use((req,res,next)=>{
 const origin=process.env.CLIENT_URL?.replace(/\/$/,'');
 if(origin&&req.headers.origin===origin){
  res.setHeader('Access-Control-Allow-Origin',origin);res.vary('Origin');
  res.setHeader('Access-Control-Allow-Credentials','true');
  res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Methods','GET, POST, PUT, PATCH, DELETE, OPTIONS');
  if(req.method==='OPTIONS')return res.sendStatus(204);
 }
 next();
});

// Allows the backend to read JSON request bodies.
app.use(express.json({ limit: "64kb" }));

// Basic welcome route.
app.get("/", (req, res) => {
  res.json({
    message: "Dab Automotive backend is running",
  });
});

// Database connection check.
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/auth", passwordResetRoutes);
app.use("/api/audit-logs", auditRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.get("/api/openapi.json", (req, res) => res.json(openapi));
app.use(
  "/api/docs",
  swaggerUi.serve,
  swaggerUi.setup(openapi, {
    swaggerOptions: { persistAuthorization: false },
  }),
);
const authenticate = require('./middleware/authenticate');
const allowRoles = require('./middleware/allow-roles');
app.use('/api/translate',require('./modules/translate.routes'));
app.get([
  "/api/vehicles",
  "/api/vehicles/:vehicleId/history",
  "/api/services",
  "/api/bays",
  "/api/packages",
  "/api/bookings",
  "/api/bookings/admin",
  "/api/bookings/assigned",
  "/api/pickups",
  "/api/workers",
  "/api/jobs/assigned",
  "/api/jobs/assigned/:workerId",
  "/api/jobs/vehicles/:vehicleId/history",
  "/api/inventory/parts",
  "/api/inventory/requisitions",
  "/api/inventory/transactions",
  "/api/store/categories",
  "/api/store/products",
  "/api/store/orders",
  "/api/reviews",
  "/api/notifications",
  "/api/agents/conversations",
  "/api/agents/conversations/:id",
  "/api/agents/reminders",
  "/api/workforce/jobs/assigned",
  "/api/workforce/jobs/assigned/:workerId",
  "/api/workforce/jobs/vehicles/:vehicleId/history",
  "/api/workforce/workers"
],require('./middleware/pagination'));
app.use("/api",require("./modules/workforce/workshop-access.routes"));
app.use("/api/services", require("./modules/services/service.routes"));
app.use("/api/packages", require("./modules/packages/package.routes"));
app.use("/api/bays", require("./modules/bays/bay.routes"));
app.use("/api/bookings", require("./modules/bookings/booking.routes"));
app.use("/api/customers", require("./modules/customers/customer.routes"));
app.use("/api/vehicles", require("./modules/vehicles/vehicle.routes"));
app.use("/api/pickups", require("./modules/pickups/pickup.routes"));
app.use("/api/reviews", require("./modules/reviews/reviews.routes"));
app.use("/api/agents", require("./modules/agents/agents.routes"));
app.use("/api/notifications", require("./modules/notifications/notifications.routes"));
app.use("/api/dashboard", require("./modules/customer-dashboard/dashboard.routes"));
app.use("/api/workers", require("./modules/workforce/workers/workers.routes"));
app.use("/api/workforce/workers", require("./modules/workforce/workers/workers.routes"));
app.use("/api",require("./modules/workforce/records.routes"));
app.use("/api/jobs", require("./modules/workforce/jobs/jobs.routes"));
app.use("/api/workforce/jobs", require("./modules/workforce/jobs/jobs.routes"));
app.use("/api/invoices", require("./modules/workforce/invoices/invoices.routes"));
app.use("/api/workforce/invoices", require("./modules/workforce/invoices/invoices.routes"));
const wc=require('./modules/workforce/workers/workers.controller');
app.post('/api/attendance/check-in',authenticate,allowRoles('mechanic'),wc.checkIn);
app.post('/api/attendance/check-out',authenticate,allowRoles('mechanic'),wc.checkOut);
app.get('/api/dashboard/mechanic',authenticate,allowRoles('mechanic'),require('./modules/workforce/jobs/jobs.controller').getMechanicDashboard);
app.get('/api-docs',(req,res)=>res.redirect('/api/docs'));
app.get('/uploads/:filename',authenticate,async(req,res,next)=>{
 try {
 const {rows}=await require('./config/db').query('SELECT job_card_id FROM job_photos WHERE photo_url=$1',[`/uploads/${req.params.filename}`]);
 if(!rows.length) return res.status(404).json({success:false,message:'Photo not found.'});
 await require('./middleware/resource-access').canAccessJob(req.user,rows[0].job_card_id);
 const storage=require('./integrations/storage.service');
 const upload=await storage.getUpload(req.params.filename);
 if(!upload)return res.status(404).json({success:false,message:'Photo not found.'});
 res.setHeader('Cache-Control','private, no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Content-Type',upload.contentType);
 if(upload.localPath)return res.sendFile(upload.localPath,{dotfiles:'deny'});
 if(upload.body){
  if(typeof upload.body[Symbol.asyncIterator]!=='function')return res.status(500).json({success:false,message:'Stored file could not be read.'});
  for await(const chunk of upload.body)res.write(chunk);
  return res.end();
 }
 return res.status(404).json({success:false,message:'Photo not found.'});
 }catch(e){next(e);}
});

app.use('/api/inventory',require('./modules/inventory/inventory.routes'));
app.use('/api/store',require('./modules/store/store.routes'));
app.get('/api/dashboard/inventory',authenticate,allowRoles('store_manager'),async(req,res,next)=>{try{res.json({success:true,data:await require('./modules/inventory/inventory.service').dashboard()});}catch(e){next(e);}});
// Handle URLs that do not exist.
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Public validation errors are readable; internal database details stay server-side.
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const dbErrors={ '23505':[409,'A matching record already exists.'], '23503':[400,'A referenced record does not exist or is still in use.'], '23514':[400,'The submitted values violate a data constraint.'], '22P02':[400,'Invalid data type.'], '22003':[400,'A numeric value is out of range.'] };
  if(dbErrors[error.code])return res.status(dbErrors[error.code][0]).json({success:false,message:dbErrors[error.code][1]});
  if(error.name==='MulterError')return res.status(400).json({success:false,message:'Invalid upload or file exceeds 5 MB.'});
  if(error.message==='Only image files are allowed!')return res.status(400).json({success:false,message:'Only JPEG, PNG and WebP images are allowed.'});
  const candidate = error.statusCode || error.status || 500;
  const status =
    Number.isInteger(candidate) && candidate >= 400 && candidate <= 599
      ? candidate
      : 500;
  if (status >= 500) console.error("Request failed:", error.code || error.name);
  // Unexpected failures stay generic. Deliberate httpError messages explain what is unavailable.
  let message = status >= 500 && error.expose !== true ? "Internal server error" : error.message;
  if (error.type === "entity.parse.failed")
    message =
      "Invalid JSON. Use double-quoted field names and valid JSON values.";
  if (error.type === "entity.too.large") message = "Request body is too large.";
  res.status(status).json({ success: false, message });
});
module.exports = app;
