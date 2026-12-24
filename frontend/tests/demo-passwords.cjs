const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { Writable } = require("node:stream");
const readline = require("node:readline/promises");
const root = path.resolve(__dirname, "../../backend");
const back = require("node:module").createRequire(path.join(root, "package.json"));
const roles = ["customer", "mechanic", "store_manager", "owner", "administrator"];

function replaceFile(file, content) {
  const tmp = file + "." + randomUUID();
  try {
    fs.writeFileSync(tmp, content, { flag: "wx", mode: 0o600 });
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

async function change(dir, selection, password) {
  const e = back("dotenv").parse(fs.readFileSync(path.join(root, ".env")));
  const { database } = JSON.parse(fs.readFileSync(path.join(dir, "instance.json"), "utf8"));
  if (!["localhost", "127.0.0.1"].includes(e.PGHOST) ||
      !/^dab_demo_[0-9a-f]{12}$/.test(database) || database === e.PGDATABASE ||
      !selection.length || !selection.every(r => roles.includes(r)) ||
      password.trim().length < 8 || Buffer.byteLength(password) > 72 ||
      /[\x00-\x1f\x7f]/.test(password)) throw Error();
  const db = new (back("pg").Client)({
    host: "127.0.0.1", port: e.PGPORT, user: e.PGUSER,
    password: e.PGPASSWORD, database, options: "-c search_path=public",
  });
  const file = path.join(dir, "Logins.txt");
  let original, replaced = false;
  await db.connect();
  try {
    await db.query("BEGIN");
    await db.query("SELECT pg_advisory_xact_lock(8450026)");
    original = fs.readFileSync(file, "utf8");
    const lines = original.split(/\r?\n/);
    if (!lines[0].includes("LOCAL DEMO ONLY")) throw Error();
    for (const role of selection) {
      const email = role + "@example.invalid";
      const i = lines.indexOf(email);
      if (i < 3 || lines[i-1] !== role || !lines[i+1]) throw Error();
      const hash = await back("bcrypt").hash(password, 12);
      const result = await db.query(
        `UPDATE users u SET password_hash=$1, token_version=token_version+1,
          failed_login_attempts=0, locked_until=NULL, updated_at=clock_timestamp()
         FROM roles r WHERE u.email=$2 AND r.id=u.role_id AND r.name=$3
           AND current_database()=$4 RETURNING u.id`,
        [hash, email, role, database],
      );
      if (result.rowCount !== 1) throw Error();
      await db.query("UPDATE otp_tokens SET used_at=clock_timestamp() WHERE user_id=$1 AND used_at IS NULL", [result.rows[0].id]);
      lines[i+1] = password;
    }
    if (fs.readFileSync(file, "utf8") !== original) throw Error();
    replaceFile(file, lines.join(original.includes("\r\n") ? "\r\n" : "\n"));
    replaced = true;
    await db.query("COMMIT");
  } catch (err) {
    await db.query("ROLLBACK").catch(() => {});
    if (replaced) replaceFile(file, original);
    throw err;
  } finally {
    await db.end();
  }
}

async function main() {
  if (!process.stdin.isTTY) throw Error();
  console.log("Local demo only (3200). Close Logins.txt before continuing.");
  roles.forEach((role,i) => console.log(i+1, role));
  console.log("6 All five accounts (same demo password)");
  let hidden = false;
  const output = new Writable({ write(chunk, _, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  }});
  const rl = readline.createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  rl.on("SIGINT", () => { rl.close(); process.exit(0); });
  let selected, password;
  try {
    const n = (await rl.question("Choose 1-6 or Enter to cancel: ")).trim();
    if (!/^[1-6]$/.test(n)) return;
    selected = n === "6" ? roles : [roles[Number(n)-1]];
    hidden = true;
    process.stdout.write("New demo-only password (8+ characters, hidden): ");
    password = await rl.question("");
    process.stdout.write("\nRepeat password (hidden): ");
    const again = await rl.question("");
    console.log();
    if (password !== again || password.trim().length < 8 || Buffer.byteLength(password) > 72) {
      console.log("Passwords must match and be 8+ characters, up to 72 bytes. No changes made.");
      return;
    }
  } finally { rl.close(); }
  const dir = path.join(process.env.LOCALAPPDATA || require("node:os").homedir(), "DAB-Automotive-LocalDemo");
  await change(dir, selected, password);
  console.log("Updated " + selected.length + " demo account(s) and Logins.txt. Sign in again on port 3200.");
}
if (require.main === module) main().catch(() => {
  console.error("Could not update demo credentials. Check PostgreSQL, the local demo setup and Logins.txt.");
  process.exitCode = 1;
});
module.exports = { change, roles };
