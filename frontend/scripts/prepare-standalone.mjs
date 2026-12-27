import { cpSync, existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const standalone = resolve(".next/standalone");
if (!existsSync(resolve(standalone, "server.js"))) {
  throw new Error("Next.js standalone server was not generated.");
}

mkdirSync(resolve(standalone, ".next"), { recursive: true });
cpSync(resolve(".next/static"), resolve(standalone, ".next/static"), {
  recursive: true,
});
if (existsSync("public")) {
  cpSync("public", resolve(standalone, "public"), { recursive: true });
}
