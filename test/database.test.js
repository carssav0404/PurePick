const test = require("node:test");
const assert = require("node:assert/strict");
const { PGlite } = require("@electric-sql/pglite");
const fs = require("node:fs");
test("PostgreSQL schema and basket insert, update and clear", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('00000000-0000-0000-0000-000000000001');
    grant usage on schema auth to authenticated;
    create function auth.uid() returns uuid language sql as $$ select '00000000-0000-0000-0000-000000000001'::uuid $$;`);
  for (const file of ["supabase.sql", "database/save_basket.sql"])
    await db.exec(fs.readFileSync(file, "utf8"));
  await db.exec("set role authenticated");
  for (const items of [{ 1: 2 }, { 1: 3, 2: 1 }, {}]) {
    await db.query("select public.save_basket($1::jsonb)", [JSON.stringify(items)]);
    assert.deepEqual((await db.query("select items from public.baskets")).rows, [{ items }]);
  }
});
