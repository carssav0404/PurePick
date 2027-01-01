# Integrated preview

Use Node 24. Run npm run demo and open http://127.0.0.1:3400/#finder for 300 synthetic SQLite products, a simulated profile and a browser-local basket. No connection or credentials required. Python is only needed to regenerate the fixtures with python database/seed.py.

For the real database (MongoDB Atlas), follow the setup guide below and run npm start on port 3000. BACKEND.md documents the API and the collections. Run npm ci and npm test for the automated suite. The original team notes follow.

# PurePick

*Healthy. Affordable.* (WIX2002 project)

PurePick is a responsive web app that helps shoppers find and compare budget-friendly and more sustainable grocery alternatives available at AEON.

**Problem:** balancing health and budget causes decision fatigue; shoppers lack clear side-by-side information; and recommended products are often unavailable or too expensive in store.

**Features**
- Alternative Finder with search and filters (category, goal, budget slider)
- Side-by-side comparison of up to 3 products
- Grocery basket with estimated total and saved list
- Stock status with alternative suggestions
- Three categories: Food, Drinks, Household
- Lactose labels and a "Lactose free" filter for dairy
- Brand information and local brand labels
- Nutrition and ingredient details per product
- Google login and account settings (hide out-of-stock or low Green Score items)

**SDGs:** 12 (Responsible Consumption and Production), 8 (Decent Work and Economic Growth), 9 (Industry, Innovation and Infrastructure), 17 (Partnerships for the Goals).

**Tech stack:** HTML, CSS and JavaScript; Node.js API on Vercel; MongoDB Atlas; Google login.

**Status:** prototype with sample data. The project target is 250+ products. No in-app checkout, and no independent lab testing.

---

## Setup guide from zero

The website and API are already built. Follow steps 1 to 7 in order.

You need accounts for: GitHub, MongoDB Atlas (database), Vercel (hosting) and Google (login).

| File / folder | Purpose | Edit it? |
|---|---|---|
| `public/index.html` | the website | no |
| `public/images/` | product photos | add photos here |
| `api/` | API | no |
| `lib/schema.js` | the database collections and their rules | only to change the schema |
| `products-contoh.csv` | 8 sample products for testing | optional |
| `products-template.csv` | empty template | enter real data here |

**API endpoints** (already written, in `api/`)

| Endpoint | What it does |
|---|---|
| `/api/products` | reads products from the database |
| `/api/search` | searches, filters, sorts and pages products |
| `/api/alternatives` | other brands, plus a swap when a product is out of stock |
| `/api/compare` | compares 2 or 3 products and marks the best values |
| `/api/login`, `/api/callback` | Google login |
| `/api/auth` | returns the logged-in user's name |
| `/api/basket` | saves and loads the user's basket |

## 1. Upload to GitHub
1. Extract `purepick.zip`.
2. github.com > **+** > **New repository** > name it `purepick` > **Create repository**.
3. Click **uploading an existing file**.
4. Open the `purepick` folder, select EVERYTHING inside, drag it into GitHub > **Commit changes**.

It is correct if `public` and `api` appear on the repo front page (not inside a `purepick` folder).

## 2. Create the database (MongoDB Atlas)
1. cloud.mongodb.com > create a project > **Create cluster** > the free tier > a region near Malaysia, such as Singapore.
2. **Database Access** > add a user with a long generated password. Give it two specific privileges on the database `purepick`: `readWrite` and `dbAdmin` (needed to set the schema rules).
3. **Network Access** > add your own IP address. Vercel has no fixed address on the free plan, so the live site also needs `0.0.0.0/0`. That makes the password the only lock: keep it long and never share it.
4. **Connect** > **Drivers** > copy the connection string.
5. On your computer, copy `.env.example` to `.env.local` and fill in `MONGODB_URI` and `SESSION_SECRET`. If the password has symbols such as `@` or `/`, they must be URL-encoded.
6. Run `npm ci`, then `npm run db:setup`. You should see "Ready: purepick has products, users, baskets".

Never commit `.env.local` or paste the connection string into a chat.

## 3. Go online and connect the API (Vercel)
1. vercel.com > **Continue with GitHub**.
2. **Add New** > **Project** > **Import** the `purepick` repo.
3. Open **Environment Variables** and add:

| Name | Value |
|---|---|
| `MONGODB_URI` | the Atlas connection string |
| `MONGODB_DB` | `purepick` |
| `SESSION_SECRET` | random text, 32+ characters |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | from step 4 |
| `APP_URL` | your web address, e.g. `https://purepick-xxx.vercel.app` |

4. **Deploy**, then copy your web address, e.g. `https://purepick-xxx.vercel.app`.

It is connected if `your-address/api/products` shows `[]`.

## 4. Google login
1. console.cloud.google.com > create a project > **Google Auth Platform** > enter the app name and email.
2. **Clients** > **Create client** > **Web application**. Under **Authorized redirect URIs** add both:
   - `https://your-address.vercel.app/api/callback`
   - `http://127.0.0.1:3000/api/callback` (for testing on your computer)
3. Put the **Client ID** and **Client Secret** in Vercel (step 3) and in `.env.local`. Never put the secret on GitHub.
4. **Redeploy** on Vercel so it reads the new values.
5. **Audience** > **Publish app** (or add testers under Test users).

## 5. Fill the database
**Test first:** run `npm run db:import -- products-contoh.csv`, then refresh the website.
The sample data is not verified. Add `--prune` to the first real import to delete it.

**Real data:** open `products-template.csv` in Google Sheets, one product per row, **File > Download > CSV**. Then:

    npm run db:import -- products.csv --dry-run
    npm run db:import -- products.csv

The first command only checks the file and lists every mistake with its line number. The second saves it. Importing again updates products with the same brand, name and size. `--prune` also deletes every product that is **not** in the file, so use it only with the complete list.
 Do not change the header row. Project target: 250+ products.

Fill `origin` for every food product.

Required: brand, name, category, size, price. Leave a cell empty if you do not have a real value for it. Every food and drink product needs its nutrition values; household items do not.

| Column | What to enter | Source |
|---|---|---|
| brand, name | brand, product name | packaging |
| category | Dairy or Beverages (shown under Drinks); Snacks or Cereal (Food); Household (cleaning, softener) | - |
| subgroup | kind of product, e.g. Fresh Milk. Alternatives come from the same subgroup, so fill it for all products in a category or for none. Empty = the category | team |
| size | size, e.g. 1L, 200g | packaging |
| price | price in RM, number only, e.g. 8.50 | AEON |
| stock | in / low / out | AEON |
| aisle | branch and aisle | AEON |
| image | leave empty unless the photo has a different name | - |
| ingredients | ingredients | packaging |
| calories, sugar, carbs, protein, fat | kcal, sugar, carbs, protein, fat per 100 g/ml | nutrition label |
| sodium | sodium per 100 g/ml (mg) | nutrition label |
| greenScore | A+ (best), A, B, C, D, E or F. Environmental grade of the product. Empty = not rated | Open Food Facts |
| brandScore | sustainability score or certificate of the company behind the brand, with its source. Used for household items, because Green Score covers food only | WWF Palm Oil Buyers Scorecard, NRDC, maker's website |
| company, origin | company, brand's country (local = Malaysia) | official website |
| made | country of manufacture | packaging |
| umkm | true if it is a local SME, otherwise false | business profile |
| lactose | dairy only: true = contains lactose, false = lactose free, empty = unknown | packaging |

Example row:

| brand | name | category | size | price | stock | origin |
|---|---|---|---|---|---|---|
| Spritzer | Natural Mineral Water | Beverages | 1.5L | 2.20 | in | Malaysia |

### Where products-aeon.csv comes from
- Names, sizes, prices and stock: myAEON2go, Taman Maluri, 1 January 2027.
- Nutrition and ingredients: [Open Food Facts](https://world.openfoodfacts.org) (Open Database License, credit required) by barcode, and AEON product pages. Empty = no reliable source found, so copy it from the pack.
- `origin` and `company` come from general brand knowledge. Check them before the final report.

## 6. Add photos
1. Take your own photos: JPG, square, about 600x600 px, plain background.
2. File name = brand + product name, lowercase, spaces become `-`, no apostrophes, ends in `.jpg`.
3. GitHub > `public` > `images` > **Add file** > **Upload files** > **Commit changes**.
4. Wait 1-2 minutes (Vercel updates by itself), then refresh.

No photo = a simple line icon. If a photo has a different name, write it in the `image` column, e.g. `images/milk.png`.

| Sample product | File name |
|---|---|
| Farm Fresh Fresh Milk | `farm-fresh-fresh-milk.jpg` |
| Farm Fresh Low Fat Milk | `farm-fresh-low-fat-milk.jpg` |
| Farm Fresh Soy Milk | `farm-fresh-soy-milk.jpg` |
| Spritzer Natural Mineral Water | `spritzer-natural-mineral-water.jpg` |
| Spritzer Sparkling Mineral Water | `spritzer-sparkling-mineral-water.jpg` |
| Mamee Monster Noodle Snack | `mamee-monster-noodle-snack.jpg` |
| Julie’s Peanut Butter Sandwich | `julies-peanut-butter-sandwich.jpg` |
| Hup Seng Cream Crackers | `hup-seng-cream-crackers.jpg` |

## 7. Final check
- [ ] Website opens at the Vercel address
- [ ] Products from the database appear
- [ ] Photos appear
- [ ] Continue with Google works
- [ ] Save list, log out, log in again: the basket returns

## Troubleshooting
| Problem | Check |
|---|---|
| `api/products` says "Database not connected" | both Environment Variables, then **Redeploy** |
| "Service unavailable" | Atlas > Network Access, the database user and password, then the Vercel logs |
| "Login is not set up" | both Google values are set and `SESSION_SECRET` has 32+ characters |
| Website still shows sample data | the `products` table is empty |
| Google login error | the redirect URI in Google must be exactly `APP_URL` + `/api/callback` |
| Photo missing | file name must match exactly, including `.jpg` |
| New data not showing | wait a few minutes, refresh twice |
| Database stops responding after long inactivity | open Atlas and **Resume** the cluster (the free plan can pause) |

## Asking an AI for help
Send this README plus your error screenshot, or your data and photos, then write:
> Help me follow this README. Format the data to match products-template.csv. Do not invent data, and do not change the website's look or colours. Do not ask for or show secret keys.
