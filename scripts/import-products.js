// npm run db:import -- products.csv [--dry-run] [--prune]
const fs = require("node:fs");
const { getDb, closeDb } = require("../lib/db");
const { readCsv, saveProducts } = require("../lib/importer");

(async () => {
  const args = process.argv.slice(2);
  const flags = args.filter((a) => a.startsWith("--"));
  const [file, extra] = args.filter((a) => !a.startsWith("--"));
  if (!file || extra || flags.some((f) => !["--dry-run", "--prune"].includes(f))) {
    throw new Error("Use: npm run db:import -- products.csv [--dry-run] [--prune]");
  }
  const { products, errors } = readCsv(fs.readFileSync(file, "utf8"));
  if (errors.length) {
    throw new Error(errors.join("\n") + "\nNothing was saved. Fix the file and try again.");
  }
  const count = (test) => products.filter(test).length;
  console.log(`${products.length} products checked (project target: 250)`);
  const edible = products.filter((p) => p.category !== "Household");
  const missing = edible.filter((p) => p.kcal === null).length;
  console.log(`  ${missing} of ${edible.length} food and drink products without nutrition values`);
  console.log(
    `  ${count((p) => !p.stock)} without stock status, ${count((p) => !p.source)} without a source`,
  );
  if (flags.includes("--dry-run")) return console.log("Dry run: nothing was saved");
  if (!process.env.MONGODB_URI) throw new Error("Add MONGODB_URI to .env.local first");
  const result = await saveProducts(await getDb(), products, { prune: flags.includes("--prune") });
  console.log(`Added ${result.added}, updated ${result.updated}, deleted ${result.deleted}`);
})()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(closeDb);
