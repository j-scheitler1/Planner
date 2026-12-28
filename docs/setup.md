# Setting up the year planner

The planner runs entirely on Cloudflare: a Worker serves the site, a Durable Object holds the
data and live connections, and two R2 buckets hold photos and backups.

## Put it online (once)

R2 has to be switched on in the Cloudflare dashboard first, which may ask for a payment card.

```sh
npm install
npx wrangler login
npx wrangler r2 bucket create year-planner-photos
npx wrangler r2 bucket create year-planner-backups
npm run deploy
npm run account -- 1 josh@example.com
npm run account -- 2 amelia@example.com
```

`npm run deploy` prints the site's address. Nobody can sign in until the accounts are set.

## Accounts

There are exactly two account slots: 1 is Josh's and 2 is Amelia's. New tiles are tagged with
whoever is signed in. `npm run account -- <slot> <email>` asks for a
password and replaces whoever had that slot. Use it to change a password too; it signs that
person out everywhere.

## Run it on this computer

```sh
npm run account -- 1 me@example.com --local
npm run build
npm run dev:worker   # in one terminal
npm run dev          # in another, then open http://localhost:5173
```

Local data is separate from the live site and is kept in `.wrangler/`.

## Checks

- `npm run check`: formatting, lint, types and unit tests
- `npm run test:e2e`: the whole app in Chrome, against Cloudflare's local runtime

## Backups

Every day at 09:00 UTC the data is saved to the `year-planner-backups` bucket as
`database/<date>.json`, and the last 30 are kept. Photos are copied there when uploaded.

To go back to one of them, which **replaces everything on the boards**:

```sh
npx wrangler deploy --var RESTORE_FROM:database/2027-03-01.json
```

Then reload the planner on both computers and run `npm run deploy` to clear the setting. Each
backup is restored only once, so leaving the setting on doesn't undo newer changes.
