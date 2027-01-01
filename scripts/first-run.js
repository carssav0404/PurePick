// First-time setup on your own computer: node scripts/first-run.js
// Asks for the Atlas connection string (only the first time), saves .env.local, creates the
// collections, adds the products if there are none yet, then starts the website.
const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline");
const { randomBytes } = require("node:crypto");
const { spawnSync } = require("node:child_process");
const { Writable } = require("node:stream");
const { parseEnv } = require("node:util");
const { getDb, closeDb } = require("../lib/db");
const { setupDatabase } = require("../lib/schema");
const { readCsv, saveProducts } = require("../lib/importer");

const root = path.join(__dirname, "..");
const envFile = path.join(root, ".env.local");

// What is typed or pasted stays hidden, so it cannot end up in a screenshot.
const hidden = new Writable({ write: (chunk, encoding, done) => done() });
const input = readline.createInterface({
  input: process.stdin,
  output: hidden,
  terminal: process.stdin.isTTY === true,
});
const lines = input[Symbol.asyncIterator]();
input.on("SIGINT", () => process.exit(1));
async function ask(question) {
  process.stdout.write(question);
  const { value = "" } = await lines.next();
  process.stdout.write(value ? "received\n" : "\n");
  return value.trim();
}

async function askForUri() {
  let uri = await ask("Paste the Atlas connection string and press Enter (it stays hidden): ");
  uri = uri.replace(/^MONGODB_URI=/, "").replace(/^["']|["']$/g, "");
  if (!/^mongodb(\+srv)?:\/\/[^:@/\s]+:[^\s"]+@[^\s"]+$/.test(uri)) {
    throw new Error(
      "That is not a full connection string. It starts with mongodb+srv:// and contains a user name.",
    );
  }
  const placeholder = /<[^>]*password[^>]*>/i;
  if (placeholder.test(uri)) {
    const password = await ask("Database user's password (it stays hidden): ");
    if (!password) throw new Error("The password was empty.");
    uri = uri.replace(placeholder, () => encodeURIComponent(password));
  }
  return uri;
}

function saveEnv(values) {
  const source = fs.existsSync(envFile) ? envFile : path.join(root, ".env.example");
  let text = fs.readFileSync(source, "utf8");
  for (const [name, value] of Object.entries(values)) {
    const line = `${name}="${value}"`;
    const existing = new RegExp(`^${name}=.*$`, "m");
    text = existing.test(text)
      ? text.replace(existing, () => line)
      : `${text.trimEnd()}\n${line}\n`;
  }
  // Example values would make the login button look ready when it is not.
  text = text.replace(/^(GOOGLE_CLIENT_(?:ID|SECRET))=xxxx.*$/gm, "$1=");
  fs.writeFileSync(envFile, text);
}

function explain({ message, code, syscall }) {
  if (/^query(Srv|Txt)$/i.test(syscall || "")) {
    const host = (process.env.MONGODB_URI || "").split("@").pop().split(/[/?]/)[0];
    return code === "ENOTFOUND" || code === "ENODATA"
      ? `No cluster exists at "${host}" (${code}). Compare it with Atlas > Connect > Drivers.`
      : `This network blocks the address lookup (${code}). Try a phone hotspot.`;
  }
  if (/bad auth|authentication failed/i.test(message)) {
    return "Wrong database user name or password. Reset it in Atlas > Database Access.";
  }
  if (/not authorized|not allowed/i.test(message)) {
    return "This user needs readWrite and dbAdmin on purepick. Change it in Atlas > Database Access.";
  }
  if (/getaddrinfo/i.test(message)) {
    return "This network could not find the Atlas servers. Try a phone hotspot.";
  }
  if (/selection|timed out|SSL|TLS|ECONN/i.test(message)) {
    return "Atlas did not answer. Add your IP address in Atlas > Network Access, wait a minute, try again.";
  }
  return message;
}

// The values saved by an earlier run, so the string does not have to be pasted again.
function loadSaved() {
  if (!fs.existsSync(envFile)) return {};
  const saved = parseEnv(fs.readFileSync(envFile, "utf8"));
  return /USER:PASSWORD@/.test(saved.MONGODB_URI || "") ? {} : saved;
}

// MongoDB refuses "purepick" when "PurePick" exists, so use the one that is there.
async function setup(name) {
  process.env.MONGODB_DB = name;
  const db = await getDb();
  try {
    await setupDatabase(db);
    return db;
  } catch (error) {
    const existing = /already have: \[([^\]]+)\]/.exec(error.message)?.[1];
    if (!existing || existing === name) throw error;
    console.log(`    Your cluster already has a database called ${existing}, so using that one.`);
    const found = await listContents(existing);
    console.log(`    Already in it: ${found.join(", ") || "nothing"}. Nothing will be deleted.`);
    return setup(existing);
  }
}

async function listContents(name) {
  process.env.MONGODB_DB = name;
  const db = await getDb();
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name);
  return Promise.all(names.map(async (n) => `${n} (${await db.collection(n).countDocuments()})`));
}

async function main() {
  const saved = loadSaved();
  if (saved.MONGODB_URI) console.log("Using the connection string saved in .env.local.");
  const uri = saved.MONGODB_URI || (await askForUri());
  process.env.MONGODB_URI = uri;
  console.log("1/4 Connecting to Atlas...");
  await (await getDb()).command({ ping: 1 });
  console.log("2/4 Saving .env.local...");
  const SESSION_SECRET = saved.SESSION_SECRET || randomBytes(32).toString("hex");
  saveEnv({ MONGODB_URI: uri, SESSION_SECRET });
  console.log("3/4 Creating products, users and baskets...");
  const db = await setup(saved.MONGODB_DB || "purepick");
  saveEnv({ MONGODB_DB: db.databaseName });
  const count = await db.collection("products").countDocuments();
  if (count) console.log(`4/4 The database already has ${count} products, so none were added.`);
  else {
    const file = ["products-aeon.csv", "products-contoh.csv"].find((name) =>
      fs.existsSync(path.join(root, name)),
    );
    const { products, errors } = readCsv(fs.readFileSync(path.join(root, file), "utf8"));
    if (errors.length) throw new Error(`${file}: ${errors.join("; ")}`);
    const { added } = await saveProducts(db, products);
    console.log(`4/4 Added ${added} products from ${file}.`);
  }
}

main()
  .then(() => true)
  .catch((error) => {
    console.error("\nSTOPPED: " + explain(error));
    process.exitCode = 1;
    return false;
  })
  .then(async (ready) => {
    input.close();
    await closeDb();
    if (!ready) return;
    console.log("\nAll done. Starting the website. Press Ctrl+C to stop it.");
    const args = ["--env-file=.env.local", "server.js"];
    spawnSync(process.execPath, args, { cwd: root, stdio: "inherit" });
  });
