# PurePick Supabase backend

Use Node 22.13+ and run npm ci followed by npm test. Tests use local fixtures and in-memory PostgreSQL. They do not connect to a hosted project.

For a new Supabase project, apply supabase.sql then database/save_basket.sql in the SQL editor. For an existing project with the same tables and policies, review and apply only database/save_basket.sql. The basket POST endpoint needs that function. No catalog or demo records are inserted by these scripts.

Create .env.local next to package.json with SUPABASE_URL and SUPABASE_KEY (publishable or anon only). Never use a service role key. Run npm run check:live for a read-only product count, then npm start. Open http://127.0.0.1:3000/ using the browser. The same frontend is used in both modes.

Enable Google in Supabase Auth, register the Supabase callback with Google and allow the local origin in Supabase redirect URLs. For deployment set APP_URL to the public app origin and allow it in Supabase. The frontend expects an access token in the returned URL fragment.

GET /api/products returns the catalog array. GET /api/login starts Google sign-in. GET /api/auth returns the display name. GET /api/basket returns items. POST /api/basket accepts {"items":{"1":2}} and replaces the signed-in user's basket. An empty object for items clears it. Auth and basket requests require the signed-in user's bearer token.
