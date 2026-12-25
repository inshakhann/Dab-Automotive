const { Pool } = require("pg");
const fs = require("node:fs");

const databaseUrl = process.env.DATABASE_URL.trim();

if (process.env.NODE_ENV === "production" && !databaseUrl) {
    throw new Error("DATABASE_URL is required in production.");
}

let urlSslMode = null;

if (databaseUrl) {
    try {
        urlSslMode = new URL(databaseUrl).searchParams.get("sslmode");
    } catch {
        throw new Error("DATABASE_URL is not a valid PostgreSQL connection URL.");
    }
}

const sslMode = (process.env.PGSSLMODE || urlSslMode || "").toLowerCase();
const sslEnabled = sslMode !== "disable";

const sslModes = new Set([
    "",
    "allow",
    "prefer",
    "require",
    "verify-ca",
    "verify-full",
    "disable",
]);

if (sslMode && !sslModes.has(sslMode)) {
    throw new Error("Unsupported PGSSLMODE. Use disable, require, verify-ca or verify-full.");
}

let ssl = false;

if (sslEnabled) {
    const wantsSsl = databaseUrl ?
        sslMode !== "disable" :
        !["", "allow", "prefer"].includes(sslMode);

    if (wantsSsl) {
        const rootCert = process.env.PGSSLROOTCER.trim();

        ssl = {
            rejectUnauthorized: true,
            ...(rootCert ? { ca: fs.readFileSync(rootCert, "utf8") } : {}),
        };
    }
}

const pool = databaseUrl ?
    new Pool({
        connectionString: databaseUrl,
        ssl,
        max: Number(process.env.PGPOOL_MAX) || 10,
        idleTimeoutMillis: Number(process.env.PGPOOL_IDLE_MS) || 30000,
        connectionTimeoutMillis: Number(process.env.PGCONNECT_TIMEOUT_MS) || 5000,
        options: `
$ { process.env.PGOPTIONS || "" } - c timezone = Asia / Karachi `,
    }) :
    new Pool({
        connectionTimeoutMillis: Number(process.env.PGCONNECT_TIMEOUT_MS) || 5000,
        max: Number(process.env.PGPOOL_MAX) || 10,
        idleTimeoutMillis: Number(process.env.PGPOOL_IDLE_MS) || 30000,
        ssl,
        options: `
$ { process.env.PGOPTIONS || "" } - c timezone = Asia / Karachi `,
    });

pool.on("error", (error) => {
    console.error("Database connection error:", error.message);
});

module.exports = pool;