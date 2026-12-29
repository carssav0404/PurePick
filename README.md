# Integrated preview

Use Node 24. Run npm run demo and open http://127.0.0.1:3400/#finder for 300 synthetic SQLite products, a simulated profile and a browser-local basket. No connection or credentials required. Python is only needed to regenerate the fixtures with python database/seed.py.

For Supabase, follow BACKEND.md and run npm start on port 3000. Run npm ci and npm test for the automated suite. The original team notes follow.

# PurePick

*Halal. Healthy. Affordable.* (WIX2002 project)

PurePick is a responsive web app that helps shoppers find and compare budget-friendly, halal and more sustainable grocery alternatives available at AEON.

**Problem:** balancing health, halal standards and budget causes decision fatigue; shoppers lack clear side-by-side information; and recommended products are often unavailable or too expensive in store.

**Features**
- Alternative Finder with search and filters (category, goal, budget slider, halal)
- Side-by-side comparison of up to 3 products
- Grocery basket with estimated total and saved list
- Stock status with alternative suggestions
- Three categories: Food, Drinks, Household
- Lactose labels and a "Lactose free" filter for dairy
- Brand information and local brand labels
- Nutrition and ingredient details per product
- Google login and account settings (hide out-of-stock or Eco C items)

**SDGs:** 12 (Responsible Consumption and Production), 8 (Decent Work and Economic Growth), 9 (Industry, Innovation and Infrastructure), 17 (Partnerships for the Goals).

**Tech stack:** HTML, CSS and JavaScript; Node.js API on Vercel; PostgreSQL and Google login via Supabase.

**Status:** prototype with sample data. The project target is 250+ products. No in-app checkout, and no independent lab testing.

---

## Setup guide from zero

The website and API are already built. **No coding needed.** Follow steps 1 to 7 in order.

You need accounts for: GitHub, Supabase (database), Vercel (hosting) and Google (login).

| File / folder | Purpose | Edit it? |
|---|---|---|
| `public/index.html` | the website | no |
| `public/images/` | product photos | add photos here |
| `api/` | API | no |
| `supabase.sql` | creates the tables | no, just copy and paste |
| `products-contoh.csv` | 8 sample products for testing | optional |
| `products-template.csv` | empty template | enter real data here |

**API endpoints** (already written, in `api/`)

| Endpoint | What it does |
|---|---|
| `/api/products` | reads products from the database |
| `/api/login` | starts Google login |
| `/api/auth` | returns the logged-in user's name |
| `/api/basket` | saves and loads the user's basket |

## 1. Upload to GitHub
1. Extract `purepick.zip`.
2. github.com > **+** > **New repository** > name it `purepick` > **Create repository**.
3. Click **uploading an existing file**.
4. Open the `purepick` folder, select EVERYTHING inside, drag it into GitHub > **Commit changes**.

It is correct if `public` and `api` appear on the repo front page (not inside a `purepick` folder).

## 2. Create the database (Supabase)
1. supabase.com > **New project** > set and save a database password > wait until ready.
2. **SQL Editor** > open `supabase.sql` in Notepad > copy all > paste > **Run**. You should see "Success".
3. **Project Settings** > **API Keys** / **Data API**: copy the **Project URL** (`https://xxxx.supabase.co`) and the **Publishable key**.

Never use the Secret key.

## 3. Go online and connect the API (Vercel)
1. vercel.com > **Continue with GitHub**.
2. **Add New** > **Project** > **Import** the `purepick` repo.
3. Open **Environment Variables** and add:

| Name | Value |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_KEY` | Publishable key |

4. **Deploy**, then copy your web address, e.g. `https://purepick-xxx.vercel.app`.

It is connected if `your-address/api/products` shows `[]`.

## 4. Google login
1. console.cloud.google.com > create a project > **Google Auth Platform** > enter the app name and email.
2. In Supabase: **Authentication** > **Sign In / Providers** > **Google** > copy the **Callback URL**.
3. In Google: **Clients** > **Create client** > **Web application** > paste the Callback URL into **Authorized redirect URIs** > **Create**.
4. Copy the **Client ID** and **Client Secret** into the Supabase Google page > enable > **Save**. Never put the secret on GitHub.
5. Supabase > **Authentication** > **URL Configuration**: set **Site URL** and **Redirect URLs** to your Vercel address.
6. Google Auth Platform > **Audience** > **Publish app** (or add testers under Test users).

## 5. Fill the database
**Test first:** Supabase > **Table Editor** > `products` > **Insert** > **Import data from CSV** > choose `products-contoh.csv`. Refresh the website.
The sample data has no halal certificate numbers, so Halal labels disappear and "Halal only" shows nothing. This is expected.
The sample data is not verified: **delete it** before adding real data.

**Real data:** open `products-template.csv` in Google Sheets, one product per row, **File > Download > CSV**, then import the same way. Do not change the header row. Project target: 250+ products.

**Only add products that are local (Malaysian) and halal certified.** Fill `halal` and `origin` for every food product.

Required: b, n, c, s, p. Leave a cell empty if you have no source for it.
The Halal label only appears if `halal` contains a certificate number.

| Column | What to enter | Source |
|---|---|---|
| b, n | brand, product name | packaging |
| c | Dairy or Beverages (shown under Drinks); Snacks or Cereal (Food); Household (cleaning, softener) | - |
| s | size, e.g. 1L, 200g | packaging |
| p | price in RM, number only, e.g. 8.50 | AEON |
| st | in / low / out | AEON |
| aisle | branch and aisle | AEON |
| e | backup emoji | any |
| img | leave empty unless the photo has a different name | - |
| ing | ingredients | packaging |
| kcal, su, ca, pro, fat | energy, sugar, carbs, protein, fat per 100 g/ml | nutrition label |
| na | sodium per 100 g/ml (mg) | nutrition label |
| halal | JAKIM certificate number | Halal Malaysia directory |
| eco | A / B / C (agree on the criteria first) | team |
| company, origin | company, brand's country (local = Malaysia) | official website |
| made | country of manufacture | packaging |
| umkm | true if it is a local SME, otherwise false | business profile |
| lactose | dairy only: true = contains lactose, false = lactose free, empty = unknown | packaging |
| source | proof link and date checked | - |

Example row:

| b | n | c | s | p | st | origin |
|---|---|---|---|---|---|---|
| Spritzer | Natural Mineral Water | Beverages | 1.5L | 2.20 | in | Malaysia |

If you ran an older `supabase.sql` before, run the new one again; it is safe and adds any missing columns.

## 6. Add photos
1. Take your own photos: JPG, square, about 600x600 px, plain background.
2. File name = brand + product name, lowercase, spaces become `-`, no apostrophes, ends in `.jpg`.
3. GitHub > `public` > `images` > **Add file** > **Upload files** > **Commit changes**.
4. Wait 1-2 minutes (Vercel updates by itself), then refresh.

No photo = emoji. If a photo has a different name, write it in the `img` column, e.g. `images/milk.png`.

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
| "Database error" | was `supabase.sql` run? Are the URL and key correct? |
| Website still shows sample data | the `products` table is empty |
| Google login error | Callback URL, Site URL, Redirect URLs |
| Photo missing | file name must match exactly, including `.jpg` |
| New data not showing | wait a few minutes, refresh twice |
| Database stops responding after long inactivity | open Supabase and **Restore** the project (free plan can pause) |

## Asking an AI for help
Send this README plus your error screenshot, or your data and photos, then write:
> Help me follow this README. Format the data to match products-template.csv. Do not invent data, and do not change the website's look or colours. Do not ask for or show secret keys.
