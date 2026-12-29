# Splitwisely

A React and Supabase shared expense ledger, built with Vite for Netlify.

Open the dashboard for a browser-only demo. Signed-in users have a separate workspace. Create a group, open **Add people**, add each name, then copy the individual invite links to share privately. Each link lets its first signed-in recipient claim that person's balance for seven days from issuance. Membership continues after the link expires. Replace an unused link to revoke it.

Every member can view bills, add expenses and record payments. Authors and group owners can edit or delete entries. Owners can manage members, change group details and delete groups. People with history cannot be removed. Group data refreshes every 15 seconds while the app is visible.

## Accounting

- Choose one currency per group. The dashboard keeps currencies separate. No exchange rates are applied.
- Enter a single payer and select participants. Dutch uses exact amounts. Percentages must total 100. Weighted shares are relative. Equal and proportional splits distribute spare minor units by largest remainder.
- Balances are bilateral within each group. Settlements record payments made outside the app.
- Reports show all-time spending by category. CSV exports have one row per participant, with the total bill repeated and the individual share in its own column.

## Development

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. Without Supabase settings only the local demo works.

For shared mode apply the SQL in `supabase/migrations` in order. The private schema holds groups, member identities and entries. The public invoker RPC calls a restricted private dispatcher that checks authenticated membership and validates amounts. Keep the private schema out of the exposed API schemas. Enable email/password authentication and allow the app origin as a Supabase Auth redirect for confirmation and recovery. Configure email delivery for production.

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` in .env.local or the Netlify build environment. Only use a publishable key. Never use a service role key. Netlify builds with `npm run build` and serves `dist`.

## Verification

- `npm test` runs accounting and database checks in Node and PGlite.
- `npm run e2e` uses installed Chrome with Playwright. It starts an isolated local test server and exercises both mobile and two-browser flows. Auth and HTTP transport are simulated with the real migration running in PGlite. Hosted email, redirects and permissions still need live verification.

## Production

[Splitwisely on Netlify](https://splitwisely-i44t.netlify.app) uses the public browser settings in netlify.toml. The deployment was made with the Netlify MCP upload command. Git pushes alone do not publish a new version.

For a live test use two empty, disposable, confirmed accounts with display name `Split Test`. Run `node tests/live.mjs` with SW_USERS set to a JSON array of two objects containing email and pass. The script creates a real group, copies a private invite to the clipboard, tests sharing across two sessions and deletes the group on success. Remove the accounts afterward.
