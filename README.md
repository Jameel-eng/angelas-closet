# Angela's Closet

A private wardrobe app with a built-in stylist. Add every piece you own (top, bottom, shoes) and Angela's Closet builds complete outfits that genuinely go together, explains why they work, and never shows the same look twice in a row.

## How the matching works

The stylist runs in two stages:

1. **Hard rules reject combinations a stylist would never wear**: clashing dress codes (a hoodie with dress shoes), mixed seasons (shorts with boots, sandals with a sweater), more than one bold pattern, clashing colors (red with pink), more than two accent colors, identical denim top and bottom, socks with sandals, white socks with dress shoes, and more.
2. **Every outfit that passes is scored** on color theory (one-accent rule, analogous and complementary colors, light/dark contrast), classic pairings (navy × camel, olive × khaki and others), layering depth, shoe pairing and accessories. The reasons are shown with every look.

Looks are picked at random from the top results, and recently shown looks are skipped, so each tap gives something new. **Style this piece** builds outfits around one item. The occasion and weather filters narrow the results.

## Accounts

- Nobody can sign up. Only an admin can create accounts, in **Admin → Create an account**.
- Each member sees only their own closet.
- **Face ID unlock.** A new member's account stays *waiting for Face ID* until their first sign-in: they enter the username and password once, then must set up Face ID (Touch ID on Mac, face or fingerprint unlock on Android, Windows Hello on PCs). After that the app opens on an iPhone-style lock screen and unlocks with their face, with nothing to type. It locks again when reopened or after 5 minutes in the background. This uses passkeys (WebAuthn): the face never leaves the phone, and every unlock is checked by the `passkey` Edge Function. Admins can reset a member's Face ID; admins themselves can turn it on optionally.
- The **Admin** control room has four tabs:
  - **Members:** create accounts (with a password generator and copyable login details), search, see who is online, last sign-in and how many devices are signed in. For each member: open closet, rename, new password, make admin or member, suspend or restore access, sign out everywhere, clear saved looks, empty closet, delete account.
  - **Activity:** a log of sign-ins (including wrong passwords and blocked attempts), account changes, closet changes and setting changes, with filters.
  - **Settings:** an announcement banner shown to every member, a maintenance lock that closes the app to everyone except admins, and stylist strictness (Relaxed 60%, Balanced 68%, Strict 78% minimum match).
  - **Backup:** download everything (accounts, pieces with photos, looks, settings) as one file. Passwords are never included.
- Admins can also copy or move any piece into another member's closet from the piece's detail view.

## Cloud database

The live app is connected to a Supabase database, so accounts, closets and photos are saved online and work on every device. To connect a different database:

1. Create a free project at <https://supabase.com>.
2. Open **SQL Editor**, paste all of [`supabase/setup.sql`](supabase/setup.sql) and click **Run**, then do the same with [`supabase/002_admin.sql`](supabase/002_admin.sql) and [`supabase/003_faceid.sql`](supabase/003_faceid.sql). Then create an Edge Function named `passkey` from [`supabase/functions/passkey/index.ts`](supabase/functions/passkey/index.ts) and add your site address to `ORIGINS` in it. This creates the tables, the security rules, the admin tools and the admin account.
3. Open **Project Settings → API** and copy the **Project URL** and the **anon / publishable key**.
4. Put both values in [`js/config.js`](js/config.js) and push the change. GitHub Pages updates on its own.

All tables are locked. The browser can only call the `app_*` functions, which check the session and enforce closet privacy and admin rights on the server. Passwords are stored only as bcrypt hashes.

## Run locally

```bash
python3 -m http.server 5178
```

Then open <http://localhost:5178>.
