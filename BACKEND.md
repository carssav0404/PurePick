# PurePick backend (Node.js and MongoDB Atlas)

Use Node 22.13 or newer. Setup steps are in README.md.

| Command | What it does |
|---|---|
| npm run demo | offline demo with 300 synthetic products, no database |
| npm start | the real app on http://127.0.0.1:3000, using .env.local |
| npm run db:setup | creates or updates the collections, rules and indexes. Never deletes data |
| npm run db:import -- file.csv | checks and saves products. Options: --dry-run, --prune |
| npm run check:live | counts the products in the connected database |
| npm test | runs the tests on a temporary MongoDB. The first run downloads it |

## Collections

The full definition is in lib/schema.js. Atlas rejects documents that break these rules.

| Collection | One document per | Unique |
|---|---|---|
| products | product. _id is a whole number because the page and baskets use it | brand + name + size |
| users | Google account: googleId, email, name, role, createdAt, lastLoginAt | googleId, email |
| baskets | user: userId (the user's _id as text), items (product id to quantity), updatedAt | userId |
| counters | sequence. Holds the last product id, so a deleted id is never reused | |

Empty product fields are not stored. The API returns them as null or empty text, meaning unknown. Add products with the importer, not by hand, so they get a correct id.

To make someone an admin, set role to "admin" on their users document in Atlas. Logging in again keeps it. No endpoint uses the role yet.

## Login

GET /api/login sends the browser to Google. Google returns to /api/callback, which creates or updates the user and redirects to /#access_token=TOKEN. The page sends that token as Authorization: Bearer TOKEN. Tokens last 7 days. Changing SESSION_SECRET logs everyone out.

GET /api/auth returns {"name"}. GET /api/basket returns {"items"}. POST /api/basket takes {"items":{"1":2}} and replaces the whole basket. An empty object clears it. All three need the token and return 401 without it.

## Catalog endpoints

Every endpoint returns products with the same full names as the CSV and MongoDB, documented in lib/productShape.js (brand, name, category, size, price and so on). GET /api/products returns all of them as one list. Errors are always {"error":"message"}: 400 for bad input, 404 for an unknown product. All of them also work offline with npm run demo.

### GET /api/search

Returns {"total", "limit", "offset", "items"}. All parameters are optional and use the same rules as the Finder page.

| Parameter | Values |
|---|---|
| q | text found in the brand or name |
| category | All, Food, Drinks, Household, or an exact category such as Dairy |
| maxPrice | highest price in RM |
| goal | su (low sugar), ca (low carb), eco (Green Score A or A+), lf (lactose free) |
| local, hideOut, hideLowGreen | true or false |
| sort | low, high, name |
| limit, offset | page size 1 to 100 (default 24), and how many to skip |

Example: /api/search?category=Drinks&q=milk&maxPrice=5&sort=low

### GET /api/alternatives?id=10

Returns {"product", "fallback", "alternatives"}. Alternatives are other brands in the same subgroup, cheapest first, including out-of-stock items. Products without a subgroup in the CSV use their category.

fallback is filled only when the product is out of stock. It is the cheapest alternative in stock. If the product is lactose free, the fallback must be too. It is null when nothing qualifies.

### GET /api/compare?ids=1,5

Takes 2 or 3 products from the same category. Returns {"products", "best"}, where best lists the winning ids per field, for example {"price":["1"]}. Unknown values never win.

## Code layout

| File | Job |
|---|---|
| lib/store.js | the only file that knows where products come from |
| lib/db.js | the shared MongoDB connection |
| lib/schema.js | collections, rules and indexes |
| lib/importer.js | checks a CSV and saves it |
| lib/google.js, lib/session.js | Google sign-in and login tokens |
| lib/productShape.js | turns a MongoDB document or CSV row into a Product |
| lib/recommend.js | filter, alternative, fallback and best-value rules |
| lib/catalog.js | checks URL parameters and builds responses |
| lib/http.js | method check, database, login check and errors for every endpoint |
