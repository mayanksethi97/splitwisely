# Splitwisely

A React and Supabase shared expense ledger, built with Vite for Netlify.

Sign in and open a group you own. Choose **Invite by email** and enter the address and an optional name. For an existing guest, use the envelope beside their name. Invitees can sign in with the matching verified address and select **Join group** on Overview or Groups without opening the email. Select **Send invitation** to queue an email with Gmail SMTP when configured. Manual links and email drafts remain available. The copy button also works for sharing links manually. Links created without an address allow the first signed-in recipient to claim that spot. Invitations expire after seven days or on first use.

Google sign-in appears when the Supabase Auth settings endpoint reports Google enabled. Configure a Google web OAuth client with the Supabase callback URL, enable the provider in Supabase and add the Netlify origin to the allowed redirect URLs. Keep client secrets in Supabase.

Every member can view bills, add expenses and record payments. Authors and group owners can edit or delete entries. Owners can manage members, change group details and delete groups. People with history cannot be removed. Group data refreshes every 15 seconds while the app is visible.

## Accounting

- Choose one currency per group. The dashboard keeps currencies separate. No exchange rates are applied.
- Enter a single payer and select participants. Dutch uses exact amounts. Percentages must total 100. Weighted shares are relative. Equal and proportional splits distribute spare minor units by largest remainder.
- Balances are bilateral by default. The Final status table shows every remaining payment in the group. Select Compare plans to preview both options, or use the Simplify debts switch to change the active plan. The owner can enable or disable it for the entire group. Simplification matches net debtors and creditors within connected sets, prioritizing exact amounts. It preserves individual net balances and never adds payments, but does not guarantee the absolute minimum count. Original entries remain unchanged. Settlements record payments made outside the app.
- Reports show all-time spending by category. CSV exports have one row per participant, with the total bill repeated and the individual share in its own column.

## Development

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. Use a local .env.local with Supabase settings for development.

For shared mode apply the SQL in `supabase/migrations` in order. The private schema holds groups, member identities and entries. The public invoker RPC calls a restricted private dispatcher that checks authenticated membership and validates amounts. Keep the private schema out of the exposed API schemas. Enable email/password authentication and allow the app origin as a Supabase Auth redirect for confirmation and recovery. Configure email delivery for production.

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` in .env.local or the Netlify build environment. Only use a publishable key. Never use a service role key. Netlify builds with `npm run build` and serves `dist`.

## Verification

- `npm test` runs accounting and database checks in Node and PGlite.
- `npm run e2e` uses installed Chrome with Playwright. It starts an isolated local test server and exercises both mobile and two-browser flows. Auth and HTTP transport are simulated with the real migration running in PGlite. Hosted email, redirects and permissions still need live verification.

## Production

[Splitwisely on Netlify](https://splitwisely-i44t.netlify.app) uses the public browser settings in netlify.toml. The deployment was made with the Netlify MCP upload command. Git pushes alone do not publish a new version.

For a live test use two empty, disposable, confirmed accounts with display name `Split Test`. Run `node tests/live.mjs` with SW_USERS set to a JSON array of two objects containing email and pass. The script creates a real group, copies a private invite to the clipboard, tests sharing across two sessions and deletes the group on success. Remove the accounts afterward.

## Gmail SMTP invitations

Enable 2-Step Verification for the dedicated Gmail account. Generate an app password and set GMAIL_USER and GMAIL_APP_PASSWORD in Netlify with Functions scope. Mark the password as secret and redeploy. Group invitations use Nodemailer over TLS on port 465. Supabase handles account confirmation and recovery separately.

The live test uses manual sharing by default. Set SW_SEND=yes only for an authorized test recipient. This sends one email to the second test account.

GET /.netlify/functions/invite reports whether both variables are present. POST uses the signed-in user's Supabase token. Only verified owners can prepare a message. Limits are 20 per hour per owner, four per hour per destination and one per minute per guest. Replacement invalidates the old link even if delivery fails. Gmail SMTP acceptance means queued, not delivered. Check the sending mailbox for bounces.
