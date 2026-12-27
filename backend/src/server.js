// Load local configuration only outside production. Shell/environment variables
// take precedence, so a disposable DATABASE_URL or PG* override cannot be masked
// by a value from .env.
if (
  process.env.NODE_ENV !== "production" &&
  process.env.DAB_SKIP_DOTENV !== "1"
) {
  require("dotenv").config({
    path: require("path").join(__dirname, "..", ".env"),
  });
}

require("./config/encryption").encryptionKey();
const app = require("./app");
const pool = require("./config/db");

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    // Check the database before starting the API server.
    await pool.query("SELECT 1");

    console.log("PostgreSQL connected successfully");

    const server = require('http').createServer(app);
    const io = require('./integrations/socket.service').attachSocket(server,app);
    let stopReminders=()=>{}, stopAnalysis=()=>{};
    server.listen(PORT, "0.0.0.0", () => {
      console.log(`Backend running at http://localhost:${PORT} (0.0.0.0:${PORT})`);
      if(process.env.NODE_ENV !== 'test') stopAnalysis=require('./modules/reviews/retry').start();
      if(process.env.REMINDERS_ENABLED==='true') stopReminders=require('./modules/reminders/reminder.service').startReminderScheduler();
    });

    let closing=false;
    async function shutdown(){
      if(closing)return;
      closing=true;
      const timeout=setTimeout(()=>process.exit(1),10000);
      timeout.unref();
      try{
        stopAnalysis();
        stopReminders();
        // Socket.IO owns the attached HTTP server and closes it once.
        await io.close();
        await pool.end();
      }catch{
        process.exitCode=1;
      }
    }
    for(const signal of ['SIGINT','SIGTERM'])process.once(signal,shutdown);
    server.on("error", (error) => {
      console.error("Server failed to start:", error.message);
      process.exit(1);
    });
  } catch (error) {
    console.error("Database connection failed:", error.message);
    process.exit(1);
  }
}

startServer();
