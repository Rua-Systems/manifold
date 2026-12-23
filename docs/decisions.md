# Decisions

The choices made while building Manifold that someone could reasonably have made differently, with the reason for each. The first build followed a written specification in eleven phases; the sections below follow those phases, and later changes follow them.

## Phase 1: Foundation

- **Protected routes are guarded in `hooks.server.ts`.** SvelteKit runs form actions before any layout `load`, so a layout guard alone would leave the actions of `(app)` pages open. `guardRequest` redirects page requests to sign in and answers everything else with `401`. The `(app)` layout load still asserts the session.
- **`/services` exists from Phase 1 as an empty page.** It is the post sign in target from Phase 1 on; Phase 3 replaces it with the services module.
- **Old `/dashboard` links answer `308` to `/services`.** Bookmarks keep working, including through sign in.
- **Better Auth tables use `timestamptz`.** Better Auth reads and writes JavaScript dates, so the column type is invisible to it, and every other table uses `timestamptz`.
- **The bootstrapped owner gets a random UUID as its id.** Better Auth ids are free text; a UUID is as good as Better Auth's own generator and needs no Better Auth instance, so the CLI can share the code.
- **Owner bootstrap holds an advisory transaction lock** and counts users inside it, so two app instances starting together cannot both create an owner.
- **Changing the email address takes effect at once, without a confirmation mail.** It must work without SMTP, and there is only one account. The address stays marked verified, because Better Auth's email code plugin removes the password of accounts whose address is unverified.
- **Sign in decides between username and email by the `@` sign.** Usernames cannot contain `@`, so the single identifier field is never ambiguous. Usernames match case insensitively; Better Auth stores them in lower case.
- **`Permissions-Policy` allows geolocation for the app itself and turns off camera, microphone, payment and USB.** Features the browser does not know are left out, because they only produce console warnings.
- **CSP `img-src` allows any `https:` source.** The map tile host is configured at runtime through `MAP_TILE_URL`, and the CSP is fixed at build time, so it cannot name the host. Scripts, styles, fonts and connections stay limited to the app itself.
- **`MAP_DEFAULT_CENTER` defaults to `0,20` with zoom `2`**, a neutral world view.
- **The desktop sidebar starts expanded.** It shows the organization name and the credit, which the icon rail cannot.
- **The account menu button shows a person icon**, because on phones the drawer button next to it already uses the three line menu icon.
- **The CLI is bundled with a second Vite config** (`vite.cli.config.ts`) into `build-cli/cli.js`. It reads the environment with the same Zod schema as the app; `npm run cli` loads the root `.env` for development.
- **`drizzle.config.ts` stays for `npm run db:studio` only.** It has no output folder; migrations are hand written.
- **Tests build their database URL from `POSTGRES_USER` and `POSTGRES_PASSWORD`** and always target `manifold_test` on `127.0.0.1:5432`, never `DATABASE_URL`, so no test can reach the development database or a remote one.
- **End to end tests run the production build (`node build`)**, not `vite preview`, so they cover adapter-node. Each test sends its own random `X-Forwarded-For` address (`ADDRESS_HEADER` and `XFF_DEPTH` are set for the test server), which keeps the sign in rate limiter from carrying over between tests. The tests run one at a time because they share one database and one owner.
- **Integration tests that create tables work in a schema of their own** (`test_<random>`, with `public` still on the search path for the extensions), so they never disturb the seeded schema other tests read.
- **Migration checksums ignore line endings, and the repository forces LF** (`.gitattributes`). A Windows checkout with CRLF and the Linux image would otherwise disagree about files that did not change, and the app would refuse to start.

## Phase 2: Email templates

- **A browser counts as new when its user agent hash is not in `known_user_agent`.** Sessions disappear on sign out and audit events expire, so neither can tell whether a browser was seen before. The table keeps only a SHA-256 hash of the user agent, per user.
- **Codes and notices are sent without awaiting the SMTP server.** Better Auth advises this for codes, so response timing reveals nothing; notices must never delay or fail a sign in or a password change. Failures are logged without the mail content.
- **Code mails end with the ignore notice, notices with the reason they were sent.** "If you did not ask for this code" does not fit a notice about a password change.
- **Mail times are shown in UTC with the zone name.** The server does not know the owner's time zone, and an unmarked local time would mislead.
- **The development preview is a `+server.ts` route** that returns one HTML page per template with both locales, each as an `srcdoc` iframe next to its text part. It answers `404` outside development.

## Phase 3: Module system, file storage and Services

- **A module manifest has two halves.** `manifest.ts` holds what the browser may see (id, label, icon, sidebar position and kind, API scopes); `manifest.server.ts` holds what only the server may run (sidebar contents, file references, housekeeping, and later the API handlers, MCP tools and search). One file with both would pull database code into the client bundle, which SvelteKit refuses. `registry.ts` and `registry.server.ts` list the two halves, and a unit test fails when their module ids differ.
- **Module server code uses the `.server.ts` suffix** (`services.server.ts`, `schema.server.ts`), so SvelteKit keeps it out of the browser even though it lives outside `src/lib/server/`.
- **Module tables are mirrored inside their module** (`schema.server.ts`) and are not part of the core Drizzle schema object; module code imports its own tables.
- **Sidebar preferences live in a cookie, not in `localStorage`.** The server can then render the sidebar collapsed or expanded, with the right groups open, without a flash after hydration. The cookie lists closed groups, so a new module's group starts open.
- **On the icon rail, the first click on a group opens the sidebar and the group without navigating.** Once the sidebar is open, the group label navigates to the module page and opens the group.
- **Request bodies are limited in `hooks.server.ts` by their `Content-Length`**: multipart uploads may be `UPLOAD_MAX_BYTES` plus 256 KB for the other fields, every other body 5 MB, and a chunked body without a length gets `411`. adapter-node's own 512 KB limit is lifted with `BODY_SIZE_LIMIT=Infinity`, because one global limit cannot serve both.
- **The `file` table also has `updated_at`,** following the general table convention, although files are never edited.
- **`/files/[id]` sits outside the protected route group,** so a request without a session gets `401` rather than a redirect to the sign in page.
- **Unreferenced files are deleted in one statement** that checks every registered reference with `NOT EXISTS`, so a reference written meanwhile keeps its file. The bytes are removed after the rows.
- **Services are cards at every width.** Drag and drop uses the browser's native drag events and is a mouse gesture; touch and keyboard users reorder with the move buttons, and phones hide the drag grip.
- **Dialogs use the native `<dialog>` element** with `showModal()`, which brings focus trapping, Escape to close and an inert page behind it.
- **End to end tests that post to a form action without JavaScript send `Accept: text/html`.** With `*/*`, SvelteKit answers as it does to its own fetch requests: status 200 with the failure inside the JSON body.

## Phase 4: Notes

- **Edra is used through its headless variant, copied rather than installed.** Edra 3.1.3's headless files need neither Tailwind nor shadcn, only small edits (a class name helper and a theme watcher). `src/lib/components/edra/tiptap/` holds Edra's Svelte 5 bindings for TipTap unchanged apart from formatting and an `untrack` that silences a Svelte warning; `headless/` holds the parts of its UI that notes use (toolbar, link and table bubble menus, code block view), rewritten against the project's SCSS and messages. Edra's CLI was not run, because it installs unpinned packages with `--legacy-peer-deps`; the TipTap packages are listed in `package.json` like every other dependency and locked by `package-lock.json`. Its AI, Mermaid, math, iframe, audio, video, callout, colour, font size, alignment, export, slash command and drag handle features are left out, as the spec's content list does not include them.
- **One extension list, `src/lib/modules/notes/extensions.ts`,** serves the editor, the server validation and the Markdown conversion. The browser adds Edra's code block view with `extend()`, which leaves the schema unchanged, and a placeholder, which is not part of the schema.
- **Server validation builds the document with ProseMirror's `Node.fromJSON` and `check()`** against the shared schema and stores the result's JSON, so unknown node, mark or attribute data never reaches the database. Images must point to `/files/<uuid>` on this instance, which keeps outside trackers out of notes and lets file clean up see every image. Uploads refuse SVG, as note images are raster only.
- **Revisions: the owner's edits within five minutes of the current revision's creation update that revision** rather than adding one, so every editing session leaves its final state in the history without one row per autosave. A different actor, an older revision, and every API, MCP or restore write add a new revision. A revision records the version it reached. Actors of type `cli` are recorded as `system`, the column's third value.
- **`note_file` lists the files the current content or any revision of the note shows.** Restoring an old revision then brings its images back. A file leaves the list only when no version shows it any more, and the housekeeping job removes it a day later if nothing else refers to it.
- **`/notes/new` shares the `/notes/[id]` route** through the `noteId` parameter matcher. The first save creates the note, so opening "New note" and leaving creates nothing. The page then moves to `/notes/<id>` with `goto(..., { replaceState: true })` while the editor stays mounted: the page component keys the editor on a draft key it keeps itself, because `invalidate()` resets `page.state`.
- **Autosave posts to the page's form actions with `fetch` and `deserialize`** (`?/create`, `?/save`, `?/upload`), one request at a time. Pending changes are also saved on blur, before a navigation and when the tab is hidden. Editing needs JavaScript, since TipTap has no form fallback; the notes list, its filter and the trash work without it.
- **The save state labels share one grid cell,** so the widest label sets the width and switching between them moves nothing. **The conflict notice is fixed to the bottom of the viewport** for the same reason.
- **History previews use `?revision=<version>` on the note page,** rendered by the same editor in read only mode, with "Restore" as a form action.
- **Lists show relative times** ("5 minutes ago"). They read the same on the server and in the browser whatever the time zones, so hydration does not change the text.
- **The sidebar's `load` depends on `app:sidebar`,** which the editor invalidates after every save, since titles and the order by last update change.
- **The notes list reads only the first 720 characters of `content_text`** and shows 180 of them as the excerpt. The trash lists notes by the time they were trashed.
- **Code blocks are highlighted with lowlight's `common` language set,** coloured through theme tokens. The note page's script is about 690 kB minified (TipTap, ProseMirror and lowlight) and loads only on note pages.
- **The toolbar is one horizontally scrolling row on phones,** rather than several rows of 44 px buttons above the text.
- **Raw HTML in Markdown input is dropped by replacing `parseHTMLToken` on the Markdown manager instance,** because `@tiptap/markdown` has no option for it. Unit tests cover this and a round trip for every node type.
- **The "Map Notes" sidebar item arrives with Phase 5,** together with the page it links to.

## Phase 5: Map Notes

- **The map page loads every geometry of the notes outside the trash in its `load`.** A bounding box query, loading what the view shows as it moves, should replace this if the number of geometries grows past a few thousand.
- **OpenLayers 10 is imported by file (`ol/Map.js`),** as the package has no exports map; `@types/geojson` supplies the GeoJSON types it refers to. Only canvas layers are used, so no web workers are created and the CSP needs no `worker-src`.
- **OpenLayers objects stay out of Svelte state.** `MapController` owns the map, its layers and the interactions of the current tool; components drive it through methods and hear back through callbacks. The map is created in an attachment whose body runs untracked, because an attachment reruns when state it reads changes, which would rebuild the map.
- **Canvas colours come from theme tokens** (`--color-map-feature`, `--color-map-selected`, `--color-map-sketch`), read when the map starts and again when the theme changes, since canvas styles cannot use CSS variables.
- **Geometries use a Drizzle custom type for `geometry(Geometry, 4326)`,** because Drizzle's own `geometry()` handles only points. Reads select `ST_AsGeoJSON(geometry, 7)`: seven decimals of a degree are about a centimetre.
- **Validation runs in two steps:** a Zod schema for the shape (Point, LineString or Polygon, two dimensional positions within longitude and latitude, at most 10,000 vertices), then PostGIS's `ST_IsValid`, which also catches unclosed rings and self intersections. Check constraints on `map_feature` repeat the kind, validity and vertex rules for writers that skip the application. A geometry's kind follows its type, and moving vertices cannot change it.
- **The map calls its page's form actions with `fetch` and `deserialize`:** `openNote` (the note for the feature panel), `createFeature`, `updateFeature` and `deleteFeature`. `openNote` is a form action although it only reads, because the application's own pages talk to the server through `load` and form actions only. The note editor in the panel posts to the note page's actions, exactly as on `/notes/[id]`.
- **The feature panel shows the note page's editor in a "host" mode:** history, previews, restores and trashing happen inside the panel without navigating. Closing the panel or selecting another note saves pending changes first.
- **"New note" on the map creates the untitled note and its geometry in one transaction.** After a drawing finishes, the tool returns to Select, so a drawing waits for its note before the next one starts.
- **Attach mode is `/notes/map?attach=<id>`; "Show on map" is `/notes/map?note=<id>`,** which fits the view to the note's geometries and opens the first one. The attach parameter is dropped from the address once used or cancelled.
- **The last view is kept in `localStorage`** (`manifold.map.view`), since it matters only to the browser that saw it. Unreadable or missing storage means the default view.
- **The delete tool and "Unlink and delete this geometry" ask for confirmation,** as the deletion cannot be undone; the note always stays. Clicking the empty map closes the panel.
- **"Undo last point" and "Cancel drawing" are buttons as well as keys** (Escape cancels), since phones have no keyboard. Hit and snap tolerances are 8 and 12 pixels, which suit fingers.
- **On phones the toolbar is a row below the map rather than over it,** so the map's attribution stays visible, and the sheet sits on top of the toolbar. Dragging the sheet's handle up or tapping it switches between half and full height; dragging down from half height closes it. The map workspace is exactly the viewport's height, and the panel scrolls inside it.
- **OpenLayers' zoom buttons move to the bottom left,** away from the toolbar; rotation is off and the attribution is collapsible.
- **The note page's location map is still,** without panning or zooming, so it never captures page scrolling; "Show on map" is where geometries are explored.
- **The note picker lists at most 50 matches** and reloads the titles when it opens.
- **End to end tests draw with synthetic pointer events** on the map's viewport, of type `mouse` on desktop and `touch` on phones, over a random spot per test so that other tests' geometries never interfere. Map tiles are answered with a one pixel image, so tests never reach the tile host.

## Phase 6: Security features and settings

- **Two factor sign in with an emailed code reuses Better Auth's challenge.** Better Auth asks for the second factor only after password sign ins. A small plugin (`email-code-two-factor.ts`) does the same after `/sign-in/email-otp`: it deletes the new session and sets the twoFactor plugin's own challenge cookie and records, so `verifyTOTP` and `verifyBackupCode` finish both kinds of sign in.
- **The TOTP setup hands its `otpauth://` address back through a hidden field** between "Set up" and "Turn on", so a wrong code can show the same QR code again. The server only rebuilds the image from it; Better Auth checks the code against the secret it stored.
- **QR codes are rendered on the server as SVG and shown as a `data:` image,** which needs no client library, no inline SVG and no change to the CSP.
- **Backup codes are shown once, right after they are made, with a download button** that saves them as a text file from the browser. They are read back through Better Auth's server-only `viewBackupCodes` after the first valid code.
- **Turning two factor off and making new backup codes ask for the password and a code in their own form.** Better Auth needs the password for both anyway, and entering both on the spot is the step-up these actions require, so the dialog would only ask twice.
- **Step-ups live in `session_step_up`,** one row per session that goes with it. The dialog is part of the signed in layout; a form whose action answers `stepUp: true` opens it and submits again once confirmed. Without JavaScript the same form links to `/step-up`, which returns to the page afterwards. Email and password changes use it in this phase.
- **Step-up checks the password with Better Auth's `verifyPassword` and the code with `verifyTOTP`,** which only checks the code when the session already has two factor turned on. Step-up attempts are rate limited like sign ins and recorded in the audit log.
- **Sessions are listed and revoked straight from the `session` table,** by id. Better Auth's `listSessions` endpoint answers tokens and needs a fresh session; tokens never leave the server here. The current session is signed out with the normal sign out.
- **Audit events carry no identifiers from failed sign ins.** A mistyped password can end up in the username field, so a failed attempt records only the method, the address and the device.
- **Audit times are shown in UTC,** like mail times, because the server does not know the owner's time zone; the date filters are UTC days too.
- **User settings are columns on `user_setting`:** `locale` and `theme`, where null means "not chosen". The locale is for mails sent outside a request (`preferredLocale()`) and, since the public repository was prepared, for the security notices; codes keep using the request's locale. The theme is what a browser without its own theme cookie starts with. Both are cached in memory and replaced on save.
- **Settings has two pages:** Profile (profile, preferences, email, password, about) and Security (two factor, sessions, audit log), with links between them.
- **The CLI records the commands that change data** (`migrate` when it applied something, `owner:reset-password`, `owner:disable-2fa`) with the actor type `cli`.

## Phase 7: API keys and REST API

- **One endpoint serves the whole API.** `src/routes/api/v1/[...path]/+server.ts` hands every request to a router that matches it against the route definitions: the core's (`/me`, `/files`) and each module's, from the `api` field of its server manifest. The same definitions, with their Zod schemas, build the OpenAPI document, so a module adds routes without touching the router or the document.
- **The router's order is fixed:** find the route (404 or 405), authenticate the Bearer key (401), count the key's rate limit (429), check the scope (403), validate path, query and body (400), then run the handler. A module's `ValidationError` answers 422, `NotFoundError` 404, a version conflict 409 with `current_version`, and a refused upload 413 or 422.
- **Error messages of the API are English and meant for developers;** field messages coming from the modules' validation keep the request's locale, as in the UI.
- **Keys look like `mfd_<prefix>_<secret>`.** The prefix is 8 lowercase letters and digits and finds the row; a revoked, expired or unknown key answers the same 401, so a response never tells which. Rotating a key is revoking it and creating another; only creation needs the step-up.
- **API writes are recorded in the audit log by the router** after the handler succeeds, with the route's action (`note.update`, `map_feature.create` and so on), the key as actor and the target the handler reports. Reads only update the key's `last_used_at` and `last_used_ip`.
- **Cursor paging uses keyset cursors** (last update and id for notes, creation time and id for map features) wrapped in opaque base64url. Services and revisions are short lists and page by offset behind the same kind of cursor. Pages are `{ "data": [...], "next_cursor": ... }`; the map's list is a GeoJSON FeatureCollection with `next_cursor` as a foreign member.
- **API JSON uses snake_case field names,** like the query parameters the specification names (`include_trashed`, `note_id`).
- **`DELETE` answers 204;** writes that change a record answer the record.
- **Services through the API are alias and address only.** Icons are uploaded on the Services page; the API shows them as `icon_url`.
- **Files uploaded through the API are images only** (the file store accepts nothing else in this batch) and belong to no module. Like every file, one that no note or service refers to is deleted after a day.
- **Map features created through the API may bring their note along** as `note` (title and content or Markdown), created in the same transaction.
- **SvelteKit's own cross-site form check is turned off and run in `hooks.server.ts` instead,** for every path except `/api/`. SvelteKit refuses any multipart post without a matching `Origin` header, which API clients uploading files do not send, and its check cannot leave out a path. The API authenticates by Bearer key only, never by cookie, so a cross-site form cannot act as the owner there. `csrf.checkOrigin` is deprecated and makes the build print a warning; `csrf.trustedOrigins` cannot express "no Origin".
- **The request body limit answers in the API's error format under `/api/`** and as plain text elsewhere.

## Phase 8: Vault

- **Values are sealed with AES-256-GCM** under `ENCRYPTION_KEY`, with a random 12 byte IV per value and the row id as additional authenticated data, so a ciphertext copied onto another row does not open. The id is chosen before the insert for that reason.
- **`key_version` is the number of rotations a value went through.** New values take the highest version in the table; the rotation command raises every row to the next one. The app itself only ever holds the current key.
- **Rotation runs in one transaction and changes nothing if the current key fails to open any value.** It takes the new key from `NEW_ENCRYPTION_KEY` or a hidden prompt, so it works both in scripts and by hand, never prints a key, and does not touch `updated_at`, since the values did not change.
- **The crypto and rotation code has no app dependencies** (`crypto.server.ts`, `rotation.server.ts`), so the CLI bundle can use it.
- **Revealing and copying post the same form action,** which answers the value only after a step-up. The page keeps a revealed value in memory for 30 seconds and never in the address, storage or a cookie. A copy goes straight to the clipboard. Both are audited (`vault.reveal`, `vault.copy`), as are create, update, value change (`vault.update_value`) and delete, and `last_revealed_at` is set.
- **Adding a secret needs no step-up;** changing a value does, while changing only its name, address or notes does not. The specification asks for step-up on revealing and editing values; adding one reveals nothing.
- **Without JavaScript, "Reveal" shows the value on the returned page** and the step-up page is linked when it is due.
- **Values are limited to 10,000 characters,** names to 100 and notes to 500.
- **The vault is a sidebar link, not a group,** after Notes.
- **The API has two routes, both reads, both metadata only.** A test checks that no vault route writes and that responses carry no value or ciphertext.

## Phase 9: Search and command palette

- **A note matches when a word of its title or text starts with each query word, or its title contains the query or looks like it.** The first uses the generated `search_vector` with prefix terms (`trip:*`), so results come while typing; the others use `pg_trgm` (`ILIKE` and `%`). Query words are reduced to letters and digits, so input can never carry tsquery operators.
- **The indexed text is capped at 200,000 characters** of `content_text`, because a tsvector has a size limit and a 2 MB note would exceed it.
- **Scores run from 0 to 1 in every provider,** so hits of all modules sort together: `ts_rank_cd` with normalization 32, trigram similarity, and 0.9 for a title or alias that contains the query outright.
- **Snippets come from `ts_headline`** over the first 20,000 characters, without markup, because the page renders them as text.
- **The vault's provider searches names and addresses only;** a hit leads to `/vault`, where values still need a step-up.
- **The search is reached through a form action** (`/search?/search`) by the palette and the sidebar filter, like the map's reads, and `/search?q=` is a page of its own for browsers without JavaScript. `GET /api/v1/search` needs a valid key and quietly leaves out the modules the key has no read scope for.
- **Sidebar groups can hand their filter to the search** (`filterSearch`). The notes filter then finds notes beyond the hundred listed; while the search answers, the listed items are narrowed at once.
- **Modules offer palette entries in their client manifest** (`commands`), next to "Go to" entries made from every module page. Core entries cover the settings pages, the theme, the other locales and signing out. Services come from the sidebar data the layout already has, and open in a new tab.
- **"New service" opens `/services?new`,** which starts the Services page with its form open.
- **The palette follows the ARIA combobox pattern:** focus stays in the input, `aria-activedescendant` names the highlighted option, and options are not in the tab order. On desktop it also opens from a "Search" entry at the top of the sidebar, since there is no top bar there; on phones from the top bar.

## Phase 10: MCP server

- **The v1 SDK, `@modelcontextprotocol/sdk`, as the specification names it,** with its web standard streamable HTTP transport, which takes and returns `Request` and `Response` like a SvelteKit endpoint. A new server and transport answer each request (stateless, JSON responses, no sessions), so nothing is kept between calls.
- **Each request authenticates with an API key and gets a server holding only the tools the key's scopes allow,** so `tools/list` follows the scopes and calling a missing tool fails. Requests count against the key's REST rate limit.
- **Tools run the REST routes' handlers,** found by method and path, so validation, service functions and output shapes are shared; the tool layer only maps arguments and trims answers. Note tools read and write Markdown only; the TipTap JSON is left out of their answers.
- **Tool errors are answered as tool results with `isError`,** carrying the REST error body, so a version conflict reaches the agent with its `current_version`.
- **Writes are audited with `via: mcp`** in the metadata, next to the same actions as the REST API.
- **`search` is a core tool open to every key,** searching only the modules the key may read, like `GET /api/v1/search`.
- **The server names itself after the instance** (`ORGANIZATION_NAME`) and reports the app version.

## Phase 11: Backup, documentation and wrap-up

- **The archive is written with a small ustar writer of its own** (`src/lib/server/backup/tar.ts`), because its entries come from two places (a temporary folder and `UPLOAD_DIR`) under names of the archive's choosing; the `tar` package reads archives back, since reading must cope with every variant.
- **The dump goes to a temporary file first,** because a tar header needs the size before the content.
- **Restoring over a database with data (`--force`) drops every schema but the system ones and recreates `public`,** extensions included. The PostGIS image adds `tiger` and `topology` next to `public`, and the dump would collide with them; whatever the old database held comes back only if the dump holds it.
- **A forced restore empties `UPLOAD_DIR` instead of removing it,** because in the container the folder is a mounted volume and cannot be removed.
- **`backup` opens the target file before any work** and refuses a file that already exists or a folder that is missing, so a wrong path fails at once and a failed backup leaves no half written archive behind.
- **Only `/data/uploads` was a volume in the first container,** so an archive written elsewhere under `/data` was lost when the container was recreated, and the README copied it out with `docker compose cp` right after the backup. Since the public repository was prepared, all of `/data` is one volume, see below.
- **"Is the database empty" means no table of its own in `public`;** PostGIS's `spatial_ref_sys` does not count.
- **When `pg_dump` is missing, the dev compose database container's tools are used** through `docker compose exec`. The production image always has them; the fallback lets development machines and the tests run backups without installing PostgreSQL.
- **The export is a download link, not a form:** `/settings/data/export` streams the archive, and sends the owner through `/step-up` and back when the step-up is due, which also works without JavaScript.
- **Backups and restores from the CLI are audited** (`data.backup`, `data.restore`), as is the export (`data.export`).

## Preparing the public repository

- **The application sits at the repository root,** like Servitor CMS by the same authors, instead of in a subfolder (first `frontend-manifold/`, briefly `app/`). One `package.json`, one Docker build context and one Dependabot directory keep continuous integration, the image build and the documentation simple.
- **`docker-compose.yml` publishes the app on `127.0.0.1:3000`** for a reverse proxy on the same host, and Coolify gets a Compose file of its own in the deployment guide. The override example that published the port is no longer needed.
- **The container is hardened:** a read-only root filesystem, no Linux capabilities, `no-new-privileges`, a health check in Node instead of `wget`, npm removed from the runtime image and a CycloneDX software bill of materials at `/app/sbom.cdx.json`. The database container gets `no-new-privileges` only, because its entrypoint needs its capabilities to switch users.
- **One volume at `/data` holds everything the app writes:** `uploads/`, `backups/` and `tmp/`. `TMPDIR` points at `/data/tmp`, so the dump and the extracted archive of a large backup do not have to fit into the memory of a tmpfs; the backup code creates the folder when a bind mount starts empty.
- **`backup` without a path writes to `backups/` next to the upload folder** (`/data/backups` in the container, `.data/backups` in development), because the working directory of the container is read-only. No new variable was added for it.
- **`ADDRESS_HEADER` and `XFF_DEPTH` can be set in `.env`,** with `x-forwarded-for` and `1` as the Compose defaults, so the app can also be tried on `localhost:3000` without a proxy. `PROTOCOL_HEADER` and `HOST_HEADER` were dropped: adapter-node ignores them while `ORIGIN` is set, and it always is.
- **Releases are published as images** for amd64 and arm64 on the GitHub Container Registry, and `docker-compose.yml` names the image with `MANIFOLD_VERSION` next to `build: .`. The first release is 0.1.0.
- **`@sveltejs/enhanced-img` was removed** with the sign-in photo it served. It pulled in `sharp` with known high severity vulnerabilities, and the placeholder needs no image processing. The `cookie` and `esbuild` overrides from Servitor CMS clear the remaining low and moderate advisories, so `npm audit` reports none.
- **Markdown and YAML are indented with two spaces,** through a Prettier override: YAML cannot hold tabs and markdownlint refuses them in Markdown. Everything else keeps tabs.
- **Continuous integration builds before it type-checks,** because `svelte-check` needs the messages that the Paraglide Vite plugin compiles, and it installs the PostgreSQL 17 client tools, because the runner's older `pg_dump` refuses to back up a newer server.
- **Project instructions for AI agents stay out of the repository,** like in Servitor CMS; the conventions they held for humans are in [Development](development.md).
- **Security notices use the owner's chosen mail language,** when there is one, instead of the language of the request. Someone else can cause a new sign in notice from a page in another language, and until then the preference had no mail to apply to. Codes answer the page they were requested on and keep its language.
- **Releases deploy themselves through Coolify's deploy webhook,** called by the last job of the release workflow once the image is published. The webhook address and the API token are repository secrets; without them the job skips with a notice, so forks and installations without Coolify need nothing. Coolify pulls a minor line tag such as `0.1` again on every deployment, which takes patch releases automatically but never a new minor version.

## Security review

- **The review follows ASVS 5.0 levels 1 and 2, like Servitor CMS,** and its results are in [SECURITY-REVIEW.md](SECURITY-REVIEW.md). Gaps were fixed where the fix fits a single-owner app, and the rest is listed there as accepted with the reason.
- **Security headers come from the app's own server entry (`src/server.ts`),** because adapter-node serves the build's static files before the SvelteKit hooks run. The entry sets the baseline on every response and hands the request to adapter-node's handler, which keeps reading its usual variables.
- **Wrong passwords and codes in a signed-in session are limited per account and only failures count.** Counting every check would have locked out normal use, such as confirming your identity several times in a row, while the failures are what guessing produces.
- **TOTP codes are remembered in memory for two minutes,** keyed by the code alone, because there is one account and one process. A restart forgets them, which only reopens the window for the code of that minute.
- **Backup codes are generated by Manifold (24 base32 characters, 120 bits) but stored by Better Auth,** encrypted rather than hashed, because Better Auth shows them once after setup from its own store.
- **The absolute session lifetime is enforced in the session hook,** which deletes a session 30 days after its sign in and records `auth.session_expired`; Better Auth has no option for it.
- **The password policy runs on the server only,** so the lists of common passwords never reach a browser. The policy keeps the minimum of 8 characters and adds the list and context checks, which suit a single owner who chooses the password once.
- **Password hashes name their scrypt parameters,** so they can be raised again later; Better Auth's own format is still read and replaced at the next sign in.
- **The audit log is protected by database triggers** that allow deletes only in a transaction that sets `manifold.audit_purge`, which only the retention task does. Tests clear the log through the same function.
- **The application log is JSON,** one object per line, so audit and security events can be shipped without parsing text. Configuration errors that stop the start stay plain text, because they are read by a person at the console.
- **Secrets may come from `*_FILE` variables** for Docker secrets, and the example database password is refused only for `https` origins, so local trials with the example file keep working.
- **Runtime packages are `dependencies`,** so adapter-node leaves them outside the bundle and the image's software bill of materials lists them; the image copies the pruned `node_modules`.
- **SVG icons stay allowed but are checked,** because service icons are often SVG; scripts, embedded documents, event handlers, entities and outside references are refused.
- **A restore accepts only the files of a Manifold backup and rechecks the uploads,** while the database dump itself is trusted: restoring an archive means trusting whoever made it, which the documentation says.

## 0.1.1

- **The credit names Rua Systems alone,** in the app, the mails, the README and `NOTICE`. The organization is the developer; `src/lib/constants.ts` keeps its name and address.
- **The editor toolbar is one row on every screen,** scrolling sideways when it does not fit, because wrapped rows pushed the text down and took most of the map's note panel. With a mouse (`pointer: fine`) its buttons are 2 rem instead of the 2.75 rem touch size, which fits the whole row on the note page, and a thin scrollbar shows that narrower panels hold more. Touch screens keep the touch size and swipe.
- **Titles, aliases, addresses and vault names also match by word similarity** (`pg_trgm`'s `<%`, threshold 0.6), next to the whole-string similarity. A typo in one word of a long title stayed below the whole-string threshold of 0.3, so `gardn` missed "Weekly planning for the garden project". The existing trigram indexes serve the new operator; the old rule still applies, so nothing that matched before is lost.
- **Continuous integration audits through `scripts/audit.ts`** instead of `npm audit --audit-level=high`, because npm cannot accept a single advisory. The script fails on every high or critical advisory except those it lists with a reason, and accepts those only while every path to the package starts at the listed direct dependencies. `braces` (GHSA-vfj7-8cjw-p6xm) has no fixed release and reaches the project only through `markdownlint-cli2`. Auditing without dev dependencies (`--omit=dev`) was not an option: SvelteKit and Svelte are dev dependencies that the build bundles, and the `devalue` advisories fixed in this release arrived exactly that way.

## 0.2.0

- **A saved note opens for reading, unless it is empty.** A new note, and a note without a title or text, opens for writing, because the map creates an empty note for **New Note** and a reading view of nothing has no use. The mode belongs to the open note and starts again at reading when the page is loaded anew.
- **Reading and writing share one TipTap editor,** switched with `setEditable(editable, false)`. A second editor would lose the undo history at every switch, and without the second argument TipTap reports the switch as a change, which would save the note.
- **Edit is one toggle button with `aria-pressed`,** like the toolbar's formatting buttons, so its name stays the same in both modes and the pressed state shows that the note is being written.
- **Focus mode is a fixed layer of the note page itself, not a dialog,** so the editor stays mounted with its cursor and history. It sits at `z-index` 130, above the sidebar and the account button; the conflict notice and the editor's bubble menus, which TipTap moves to the end of the body, moved to 135 to stay above it. The map's note panel does not offer it, since a fixed layer inside the panel would only cover the panel.
- **`Ctrl+S` is handled on the window while a note is open,** so it saves from the title, the text or anywhere else on the page. `Ctrl+Shift+S` is left to the editor, where it is strikethrough.

## 0.3.0

- **Basemaps live in Settings → Map, not in a module of their own.** They configure the map of Map Notes rather than hold content, so they belong to the notes module's map code and its scopes, and the settings pages are where the account's configuration already sits.
- **`MAP_TILE_URL` stays the standard basemap,** listed first and shown while no other is in use, so an installation keeps its map without any change, and a broken basemap is never more than one choice away from a working one.
- **Only XYZ raster templates over `https`.** The content security policy loads images from `https` addresses only, and WMS or vector tiles would need other fields, `connect-src` sources and another renderer. The template must have `{z}`, `{x}` and `{y}` or `{-y}`; `{a-c}` and `{1-4}` are the subdomain ranges OpenLayers knows, Leaflet's `{s}` is stored as `{a-c}`, and addresses with credentials are refused, since the browser would send them with every tile.
- **The basemap in use is stored with the data, not in the browser,** as `in_use` on one row with a partial unique index, so the map page and the small map of every note page show the same one on every device. The settings page and the map switch it the same way.
- **The owner's attribution is plain text, escaped before it reaches OpenLayers,** which inserts attributions as HTML; only `MAP_TILE_ATTRIBUTION`, set by whoever runs the instance, may carry HTML. An API key with `map:write` therefore cannot place markup on the owner's pages.
- **Basemaps have REST routes but no MCP tools.** An agent has little reason to change the map's background, and every tool adds to what an agent is offered; scripts reach them through the API.

## 0.4.0

- **The copy of an API key is opt-in and an ordinary vault entry.** A key that exists only in the program it was given to cannot leak from Manifold, so the box is off by default. When it is ticked, the key and its copy are written in one transaction, and the copy is sealed, revealed and audited like any other value. `vault_secret.api_key_id` links the two, unique so a key has one copy at most.
- **Revoking a key deletes its copy; expiring does not.** A revoked key is dead on purpose, and keeping its value around would only invite reuse. An expired key may still be renewed by creating a new one with the same scopes, and the owner decided to keep its copy until they delete it.
- **The vault module shapes its copy, the API key page orders the steps.** `createApiKey` and `revokeApiKey` take an optional transaction, the vault module stores and deletes the copy within it, and the settings route calls both, as the settings routes already call into modules. The copy is named after the key, points at `ORIGIN` and lists the scopes, in the owner's language at the time.
- **The usage report is measured on request and kept nowhere.** A background collector would add a table, a schedule and stale numbers for one page that is opened now and then; every query it runs is a count or a size from PostgreSQL's catalogs.
- **Modules report their own records through a `usage` hook,** like search and housekeeping, so a new module appears in the report without touching it. Records are sized with `pg_column_size` of the whole row, which counts compressed text as stored and leaves indexes out; the database section lists every table with `pg_total_relation_size`, indexes included, and live rows from `pg_stat_user_tables` instead of counting them.
- **The disk readout measures the disk of `UPLOAD_DIR` with `statfs`,** the one disk the app can see. The database lives in its own volume, often on the same disk but not always, so the report does not claim to know its free space.
- **`usage:read` is a scope of the core, like the file scopes,** so a monitoring script or an agent can read the report without any access to notes, services or the vault. The report holds counts and sizes only.

## 0.5.0

- **A note token is both a share link and a key,** as the owner asked: one secret, one expiry and one revocation for a person in a browser and for a script on the API. As a key it reaches only routes and tools marked `noteToken`, on its own note. Any other note answers 404 rather than 403, so a token cannot tell which notes exist.
- **The token rides in the link's fragment.** Browsers never send the part after `#`, so the token stays out of server and proxy logs, which ASVS V14.2.1 asks of tokens. The page clears the fragment with the browser's own `history.replaceState`, since SvelteKit's is not ready while the first page hydrates. It posts the token once and keeps it in an `HttpOnly`, `SameSite=Strict` cookie until the token's last day.
- **Every note token expires.** A token that opens a note without signing in should not work forever by accident. The field starts a week ahead, and the owner can pick any later day.
- **Creating a note token needs a step-up, like an API key.** Revoking and deleting do not: they take access away.
- **A shared page's autosaves join one revision per five minutes, like the owner's.** API and MCP writes with the same token still add their own, as they do for API keys.
- **No uploads on the shared page.** An upload would let a visitor store files on the owner's server. Images the note already shows are served to its token through `note_file`.
- **Tokens come from a module, through a `credentials` hook.** The core resolves Bearer tokens by their start: `mfd_` for API keys, other prefixes for the providers modules register. The notes module owns its tokens without the core importing it.
- **API keys can be deleted.** The owner wanted revoked and expired keys out of the list. The audit log keeps their events, and a deleted key fails like an unknown one.
- **The dashboard is drawn from data, not from module components.** Modules return cards of stats, a daily series and links through a `dashboard` hook, and the core draws them all alike. A new module only adds the hook, and every card looks the same.
- **The dashboard has a fixed layout for now and no vault card,** as the owner chose. Hiding and ordering cards can come later; the vault stays off a page that is open most of the time.
- **Charts are hand-written SVG with no chart library.** Two small column charts did not justify a dependency. They follow the dataviz rules:
  - one series in its own `--color-chart` token, because the light accent reads too gray against the surface;
  - thin columns with rounded tops and a hairline grid, and the busiest day labelled;
  - a pointer tooltip, a keyboard slider and a hidden table with every value.
- **Days on the dashboard are UTC days,** like the audit log's filter and the expiry of keys and tokens, so the server and the browser agree on them.

## 0.5.1

- **The dashboard's layout lives in the page, keyed by card id.** The owner asked for a fixed layout with no holes. Named grid areas are the way to promise both, and the cards stay plain data. A card of a new module comes after the known ones, one column wide, until the layout gives it a place. The columns follow the page's width through a container query, because the sidebar changes that width.
- **The cards are sorted into reading order,** so in every layout the order on screen is the order of the keyboard and of screen readers.
- **Framed buttons get a frosted backing; unframed icon buttons only while active.** Through a transparent frame the dotted page looked like part of the button. Unframed icon buttons sit in toolbars that have a backing of their own, and a box behind every icon would crowd them. The bordered rows of the note picker keep a plain background, since a blur on each row costs scrolling.
- **Focus mode is one mode for reading and writing,** as the owner chose, rather than a separate reading view. **Edit** stays in it, and switching does not leave it.
- **OpenLayers 10.11 reads empty coordinates as no geometry.** Stored geometries always have coordinates, so a null geometry throws instead of being left off the map.

## 0.6.0

- **Any file is accepted, and its type comes from its content.** Signatures name images, PDF, audio and video; text needs one of its extensions and UTF-8 without NUL bytes; SVG is read whole and checked like a service icon. The type a client claims is never used. Anything unrecognised is stored as `application/octet-stream` and only ever sent as an attachment, so no uploaded file can render as a page.
- **Uploads stream to disk through `@fastify/busboy`.** `request.formData()` holds the whole body in memory, which a 100 MB default cannot afford. The parser cuts a file at the limit and removes it, and a broken body keeps nothing. The app's own pages still post to form actions; the actions read the body themselves.
- **Images keep a 10 MB cap under the 100 MB upload limit.** Note images and service icons are shown everywhere and decoded by every browser that opens a note, so they stay small.
- **Files are served from disk in ranges,** since players seek in audio and video. One range per request is enough for browsers; a request for several gets the whole file. HEAD answers without opening the file.
- **A restore trusts the restored records, not the bytes.** With any type allowed, the old check (is it an image) no longer tells a Manifold upload from something placed in an archive. A file is copied only when a restored `file` row names it.
- **The Files module keeps its own files through `file_entry`.** The core's `file` table stays module-free; a row in `file_entry` is a reference like a note's or a service's, so the orphan purge leaves the file alone. Files of other modules stay theirs and show as read-only sources.
- **A file in use is never deleted.** The delete runs in one statement that excludes every file another module's reference points to, so a reference created meanwhile still wins. A `fileUses` hook lets each module name and link its places for the page; a note in the trash still counts.
- **Folders have unique names per folder, whatever the case, and only empty folders are deleted,** as the owner chose. Moving checks the target's path so a folder never ends up inside itself.
- **The file scopes moved to the module with their ids.** Keys made before keep working; only the group and the write label changed.
- **pdf.js draws PDFs in the page, not the browser's viewer.** Files keep their sandboxing policy, under which browsers refuse to show PDFs, and Android Chrome would only download them. pdf.js loads on demand and fetches through the page, since its worker runs under the resource policy that lets it load nothing. Its optional canvas binding for Node is removed from the image, and the SBOM is written before that because npm checks the tree.
- **A PDF opened as a page is downloaded.** A link in a shared note would otherwise show the browser's blocked page; pdf.js still fetches it inline.
- **Attachments in notes are links to `/files/<id>`, not a node of their own.** A link survives Markdown, the API and MCP as it is, needs no new schema, and still counts as a use. The editor writes the name and size as its text.
- **Insert from Files uses a search, not the folder tree.** Picking a file to insert is mostly finding it by name or taking one just uploaded.
- **Folders live at `/api/v1/file-folders`.** The router takes the first route that matches, and `/files/{id}` would also match `/files/folders`.
- **MCP tools only read files,** as decided for this release; uploads and changes stay with the API and the page.
- **Image editing runs in the browser and saves a copy.** A canvas needs no image library on the server, and a copy never changes what a note already shows. The arithmetic lives apart from the canvas so it is tested. A GIF becomes a PNG of its first frame.
- **Uploads on the Files page have their own limit of 120 a minute,** since each file is its own request; the editor's 30 a minute stays for notes.

## 0.7.0

- **The sidebar width is stored with the account, not in the sidebar cookie,** as the owner asked: every browser and device opens the sidebar as wide. It lives in `user_setting.sidebar_width`, between 200 and 500 pixels; null is the default 16rem. The page saves through an action-only route, one save after another, and a click on the edge without a move saves nothing, so a double click cannot race its own reset.
- **Note folders follow the folders of the Files module:** nested, one name per place whatever its case, and only empty folders are deleted. Notes in the trash do not keep a folder alive; deleting it moves them to the top level, where restoring them puts them back.
- **Moving a note is not an edit.** It changes neither the version nor `updated_at` and writes no revision, so an open editor keeps saving on top of the version it knows, and the lists keep their order.
- **Deleting a folder locks its row first.** The foreign key would otherwise move a note out without a word when it was moved in at the same moment; a move into the folder needs a share lock on that row for its key, so it waits, and a move that loses the race reports the folder as gone.
- **The sidebar shows notes as a tree.** Folders by name, each with its 25 newest notes and a link to its page when it holds more, counted for real so a folder of only old notes still links; then up to 100 notes at the top level. Folders open and close by hand, and the folder of the open note opens by itself; which folders are open is not stored.
- **Folders are the owner's.** A note token can neither move its note nor list folders.
- **Folder pieces are shared:** the move and name dialogs, the name rule and the Postgres error codes moved from the Files module to `#lib`, so notes and files keep the same rules.
- **A data source keeps its settings in the open and its secrets sealed together.** Host names, ports and user names are needed to list and search sources; passwords, tokens and keys are one JSON object sealed with AES-256-GCM under `ENCRYPTION_KEY`, the row id as additional data. The sealing moved from the vault to the core, and the key rotation covers both in one transaction.
- **Secrets have a scope of their own,** as the owner chose: `datasources:read` never sees one, `datasources:secrets` reads them and nothing else, and every read is audited. In the app, revealing, copying and changing secrets need a step-up, as in the vault.
- **Connection tests run on the server and only read.** They follow no redirects and stop after 10 seconds. The owner points a source where it should go; a key with `datasources:write` can make the server connect where that key says, which is accepted for the owner's own scripts.
- **SSH host keys are trusted on first use and pinned.** There is no `known_hosts` to compare with, so the first test that gets through keeps the key's fingerprint, every later test refuses another, and a new host or port starts over. Input can never set the pin.
- **Small clients where a driver would be much:** Redis is tested with a few lines of RESP, S3 with a request signed by `aws4fetch`. PostgreSQL uses postgres.js, already a dependency, MySQL `mysql2`, and SSH `ssh2` without its optional native binding.
- **SvelteKit 3 waits for a release of its own.** It drops `$lib` for `#lib`, moves the types of hooks and form actions and makes `page.url` read only, which touches nearly every file. `csrf.trustedOrigins: ['*']` replaces the deprecated `checkOrigin: false` now, as the first step.

## 0.8.0

- **Memories are their own records, not notes in a special folder,** as the owner chose. They have their own scopes, so an agent can be given the memory without the notes, their own two-level categories and their own context call. They reuse what notes already have: the editor, its JSON validated by the same schema, Markdown through the API, the revision window and the version lock.
- **Memories hold text only.** An image would tie a memory to a stored file that nothing keeps alive for it, and agents read memories as text. Links, also to files, are allowed.
- **An agent's write is saved at once, with no approval inbox,** as the owner chose. Every write of a new title or text by a key is its own revision, named after the key, so a wrong change is seen and undone in the history rather than held back.
- **Categories have exactly two levels.** Category and subcategory, as the owner described them (Work, then Atlas, MEB and OFT); deeper trees make filing harder for agents. Only the owner makes categories and tags; agents file memories in them and refuse unknown tag names, so the owner's structure stays the owner's.
- **Tags are global, in the core, and used by AI Memory first.** The `tag` table and **Settings → Tags** belong to no module, so notes or files can take tags later without a second set. Each module keeps its own link table, which deleting a tag empties through the foreign keys.
- **Tag colors are a fixed set of eight theme tokens.** The name always stays in text ink beside a colored mark, so a color never carries meaning alone and every color reads in both themes.
- **Category, tags and pin change without a new version,** like moving a note: they say where a memory belongs, not what it says, and an open editor goes on saving over the version it knows.
- **A key can be limited to categories, chosen when it is created.** A limited key reaches only the memories and prompts in its categories and their subcategories, in every list, the context, the search and by id, and must file what it writes in them. A category a key is limited to cannot be deleted, so a deletion can never widen what a key reaches. Keys are not edited after creation, so a different limit means a new key.
- **Pinned memories are the context, not a summary.** `get_memory_context` hands out the pinned memories in full, at most 50, with the categories and tags; the agent finds the rest by search. Search reuses the full-text and trigram search of notes; embeddings would need an outside provider.
- **Prompts are plain text with `{{name}}` places, not editor documents.** A prompt is handed over exactly as written, so formatting that the editor would change has no place in it. The handle, lower case words with hyphens, is what MCP clients call it by.
- **Prompts are MCP prompts as well as tools.** Clients such as Claude Code show MCP prompts as commands and ask for their places, which is how the owner uses them by hand; the tools let an agent find, fill in and save prompts while it works. The list is built for every request, so it follows the owner's changes and the key's reach.
- **Prompts have no trash and no revisions.** They are short and the owner's own; a version number keeps two writers from overwriting each other.

## 0.8.1

- **With a mouse, the editor toolbar wraps by whole groups instead of scrolling.** The one scrolling row of 0.1.1 fit the note page only by a few pixels once the attach and file buttons arrived, and a scrollbar under the toolbar beside a wider sidebar hid tools for no gain. Groups move whole, so related buttons stay together. Touch screens keep the scrolling row, where wrapped rows of touch sized buttons would still take too much of the screen.

## 0.8.2

- **SvelteKit 3 arrives in a patch release.** It changes the code, not an installation: no migration, no setting and no change to the image's layout, so a minor line such as `0.8` may take it by itself.
- **Pending dependency updates land in one release branch.** Each Dependabot pull request failed the audit on advisories that another one fixed, so none could pass alone; one branch takes them all and the audit passes with no accepted advisory added.

## 0.9.0

- **The dashboard shows charts first and words second,** as the owner asked: it read as a page of text. Tiles with one number each open the page, and lists remain only where the items themselves are the point, the recent changes and the service shortcuts.
- **A module's `dashboard` hook returns tiles, cards, activity, recent links and notices,** all optional and all plain data, so the core still draws every module alike. The core merges the activity of all modules into one chart and their recent links into one list, where each module had its own before.
- **Activity is read from the revisions, not from the audit log.** The owner's edits of notes and memories are not audited, the revisions of both carry who wrote them, and that is what tells the owner from API keys and tokens.
- **The storage ring counts Manifold's own tables only.** On a small installation the tables of PostGIS outweigh every note, and a ring of mostly "other" would say nothing. Modules name the tables that hold their content through `tables` in the manifest; the rest of the app's tables is the neutral last part.
- **A ring chart where the data is a whole in a few parts,** which the owner asked for by name: storage and file kinds. A part keeps its color whatever its size, at most four parts have a color and the rest is neutral gray, and the list beside the ring gives every amount and share, so the ring is never the only way to read it.
- **Usage is measured once a day into `usage_sample`,** by the housekeeping, because a line over time needs a past and nothing kept one. A row holds the day and four sizes, never anything about the content, and rows older than 400 days are dropped. The memory of the server is not sampled: it describes the moment, not the data.
- **Failing data sources show as a number, without names.** Data Sources has no card because its names can say what the owner connects to; a count with a link is enough to call for a look.
- **The map card draws the shapes on a plain grid, without tiles.** A tile request would tell the map host where the owner's notes are every time the dashboard opens, and the page would wait for it.
- **The dashboard page uses the whole width the sidebar leaves.** The cap of the other pages left wide margins beside a page that is a grid of panels. Its header starts beside the account button instead of below it.
- **Chart colors are a fixed set of four and a neutral, checked for both themes** against the surfaces with the dataviz validator, for contrast and for readers who do not tell red from green. Status colors are a set of their own and always come with an icon and a text.
- **Text read at length is set in IBM Plex Sans; everything else stays Space Mono,** as the owner chose from four samples. A monospace page of prose tires the eye, while labels, titles, numbers, code and controls are what gives Manifold its look. The prose font covers the content of notes and memories, the shared note page, leads and page descriptions. Headings inside a note keep the base font, like every other title.
- **Plex is loaded in three files: 400, 400 italic and 600.** Bold in prose is 600, which sits closer to the weight of the text around it than 700 does, and a bold italic is left to the browser. Each file is split by script, so a Turkish note fetches the Latin and the extended Latin parts and nothing else. Both fonts are served by Manifold itself, as the CSP asks.
- **One icon set.** The ten general icons drawn by hand, such as the pencil and the trash can, are now Lucide's, through the same component files, and the root layout sets one line weight of 1.5 for every Lucide icon, where most were drawn at 2 beside hand-drawn ones at 1.5. The module icons and the menu button stay the app's own.
- **A list without records shows a framed empty state, not a gray line of text.** It says what is missing and, where the page can create the first record, links to that. A search without a match gets the frame without the link.
- **Toasts carry the state colors and an icon:** information blue, success green, error red. The accent green used to mean success and the muted gray information, which told too little apart at a glance.
- **Dialogs and the panels that sum up one record get corner marks;** rows in a list do not, where a mark on every row would be noise.
- **Pages start at the top, beside the account button.** Every page kept a tall empty band above its title to clear the button in the corner. The header now leaves room for the button on its right instead, which gives a fifth of a laptop screen back to the content. Pages are also a little wider, 76rem at most.
- **A module's icon stands beside the sigil on all of its pages,** found from the address, so no page has to name it.
- **Detail pages carry a record strip:** the first part of the id, the version, the day of creation and the last change, in a line under the title. Notes show the id and the day only, since their version and changes live in the history beside the note.
- **Errors have a page of their own,** inside the app's layout where the sidebar can stay, and on the whole screen elsewhere. It tells three cases apart: a missing page, a refusal such as too many requests, and a fault of the server, which alone points to the server log. A message a route wrote for its own case is shown as is, and the link leads to the start page, which sends a visitor who is not signed in to the sign-in page.
- **A bar runs along the top while a page loads,** after a short delay, so a quick navigation shows nothing.
- **The settings forms are panels in two columns.** They were one narrow column with an empty half beside it. Columns rather than a grid, because the forms differ in height and a grid leaves a hole under the shorter of two.
- **The usage page draws its numbers as well as listing them:** the storage history over 180 days, the largest tables as a ring and the disk as a bar, with the tables in two columns under them. The history comes from the same daily measurements as the dashboard's.
- **An API key that ends within 14 days is marked "Ends soon"** in its list, in the warning color with an icon, by the same rule as the dashboard's notice. Working keys and passed connection tests show the success color rather than the accent, which is the color of links and controls.
- **The sign-in screen shows a drawing in place of the placeholder:** the emblem as a hub and every module as a port on a ring around it, which is what the name stands for. It is drawn in the page from the module registry, so it follows the theme and the language and no image file is loaded.
- **The account button scrolls away with the page on a desktop.** Pages reach the right edge now, and a button that floated over them covered whatever passed under it. On a phone it stays in the top bar.
- **Scrollbars take the theme where a mouse drives them.** The system's wide grey bars stood out against both themes. They are now a thin flat bar in the colour of a field's edge, which turns to the accent under the pointer. Touch screens keep their own overlay bars, which take no room from the page.
