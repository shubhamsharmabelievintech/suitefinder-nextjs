# WordPress MySQL -> MongoDB (local)

```bash
npm run migrate
```
Needs local MySQL and MongoDB running. Reads MySQL in a read-only transaction; writes only to a local MongoDB.

- Run again any time to bring MongoDB up to date (replace by WordPress ID, remove records deleted in WordPress).
- First run (2026-11-25): 288,921 documents, all collection counts equal to MySQL.
- When the new application starts **writing** a collection, add its name to `owned.json`
  (for example `["savedLocations"]`). The migration then never touches it. Otherwise new data would be overwritten.
- Before that happens, decide how new IDs are generated (existing `_id` values are WordPress numeric IDs).

## Shape
| Collection | Source |
|---|---|
| `locations`, `brands`, `geoPages`, `plans`, `articles`, `pages`, `media`, `menuItems`, `otherContent` | posts, with `meta` and `terms` embedded |
| `terms` | all taxonomies, with `meta` (`_id` = term_taxonomy_id, use `termId` for lookups) |
| `users` | users + user meta + user taxonomies |
| `userCredentials` | password hash only (WordPress format). Never send to a browser |
| `settings` | ACF option pages and basic site options |
| others (`messages`, `payment`, `tourRequests`, ...) | application tables; table name in camelCase, original column names |

- Meta values are copied as WordPress stores them (mostly strings). Repeated keys become arrays. Dots in keys become `_`.
- Date columns of application tables keep the stored clock time, labelled UTC. Check the time zone before showing them.
- Not copied: reversible password meta, post password meta, sessions, Google Site Kit tokens, Pusher keys, revisions,
  e-mail log, security / SEO / cache plugin tables. The run prints the full list.
- Yoast SEO data in post meta is copied; the Yoast index tables are not.
- Uploaded files (`wp-content/uploads`) are not part of the database and still need to be moved.

## Reading in the app
With `DATA_SOURCE=mongodb` the homepage and listing page read these collections (`backend/src/services/`).
Changes made in WordPress appear there only after `npm run migrate` (pages are cached for a few minutes).
`DATA_SOURCE=wordpress` switches back.

## Login
With `AUTH_SOURCE=mongodb` logins are checked against `users` + `userCredentials`. `appSessions` is created by the
app and is not touched by the migration. WordPress still owns passwords: after a new signup or password change in
WordPress, run `npm run migrate`.

The single location page (`/locations/<slug>`) always reads MongoDB. Its stylesheets in `public/theme/location/` are
generated from the WordPress theme: `node scripts/build-theme-css.mjs` (needs local WordPress running).

`/<page>` and `/<article>` read `pages` and `articles`. The contact and support forms write `contactMessages`
(owned by the app, not touched by the migration). No e-mail is sent for them yet.

Users created or passwords changed in the new application are marked `appOwned` (new user IDs start at 1,000,000,000)
and are not overwritten by the migration. `otpCodes`, `passwordResets`, `mailOutbox` and `counters` belong to the app.
