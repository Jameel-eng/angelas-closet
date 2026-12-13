# Atelier — your closet, styled

A private wardrobe app with a built-in stylist. Add every piece you own (top, bottom, shoes) and Atelier builds complete outfits that genuinely go together, explains why they work, and never shows the same look twice in a row.

## How the matching works

The stylist runs in two stages:

1. **Hard rules reject combinations a stylist would never wear**: clashing dress codes (a hoodie with dress shoes), mixed seasons (shorts with boots, sandals with a sweater), more than one bold pattern, clashing colors (red with pink), more than two accent colors, identical denim top and bottom, socks with sandals, white socks with dress shoes, and more.
2. **Every outfit that passes is scored** on color theory (one-accent rule, analogous and complementary colors, light/dark contrast), classic pairings (navy × camel, olive × khaki and others), layering depth, shoe pairing and accessories. The reasons are shown with every look.

Looks are picked at random from the top results, and recently shown looks are skipped, so each tap gives something new. **Style this piece** builds outfits around one item. The occasion and weather filters narrow the results.

## Accounts

- Nobody can sign up. Only an admin can create accounts, in **Admin → Create an account**.
- Each member sees only their own closet. Admins can open any closet, edit it, style it, reset passwords, promote or demote members, and delete accounts.

## Connect the cloud (so accounts work on every phone)

Out of the box the app runs in **local mode**: data stays in the browser where it was entered. To share accounts across devices, connect a free Supabase database. It takes about 5 minutes:

1. Create a free project at <https://supabase.com>.
2. Open **SQL Editor**, paste all of [`supabase/setup.sql`](supabase/setup.sql) and click **Run**. This creates the tables, the security rules and the admin account.
3. Open **Project Settings → API** and copy the **Project URL** and the **anon / publishable key**.
4. Put both values in [`js/config.js`](js/config.js) and push the change. GitHub Pages updates on its own.

All tables are locked. The browser can only call the `app_*` functions, which check the session and enforce closet privacy and admin rights on the server. Passwords are stored only as bcrypt hashes.

## Run locally

```bash
python3 -m http.server 5178
```

Then open <http://localhost:5178>.
