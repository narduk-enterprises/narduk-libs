# @narduk-enterprises/create-narduk-app

## 0.26.1

### Patch Changes

- 047968c: The generated `AGENTS.md` router region now tells agents to search
  what libs ships with `libs-find` before writing a composable, util, server
  helper or component, and to mark a copy kept on purpose with
  `// LIBS-KEEP: <export> <reason>`. Existing apps pick the line up on their
  next `create-narduk-app upgrade` (narduk-libs#2127).
- 79b28f3: D1 recovery evidence goes to the R2 CI artifact store by default: the
  generated `promote-d1.steps.yml` and `preview-d1.yml` run
  `narduk-app db preserve-recovery` with the org's `CI_ARTIFACTS_R2_*` secrets
  instead of `actions/upload-artifact` (GitHub artifact storage's org quota ran
  out on 2026-11-29). The step stays report-only. The separate
  `*-d1-r2.steps.yml` opt-in files are gone, since the default now does the
  same. narduk-app-tools' `docs/deployment-migrations.md` describes the R2 step
  as the default.
- Updated dependencies [79b28f3]
  - @narduk-enterprises/narduk-app-tools@0.49.13

## 0.26.0

### Minor Changes

- e74c7a9: `upgrade` no longer writes a GitHub Packages Dependabot registry. The
  estate's package-read PAT was retired on 2026-11-27, so Dependabot has no
  credential that can read GitHub Packages. A GitHub Packages app's
  `.github/dependabot.yml` is now reported as `unresolved`, with the route: send
  the scope to `https://npm.nard.uk` and drop the `npm.pkg.github.com` tarball
  URLs from the lockfile. `githubPackagesDependabot` is removed.

## 0.25.3

### Patch Changes

- 66861d5: Remove the dots that made the empty sign-in password field look
  filled. Use sentence case for sign-in and account creation actions and page
  titles.

## 0.25.2

### Patch Changes

- ea8381a: NeCsvDownload: the accessible name keeps the visible `label` (WCAG
  2.5.3, axe `label-content-name-mismatch`). A label the default "Download N
  rows as CSV" does not contain now leads it, as "Download sources CSV (10
  rows)"; the default "CSV" label reads as before.

## 0.25.1

### Patch Changes

- 5d68dcb: `createNardukDataClient` no longer shares an in-flight load across
  requests. On Cloudflare Workers a promise settles only in the request that
  created it: a read that joined another request's load failed ("This promise
  was created by a request that has since ended") once that request ended, and
  the abandoned load stayed in the single-flight map, so every later read in the
  isolate failed at once (lakestat-us#484: about one `/api/health` request in
  ten answered 503). Loads are now shared only by reads passing the same new
  `context.scope` (the H3Event or Request they serve); reads without one each
  load for themselves. The memo is still shared, and a soft-stale burst still
  starts one background refresh, which no other read awaits.

## 0.25.0

### Minor Changes

- 2075978: `create-narduk-app` writes `Config/cloudflare-app.json` again. The
  Operator Portal is retired as the source of an app's declaration (Logan,
  2026-11-24): the file in the app's repository is the source, and apps run
  `narduk-app` with `NARDUK_APP_CONFIG_SOURCE=file`. The generated file holds
  what a checkout can know (product identity, the Worker shape, the exposure
  class, the bindings mirror); onboarding adds `product.repository`, the
  Cloudflare account id, `domains` and the `deployment` block to it. The
  resolver in `narduk-app-tools` is unchanged: `auto` still reads a local file
  first.

## 0.24.7

### Patch Changes

- a9c6fa3: narduk-logging: a new `./client-errors` entry point, the client half
  of `./server-health`. A browser reports unhandled errors through
  `createClientErrorReporter` (four fields: message, path, release, request id;
  no stack, no contents, five a page load); the app's route validates them
  strictly with `parseClientErrorReport` and keeps one deduplicated, scrubbed
  row per error in its own D1 (`BROWSER_ERRORS_DDL`, `clientErrorEntry`,
  `recordClientError`, `listClientErrors`). A native app posts the same shape.
  Moved from pacc-trac, which runs it in production. No other entry point
  changes.
- e5ed62f: narduk-logging: a new `./usage` entry point for first-party usage
  counts. An app counts screen opens and named events in the browser
  (`createUsageReporter`, `createUsageSender`, `installUsageFlush`) and stores
  sums by day, role and platform in its own D1 (`USAGE_COUNTS_DDL`,
  `parseUsageBatch`, `recordUsage`, `listUsage`, `usageTotals`, `pruneUsage`).
  Nothing about a person is kept: no user or session id, no IP address, no query
  string, no free text; the server sets the day and the role. No other entry
  point changes.
- ed8bef2: narduk-shell: `NeFormActions`, the one action row of a form or
  dialog: right-aligned, the primary last, Cancel to its left, a destructive
  action alone at the far left in `#lead`; below 40rem it stacks full width with
  the primary on top. `NeForm`'s save bar and `NeConfirmDialog`'s footer are now
  this row, so both stack on a phone (the save bar's gap goes from 0.75rem to
  0.5rem). The rule is written down in the package's new `docs/DESIGN.md`.
  eslint-config and narduk-app-tools know the new component name, and
  libs-explorer shows it.
- Updated dependencies [ed8bef2]
  - @narduk-enterprises/narduk-app-tools@0.49.12

## 0.24.6

### Patch Changes

- 57ef357: narduk-auth: native apps can sign in with a passkey or Sign in with
  Apple and get native tokens directly, without the `/auth/native` browser page.
  `POST /api/auth/native/passkey` (`{ clientId, response }`, a challenge from
  `POST /api/auth/passkeys/authentication/options`) and
  `POST /api/auth/native/apple`
  (`{ clientId, identityToken, nonce, displayName? }`, a single-use nonce from
  `POST /api/auth/native/apple/nonce`) verify the credential as the cookie
  sign-ins do and answer like `POST /api/auth/native/token`. An Apple-only
  account with no password is accepted on the Apple route. New exports:
  `verifyPasskeyAssertion`, `resolveAppleIdentityUser`,
  `verifyNativeAppleIdentity`, and `createNativeAuth(...).issueSession`.

## 0.24.5

### Patch Changes

- 42439f2: Generated `ci.yml` runs on `ready_for_review`: the shared workflow
  defers its expensive validation on a draft, and marking the draft ready now
  re-runs it instead of leaving the check red until a push.
- ca04f61: Generated private `ci.yml` no longer passes `runner:` to the shared
  workflow. Its empty default is the same linux-ci route, so nothing moves on
  the current pin. Once the pin reaches narduk-enterprises/workflows#241, the
  shared workflow sends scheduled, nightly, Dependabot, lane-automation and
  draft runs to the linux-ci-background tier by itself.

## 0.24.4

### Patch Changes

- b3d27e0: Generated apps pin `@narduk-enterprises/narduk-maps` 0.6.0
  (FieldLayer `relief`).

## 0.24.3

### Patch Changes

- Updated dependencies [6207087]
  - @narduk-enterprises/narduk-app-tools@0.49.11

## 0.24.2

### Patch Changes

- 9cb2af8: Geo: sparse static field layers (catalog `sparse: true`). A tile
  absent at its zoom, because no archive covers it or its archive has no such
  tile, now shows its nearest ancestor instead of nothing. A fused depth product
  can then keep 10 m tiles only on the banks and let the 450 m base show through
  everywhere else. Layers without the flag behave as before.

  create-narduk-app: new apps pin the narduk-maps release with sparse layers.

## 0.24.1

### Patch Changes

- 2264655: `FieldLayer.setRange(range)`: change a field layer's stored-unit ramp
  range in place, with no tile reload, e.g. for a contrast stretch to the values
  in view. create-narduk-app picks up the narduk-maps 0.3.1 pin.

## 0.24.0

### Minor Changes

- 9c7fd3b: Stagger Dependabot across the quiet-hours window. The generator and
  `upgrade` derive each app's weekly day and time from a hash of its name
  (Mon-Fri nights, 22:00-05:45 America/Chicago, 15-minute steps) instead of
  pinning every app to Monday 06:00. `upgrade` treats a file whose day or time
  is not the app's slot as drift and rewrites it; a
  `# narduk:dependabot-schedule day=<day> time=<HH:MM>` comment is an explicit
  per-repo slot that `upgrade` keeps.
- bc88fbf: Generated `ci.yml` declares a `nightly` boolean input on
  `workflow_dispatch`, so the estate night dispatcher (fleet
  `Config/night-dispatch.json`, which replaces the late-firing `schedule:`
  crons) can start it: GitHub answers HTTP 422 to a dispatch that carries an
  input the workflow does not declare. A workflow reads it as
  `github.event.inputs.nightly == 'true'` where it used to read
  `github.event_name == 'schedule'` (narduk-enterprises/workflows README,
  "Night-dispatched runs"). The generator never writes a `schedule:` trigger
  into a workflow, and tests pin that for every generated workflow and that
  `upgrade --write` leaves a converted `ci.yml` (nightly input,
  background-runner routing, no cron) alone.

### Patch Changes

- bf0f263: narduk-maps gains a framework-free `./geo` entry for Narduk Geo
  catalog v2 on MapLibre, moved from earth-web rather than rewritten: the
  catalog loader (index → catalogs → layers, malformed layers skipped with a
  reason), terrarium and uv decode, bilinear over texels with data, the ramp
  texture with per-stop alpha, readout formatting in display units (log10
  undone), the `FieldLayer` custom WebGL2 layer, an exact PNG decoder, PMTiles
  and XYZ tile sources, frame-time helpers with cadence-aware labels and the
  prefetch policy, and `setupMapLibre` / `registerPmtilesProtocol`. `pmtiles` is
  a new dependency; `maplibre-gl` stays an optional peer and `./geo` uses only
  its types. The generator's narduk-maps pin moves with the release.

## 0.23.40

### Patch Changes

- b6457f2: narduk-seo: a production build no longer needs
  `NUXT_OG_IMAGE_SECRET`, so CI runners can build the production output without
  production secrets. The OG image signing secret now resolves per request from
  the Worker's runtime `NUXT_OG_IMAGE_SECRET`. New Nitro middleware writes it
  into that request's runtime config, so SSR signing, `/_og/` verification and
  the preview resolver use one value. With no build secret, the per-build secret
  nuxt-og-image would generate is blanked rather than baked. A Worker with no
  runtime secret fails closed: `/_og/` answers 503, and pages emit unsigned OG
  URLs. A secret supplied at build is still baked as a fallback, and the runtime
  Worker binding wins over it. The narduk-core peer floor rises to 2.34.1, the
  first release with `readWorkerRuntimeEnvValue`. The CI placeholder refusal and
  the `.narduk-build-ci` marker are unchanged.

  create-narduk-app: the generated Workers Builds runbook now lists
  `NUXT_OG_IMAGE_SECRET` and `NUXT_SESSION_PASSWORD` as runtime Worker secrets,
  not build variables.

## 0.23.39

### Patch Changes

- Updated dependencies [6c75c6a]
- Updated dependencies [296d060]
  - @narduk-enterprises/narduk-app-tools@0.49.10

## 0.23.38

### Patch Changes

- Updated dependencies [ef2f58b]
  - @narduk-enterprises/narduk-app-tools@0.49.9

## 0.23.37

### Patch Changes

- Updated dependencies [20ff0d4]
  - @narduk-enterprises/narduk-app-tools@0.49.8

## 0.23.36

### Patch Changes

- a556177: `doctor --adoption --live --expect-sha` retries the smoke route it
  grades for R5 — the build-version header and the document on that route — with
  the same bound as `verify --live --attempts`: the app's `liveProof.attempts`
  and `intervalSeconds`, otherwise 6 times 10 seconds apart, inside the
  180-second deadline. Each attempt uses a new cache-busting query so a cached
  copy of the previous release is not replayed. A stamp that still disagrees
  after that bound fails R5 with the same detail as before. A run with no
  `--expect-sha` still reads the route once.
- 8629f03: The NAC `security` check names the Dependabot alerts it counted
  (`#number package manifest`, at most eight) in its detail. The verdict and the
  counting rule are unchanged; a cell that stays red after the vulnerable
  version is gone can now be matched to the exact alerts GitHub still holds
  open.
- 0d7cc52: narduk-data client: with `trustValidatedStoreHits` on, a store hit
  that names this build's mark is no longer hashed again on read
  (riverstatus#669). The entry's key already carries the manifest SHA-256 and
  the client wrote the mark only after the bytes matched it, so the mark now
  vouches for the bytes as well as the schema walk. Every other path keeps the
  digest and the delete-on-mismatch: an unmarked entry, an entry another build
  marked, and any read with the option off. A marked entry whose bytes no longer
  decode (corrupt or truncated) is deleted and read from upstream rather than
  failing every isolate until it expires. On a 2.9 MB artifact the cold-isolate
  store-hit read drops by about one SHA-256 pass.
- Updated dependencies [a556177]
- Updated dependencies [8629f03]
  - @narduk-enterprises/narduk-app-tools@0.49.7

## 0.23.35

### Patch Changes

- f7c1c8d: narduk-core adds three opt-in options for published-data routes;
  callers that pass none see no change. `definePublishedDataHandler` takes
  `unavailableBody(error, event)`, which builds the whole 503 body for a failed
  read (a `private, no-store` 503 with the route's own error envelope) instead
  of the h3 error. A cache profile takes `sMaxAgeInCacheControl: true`, which
  writes `s-maxage` on `Cache-Control` next to `CDN-Cache-Control` for a
  contract keyed on `s-maxage`; it works inline, through
  `runtimeConfig.cache.profiles` and through `definePublishedDataHandler`.
  `readApproximateLocation(event, { includeCityRegion: true })` also returns
  `city` and `regionCode` when Cloudflare provides them (`regionCode` also comes
  from the `cf-region-code` header on the `cf-ip*` fallback). They close the
  gaps that kept riverstatus, lakestat-us and buoys on local copies.
- 49d8d4a: The generated `promote-d1` and `preview-d1` "Preserve D1 recovery
  evidence, including on failure" uploads are report-only:
  `continue-on-error: true` and `retention-days: 3`. A GitHub artifact-quota
  refusal no longer fails that job after the migration step has already decided
  the result. The migration step stays fatal. The optional R2
  `preserve-recovery` replacement is unchanged and still has no
  `continue-on-error`.
- f7c1c8d: narduk-seo adds an `omit(item, index)` option to
  `sitemapUrlsFromListing` that drops retired, draft or noindex entities before
  any builder runs; without it nothing changes.

  Behavior change for apps that set `hostAwareIndexing`: a build whose
  deployment target cannot be detected (no `NARDUK_DEPLOY_TARGET`, no
  `WORKERS_CI_BRANCH` or `CF_PAGES_BRANCH`, as in a deploy-upload build or a CI
  `build:ci`) now turns the guard on, so a non-canonical host such as a
  `workers.dev` alias gets `noindex, nofollow` where it used to get
  `index, follow`. It was off for that build only. The guard noindexes only a
  request host that differs from the canonical site host, and fails open when
  `siteUrl` is missing or local, so the canonical host stays indexable as long
  as `siteUrl` is the production origin. Apps that do not set
  `hostAwareIndexing` are unaffected. On an undetectable target a request host
  of `localhost` counts as non-canonical when `siteUrl` is a real origin, so
  `nuxt dev`, a local `build` and `preview`, and `build:ci` e2e runs of an
  opted-in app now serve `noindex` on every page, and an e2e test that asserts
  `index` there will flip. Generated apps are not affected: their
  `nuxt.config.ts` write-back always sets the target and they do not set
  `hostAwareIndexing`. To opt out, leave `hostAwareIndexing` off. The localhost
  `siteUrl` warning still prints for an explicit `production` target only. Found
  by borderwaitstat-us#218.

- c9c24ba: narduk-shell adds `NeBottomTabBar`, the phone's bottom navigation.
  Exactly one tab is lit: an exact path wins, then the longest prefix, then an
  optional `fallback`. `aria-current` is honest, safe-area padding is included,
  and a spacer plus `--ne-bottom-bar-h` keep content clear of the bar.
  `resolveBottomTabs` exposes the same lit-tab rule as a pure function. It
  replaces the hand-rolled tab bars in buoys, float-forecast, music, mybo-at-v2,
  riverstatus and operator-portal. When a page also has a `NeStickyActionBar`,
  that bar now sits above the tab bar (`--ne-bottom-nav-h`), and
  `--ne-bottom-bar-h` is the two heights summed; pages with only a sticky bar
  are unchanged. eslint-config and narduk-app-tools register the new shared
  component name.
- 2f1c822: narduk-shell adds `NeSegmented`, a control for picking one of a few
  options. It is a radiogroup with roving focus and keyboard support: arrow
  keys, Home and End move the choice and skip disabled segments. Disabled
  segments stay visible and show their reason. It has `track` and `chips`
  variants and `fill`, `scroll` and `wrap` layouts, and its tap targets are 44px
  on a phone. It replaces the hand-rolled segmented controls in
  austin-rising-runners, stonx and narduk-farm. eslint-config and
  narduk-app-tools register the new shared component name.
- f7c1c8d: narduk-ui adds `inclusive: true` to the limits `classifySignalByAge`
  takes, which makes each limit an inclusive upper bound: Live through exactly
  `live` minutes, Aging through exactly `aging`, and "void" only after `stale`.
  It is for a rule that reads "60 minutes or less". The default stays exclusive
  bounds, and the future tolerance is unchanged. Apps that offset each limit by
  a millisecond to get inclusive bounds (gonogo) can drop that.
- Updated dependencies [c9c24ba]
- Updated dependencies [2f1c822]
  - @narduk-enterprises/narduk-app-tools@0.49.6

## 0.23.34

### Patch Changes

- 8732e3e: Cut per-request and cold-isolate work on the request path
  (riverstatus#669).

  - narduk-logging: the `h3` `useLogger` builds one logger engine per distinct
    set of options and binds each request's identity with `withContext`, instead
    of creating a consola engine for every request. Records are unchanged. The
    engine's `diagnostics` counters are now shared by the requests that use it,
    and `close()` on a request logger now closes that shared engine for later
    requests with the same options (nothing in this repo calls it).
  - narduk-core: `resolveLoggingOptions` reads `LOG_LEVEL` alone instead of
    copying every Worker binding on each call, and the scheduled-jobs default
    logger is built once per isolate.
  - narduk-core: a stored narduk-data artifact is hashed once when read, not a
    second time after.
  - narduk-core: `readBoundedBody` reads a body with a declared `content-length`
    within the ceiling (and no `content-encoding`) in one call. The ceiling is
    still checked on the bytes received.

- 7b2807a: narduk-core: with the `security.headers` preset on, non-HTML
  responses (API, sitemap, robots) now carry the preset's `Permissions-Policy`.
  Under `enforce: true` they also get a nonce-free copy of the preset CSP.
  nuxt-security sets both only on rendered documents, so these responses
  previously served neither. HTML responses and headers that are already set
  (route rules, handlers) are left untouched. The serialiser is exported from
  `./server/non-document-security-headers`. After upgrading, delete the
  app-local copies in riverstatus, borderwaitstat-us, lakestat-us and gonogo
  (#1216).
- bddb82f: narduk-core adds explicit-import helpers the fleet kept hand-rolling:

  - `shared/utils/text`: `slugify`, `plural`, `pluralWord`, `ordinal`,
    `initials` and `escapeRegExp`.
  - `shared/utils/numbers`: `clamp` and `median`.
  - `shared/utils/zoned-date`: `zonedDateParts` and `zonedDateKey`, which
    compute local-day keys in a named zone.
  - `app/media-query`: a hydration-safe `useMediaQuery`.
  - `app/download`: `downloadFile`, which revokes the object URL on the next
    task.

  None of them is auto-imported, so existing app copies keep working.

- Updated dependencies [f7ff5a0]
  - @narduk-enterprises/narduk-app-tools@0.49.5

## 0.23.33

### Patch Changes

- 6f9ff53: Accept `runner-upload` alongside `workers-builds` in the canonical
  narduk-v1 deployment parser and JSON Schema projection. Preserve existing
  generator defaults, normalization, refinements, promotion, migration, live
  proof and rollback declarations.
- Updated dependencies [6f9ff53]
  - @narduk-enterprises/narduk-app-tools@0.49.4

## 0.23.32

### Patch Changes

- db4433a: Add complete D1 recovery preservation through an existing approved CI
  artifact route with authenticated readback. Offer explicit opt-in generator
  snippets while preserving default uploads and credential exposure.
- Updated dependencies [db4433a]
  - @narduk-enterprises/narduk-app-tools@0.49.3

## 0.23.31

### Patch Changes

- c5212f3: Require the observed GitHub web-flow committer identity as well as
  Dependabot author identity and verified signatures before merging dependency
  updates.
- 1cf34c4: Pick up `@narduk-enterprises/narduk-auth` with the portable passkey
  ceremony module.
- 5ead2ce: Allow verified standalone Dependabot minor and patch updates to merge
  after exact-head CI, while keeping weekly version groups explicitly separate
  from security updates.
- Updated dependencies [f86581f]
  - @narduk-enterprises/narduk-app-tools@0.49.2

## 0.23.30

### Patch Changes

- Updated dependencies [ad0e581]
  - @narduk-enterprises/narduk-app-tools@0.49.1

## 0.23.29

### Patch Changes

- Updated dependencies [c59b4b0]
  - @narduk-enterprises/narduk-app-tools@0.49.0

## 0.23.28

### Patch Changes

- 6e69d58: Adoption R4 honours a recorded portal `foundation_exception` row. A
  failing foundation item that an unexpired row names (explicit per item;
  `expires_on` is the last covered day on the report's own clock; a row scoped
  to other repos covers nothing) is no longer counted against R4, which says
  which decision and issue cover it. The item's own status stays `fail`,
  `unknown` is never covered, and item 7 stays not-applicable. The row is read
  from the portal with `OPERATOR_PORTAL_FOUNDATION_EXCEPTION_TOKEN`; with no
  credential, an error, a malformed or ambiguous row, R4 behaves exactly as
  before. Never read from the checkout.
- Updated dependencies [6e69d58]
  - @narduk-enterprises/narduk-app-tools@0.48.0

## 0.23.27

### Patch Changes

- b0b3ada: narduk-analytics: every event now carries `capture_origin`
  (`browser|server|synthetic`) and `analytics_sdk_version` beside `app_id`,
  `site`, `build_version` and the schema version; dev and test builds warn when
  `app_id` falls back to the hostname or a browser event has no `$session_id`.
  Deferred initialization no longer loses the landing pageview (#1906): captures
  expire one by one, `interaction` never expires them, and a full queue evicts
  the oldest non-pageview capture instead of failing the visit.
  `useAnalytics().diagnostics` exposes bounded delivery counters, and events
  held before init carry `analytics_queue_delay_ms` and
  `analytics_load_strategy`. The default ingest host is `https://p.nard.uk`
  (#2048); explicit overrides still win. `buildServerCaptureProvenance` stamps
  server and synthetic captures.

  narduk-core: `runtimeConfig.public.posthogHost` defaults to
  `https://p.nard.uk`; the CSP still allows PostHog Cloud for an explicit
  override.

- cb8c5cb: narduk-core: `holdEdgeCacheWrites` is typed as Nitro's
  `NitroAppPlugin`, so `defineNitroPlugin(holdEdgeCacheWrites)` typechecks in an
  app (2.40.0's looser hook shape returned `unknown`, which Nitro's
  `afterResponse` rejects). It now finds the request's `waitUntil` through
  `resolveWaitUntil`, which also reads the Cloudflare context.
- Updated dependencies [caaaf7d]
- Updated dependencies [6d9174f]
  - @narduk-enterprises/narduk-app-tools@0.47.3

## 0.23.26

### Patch Changes

- cfa8731: narduk-core: shared client caching, extracted from stonx.

  - `app/resource-cache`: `createResourceCache`, a keyed cache for Pinia stores.
    It shares one in-flight read per key, serves fresh data within `staleMs`,
    backs off with `retryMs`, and makes `invalidate` retire reads already out.
    Entries are tagged with the actor epoch and id, and hydrated SSR entries
    count as fresh. It also adds `createResourcePoller`: one visibility-aware
    timer per key, however many components poll it.
  - `app/cached-store`: `defineCachedStore`, which wires the cache to Pinia and
    Nuxt hydration, and `useResourceIdentityStore`, which retires reads on an
    identity change.
  - `app/server-prefetch`: `onHydrationSafeServerPrefetch`, a server prefetch
    that keeps `useId` equal across hydration (stonx#1356).
  - `useIntervalRefresh` gains `pauseWhenHidden`: no ticks from a hidden tab,
    and one catch-up read on return. The default is unchanged.
  - `server/edge-cache`: `createEdgeCache`, the Cache API tier for code with no
    request event. Its background puts are held by `holdEdgeCacheWrites` through
    `waitUntil`, or by the request's own `waitUntil` when it is passed an event.
    `server/edge-cache-storage` is a Nitro `cache` storage driver on the same
    tier.

  None of the new names is auto-imported.

## 0.23.25

### Patch Changes

- Updated dependencies [9b599b1]
  - @narduk-enterprises/narduk-app-tools@0.47.2

## 0.23.24

### Patch Changes

- 1922b30: narduk-core `nardukCore.htmlCache` gaps for app-local cache swaps,
  source-compatible with existing `{ routes: string[], ttlSeconds }` configs: a
  route entry may be `{ path, ttlSeconds }` with its own TTL (the first matching
  entry wins); `skipHtmlCache(event)` (Nitro auto-import) and
  `useSkipHtmlCache()` (app composable, no-op in the browser) mark a render as
  not storable (`x-html-cache: skip`); a render with
  `event.context.nardukPreferencesInfluenced === true` is never stored; nothing
  is read or written when `runtimeConfig.public.previewSafeMode === true`; paths
  over 200 characters (`HTML_CACHE_MAX_PATH_LENGTH`) always render.

## 0.23.23

### Patch Changes

- 0babbd0: narduk-auth: Google sign-in (OIDC code flow with PKCE, state and
  nonce, ID token verified against Google's JWKS) and passwordless email-link
  sign-in on the local backend, on D1 and Postgres. Both are off until
  configured (`AUTH_LOCAL_PROVIDERS=google` with
  `AUTH_GOOGLE_CLIENT_ID`/`AUTH_GOOGLE_CLIENT_SECRET`;
  `AUTH_EMAIL_LINK_SIGNIN`). Apply migration
  `0006_identities_and_signin_links.sql` (D1 rebuilds `auth_email_links`).
- 4887002: Type both exception-reporting injections against their common
  structural client contract. This keeps consumer Nuxt typechecks working when
  dynamically provided analytics injections are inferred as unknown, without
  changing transport priority or delayed-client behavior.
- Updated dependencies [8faf6b3]
  - @narduk-enterprises/narduk-app-tools@0.47.1

## 0.23.22

### Patch Changes

- 736e874: Nonce-based `script-src` without `'unsafe-inline'`. New
  `@narduk-enterprises/narduk-app/server/csp-nonce`: `getCspNonce(event)` mints
  a per-request nonce and `installCspNonce(nitroApp)` stamps it on every
  `<script>` of a Nuxt-rendered page (the inline hydration payload and import
  map included) and makes that HTML `private, no-store`. `buildSecurityHeaders`
  / `applySecurityHeaders` take an optional `nonce`, added to `script-src` of
  both CSPs with `'unsafe-inline'` dropped there. Opt-in: without a nonce
  nothing changes. `pnpm prove:nonce` proves it against a real Nuxt build.

## 0.23.21

### Patch Changes

- 0324b3a: `db migrate-deployment` accepts a second write context. Besides a
  successful same-repository `workflow_run`, a `push` or `workflow_dispatch` on
  the production branch may migrate the commit it runs on (`GITHUB_SHA` equals
  `--sha`) when `--gate-verified "<gateCheck>@<sha>"` names exactly
  `deployment.promotion.gateCheck` and `--gate-workflow` names the CI workflow
  file, and the tool itself reads GitHub (`GITHUB_TOKEN`: `actions`, `checks`,
  `pull-requests` read, on the manifest's repository only) and finds that
  workflow's newest run on the commit green (check run -> check suite -> Actions
  workflow run of that file, trusted event, ordered by `run_number`, never
  `started_at`), or a same-repository pull request that merged as that commit
  with an identical tree. A red or running newest run, a tie holding a red, any
  API error, a missing token, a differing `GH_REPO`, a preview target or a
  bundle refuses. `--check-context` runs that proof alone, with no Cloudflare
  credential and no write; it reports a gate that is not green and fails on
  anything else that would refuse a write (including an unreadable GitHub).
  Fixes operator-portal#2791, where a promote workflow on `push` could never
  apply a pending migration.
- Updated dependencies [0324b3a]
  - @narduk-enterprises/narduk-app-tools@0.47.0

## 0.23.20

### Patch Changes

- 512d454: Make a local MapKit map easy to get running.

  - `narduk-app dev --mapkit -- <command>` runs the child under the shared
    MapKit signing persona (`nvault run -p apple -e prd -c mapkit-signing`), so
    a map app's dev script names no selector. The retired-Doppler migration
    message now names it.
  - The Nuxt token route prints a one-time fix to the server console when it
    answers `503` (names the missing `APPLE_*` variables), `500` (key not
    PKCS#8, or a stale value in wrangler vars or `.dev.vars`), or `403` for a
    loopback host that `nardukMapKit.allowedHosts` leaves out. Names only, never
    values.
  - New runbook: `packages/modules/narduk-mapkit/docs/local-development.md`.

- Updated dependencies [512d454]
- Updated dependencies [922e148]
  - @narduk-enterprises/narduk-app-tools@0.46.0

## 0.23.19

### Patch Changes

- 6a0c7dd: Add the `./server-health` entry: a Nitro `error` hook that records
  unhandled 5xx errors to D1 with stack-hash dedupe, a per-isolate throttle and
  a row cap; a cron heartbeat helper (`runWithHeartbeat`); and the `jobState`
  staleness rule (stale past twice the interval). Apps keep their own
  migrations, job names and intervals.
- 92fd524: Add `@narduk-enterprises/narduk-app/server/security-headers`:
  `buildSecurityHeaders()` and `applySecurityHeaders()` give any h3/Nitro app
  the baseline response headers (nosniff, frame options, referrer policy, HSTS
  on https, optional Permissions-Policy and `X-Robots-Tag`) and an
  app-allowlisted Content-Security-Policy served only as report-only.

  The generator's pinned `narduk-auth` moves with its `narduk-app` dependency.

- Updated dependencies
  - @narduk-enterprises/narduk-app-tools@0.45.6

## 0.23.18

### Patch Changes

- cd278d5: Add web-app audit rules. `core` now reports redirect-like query reads
  that skip a same-origin guard (`narduk/require-safe-redirect-query`, with
  `guards`/`params` options), native `alert`/`confirm`/`prompt` in app code, and
  `vue/no-v-html` without the community layer. `design-system` reports `vh` in
  inline styles (`narduk/no-viewport-vh-units`). The raw palette, arbitrary
  colour and `vh`/`screen` class bans move from
  `better-tailwindcss/no-restricted-classes`, which switched itself off when
  `tailwindcss` did not resolve from the lint cwd, to
  `narduk/no-restricted-utility-classes`, which needs no Tailwind and now sees
  variants (`hover:text-slate-500`), `!` and `/opacity` modifiers, and arbitrary
  colours. `createAppLintConfig` takes `allowedRawPaletteFiles` for chart
  palettes. A native `<header>` in a page is no longer reported. The opt-in
  `a11y` pack knows Nuxt and Nuxt UI links, labels and controls, and replaces
  upstream's static-element rules with `narduk/no-static-element-interactions`.
  Each is `warn`, so an app that adopts this version can go red until its
  findings are fixed.

  `narduk-auth` annotates `AuthExchangePanel.vue`'s `next` read, which its
  exchange route sanitizes server-side, for the new redirect rule.

- 2b3b75e: Add four web-app audit subpaths. `http-contracts` (no Playwright
  import, runs in a plain-Node deploy smoke) checks security headers (HSTS,
  enforced CSP and `frame-ancestors`, `nosniff`, `Referrer-Policy`, `noindex`
  off production) and that an unauthenticated protected API answers 401 JSON and
  an unknown path 404 rather than a redirect to sign-in.
  `playwright/console-guard` is an automatic fixture that fails a test on
  `console.error` or `pageerror`, built on `createConsoleTracker`, which gains a
  backwards-compatible `levels` option. `playwright/layout` checks horizontal
  overflow at 320px and WCAG 2.2 touch-target size against a per-surface
  baseline, asserted in both directions. `d1-migration-lint` flags money-named
  REAL/FLOAT/DOUBLE/NUMERIC/DECIMAL columns and `DROP TABLE`, `DROP COLUMN` and
  `RENAME` statements, with hash-pinned allowances that go stale when nothing
  matches them.
  - @narduk-enterprises/narduk-app-tools@0.45.5

## 0.23.17

### Patch Changes

- 0ba5cb8: Add three reusable shipped-design patterns: NeSettle (PACC·TRAC’s
  one-shot card arrival), NeTimelineHero (TX Spends’ number-led period
  selector), and NeStatementHero (KZFR’s current-state statement). Include
  reduced-motion behavior, responsive layouts, honest data gaps, typed props,
  design cards and complete Explorer examples. Update shared-component ownership
  inventories.
- da0d75c: `versions-promote` refuses (stale-promote) when production has no
  single visible live version (split traffic, or a live version outside the
  listed window), unless `--force`. `ship` re-reads production before a
  failed-proof rollback and never rolls back over a version another writer
  deployed. `ship -m` checks the deploy token and Access variables before
  committing, and undoes its commit on any refusal or error before the push.
  `ship` treats `*API_KEY*` environment values (except `NUXT_PUBLIC_*`) as
  secrets in the public-asset leak scan. A derived staging config refuses a
  production Durable Object binding that names another Worker (`script_name`).
  `db migrate`/`db status` check the database id bound in `--wrangler-config`
  against contract-owned databases. The node fetch transport drops
  `authorization`, `cookie` and `proxy-authorization` on a cross-origin
  redirect.
- 873c869: Reject backslash and control characters in normalizeDemoRedirectPath,
  match the hard-coded /api/owner-tag CSRF skip without its query string, return
  404 when a local cdn-cgi image path dot-segments out of /_og/, and pin the
  192.0.0.9/.10 SSRF exception with a comment and table test.
- fa247c2: readRawJsonBody now refuses non-JSON content types and bodies over 1
  MiB; upgrade keeps the old CI pin when the caller grant cannot be widened;
  Dependabot npm open-pull-requests-limit is 2 again.
- 5ee4d42: narduk-app: apiErrorMessage ignores a non-string message, and
  readAppCookie keeps the first duplicate, unquotes values and cannot return a
  prototype member. create-narduk-app: the database flag is read past comments
  in either quote style, the GitHub Packages Dependabot file carries the
  toolchain ceilings and cooldown exclusion, `narduk:unmanaged` now protects
  package.json, and upgrade no longer throws on a scoped name, a low
  localDevNuxtPort or an uppercase capability. narduk-ui: a missing tile's
  reason is not colored as a change, an unknown chip state renders void, and a
  bad `decimals` falls back instead of throwing. narduk-charts: README and
  SECURITY now describe the pnpm workflow. design-system-build: the preview
  sanitizer rejects every @import, remote url() and external form/href/srcset, a
  planned card must author and render its own id, a failed swap keeps the
  previous preview, and a stale .output is refused.
- cbb7b84: Stop the unfurl fetcher retrying a 429 under other crawlers'
  User-Agents, cap the in-isolate auth rate-limit map and the SSE connection
  registry (registerSSE takes an optional abort signal), cancel an oversized
  declared-length body, keep D1 cache rows inside their stale window
  (cleanExpiredCache takes an optional staleWindowSeconds), stop guessing D1 for
  a scheduled event without runtime config, refuse an API key whose expiry is 0,
  make the rate-limit exemption ignore dot-segment paths, make a Set-Cookie
  written after a cache profile no-store, and decide fetch-header same-origin by
  resolving the URL so protocol-relative URLs are not marked and absolute
  same-origin URLs are.
- d0d2242: `versions-promote` reads the live version with the strict reader:
  tied or undated newest deployments refuse (stale-promote) unless `--force`. An
  unnamed `deploy rollback` refuses them too. `deploy rollback` refuses a
  `pull_request` (or other non-promote) event, as `versions-promote` does.
  `versions-promote` refuses (staging-not-proven) when
  `Config/cloudflare-app.json` exists but does not parse, instead of dropping
  the staging gate. The staging gate searches up to the default version window
  and no longer calls a live version missing from the listing untagged.
  `deploy versions-upload` refuses a caller `--message` inside a Workers Build,
  so the branch label promote trusts comes from `WORKERS_CI_BRANCH`. Migration
  files sort numerically (`9999` before `10000`), and a migration source the
  ledger would not keep (anything but `app`, `app:*`, `package:*`, `@scope/*`)
  is refused before its first apply. `verify --live` refuses a health, smoke or
  edge path that resolves to another origin. Foundation: the comment stripper
  behind items 14 and 15 skips string contents, and item 12 reads single-quoted
  `binding` and `account_id` in `wrangler.toml`.
- 82f5b78: Security fixes: the layer session cookie is `Secure` unless the Host
  is `localhost` or `127.0.0.1` over plain HTTP (narduk-libs#2001); the CSRF
  skip for API keys accepts every `Authorization` spelling the key parser
  accepts; the `SESSION_PASSWORD` alias is seeded into
  `runtimeConfig.session.password` like `NUXT_SESSION_PASSWORD`;
  `enforceRateLimitPolicy` keys on `cf-connecting-ip` or the socket and no
  longer trusts the first `X-Forwarded-For` entry, and a throwing Cloudflare
  rate-limit binding falls back to the in-isolate limiter instead of a 500.
- f65cef9: Add the round-8 feel primitives to narduk-shell: `useUndoToast()` (a
  7 second Undo toast with a countdown bar and a promise of `undone` or
  `committed`, on the Nuxt UI toaster), `useTimeAgo()` and `NeRelativeTime` (one
  shared 30 second ticker, `<time datetime>` with an absolute title, relative
  while recent and a date after a week), `NePriceCell` (a fixed-width tabular
  figure whose up/down tint changes colour only), `NeStickyActionBar` (the phone
  bottom call to action with safe-area padding and a matching spacer), `NeTabs`
  and `useRouteTab()` (`?tab=` kept with `router.replace`, roving focus, the
  active tab scrolled into view), a global `:focus-visible` ring (2px accent
  outline, 2px offset; it replaces the browser default ring in every consuming
  app, so expect a visible change on focused controls) and the `.ne-safe-top` /
  `.ne-safe-bottom` utilities. Every addition is new surface; no existing export
  changes. Add `usePageSeo()` and `buildPageTitle()` to narduk-seo for the
  `Page · Site` browser title. Update the shared-component inventories and
  Explorer examples.
- Updated dependencies [0ba5cb8]
- Updated dependencies [da0d75c]
- Updated dependencies [d0d2242]
- Updated dependencies [f65cef9]
  - @narduk-enterprises/narduk-app-tools@0.45.5

## 0.23.16

### Patch Changes

- 8e2d8a6: Generated GitHub jobs now install from a fresh job-owned pnpm store.
  The public CI jobs and the D1 migration templates (`ci-d1-bundle.job.yml`,
  `preview-d1.yml`) create a unique directory under `RUNNER_TEMP` and export it
  as `NPM_CONFIG_STORE_DIR` through `GITHUB_ENV`, so the nested install inside
  `cf:build` uses the same store instead of the runner's persistent one. The
  install step refuses to run unless `pnpm store path` resolves inside that
  directory (a `pnpm-workspace.yaml` `storeDir` would otherwise win), then runs
  the unchanged `pnpm install --frozen-lockfile`. The migration templates also
  run `pnpm exec narduk-app --help` from `apps/web` right after the install, so
  a CLI that cannot load fails before any D1 or promotion step. Newly generated
  apps and copied templates only; no existing app is changed, and a lane's own
  worktree install keeps its shared default cache. Refs
  narduk-enterprises/agent-infrastructure#3549.

## 0.23.15

### Patch Changes

- ea99814: Add Line activeIndex/pointHover events for pointer and keyboard
  interaction, plus formatYTick/formatXTick aliases and opt-in drawOnVisible
  animation for Line and Bar. Preserve existing formatter and animation
  defaults. Document and prove finished fixed-width SSR with animate=false,
  light-only dark=false, and fractional point annotations between samples.
- fe63fd8: Pin `@nuxt/image` to 2.1.0 in narduk-core. 2.2.0 registers a server
  auto-import whose `from` is an object, which nitropack 2.13.5 cannot resolve,
  so `nuxt typecheck` crashed with `input.replace is not a function` in every
  generated app. Also document the widened `@nuxt/ui` peer range in the
  narduk-auth and narduk-core READMEs.
- fe63fd8: Widen the `@nuxt/ui` peer dependency from exactly `4.11.1` to
  `>=4.11.1 <5`, matching narduk-core and narduk-auth, so apps on Nuxt UI 4.12
  can install these packages (narduk-libs#1981).
- Updated dependencies [fe63fd8]
  - @narduk-enterprises/narduk-app-tools@0.45.4

## 0.23.14

### Patch Changes

- b67ae79: Pins the released `@narduk-enterprises/narduk-core`, `narduk-ai` and
  `narduk-auth` versions that follow the `getClientIp` `trustFlyClientIp`
  option.
- 2b280db: `foundation:check` reads the Nuxt app's own wrangler config. In a
  hybrid repo (a data-plane Worker's `wrangler.jsonc` at the repo root, the Nuxt
  app under `web/` or `apps/web/`), item 1.2 and the other items that resolve
  the app's wrangler config now judge `web/wrangler.jsonc` against the web app's
  `Config/cloudflare-app.json`, instead of demanding the root Worker's bindings
  there. A Nuxt app with no wrangler config of its own still falls back to the
  first config at a known path (narduk-libs#1967).
- Updated dependencies [2b280db]
  - @narduk-enterprises/narduk-app-tools@0.45.3

## 0.23.13

### Patch Changes

- e3345c2: An existing app can adopt narduk-core and narduk-auth on Postgres.
  `nardukCore.postgresSchema` (default `public`) puts every core and auth table
  in a named schema, so an app-owned `public.users` or `public.api_keys` of
  another shape is never touched (narduk-libs#1953). Three more opt-outs, each
  defaulting to today's behaviour (narduk-libs#1940):
  `nardukCore.csrf.enabled: false` turns the CSRF middleware off,
  `nardukCore.health: false` leaves `/api/health` to the app's own route, and
  `@nuxt/ui` is now a peer range (`>=4.7.1 <5`) instead of a pinned core
  dependency. With default options behaviour is unchanged for D1 and Postgres
  apps, with two things to know: an app that uses the UI modules (`coreModules`
  on) must now list `@nuxt/ui` itself, since core no longer pulls it in
  (generated apps already do), and `runtimeConfig.nardukCsrf.enabled` and
  `runtimeConfig.postgresSchema` are new keys. A hand-written Vitest alias for
  `#narduk-core/schema` that points at `pg-schema.ts` also needs
  `#narduk-core/postgres-schema` (apps that read `.nuxt/tsconfig.json` through
  `nuxtVitestAliases()` get it automatically).

## 0.23.12

### Patch Changes

- 0aab145: Ship Postgres DDL and a Postgres runtime for narduk-core and
  narduk-auth, so an app on `databaseBackend: 'postgres'` (Hyperdrive) can run
  narduk-auth's local backend. narduk-core adds `runtime/drizzle-pg/0000`–`0008`
  (exported as `./drizzle-pg/*`), and narduk-auth adds `drizzle-pg/0001`–`0005`
  plus Drizzle Postgres schemas selected through a new `#narduk-auth/schema`
  alias at `modules:done`; apply core's set first, in separate migration
  ledgers. Both sets are proven against a real PostgreSQL 17 (catalog diff
  against the Drizzle schemas, plus an integration test of login, lockout,
  sessions, email links, Apple linking, passkey storage, MCP OAuth KV, native
  sessions, API keys and notifications). Postgres epoch-second columns are
  `bigint` (`sessions`, `kv_cache` and `api_keys` `expires_at` were `integer` in
  `pg-schema.ts`, which overflows in 2038; no Postgres migration existed to
  apply), and `auth_oauth_kv.key` is `COLLATE "C"` so prefix range scans are
  byte-ordered under any database collation. D1 behaviour and migrations are
  unchanged. A bcrypt hash imported from Supabase verifies as-is and is rehashed
  to PBKDF2 on first login.

## 0.23.11

### Patch Changes

- 281c832: Read individual runtime environment values without copying every Node
  environment entry and Worker binding. Preserve Worker precedence, explicit
  empty values, scalar conversions, and fallback behavior; full environment
  overlays remain unchanged.
- 748628d: Keep automatic stale-chunk recovery scoped to failed route
  navigation. Optional async component preload errors now reach their local
  error boundaries without forcing a document reload; route failures retain the
  destination and reload loop guard.

## 0.23.10

### Patch Changes

- d07122f: Block SEO, backlink and scraper crawlers by default. narduk-core adds
  a `00-0-bot-block` server middleware that answers `403` (cacheable for a day,
  no render, no I/O) to SemrushBot, AhrefsBot, MJ12bot, DotBot,
  SERankingBacklinksBot, DataForSeoBot, BLEXBot, Barkrowler, serpstatbot,
  PetalBot, Bytespider, MochiImageCrawler, SeekportBot, MegaIndex, Linkdex,
  AwarioBot, ImagesiftBot and Timpibot, exports the list as
  `DEFAULT_BLOCKED_BOTS` from
  `@narduk-enterprises/narduk-core/shared/bot-block`, and adds
  `nardukCore.botBlock: { enabled, extra, allow }` (`false` opts out).
  `/robots.txt`, `/api/health`, search engines, social preview fetchers, uptime
  monitors, scripts and requests without a User-Agent are never blocked.
  narduk-seo emits matching `Disallow: /` robots.txt groups from the same list
  and the same option, and now needs narduk-core 2.34 or newer.

## 0.23.9

### Patch Changes

- 22d6aea: Emit an explicit public npm registry default alongside the estate
  scope so Dependabot avoids probing the mirror for public packages. Limit npm
  version updates to one open grouped PR while preserving the safe and majors
  groups.
- 33e2a4d: Resolve the required staging deployment declaration through the
  shared app-config resolver, including portal-only checkouts. Preserve staging
  authority checks and return invalid-config before Worker I/O when the selected
  declaration is unreadable.
- 30a4c0b: Resolve existing checkout declarations through the shared app-config
  resolver during upgrade. Honor portal mode, retain offline file inference, and
  report unreadable declarations instead of silently guessing the app shape.
- a6c3cb2: Read promotion deployment metadata through the existing bounded
  Cloudflare API client when an account and deploy token are available, avoiding
  Wrangler startup for eligibility and supersede checks. Preserve the CLI
  fallback and all guards.
- Updated dependencies [33e2a4d]
- Updated dependencies [a6c3cb2]
  - @narduk-enterprises/narduk-app-tools@0.45.2

## 0.23.8

### Patch Changes

- 238f603: Stop generating the GitHub-hosted workflows that tripped the Operator
  Portal's runner-policy drift gate in every new app. The generator no longer
  emits `.github/workflows/copilot-setup-steps.yml` (the Copilot coding agent is
  not used in the estate; its `ubuntu-latest` job never ran) and the private
  `ci.yml` no longer carries the hosted `Runner group onboarding` job
  (`ubuntu-24.04`). A missing runner-group assignment is now caught centrally by
  the portal's runner-queue-eligibility gate; the generated README tells the
  author to run `scripts/register-app` before the first push.
  `copilot-setup-steps.yml` is removed from the `upgrade` managed set; `upgrade`
  has no removal mechanism, so an app deletes its existing copy by hand. Patch:
  removes generated output only; the generator's internal helpers
  `createCopilotSetupWorkflow`, `createRunnerOnboardingScript` and the
  `RUNNER_ONBOARDING_*` constants are gone, no consumer-facing API changed.
- df2ac51: Bundle the icons the package's own components name into the
  `@nuxt/icon` client bundle. The module scans Nuxt layers only, so an icon such
  as `lucide:arrow-up-down` (`NeSortHeader`) was loaded through
  `/api/_nuxt_icon` while a page rendered, and a cold worker waited out the
  module's 1500 ms timeout on the first page that used one
  (operator-portal#2757). Each package now adds its runtime's Lucide icons
  through `icon:clientBundleIcons`.

## 0.23.7

### Patch Changes

- 839112a: Add shared Unicode word matching and an equivalent SQLite predicate
  for source-bounded search before counting and pagination.

## 0.23.6

### Patch Changes

- 3337e26: Add `NeMessageProse`: what an agent or a bot wrote, formatted instead
  of showing `**`, backticks and bullet markers. Block mode is `NeProse` on
  `messageProseBlocks()` in a compact skin that takes its type, leading and ink
  from its container, with an optional measured `clamp` (lines) and a Show more
  / Show less button that exists only when the text overflows. Inline mode
  (`mode="inline"`) renders one line of bold, em, code and links for a title,
  option, table cell or log line, with `title` set to the plain text. Only
  `https:` links are links (new tab); every other link renders as its text. New
  exports: `messageProseBlocks`, `messageProseInline`, `messageProseText`,
  `unflattenLists`, and the `NeMessageProseProps`, `NeMessageProseMode` and
  `MessageProseOptions` types. `eslint-config` and `narduk-app-tools` learn the
  new shared component name, `libs-explorer` shows it; `create-narduk-app` pins
  the new shell.

## 0.23.5

### Patch Changes

- 0be27db: `bounce-guard.css` (desktop overscroll guards, ported from
  harbor#801) now loads by default with `@narduk-enterprises/narduk-shell`, so
  every shell app gets no rubber-band, no swipe-to-history and no scroll
  chaining without opting in. It only makes the page unscrollable on a document
  that contains a `[data-app-shell]` element; a page with no shell keeps natural
  scrolling. An app that wants page scrolling inside a shell opts out with
  `nardukShell: { bounceGuard: false }`.
- a9e7b5b: `narduk-mapkit`: callouts behave, and pins are reachable.

  `<AppMapKit>`:

  - A callout is dismissed by a tap on empty map (`dismissOnMapClick`) and by
    `Escape` (`dismissOnEscape`), both on by default. Escape returns focus to
    the pin when focus was in the map, and the slot's `close()` returns it too
    instead of dropping it on `<body>`. An Escape aimed at a control elsewhere
    on the page is left alone.
  - `calloutKeepInView` (default on) measures the callout and keeps it inside
    the map: it flips to the side with room, slides along an edge instead of
    being clipped, and writes `--mapkit-callout-caret-x` so a caret keeps
    pointing at the pin. A map or callout that cannot be measured keeps the
    plain placement. `MapKitCalloutHostLayer` takes `keepInView` and entries
    carry `layout`.
  - `pinHitArea` grows each pin's tap target to 44 px (or a given size) without
    moving the glyph; `expandMapKitHitArea` and `MAPKIT_MIN_HIT_TARGET` are
    exported from `./geometry`.
  - `pinNavigation="roving"` makes the pins one Tab stop with arrow-key, Home
    and End movement; `nextMapKitRovingKey` is exported from `./geometry`. The
    default `'tab'` is unchanged.
  - `itemTooltip` shows an accessible hover and focus tooltip;
    `MapKitHoverTooltip` / `createMapKitHoverTooltip` are exported from
    `./client`.
  - The pin geometry helpers (`mapKitAnchorOffset`, `mapKitCalloutAnchorOffset`,
    ...) are now reachable from `./geometry` for apps that place their own
    markers.

  Fixes folded in from review: the callout is fitted again once its teleported
  content has a size (a `ResizeObserver` on the host and a re-measure on the
  next tick), a tap that lands on a pin or open callout, or that follows a pin's
  own selection within 400 ms, no longer dismisses the callout it just opened,
  `calloutFollowSelection: false` makes Escape and map-click dismissal no-ops,
  one Escape closes a shown tooltip before the callout, the Escape listener is
  removed from the document it was added to, and a removed pin detaches its
  tooltip listeners.

  **Warning: `dismissOnMapClick`, `dismissOnEscape` and `calloutKeepInView` are
  on by default.** An app that already closes its own callout on `map-click` or
  Escape, or that draws its own callouts, changes behaviour on upgrade: set
  `calloutFollowSelection` to `false` (Escape and map-click dismissal then do
  nothing), or pass the three props as `false`.

  Behaviour change: with `calloutKeepInView` on, a callout that would have
  overflowed an edge now stays inside it, and the host is positioned by its
  top-left corner (the anchor is still `position` in the slot scope). Pass
  `:callout-keep-in-view="false"` to keep the old placement.

- 556a457: MapKit loads without an app-level CSP workaround, and pins land where
  `pinGeometry` says (narduk-libs#1908).

  **narduk-core** adds `'wasm-unsafe-eval'` to `script-src` for every app that
  lists `@narduk-enterprises/narduk-mapkit` (or its `/nuxt` subpath, or the
  frozen `-nuxt` adapter) in `modules`, on either baseline and wherever the
  module sits in the list. MapKit JS 6.1 compiles `astc-loader.wasm`; without
  the keyword every map load logged a `CompileError` and MapKit fell back to a
  slower path. The keyword allows WebAssembly compilation only, never JS eval.
  An app that added `allow: { script: ["'wasm-unsafe-eval'"] }` can drop it (a
  duplicate is merged).

  **narduk-mapkit** fixes the pin anchor at its root. MapKit JS centres an
  annotation on the coordinate with its bottom edge on it and then moves it by
  the **negative** of `anchorOffset` (measured on 6.0.128 and 6.1.182); 2.1.0
  assumed the top-left lands on `projected + anchorOffset`, and its fake agreed,
  so every test passed. `mapKitAnchorOffset` now solves
  `anchorPoint - (width / 2, height) - appOffset`, the callout points at the
  pin's top-centre whatever the anchor (a `top-left` pin's callout was up to
  ~225 px too far east), and the `./testing` fake places elements the way MapKit
  does. New: `anchor` also takes an explicit `{ x, y }` point, and
  `mapKitCalloutAnchorOffset` and `mapKitCoordinateWithinPin` are exported from
  the geometry module.

  **Breaking (3.0.0), visible on screen:** every pin with a `size` is now placed
  differently from the previous library output, the default `bottom-center` pin
  included. 2.1.0 handed MapKit `(-width / 2, -height)` for a sized
  `bottom-center` pin; the library now hands it `(0, 0)`, MapKit's own default,
  so the pin moves by `(width / 2, height)` on the screen. A `top-left`,
  `center`, `top-center` or `{ x, y }` anchor, or an app `anchorOffset`, moves
  it by the difference between the old and new maths. A pin with no `size` is
  unchanged.

  An app that compensated for the old output has to adopt before it upgrades:
  pass the point that marks the place (`anchor: 'center'`, or `{ x, y }`), and
  drop its hand-measured offsets and its callout correction. Known consumers
  that shift until they do:

  - float-forecast, whose offset is `(-21, -34)`;
  - borderwaitstat-us, 6, 8 and 12 px west depending on the pin;
  - lakestat-us, 15 px west;
  - bluebonnet, 9 px west;
  - the Wave Transit concept breaks until it adopts (its `calloutShift`
    workaround and the app-level CSP `allow` entry go away).

  `docs/api-2.1.md` §c.3 and §d item 8, which said `'wasm-unsafe-eval'` was not
  needed, are corrected.

  This is why `narduk-mapkit` is a major release. The README has a "Migrating
  from 2.x to 3.0" section covering the anchor model, the callout dismissal
  defaults that arrive with the callout changes in the same release, and
  dropping the app-level `'wasm-unsafe-eval'`.

- d714340: `narduk-mapkit`: moving markers, measured zoom tiers,
  viewport-bounded annotations and a polite poller.

  From `./client`:

  - `MapKitMovingMarkerLayer` (and `createMapKitMovingMarkerLayer`) keeps one
    annotation per id and glides each to its new fix with one
    `requestAnimationFrame` loop, optionally along its route line (`lines`). A
    first fix, a hidden tab, `prefers-reduced-motion` and a jump longer than
    `maxGlideMetres` snap instead of gliding; returning to a hidden tab finishes
    every glide. The heading is unwrapped so it turns the short way and ignores
    GPS noise. `setTier` writes `data-mapkit-tier`, `follow(id)` keeps the
    camera on one marker until the user moves the map, and `hitArea` / `label` /
    `onSelect` give a 44 px focusable target.
  - `MapKitViewportAnnotations` keeps only the items near the visible region in
    the DOM, with enter/keep hysteresis and a `pinned` set.
  - `createMapKitPoller` polls only while the tab is visible, never overlaps
    requests, asks at once on return and drops stale answers; `mapKitMapLimit`
    caps concurrent async work.
  - `writeMapKitHitArea`, the writer `<AppMapKit>`'s pin layer already used, is
    now shared and exported.

  From `./geometry`:

  - Motion: `bearingDegrees`, `shortestAngleDelta`, `unwrapHeading`,
    `normalizeHeading`, `interpolateLatLng`, `mapKitSnapReason`,
    `buildGlidePath`, `pathAlongPolylines`, `pointAlongPath`, `pathEndHeading`.
  - Declutter: `chooseMapKitMarkerTier` (dot, symbol or detail from measured
    on-screen overlap, with hysteresis and same-spot tolerance),
    `chooseMapKitSpanTier`, `collapseNearbyPoints`, `anyCloserThanPixels`,
    `minSeparationPixels`, `metersPerPixel`, `isInVisibleRegion`,
    `pointsInVisibleRegion`.

  Everything here is an addition. The one internal change is that
  `<AppMapKit>`'s pin layer now calls the shared `writeMapKitHitArea` instead of
  its own private copy, with identical output. (The anchor and callout-default
  behaviour changes are in the two changesets this one is stacked on,
  `mapkit-csp-wasm-and-anchor` and `mapkit-callout-behaviour-hit-areas`.)

- 7a234bd: Pin `@narduk-enterprises/narduk-shell` 0.27.1, which fixes the
  command palette not reopening on Cmd/Ctrl+K right after Escape.

## 0.23.4

### Patch Changes

- d36d315: `deployment.liveProof.smokeContentType` (optional) names the content
  type the smoke path answers with. `ship` and `deploy staging` pass it to
  `verify --live` as `--expect-content-type`, so a JSON smoke route such as
  `/api/auth/runtime-public` proves instead of failing the `text/html` default.

## 0.23.3

### Patch Changes

- 972fc70: `Config/brand.json` takes an optional `fonts.display` (`family`,
  `weight`, `style`, or a local `.ttf` `file`). `narduk-app assets generate`
  resolves it from Google Fonts (or the file) into
  `public/fonts/brand-display.ttf` and sets the static card's title and monogram
  in it; `assets check` fails when that file is missing or a variable font.
  narduk-seo serves the same file as an app `@font-face`, so the runtime
  `OgImageDefault` and `OgImageArticle` cards use it for the title and monogram
  and the app gets `--brand-font-display` for its wordmark. A face that cannot
  be resolved falls back to the bundled one with a warning. The card renderer
  now forces libvips onto fontconfig (`PANGOCAIRO_BACKEND=fc`, a minimal
  `FONTCONFIG_FILE`), so macOS renders the bundled and brand fonts instead of
  Helvetica.

## 0.23.2

### Patch Changes

- 83e6173: The `local` auth backend now signs in a user whose
  `users.password_hash` holds an imported bcrypt hash (`$2a$`, `$2b$` or `$2y$`,
  cost 12 or lower — the shape Supabase `auth.users.encrypted_password` uses),
  verified with pure-JS `bcryptjs`. On success the row is rewritten as PBKDF2 in
  the same request, conditional on the row still holding that bcrypt hash. A
  failed or malformed bcrypt check fails exactly like a failed PBKDF2 check, and
  PBKDF2 hashes behave as before. `narduk-core` exports `isBcryptPasswordHash()`
  and `verifyUserPassword()` accepts bcrypt. The README documents the import
  contract.

## 0.23.1

### Patch Changes

- b64a726: Pin `@narduk-enterprises/narduk-app-tools` 0.43.1 in generated apps.

## 0.23.0

### Minor Changes

- d9c764d: New apps get `apps/web/Config/brand.json` (one of ten
  contrast-checked palettes, a layout and a texture picked from the app name)
  instead of the generic `public/og-source.svg`. `build` and `cf:build` run
  `narduk-app assets generate --if-missing`, `og:check` and
  `narduk-app assets check` before `nuxt build`, so a build without a real
  favicon set and share card fails; `assets:generate`, `assets:check` and
  `assets:check:live` scripts are added. `narduk-app upgrade` does not change an
  existing app's build scripts.

### Patch Changes

- baf12f4: Never let a browser cache a missing build asset. A Nuxt app on
  Workers Static Assets answers a `/_nuxt/*.js` chunk that a deploy removed with
  a 404 that carries Nitro's `_headers` rule for `/_nuxt/*`
  (`cache-control: public, max-age=31536000, immutable`), so Safari kept the 404
  for a year and a tab open across a deploy reloaded into the same miss forever.
  On the `cloudflare_module` preset, `nitro.entry` now points at a wrapper that
  runs Nitro's own entry with an `ASSETS` binding that answers a 404
  `cache-control: no-store`; every other status is untouched. Apps that patched
  `nitropack` for this can drop the patch.

  The swap applies only while the entry is the preset's default. Opt out with
  `appConfig.narduk.assetMissNoStore = false`. The pure pieces
  (`withUncachedAssetMiss`, `withUncachedAssetMissEnv`,
  `withUncachedAssetMissHandler`, `isAssetMissNoStoreEnabled`) are exported from
  `@narduk-enterprises/narduk-core/shared/asset-miss-no-store`.

- 5cce366: The production error sanitizer lets an authored 5xx through on an
  explicit opt-in.
  `createError({ statusCode: 503, message, data: { expose: true } })` keeps its
  message, statusMessage and data; `cause` and `stack` are still dropped. Every
  other 5xx stays "Server Error" (SSR crashes and re-wrapped caught errors are
  handled H3Errors, so nothing is inferred from `unhandled` or `fatal`).

## 0.22.12

### Patch Changes

- 8de6a65: Name command palette triggers with their rendered platform shortcut
  and preserve a literal DOM separator before the hint. Compact names and
  explicit label overrides remain unchanged.
- f348f16: Recover a tab that outlived a deploy. A new client plugin handles
  `vite:preloadError`, Nuxt's `app:chunkError` and router errors that carry
  "Importing a module script failed" (Safari), "Failed to fetch dynamically
  imported module" (Chrome) or "error loading dynamically imported module"
  (Firefox), and does one hard reload to the page being opened instead of
  showing a 500. A `sessionStorage` guard allows one reload per 10 seconds so a
  deploy that is really missing a chunk cannot loop, and it fails closed when
  storage is unavailable.

  Opt out with `appConfig.narduk.chunkReload = false`. The pure matcher and
  guard (`isChunkLoadError`, `claimChunkReload`, `reloadForChunkError`,
  `isChunkReloadEnabled`, `CHUNK_RELOAD_STORAGE_KEY`, `CHUNK_RELOAD_WINDOW_MS`)
  are exported from `@narduk-enterprises/narduk-core/shared/chunk-reload` so an
  app's error page can reuse them.

## 0.22.11

### Patch Changes

- 95a4c0d: Add the generic pieces a data-dense app hand-builds today to
  `narduk-shell`:

  - `NePageHeader` gains `lead` (a back link above the title) and `meta` (a
    clock or "as of" tag beside the actions) slots and a phone layout; markup is
    unchanged without them.
  - `NeMeter` gains a multi-segment mode (`segments`:
    `{ value, tone, label }[]`) and the pure `readMeterSegments`; an unreported
    part draws nothing and is named, and a meter with no reported part takes the
    hatch.
  - New `NeAbsent`, a cell-level unreported mark (hatch, fixed footprint, named
    "not reported", `data-ne-empty` for the phone card) with a `block` variant,
    and `absentName`.
  - New `useRowLimit` composable (auto-imported) and `NeShowMore` control for
    lists that are rows rather than tables, and `showMoreLabel`.
  - `NeFilterBar` gains `kind="links"`: route-linked tabs, each item a real link
    (`item.to`) in a labelled `nav`, the current page `aria-current="page"`.

  The shared-component lists in eslint-config and narduk-app-tools know
  `NeAbsent` and `NeShowMore`; libs-explorer lists them with usage examples.

## 0.22.10

### Patch Changes

- c5656a7: Normalize the unconfigured network directory robots header before
  prerender export, so Cloudflare receives one noindex header rather than two
  differently cased copies.

## 0.22.9

### Patch Changes

- 9c1e562: Keep an unconfigured network directory out of the sitemap, including
  automatically discovered pages, and apply its noindex policy to the HTTP
  response as well as its meta tag.

## 0.22.8

### Patch Changes

- 5151a2d: Add opt-in bot exclusion before PostHog SDK initialization and
  browser Do Not Track support. Pin identified-only person profiles, retain
  default SDK bot filtering in exclusion mode, and register the site hostname on
  every event.

## 0.22.7

### Patch Changes

- 0cfd162: Generated apps pin the narduk-core, narduk-ai and narduk-auth
  releases that carry the Nuxt 4.6 `useAppFetch` type fix.
- f959a47: The generator's package pins follow the pending `narduk-core` patch
  (`useAppFetch` typechecks on Nuxt 4.6, #1859) and the `narduk-ai` and
  `narduk-auth` patches that depend on it. The release guard
  (`release-plan:check`) requires a generator release whenever a pinned package
  releases; #1859 landed after the last release PR was built, so main went red
  until this changeset existed.

## 0.22.6

### Patch Changes

- 8832121: `authenticateApiKey` and `authenticateD1ApiKey` rewrite
  `api_keys.last_used_at` at most once per five minutes per key
  (narduk-libs#1856). The age test is in the UPDATE's `WHERE`
  (`last_used_at IS NULL OR last_used_at < cutoff`), so a recently used key
  writes no row and costs no extra read. Every authentication used to write,
  about 175k rows a day in operator-portal's auth database. `last_used_at` is
  now accurate to five minutes; `API_KEY_LAST_USED_INTERVAL_MS` names the
  interval.
- ef71a46: Generate Dependabot `cooldown` with `default-days` and
  `semver-major-days` of 1 (was 0), matching the generated
  `minimumReleaseAge: 1440`. With 0, Dependabot proposed versions under a day
  old and pnpm refused them, failing every npm update job. Existing files at
  cooldown 0 are now rewritten to the template.

## 0.22.5

### Patch Changes

- ccb0346: foundation 12.6 compares `workers_dev`/`preview_urls` only where
  production can deploy from. Production always uploads the top level, because
  12.1 fixes the command and `narduk-app deploy` flattens `env` away. A JSON
  wrangler `env.*` scope is now listed rather than compared when all of these
  hold:
  - a `production` environments[] row exists;
  - a non-production row names the scope through `workerEnv`;
  - the scope deploys a different Worker name.

  Every other scope is still compared. 12.6 now also fails a top level that sets
  neither flag, because Cloudflare's `true` default then ships to production,
  even when an env scope sets the flags.

## 0.22.4

### Patch Changes

- e237678: `narduk-app assets favicons` writes `favicon.ico` as a real ICO
  container holding 16, 32 and 48 px PNG images. Before this, it wrote bare 32
  px PNG bytes under the `.ico` name.

## 0.22.3

### Patch Changes

- 12c16c0: `narduk-app verify --live` retries a Cloudflare challenge once
  through an egress proxy.

  A deploy runner on a datacentre address is answered `403` with
  `cf-mitigated: challenge` by Bot Fight Mode on a client's Free-plan zone, so
  the promote live proof fails on a good release (harmony-hot-sauce#148). With
  `NARDUK_APP_EGRESS_PROXY=http://host:port` set (an HTTP CONNECT proxy, for
  example the estate's residential egress on fleet CT 630), a request answered
  exactly `403` + `cf-mitigated: challenge` is retried once through the proxy.
  Nothing else is retried or proxied. With no proxy, an invalid one, or a proxy
  that fails, the direct `403` stands and the proof fails as before.

  The report records `egress: "direct" | "residential"` (JSON and text), with
  `egressDetail` when a request was challenged. The retry shares the proof's
  deadline. New export `@narduk-enterprises/narduk-app-tools/egress`:
  `createChallengeFallbackFetch` for an app's own post-deploy script,
  `createProxyFetch`, `resolveEgressProxy`. `live-dns.ts` now exports
  `createNodeFetch`, the redirect-following node-http fetch that
  `createPinnedFetch` is built on.

## 0.22.2

### Patch Changes

- ff8221e: Retry the portal app-config fetch on an outage, and grant
  `id-token: write` where the generated workflows run `narduk-app`.

  `narduk-app-tools`: the app-config resolver now makes up to 3 attempts (10 s
  each, jittered backoff of about 1 s then 3 s) for a network error, a timeout
  or HTTP 429/502/503/504, from the portal or from GitHub's OIDC token endpoint.
  A 400/401/403/404/409 or a malformed document is an answer and still fails on
  the first attempt with its existing message. The failure stays loud (no stale
  file or cache fallback), tokens stay scrubbed from every message, and the
  error says how many attempts were made. The per-attempt default timeout drops
  from 15 s to 10 s; `fetch`, `sleep` and `random` are injectable.

  `create-narduk-app`: the generated private `ci.yml` calls
  `narduk-enterprises/workflows` `nuxt-cloudflare.yml` at
  `73e050ae42ece50497ff3140e21767505cca0076` (workflows#199,
  `# v2 + id-token (workflows#199)`) and grants the calling job
  `id-token: write`; `upgrade` adds the grant to existing callers. The copy-me
  `docs/deployment` templates (`preview-d1.yml`, `ci-d1-bundle.job.yml`,
  `promote-d1.steps.yml`) now carry the same grant so an adopter can resolve
  config from the portal.

## 0.22.1

### Patch Changes

- 78d41fd: foundation:check items 3.1 and 3.2 treat
  `access.exposureClass: customer-authenticated` as a login app: 3.1 is
  not-applicable and 3.2 requires narduk-auth. Before this, such an app was read
  as a public site and failed 3.1 for missing narduk-seo and narduk-analytics.

## 0.22.0

### Minor Changes

- 07387c0: `Config/cloudflare-app.json` and `Config/project-lifecycle.json` now
  resolve through one shared resolver, because the Operator Portal's app row
  owns that configuration (D-PORTAL-APP-CONFIG-1) and the per-repo copies are
  being deleted. `NARDUK_APP_CONFIG_SOURCE` is `auto` (the default: the
  checkout's file when it has one, exactly as before, else the portal's copy),
  `file` (the file only) or `portal` (ignore any file). The portal copy is read
  from `GET /api/estate/app-config?repo=<owner>/<repo>&file=<file>` with the
  `producer:app-config-read` key in `OPERATOR_PORTAL_APP_CONFIG_TOKEN`; the
  origin is `OPERATOR_PORTAL_URL`, default `https://ops.nardukenterprises.com`.
  The token is read from the environment only and scrubbed from every error. In
  GitHub Actions no secret has to be delivered: with no
  `OPERATOR_PORTAL_APP_CONFIG_TOKEN` and a job that has
  `permissions: id-token: write`, the resolver gets a GitHub OIDC token
  (audience = the portal origin) from `ACTIONS_ID_TOKEN_REQUEST_URL` /
  `ACTIONS_ID_TOKEN_REQUEST_TOKEN` and sends it as the Bearer; a job without the
  permission fails with a message naming `permissions: id-token: write` and
  `NARDUK_APP_CONFIG_SOURCE=file`. `contractOwnership` accepts `portal-owned`
  and, during the transition, `app-owned`.

  A repository that still carries the files behaves identically and never
  touches the network. When neither source resolves, the commands fail with one
  `AppConfigError` instead of degrading: `deploy` no longer uploads a branch
  build with production bindings, the database-ownership guard behind
  `db migrate` no longer switches itself off, and waivers are no longer dropped.
  No token, a 401, a 503 or a timeout never reads as an absent file. A
  repository without the files and without a token must now set
  `NARDUK_APP_CONFIG_SOURCE=file` (a checkout that has neither file, such as a
  Coolify app) or provide the key.

  Converted readers: `manifests validate`, `deploy` (`versions-upload` on a
  Workers Build branch), `ship`, `db create`, `db migrate-deployment`,
  `db bundle`, `db migrate`/`status` (the ownership guard), `foundation:check`,
  `foundation:check:deployment`, `doctor --adoption` (waivers) and
  `doctor --all`. Programmatic callers resolve first with `primeAppConfig` /
  `primeAppCheckoutConfig` / `primeDeployAppConfig`; `runFoundationCheck`,
  `runAdoptionCheck` and `runShip` do it for you.

  `create-narduk-app` no longer writes `Config/cloudflare-app.json` for a new
  app (it never wrote `Config/project-lifecycle.json`). The generated docs say
  the declaration lives on the portal app row, and the generated
  `validate-manifests.mjs` says so instead of comparing against a file that is
  not there.

## 0.21.73

### Patch Changes

- e42e0ba: Recognize NeCursorPager as a shared component and run its ownership
  drift check when a shared registry changes.

  Keep cursor fetches retryable when a caller throws before returning a promise.

- e8d821a: Add server-controlled collection tables and shared cursor collection
  navigation, preserving bounded rows, cancelation, scope reset and unknown
  totals.
- a4744c3: The image route can serve an app's own bucket and key prefixes:
  `images.binding`, `images.prefixes` (each with its own `Cache-Control` and
  opt-in `typeFromExtension`), and `uploadRoute: false` to leave
  `POST /api/upload` out. `HEAD /images/**` is answered from metadata and a
  matching `If-None-Match` gets a 304. With no options set, behaviour is
  unchanged: `uploads/` from `BUCKET` with a one-year immutable cache. The
  content-type allow-list still applies to every response, so SVG stays refused
  (narduk-libs#1828).

## 0.21.72

### Patch Changes

- 8b59a48: Pins the `@narduk-enterprises/narduk-testkit` and
  `@narduk-enterprises/eslint-config` releases that add the local E2E budget
  (`assertLocalE2eScope`, `e2eBudgetDefaults`) and the
  `narduk/e2e-timeout-ceiling` rule.
- fcad514: Production builds no longer serve `/_openapi.json` by default. A
  public spec is a route map for scanners, so an app that wants it now opts in
  with `NUXT_OPENAPI_PRODUCTION=prerender` (or `true`) or `runtime`. An
  unrecognised value also serves nothing.

## 0.21.71

### Patch Changes

- d461229: Remove production domain routes from e2e-serve's in-memory local
  configuration so canonical-host redirects cannot loop. Deployment routes and
  canonical enforcement remain unchanged.
- 96b8603: Make generated agent guidance require suitable shared capabilities,
  reusable library ownership, bounded pagination and incidental adoption issues
  without cross-app adopter hunts.

## 0.21.70

### Patch Changes

- 454d311: Check the same-origin token route before downloading MapKit JS.
  Unconfigured or refused maps skip the SDK, concurrent callers share the
  preflight, and the first token is reused for initialization while renewal
  still requests a fresh token.

## 0.21.69

### Patch Changes

- 58943ca: foundation:check 3.5 counts `@narduk-enterprises/narduk-maps` as the
  estate maps package, so an app on `narduk-maps/gl` that imports its
  `maplibre-gl` peer (for `setWorkerUrl`) passes instead of failing as a direct
  map-library import.

  create-narduk-app picks up the new narduk-app-tools pin.

## 0.21.68

### Patch Changes

- 142f2b6: `doctor --adoption` check 5, "Packages current", gives a pin that is
  behind the registry a 14-day grace (Logan, 2026-10-13). The new
  `behind-within-grace` row status passes until the first release the pin is
  missing is 14 days old, measured from that release's publish time in the
  packument `time` map and the report's own `generated` clock; the boundary is
  exclusive. The clock runs from the earliest-published missing stable release,
  never from `latest`, and prereleases count only for a prerelease pin. Missing
  publish times fail closed as plain `behind`. Behind rows now carry
  `firstMissed`, `firstMissedPublished` and `graceDue`, and a passing check
  names each grace row with its due date. `not-exact`, `disagrees`,
  `not-installed-as-declared` and `unreadable` are unchanged.

## 0.21.67

### Patch Changes

- 52be5aa: Pins the `@narduk-enterprises/narduk-testkit` release that adds
  `narduk-testkit e2e seed-admin` and `ensureE2eAdminPassword()`.

## 0.21.66

### Patch Changes

- c686bd1: `narduk-app ship --token-env <NAME>` reads the deploy token from a
  standard worker-deploy persona key (`<APP>_WORKER_DEPLOY_CF_TOKEN`). Generated
  apps' `ship` script now names the persona's real nvault config,
  `narduk-enterprises-<app>-worker-deploy`, instead of a `-deploy` config that
  no new app has.

## 0.21.65

### Patch Changes

- a92c88c: Pairs with the `@narduk-enterprises/narduk-core` seed change (seed
  files no longer ship a usable password hash). A new test fails if any
  generated file carries a `salt:hash` string or binds `password_hash` to a
  value other than NULL.

## 0.21.64

### Patch Changes

- e8a2ad4: Pick up `@narduk-enterprises/narduk-shell` 0.23.0 (`NeSortHeader`
  idle sort glyph, operator-portal#2227) in generated apps.
- c98751d: Repin the generated app to the mobile web QA release of
  `eslint-config`, `narduk-core`, `narduk-shell`, `narduk-auth` and
  `narduk-charts`.

## 0.21.63

### Patch Changes

- 2647899: Pick up `@narduk-enterprises/eslint-config` 3.1.1 (core
  `no-unused-vars` on plain JS, #1727) and `@narduk-enterprises/narduk-shell`
  0.21.2 (AA default colours, #1785) in generated apps.

## 0.21.62

### Patch Changes

- 940ca29: `NardukBarChart`: give the plot `<svg>` `role="group"` instead of
  `role="img"`. The bars are `role="button"` with a roving `tabindex`, so the
  `img` role hid focusable children and axe reported serious
  `nested-interactive` (narduk-libs#1781). `aria-labelledby` is unchanged.

## 0.21.61

### Patch Changes

- a4cd49d: Pin the `@vue/server-renderer` dev dependency to 3.5.42, which fixes
  the high-severity server-renderer advisory. Dev-only: no change to the shipped
  code or the published peer ranges.

## 0.21.60

### Patch Changes

- 6852102: NeProse and `parseProse()` cover what operator-portal's skill
  renderer needs (#1532). Every option defaults to the earlier behaviour, so
  existing consumers render unchanged.

  - Heading level 4: `maxHeadingLevel: 4` keeps `####` as h4 (default `3` still
    clamps it to h3). `NeProseBlock` and `NeProseHeading` `level` widen to
    `2 | 3 | 4`.
  - `headingIdPrefix` prefixes every heading id and rewrites the document's own
    `#fragment` links to match, and `githubSlugs` makes the ids exactly GitHub's
    slug rule (`a & b` is `a--b`).
  - `linkBase` resolves relative links against an absolute URL.
  - `externalLinksNewTab` renders absolute `http(s)` links with
    `target="_blank"` and `rel="noopener"`.
  - A `#table="{ block, index, heading, ordinal }"` slot replaces the built-in
    `<table>`, so an app keeps its own table component.
  - Exports `parseProseInline` and `proseText`, with the `ParseProseOptions` and
    `NeProseTableSlotProps` types.
  - NeProse renders h4 in the suite's type scale.

  The generator pins `@narduk-enterprises/narduk-shell`, so `create-narduk-app`
  takes the new pin as a patch.

## 0.21.59

### Patch Changes

- 09c5519: Keep both analytics type-preparation hooks type-safe when a Nuxt
  consumer compiles the published module without Nitro's optional hook
  augmentation. Preserve the real Nitro event and its type-reference
  registration instead of requiring an app-local hook cast.
- 6ee8616: Describe the default password setup and reset email action as a link,
  matching the rendered anchor.
- 2f36a2d: Refresh stable same-major dependency pins after a 14-day cooldown and
  advance the bundled workflow pin and ancestry.

  - @cloudflare/workers-types: 5.20260924.1 → 5.20260927.1
  - @iconify-json/lucide: 1.2.136 → 1.2.137
  - wrangler: 4.139.0 → 4.142.0
  - nuxt-cloudflare workflow: 77cd64d734ea80b84ff9860a8c0492a759183736 →
    90f4421b46a6eb600c7e0bf9d7d1e60b301eac16

## 0.21.58

### Patch Changes

- 83bc211: Add `narduk-app check-auto-imports`. Nuxt/Nitro auto-import every
  export of `server/utils`, `shared/utils`, `app/utils` and `app/composables`;
  two files exporting one name make unimport keep one and only warn ("Duplicated
  imports"), so `nuxt prepare` exits 0 and a caller can bind to the wrong
  function. The command runs `nuxt prepare` (or scans `--log <file>`) and exits
  1, listing each name with the file used and the file ignored, when any such
  warning appears; exit 2 means prepare failed. A reworded warning fails rather
  than passing.
- f671afc: Add `narduk/no-auto-import-reexport` to the `core` pack, at `error`.
  Nuxt/Nitro auto-import every export of `server/utils`, `shared/utils`,
  `app/utils` and `app/composables`, so `export { x } from './sibling'` in one
  of those files is a second export of `x`: unimport keeps one and only warns
  "Duplicated imports", `nuxt prepare` still exits 0, and when the two are
  different functions sharing a name (operator-portal's `eventBody` and
  `utcDay`) a caller silently binds to the wrong one. The message says so and
  what to do.

  The scope is measured on Nuxt 4.5.2, so it reports only collisions:
  `server/utils` at any depth, the other three at the top level; type-only named
  re-exports included; `export * from`, `export { a as b } from`,
  `export * as ns from`, a source outside the scanned set, a re-export across
  the app/Nitro scan contexts and a `./dir` source are not reported.

  **Breaking for apps that violate it, by design (DESIGN.md, 3.0.0: a rule ships
  at the severity it is meant to have and the red upgrade build is the
  notice).** Fleet count, over every local checkout in
  `~/code/narduk-enterprises` on 2026-10-12: 10 files in 3 apps (stonx 7,
  operator-portal 2, austin-texas-net 1) and none in this repo. Fix by deleting
  the re-export and relying on the auto-import. A minor, not a major: no API
  changes and no pinned app moves until it takes the bump. `create-narduk-app`
  pins this package, so it gets a patch.

## 0.21.57

### Patch Changes

- c012b64: Add `@narduk-enterprises/narduk-maps` 0.1.0: one map picture drawn by
  two engines. `NardukGeoMap` is an SSR-identical SVG map (choropleth fills,
  hatch for no data, shoreline halo, the five mark shapes, collision-free
  labels, an optional baked cutout basemap). `NardukMap` mounts MapLibre over
  the same picture, as symbol-layer marks that let place names step aside, and
  fades in on idle. `createBasemapStyle` is the OpenFreeMap style as pure data.
  `.` and `./svg` never import `maplibre-gl`, which is an optional peer used
  only by `./gl`. create-narduk-app gains a `maps` capability that pins the
  package the same way `charts` does.

## 0.21.56

### Patch Changes

- 5b818bd: Charts no longer show a native browser tooltip over the whole plot:
  the SVG accessible name and description now live in hidden label targets
  instead of `<title>`/`<desc>`. The cursor tooltip is capped at
  `--size-chart-tooltip-max` (20rem, at most 75% of the chart) and wraps long
  series names, with a long value dropping to its own line.

## 0.21.55

### Patch Changes

- 9c5e653: `NardukLineChart` draws its cursor tooltip when `showLegend` is
  `false`. The tooltip was nested inside the legend block, so hiding the legend
  also hid the tooltip.

## 0.21.54

### Patch Changes

- 55e59e7: Opt-in studio look. `look="studio"` on `NardukLineChart` gives a
  frameless chart with a left-aligned title, an inline line-key legend above the
  plot, hairline horizontal grid, right-aligned tabular Y ticks with `yUnit`
  after the top tick, monotone smoothing, a fade-gradient area, a now tag
  (ringed last-value dot plus value chip in the right gutter, `showNowTag`),
  optional `endLabels`, `yBands` as a wash with a right rail, projection bands
  paired to a series with `ChartBand.series`, a crosshair with a ringed dot per
  series, and dark-mode tokens. `ChartSeries.emphasis: 'context'` quiets a
  series. `look` is also accepted on Bar, Scatter, Histogram, Pie and Candle for
  the frame CSS only; their marks do not change. Classic remains the default and
  its output is unchanged. X tick labels that would collide now thin so the last
  label wins, in every look.

## 0.21.53

### Patch Changes

- 9790174: `<AppMapKit>` now emits `map-click` and `feature-select` (#1729).
  Both were declared since 2.1.0 and never fired. `map-click` carries
  `{ lat, lng }` from the map's `single-tap` (`convertPointOnPageToCoordinate`).
  `feature-select` carries the `geojson` feature whose polygon contains the tap,
  found by even-odd hit-testing the coordinate against the prop (holes are
  empty), so it needs neither `enabled` overlays nor MapKit overlay selection.

  The `./testing` fake now models `PolygonOverlay`, `PolylineOverlay`,
  `CircleOverlay` and `Style` (behind the `overlays` library), and
  `map.addOverlay` / `addOverlays` / `removeOverlay` / `removeOverlays` /
  `overlays`, as state: they appear in `inspect.operations` and `map.overlays`,
  and nothing is drawn. A geojson map no longer throws
  `FakeMapKitNotImplemented: mapkit.PolygonOverlay` under the fake. The fake map
  also answers `convertPointOnPageToCoordinate`, and
  `inspect.tapMap(map, location)` fires a `single-tap` so a test can drive both
  emits.

## 0.21.52

### Patch Changes

- 8720e48: Add `narduk-app foundation:check:data-cache` (foundation item 15,
  #1717). It warns when a public GET route under `server/api` or `server/routes`
  reads D1 (directly, or through one helper hop) with no public cache profile
  and no `withWorkerCache` / `withKVCache` / `withD1Cache`, and when a page or
  composable SSR-fetches such a route without `withWorkerCache`, because an edge
  profile does not apply to an in-process call (#1716). Session-bound and admin
  routes are exempt, and `// narduk-cache: intentionally-uncached <reason>`
  suppresses a route with a recorded reason. It is a warning in rollout mode:
  always `PASS`, exit `0`, findings in `advisories` and `findings`. The
  generated CI does not run it yet; apps run
  `pnpm exec narduk-app foundation:check:data-cache`.

  The generator's README lists item 15 in its repository-gate table as not run
  yet, so its docs name the command an app can run by hand.

## 0.21.51

### Patch Changes

- 3d693e1: Add `withWorkerCache`, a bounded, versioned, completed-value Worker
  data cache for hot reads
  (`@narduk-enterprises/narduk-core/server/utils/workerCache`, narduk-libs#1716,
  extending #1268). SSR pages call the app's API in-process, so they bypass
  Workers Cache and re-ran the handler's D1 reads on every view; this caches the
  value inside the handler instead: isolate memory (bounded by bytes and
  entries) then Workers Cache (public scope) then `build()`, keyed by an
  app-supplied version so a write is visible on the next request with no purge.
  It keeps completed serializable values only, never shares an in-flight promise
  between requests, owns its background refresh with `waitUntil`, never lets an
  older refresh overwrite a newer value, and falls through on Cache API errors.
  `readCacheVersion`, `bumpCacheVersion` and `prepareCacheVersionBump` keep the
  version in the existing `kv_cache` table (no new migration). The README gains
  a "Worker data cache" section on choosing between `setCacheProfile`,
  `withWorkerCache` and `withKVCache` / `withD1Cache`. Purely additive.

## 0.21.50

### Patch Changes

- 6656747: Refresh stable same-major dependency pins after a 14-day cooldown and
  advance the bundled workflow pin and ancestry.

  - wrangler: 4.138.0 → 4.139.0

## 0.21.49

### Patch Changes

- 0cb299c: Refresh stable same-major dependency pins after a 14-day cooldown and
  advance the bundled workflow pin and ancestry.

  - @cloudflare/workers-types: 5.20260922.1 → 5.20260924.1
  - @iconify-json/lucide: 1.2.108 → 1.2.136
  - @nuxt/eslint: 1.15.2 → 1.17.0
  - @nuxt/test-utils: 4.0.3 → 4.3.2
  - @tailwindcss/vite: 4.3.2 → 4.3.3
  - @types/node: 22.19.19 → 22.20.4
  - @typescript-eslint/utils: 8.64.0 → 8.70.1
  - drizzle-kit: 0.31.10 → 0.31.11
  - drizzle-orm: 0.45.2 → 0.45.3
  - esbuild: 0.28.1 → 0.28.2
  - eslint: 10.8.0 → 10.11.0
  - happy-dom: 20.9.0 → 20.14.5
  - knip: 6.14.1 → 6.38.0
  - prettier: 3.8.3 → 3.9.9
  - tailwindcss: 4.3.2 → 4.3.3
  - vitest: 4.1.6 → 4.1.11
  - vue-tsc: 3.2.5 → 3.3.11
  - wrangler: 4.136.3 → 4.138.0
  - zod: 4.4.3 → 4.6.5
  - nuxt-cloudflare workflow: 59825ef09ce484e8189c1932d0ac18f3892dd8d0 →
    77cd64d734ea80b84ff9860a8c0492a759183736

  Declare h3 1 directly in generated workspaces so fresh resolution does not
  select incompatible h3 2 types for the application or testkit.

  Resolve the Nuxt completion helper against cac 6 in its own scope and the
  ESLint inspector against cac 7, so new installs satisfy both peer contracts.

## 0.21.48

### Patch Changes

- 323686a: `NeCollectionTable` cells, header cells and rows now carry a short
  role class (`ne-cell`, `ne-cell--num`, `ne-cell--pri`, `ne-head`, `ne-row`, …)
  and the layout, including the phone card, ships once as `@layer components`
  rules in the component's stylesheet. A 300-cell table's class attributes drop
  from about 522 to 25 bytes per cell (156,600 to 7,500 bytes) and its markup
  from 206 KB to 46 KB. Same look, props, slots and behaviour; the cell's
  utilities (`max-md:flex …`, `px-3 py-2 …`) are gone, so an app test that
  asserted them should assert the role class instead.
- db434f5: A freshly scaffolded app floors `shell-quote` at `^1.11.0`
  (GHSA-pqg4-j6r4-53mv, critical, published 2026-10-07, reaches an app through
  nuxt's `launch-editor`) and `source-map-js` at `^1.2.2` in the root
  `pnpm.overrides`, beside the existing `simple-git`, `@simple-git/argv-parser`
  and `sharp` floors, so a new app's dependency audit stays green. Apps already
  scaffolded carry their own overrides; `create-narduk-app upgrade` does not
  touch them.

## 0.21.47

### Patch Changes

- 26cd310: New apps pin the narduk-core release whose `[build]` banner reads an
  optional `runtimeConfig.public.appDisplayName` (#1498). The generator-owned
  pin moves with that release, and the release plan requires this package to
  release with it.

## 0.21.46

### Patch Changes

- 08db525: The `colorMode` defaults, `classSuffix: ''` among them, now reach the
  built page. narduk-core wrote them after it had already installed
  `@nuxtjs/color-mode`, which reads its options once in its own setup, so an app
  that stated no `colorMode` key still shipped `class="dark-mode"` and every
  `.dark` rule stayed inert. The defaults are now written before the install,
  and an app's own `colorMode` values still win. Proved on a real build of a
  consumer that names no `colorMode` (#1464).
- 789f683: A freshly scaffolded app now passes its own CI dependency audit. The
  root `pnpm.overrides` floors `simple-git` at `^4.0.2`,
  `@simple-git/argv-parser` at `^2.0.1` and `sharp` at `^0.35.5`, which clears
  the five fixable high and critical advisories (simple-git and argv-parser
  through `@nuxt/devtools`, sharp through miniflare), and
  `apps/web/nuxt.config.ts` sets `devtools: { enabled: false }`, because
  devtools 3.x default-imports simple-git and 4.x has no default export, so the
  floor breaks `nuxt prepare` with devtools on (#1531).

## 0.21.45

### Patch Changes

- 76d4b2f: `narduk-app deploy versions-promote` orders by commit, not by upload
  (#1375). A commit that production's commit already contains is skipped
  (`outcome: superseded`, exit 0, `skipped: live <sha> already contains <sha>`,
  no traffic moved) instead of rolling production back when two merges' CI
  finish out of order; a descendant promotes whatever order the versions were
  uploaded in, and upload order is only the fallback when git and GitHub cannot
  say. `--allow-rollback` is the explicit way to promote an ancestor. Under
  `GITHUB_OUTPUT` the step writes `outcome`, `superseded`, `version_id` and
  `previous_version_id`, so a workflow can skip its live proof after a skip
  (`if: steps.promote.outputs.superseded != 'true'`). The double-dispatch
  recovery hint prints the `gh workflow run` command only when the checkout's
  `promote.yml` declares both the `verified-sha` and `version-id` inputs, and
  otherwise only the by-hand command (#1543). The generated runbook documents
  both.
- b5903e1: `hostAwareIndexing` no longer noindexes the production host when
  `runtimeConfig.public.siteUrl` fell back to a local origin such as
  `http://localhost:3000` (a Workers Builds `main` build does not export
  `SITE_URL`). A loopback, `localhost`, `*.localhost` or `*.test` canonical host
  is now treated like one that does not normalize: the runtime guard and
  `canonicalRobotsPolicy` fail open, and the build logs a warning naming
  `runtimeConfig.public.siteUrl` (#1480). New export: `isLocalIndexingHost` from
  `@narduk-enterprises/narduk-seo/shared/hostAwareIndexing`.
- 52b67b3: narduk-seo no longer defaults `site.description` to "A Nuxt 4
  application deployed on Cloudflare Workers." — that placeholder shipped as the
  meta description of every page that set none of its own. With no description
  configured, no description tag is emitted (#1442). `/narduk-network` is now
  left out of the sitemap and renders `noindex, follow` until a
  `networkDirectoryUrl` is configured.
- 51d28ff: NeCollectionTable's phone sort-direction button is now 44px wide as
  well as 44px tall (`min-w-11` beside the existing `min-h-11`), so the arrow is
  no longer a 26px-wide target beside the sort select (#1547). The button
  carries `data-ne-collection-sort-direction`.

## 0.21.44

### Patch Changes

- 5c4171e: NardukBarChart can draw a missing value as a gap (#1544), and
  NeFilterBar can press more than one control (#1545). Both are opt-in; the
  defaults are unchanged.

  `NardukBarChart` takes `missingValues="gap"` (and `missingLabel`, default
  `no value`): a `null`, `undefined` or `NaN` datum draws as a short hatched
  stub (`narduk-bar-rect--missing`, `data-nc-state="missing"`) and a real `0`
  draws a 1px floor bar, so the two can never be read as each other. The
  tooltip, each bar's accessible name and the data table say `missingLabel`
  instead of a number, the default chart name counts the gaps, and a missing
  slot does not emit `barClick`. With `missingValues="zero"` (the default) a
  missing value still draws as a zero-height bar.

  `NeFilterBar` takes `multiple`: `modelValue` is then the array of pressed
  keys, each pressed control carries `aria-pressed="true"` and `ui.selected`,
  and a click still emits only the clicked key for the caller to toggle.
  `kind="tabs"` ignores `multiple` (a tablist has one selected tab). Without
  `multiple`, `modelValue` is the single key as before.

- e89195f: The Swift quality fixture copies NardukMusic's sources, because the
  shared root Package.swift now declares them (#1520). libs-explorer's inventory
  test expects a directory without package.json to be skipped, as pnpm skips it.

## 0.21.43

### Patch Changes

- b1deed2: Load Zod off the critical path (#1527). The shared event schemas now
  load with `import()` on the first `capture()` or `v-track` click instead of
  landing in every app's client entry chunk (about 17 KB gzipped in a generated
  app today, and the rest of Zod's weight once the app's own catalog is lazy
  too). Captures made before the schemas arrive are queued, validated with the
  same schemas and sent in call order; an invalid event is still dropped. While
  the schemas load, `capture()` returns `true` ("accepted for validation")
  instead of the validation result.

  Additive API: `defineAnalyticsEvents` and `searchQueryLengthBucket` are also
  exported from the new Zod-free `app/lib/analyticsCatalog`, and `useAnalytics`
  accepts a loader
  (`() => import('../analytics/events').then((m) => m.productAnalyticsEvents)`)
  so an app's own Zod schemas stay off the entry path too. `analyticsEvents`
  keeps every export. The jitless CSP handling from #1310 is unchanged.
  Generated apps now use the loader form.

- fa0ca94: defineServerResource: server renders read again. On the server Nuxt's
  `runWithContext` answers with a promise, so 2.24.0's handler destructured
  `undefined` and every SSR read failed with "Cannot set properties of undefined
  (setting 'value')". The handler now awaits the scoped values on the server
  (the browser path stays synchronous), and keepAlive's `getCachedData` and
  `invalidateServerResources()` read the freshness stamp each consumer registers
  rather than calling into a context.

## 0.21.42

### Patch Changes

- 0a730c6: Own both halves of the traffic-classification format and the shared
  analytics primitives, so the operator portal stops keeping its own copies:

  - `server/utils/traffic/trafficIssuer.ts`: `importTrafficSigner`,
    `signTrafficJws`, `mintEnrollmentToken` and `probeTrafficEnrollment`, moved
    verbatim from the portal's issuer. The wire format is unchanged, and a
    golden test pins tokens the portal minted before the move. Verification is
    unchanged, so product sites need no bump and enrolled browsers keep their
    claims. `TRAFFIC_ENROLLMENT_STEP_PATH` now lives in `trafficClaim.ts` (still
    auto-imported in Nitro under the same name).
  - `server/utils/analyticsZone.ts`: the window's zone and calendar arithmetic,
    now with one cached `Intl.DateTimeFormat` per zone. `analyticsZoneParts` is
    exported for the first time. The moved names stay auto-imported in Nitro
    under the same names; a deep import from `analyticsWindow.ts` must now name
    `analyticsZone.ts` (no estate consumer does).
  - Referrer grouping: `normalizeReferrerDomain` strips scheme and path and
    reads PostHog's `$direct` (and `(direct)`, `null`, `undefined`) as no
    referrer. Before, `$direct` landed in "Other" or "Referral".
    `google.`/`yahoo.`/`yandex.` entries no longer match a host that merely
    contains them (`notgoogle.com`). `bard.google.com`, `fb.com` and
    `mastodon.social` are added.

- 7cd4cb4: NeCommandPalette: a provider may resolve `{ items, notes }`
  (`NeCommandAnswer`) to return the rows it found together with a note for each
  source it could not read; notes render under the group heading, keep the
  section visible with no rows, suppress the "no results" state and are
  announced, and a partial answer is not cached. Sections and rows carry
  `data-ne-command-group` / `data-ne-command-item` hooks, and a `footnote` prop
  adds one line of context under the results.

## 0.21.41

### Patch Changes

- 7038b94: NeFilterBar: a `ui` prop appends consumer classes to the row's parts
  (`root`, `controls`, `control`, `selected`, `count`, `note`) so an app with
  its own design system can draw the bar without forking it, and a control's
  count is now separated from its label by a space so its accessible name reads
  "Open 3" rather than "Open3".

## 0.21.40

### Patch Changes

- 29b149e: Add `defineServerResource()` and `useSharedNow()`. A server resource
  is one keyed server read shared by every screen that shows it: SSR hydration
  without a second read, a freshness stamp and TTL, optional polling paused
  while hidden, keepAlive, write actions that refresh the keys they declare
  (with the CSRF header), and a `loading | ready | absent | error` state that
  keeps the last good value beside an error. `useSharedNow()` is the app's one
  clock: the SSR instant hydrated, ticking at the fastest mounted cadence,
  paused while hidden.
- e311f5d: Require sharp ^0.35.5 (GHSA-wq5f-xc86-pv6w, librsvg) and pin
  launch-editor's shell-quote to ^1.11.0 (GHSA-pqg4-j6r4-53mv), clearing the two
  advisories that turned `pnpm audit --audit-level high` red for every pull
  request.

## 0.21.39

### Patch Changes

- 474164f: PostHog now records `NardukAutomation/` browser traffic: the module
  sets `opt_out_useragent_filter` only when the user agent carries that marker,
  so posthog-js's built-in bot blocklist no longer drops our tagged Lighthouse
  and headless events before `traffic_class=automation` ships. Every other bot
  keeps PostHog's default filtering.

## 0.21.38

### Patch Changes

- 94fa4a9: Pin `@narduk-enterprises/narduk-analytics` to the release that adds
  the in-app admin Analytics page at `/admin/analytics`.

## 0.21.37

### Patch Changes

- 7792e70: Separate shadow and bezel colour from text ink with
  `--ns-shadow-rgb`, defaulting to the existing ink channel. Dark app palettes
  can keep depth dark while using light ink for text, hatches and measurement
  marks.
- fc12552: Preserve actionlint runner labels used by app-owned workflows during
  one-shot upgrade, remove unused custom labels, and leave uncertain routes
  untouched.
- 2309742: Report unresolved when an existing root migration wrapper targets a
  missing web script. Preserve app-owned migration commands and avoid guessing
  whether a generic migration alias is local or remote.
- 4027d28: Judge each shared workflow caller pin independently during one-shot
  upgrade: unknown pins remain unresolved, older callers move forward, and newer
  caller pins and comments stay intact.
- fb205cc: Bundle chart declarations into the public types entry so studies
  retain their types for strict bundler and NodeNext consumers, including
  CommonJS, and verify line-chart props from a packed artifact.
- 6cdba3b: Allow command-palette result names to wrap to two lines below 520px,
  preserving one-line descriptions and the compact wider layout.
- f4a0fd0: Expose the existing colour-mode and CSP nonce injection keys through
  the runtime-safe `./injection-keys` subpath, so apps can provide them without
  importing the Nuxt module.
- a9a1301: Traffic classification v1: every analytics event carries
  `traffic_class` (`automation` / `owner` / `unmarked`), `traffic_evidence` and
  `classification_version`, resolved before the first PostHog capture and set on
  GA4 before its config command. Automation is recognised by a
  `NardukAutomation/<tool>` user-agent marker; owner browsers by a signed,
  origin-bound class claim that the operator portal's enrollment chain sets
  through the new `GET /api/owner/enroll`. Nothing is dropped. Server captures
  can use `resolveServerTrafficProperties(event)`. narduk-app-tools live probes
  now append `NardukAutomation/narduk-app-tools` to their user agent.

## 0.21.36

### Patch Changes

- 6fc2a89: Forward child-command help without swallowing its exit status, infer
  adoption report repository identity from a GitHub origin when declarations are
  absent, and accept Node engine ranges satisfied by the declared toolchain
  version.

## 0.21.35

### Patch Changes

- 0cbe593: Read Dependabot alert continuation cursors from GitHub's Link header
  instead of sending the unsupported page parameter. Preserve the repository,
  open high/critical filters, 100-alert page size and ten-page ceiling. Invalid,
  repeated, denied or unfinished continuation remains UNKNOWN; the reader never
  forwards a token to a response-provided origin or repository. Bad-request
  diagnostics no longer claim that an existing read permission was absent.

## 0.21.34

### Patch Changes

- 5563126: Count upgrade summary additions and removals using the same line
  matching as the displayed diff, so small comment changes no longer look like
  full rewrites.

  Stop writing the inferred deployment target into the build environment. The
  pinned narduk-seo release resolves its own target; fresh apps still preserve
  an explicit target and infer production or preview for their site/runtime
  settings.

## 0.21.33

### Patch Changes

- 6264e85: Add log out everywhere (narduk-libs#1043).
  `POST /api/auth/logout-everywhere` and `useAuth().logoutEverywhere()` revoke
  native sessions when configured and delete every other `auth_sessions` row,
  then sign this browser out. On the Supabase backend the upstream sign-out
  stays app-local (#921).

  Completing an MFA enrollment now ends the user's other sessions too; the
  browser that proved the factor keeps its session. A sign-in step-up on an
  enrolled factor ends nothing. narduk-auth has no email-change or MFA-unenroll
  route; the README says a later one must revoke the same way.

- 9b3e5dc: Record AI provider calls through an injected logger. `chatCompletion`
  takes a `logger` option, and `grokChat`, `grokChatStream` and `grokListModels`
  take an optional trailing `{ logger }`; each call then writes one record with
  the provider host, operation, model, status, duration, attempts and token
  usage (a warn per retry, an error on the final failure with its reason).
  Records never hold the API key, messages, model output or the provider's error
  text. Without a logger nothing is written. The admin model route now records
  its xAI model listing through narduk-core's request logger.
- 860143c: Record local auth throttling and Sign in with Apple web-callback
  refusals through narduk-core's request logger. Each failed local
  email/password attempt writes an `info` record, a lockout that begins writes a
  `warn` with the failure count and lock length, and a request refused while
  locked writes a `warn` with the `Retry-After` it sent; records name the
  attempt kind and never the email address, link token, client IP or attempt
  key. The Apple web callback records a refusal with its fixed code
  (`apple_state_mismatch`, `apple_token_missing`) or token-verification reason
  (`nonce_mismatch`, `wrong_audience`, ...) and a user cancel at `info`, never
  the identity token or its claims. Responses are unchanged.
- 33e6556: Record every upload refusal and storage failure through narduk-core's
  request logger. Each 4xx from `POST /api/upload` writes one `Upload rejected`
  warn with its `statusCode` and a stable `reason` (missing or oversized
  `Content-Length`, an oversized body, no file, an unsupported type, an
  oversized file, bytes that are not an image); a failed R2 write or read writes
  an error record with the sanitized error. The performance-budget warning no
  longer records the client's file name, which can name a person; records carry
  sizes, counts, keys and normalized types only. Responses are unchanged.
- 3b8183c: `applyRetention` no longer deletes raw rows per tier. That row delete
  invalidated the continuous aggregates, and their next refresh emptied the
  tier's 1m rollups inside the refresh window (narduk-libs#1081, reproduced on
  TimescaleDB 2.30.1). A tier's `rawWindowMs` is now a read depth: raw is kept
  for `globalRawWindowMs` for every vessel, and a consumer reading raw for a
  tier clips the range start to `now - rawWindowMs`. Consumers that relied on
  the sweep to hide older raw from a tier must clip their raw reads.
- 509c3e3: Update the Python logging SDK lockfile to urllib3 2.8.0, including
  its proxy TLS, chunked response, and URL parsing security fixes.

## 0.21.32

### Patch Changes

- 875fcc0: `00-canonical-host` in named-host mode (`CANONICAL_REDIRECT_HOSTS`)
  now answers a `308` to the https URL when a document navigation reaches the
  canonical host over plain http, keeping path, query and hash. Canonical https
  requests, `*.workers.dev` hosts and sub-resource fetches are served as before
  (narduk-libs#1483).

## 0.21.31

### Patch Changes

- 8d309ed: `NardukLineChart` `bands` prop (`ChartBand`): a filled band between a
  `low` and a `high` series that vary along X, such as a day-of-year 25th to
  75th percentile normal range. Drawn behind the grid and lines in a low-opacity
  theme-token colour, broken by a `null` in either edge, part of the Y domain,
  legend, tooltip and data table.

## 0.21.30

### Patch Changes

- ea97c0a: `ChartSeries.dashed` (NardukLineChart): draw a series' line dashed,
  so a projection such as a model forecast reads differently from a measurement.
  `true` is a `6 4` px pattern; a string is an SVG `stroke-dasharray`.

## 0.21.29

### Patch Changes

- 8ef9a96: `NeCollectionTable`'s phone card names every value (#1704,
  narduk-libs#1400). Below `stackBelow` in the default `cards` layout, the
  primary cell heads the card and every other cell is one line of label and
  value. The label is the cell's `::before`, read from a new `data-ne-label`
  attribute (the column's `label` and `unit`), so the cell's text is still the
  value alone, and its alt text is empty because the header already names the
  cell for a screen reader. The value shrinks and wraps, so no cell is wider
  than its card. One divider under each card separates the rows and the cells
  draw none. A cell with nothing to say is dropped from the card: one that
  renders nothing, or whose only element carries `data-ne-empty`, which the
  default em dash now does; an app marks its own "no value" mark the same way. A
  missing word (`missingText`) stays. The sorted column's tint stays above the
  line. The `columns` layout is unchanged.
- 53b1b46: Move the generator's `@narduk-enterprises/narduk-mapkit` pin to the
  release that carries the `fitMapKitRegionToViewport` geometry helper and the
  canvas point layer zero-stroke fix. The mapkit changesets (#1469, #1470)
  landed without this entry, which turned the `release-plan:check` contract red
  on main and withheld every release, including
  `@narduk-enterprises/narduk-analytics` 1.26.2 (#1310).

## 0.21.28

### Patch Changes

- 3782e39: Stop the shared analytics catalog from triggering Zod's
  `new Function` probe. Zod 4 probes `Function` the first time it builds an
  object schema, and an enforced no-eval CSP reports that caught probe as a
  `script-src` violation on every page load (#1310). The standard events are now
  built inside `withJitlessSchemas`, which sets Zod's `jitless` flag only for
  the duration of the build and restores the app's value, so no global Zod
  configuration is imposed. `defineAnalyticsEvents` also accepts a factory
  (`defineAnalyticsEvents(() => ({ ... }))`) so an app's own `z.object` schemas
  are built in the same scope. Validation results are unchanged.

## 0.21.27

### Patch Changes

- 7e212f0: `createFlowPulseLayer` draws a train of comet streaks instead of one
  pulse.

  - The old default (one 22 px dash every 200 px) put a single faint dash on a
    river that is only 200 px long at national zoom. The defaults are now a 30
    px streak every 56 px at 90 px a second, so a short path carries several.
  - A streak has a bright head and a tail that fades back (`tail` steps, default
    4), over an optional halo (`glowColor`, `glowScale`, `glowOpacity`) so it
    reads on a dark line and a light one.
  - `setPath(stretches, branches?)` takes fainter, thinner streaks for
    tributaries (`branchOpacity`, `branchWidth`): `branches` is
    `[{ opacity, stretches }]`. Their lines are batched per brightness into a
    few strokes and spread over four start phases, so a lit basin of thousands
    of stretches still costs a handful of strokes a frame.
  - Lines are kept as `Path2D`s between frames (`createPath` overrides it).
  - Reduced motion still draws static chevrons, over the halo too, at their own
    `chevronWidth` (default 2.2).

## 0.21.26

### Patch Changes

- 35b60c8: Add the shared Cmd/Ctrl+K search palette: `NeCommandPalette` and
  `NeCommandPaletteTrigger`, with `useCommandPalette()`,
  `useCommandPaletteShortcuts()` and `createSharedSearch()` auto-imported.

  An app hands the palette groups (a fixed list, a function of the query, or an
  async `search(query, { signal })` provider) and gets Cmd/Ctrl+K and "/"
  shortcuts, grouped results with an icon, a secondary line, a status badge and
  row actions, keyboard navigation, recent items, a debounced provider runner
  that cancels and drops stale answers, an empty state, a failed-provider state
  that is not mistaken for "no matches", a full-screen sheet on a phone and
  accessible dialog, combobox and listbox semantics on a native `<dialog>`. The
  trigger is small and stays in the first bundle; the palette mounts lazily
  behind `useCommandPalette().armed`.

  New apps pin the `@narduk-enterprises/narduk-shell` release that carries it.
  The libs-explorer gains the two components' demo pages.

## 0.21.25

### Patch Changes

- 31d968f: `createAreaMaskTileSource({ createCanvas, layer })` is a tile image
  source that covers everything outside some areas: a cut-out for a page about
  one state.

  - The layer is `{ index, ids?, fillColor, fillOpacity?, edge? }` over the same
    `createVectorTileAreaIndex` the outline source and the pointer use. `ids`
    picks the areas left uncovered (default every area); `edge` draws a line
    round each cut-out, over the mask.
  - One even-odd fill of the tile's rectangle plus the areas' rings, so every
    part of a multi-polygon is cut out (Michigan's peninsulas, Hawaii's islands,
    the Aleutians either side of the antimeridian). Shapes are also tried one
    world east and west for a map that repeats the world.
  - A tile no area reaches is one flat image shared per size. Place the layer
    above the network in a `MapKitLayerRegistry` and the network and the basemap
    show only inside the areas.

- 5c1806f: Three generic pieces for a national river map: area outlines, a quiet
  area label on hover, and a flow pulse along a chosen path of a vector tile
  overlay.

  - `createAreaOutlineTileSource({ createCanvas, layer })` is a tile image
    source that strokes the outlines of a `createVectorTileAreaIndex` layer and
    nothing else (state borders beneath a river network). It answers `null` for
    a tile no area reaches. `setLayer` swaps the shapes. Opacity belongs to the
    layer registry, so shared edges do not double-darken.
  - `createAreaHoverLabel({ container, ... })` is one DOM element that names the
    area under a desktop pointer: centred on a caller-supplied anchor, or beside
    the pointer when the anchor is off the screen. It takes no pointer events,
    is `aria-hidden`, fades, and is told nothing about what an area is.
  - `source.pathPieces({ stretches, view })` reads the decoded tiles already in
    memory and returns the clipped, screen-space pieces of the named stretches,
    ordered along the path (`collectVectorTilePathPieces` is the pure core).
  - `createFlowPulseLayer({ canvas, source, style })` draws a dashed pulse that
    runs down a path: one stroke per chain per frame, the geometry read once per
    view or path change, no per-frame allocation, and a loop that runs only
    while a path is set and the map is still (`suspend` and `update`). With
    `prefers-reduced-motion` it holds still and draws downstream chevrons, and
    it follows the preference when it changes.

## 0.21.24

### Patch Changes

- a1ddfbf: New apps pin the `@narduk-enterprises/narduk-shell` patch whose
  `NeCollectionTable` paints no phantom columns on a phone before hydration.
- 22ee168: A vector tile overlay paints areas beneath its lines
  (narduk-libs#1345 L12).

  - `source.setAreas({ index, style })` paints GeoJSON Polygon and MultiPolygon
    shapes (flood-alert areas) into the same tile image as the network, first,
    so the lines sit on top. MapKit JS gives an app no dependable order between
    its vector overlays and a tile overlay; painting into the tile image is the
    order that holds. It repaints from the decoded cache and swaps the overlay
    through the restyle host, like `restyle`.
  - `createVectorTileAreaIndex(inputs)` projects every vertex once. It answers
    `hitTest` and `hitTestAll` (even-odd across rings, so a hole is outside),
    the `boundsOf` an area, and lists the inputs with no readable shape in
    `skipped`. `source.hitTestArea` and `hitTestAreas` answer the same for the
    areas the style draws, synchronously and from memory.
  - A tile no area reaches is painted exactly as before, in the worker when
    there is a `painter`. A tile an area reaches is composed on the main thread:
    the areas, then the painter's lines over them. A tile the archive has no
    lines for still gets its areas.
  - `paintVectorTileAreas`, `vectorTileAreasReach` and the `VectorTileArea*`
    types are exported. `paintVectorTile` takes an `areas` option, and
    `VectorTileCanvasContext` gains four optional members (`closePath`,
    `drawImage`, `fill`, `fillStyle`) that only the area pass reads.

## 0.21.23

### Patch Changes

- 59a6c90: An app can set the runtime OG card colours once, in `nuxt.config`,
  instead of passing them to every `useSeo` call.

  - `nardukSeo.ogImage: { primaryColor, secondaryColor }` is baked into
    `runtimeConfig.public.nardukSeoOgImageColors`, so
    `NUXT_PUBLIC_NARDUK_SEO_OG_IMAGE_COLORS_PRIMARY_COLOR` and
    `..._SECONDARY_COLOR` override it at runtime.
  - Precedence, one colour at a time: `useSeo({ ogImage: { primaryColor } })`,
    then the app default, then the package default (`#10b981`, `#38bdf8`). An
    app that sets nothing renders exactly as before.
  - A value that is not a `#rgb` or `#rrggbb` hex colour fails the build instead
    of silently falling back to the package default.

## 0.21.22

### Patch Changes

- d7473b1: New apps pin `@narduk-enterprises/narduk-mapkit` 2.17.0, whose
  `hitTest` can rank and filter the features within reach.

## 0.21.21

### Patch Changes

- 4ade4e0: New apps pin `@narduk-enterprises/narduk-mapkit` 2.16.0, which adds
  `setHighlightPlan` for lighting many stretches in many styles at once.
- 25eb9bd: Send `X-Robots-Tag: noindex, nofollow` on 4xx and 5xx responses. A
  404 page used to keep the route's `index, follow` header, which @nuxtjs/robots
  sets before the status is known.

## 0.21.20

### Patch Changes

- fc71018: Add an opt-in fixed runner OAuth audience alongside native Portal
  authorization, preserving native default and legacy audiences, policy, scopes
  and lifetimes.

## 0.21.19

### Patch Changes

- 2e4336e: Sitemap `<lastmod>` now reaches git-dated pages on Cloudflare builds.
  Workers Builds and Pages clone with depth 1, so the module ran `git log`
  against no history and skipped every page without a `useSeo({ modifiedAt })`.
  When `WORKERS_CI` or `CF_PAGES` is set and the clone is shallow, it now runs
  `git fetch --unshallow` first; a failed fetch still skips, as before.

  create-narduk-app pins the new narduk-seo for generated apps.

## 0.21.18

### Patch Changes

- ca3e0fb: Sitemaps now carry a real per-page `<lastmod>` (narduk-libs#1414).
  Each page takes the literal `modifiedAt` from its `useSeo()` call, else its
  file's last commit date (one `git log` for all pages; skipped on shallow
  clones). Nothing uses the build or request time, and a page with no
  trustworthy date gets no `<lastmod>`.
  `definePageMeta({ sitemap: { lastmod } })` still wins. Opt out with
  `nardukSeo: { sitemapLastmod: false }`.

  create-narduk-app pins the new narduk-seo for generated apps.

## 0.21.17

### Patch Changes

- a5e9fb3: `narduk-app adoption publish --report <adoption.json>` posts a
  `doctor --adoption --json` artefact to the Operator Portal's estate ingest, so
  an app's promote run feeds `/products/adoption` without carrying a copy of a
  publisher script (narduk-libs#1422).

  - The key is read from `OPERATOR_PORTAL_ADOPTION_INGEST_TOKEN` and never from
    argv (`--token` is a usage error); it is scrubbed from anything printed.
  - Exit 0 stored, 1 not a schema-1 adoption artefact or a usage error, 2 key
    not provisioned (nothing sent, and it says so), 3 the portal refused the
    report or could not be reached. `--dry-run` builds the body and sends
    nothing.
  - `--origin`, then `OPERATOR_PORTAL_URL`, then the production portal picks the
    target.

## 0.21.16

### Patch Changes

- 906d61c: Make a `[Vue warn]` fail the unit test that caused it
  (narduk-libs#1403).

  `narduk-testkit` gains two Vitest subpaths. `vue-warn-guard`:
  `installVueWarnGuard()` from a setup file fails any test during which Vue
  warned (an unresolved component, a missing `inject()`, a component with no
  render function), with a required-reason `allow` list and a per-test
  `allowVueWarning()`. `vue-test-env`: `createVueTestEnv()` installs a memory
  router and a `NuxtLink` that renders an `<a href>`, so `UButton` / `ULink` /
  `<NuxtLink>` resolve in a plain `mount()` or `createSSRApp()`;
  `fallback: true` suits `config.global.plugins`. `vue` and `vue-router` are
  optional peers.

  `narduk-shell`'s `useConfirm()` marks the `body` component raw before it
  reaches Nuxt UI's reactive overlay state, so a body dialog no longer makes Vue
  warn "a Component that was made a reactive object".

## 0.21.15

### Patch Changes

- f93c8a8: Add opt-in external runner resource support with exact owner/client
  policy, bounded token/grant lifetimes and a signed read-only token/grant
  bridge. External runner tokens cannot authenticate local application
  principals. Existing local-resource behavior and disabled defaults are
  preserved.
- 5e02024: `narduk-app doctor --adoption` emits the six-check Narduk app status
  adopted as D-NAC-STATUS-1 (narduk-libs#1409). The artefact gains `checks`
  (platform, delivery, security, health, packages, freshness, each with `group`,
  `verdict`, `measured`, `detail`, `reason`, `from`, `diagnostics`, `evidence`
  and `waiver`), `status` (`narduk-app` or `not-yet`, with `blocking`),
  `upToDate`, `waivers`, `dependabot` and `freshness`.

  - **Additive.** `schemaVersion` stays `1` and R1-R15, `score`, `manualReview`,
    `result` and the exit codes are unchanged, because the portal's ingest
    refuses any other `schemaVersion` and reads `requirements` from the top
    level. The R1-R15 fields are deprecated and leave in the next minor, with a
    `schemaVersion` bump. R11, R13 and R14 feed no check.
  - **Security reads Dependabot.** Open critical or high alerts with a patched
    release fail `security`. A token that cannot read alerts (the default
    Actions token cannot) answers `unknown` with the reason and the missing
    permission, never a pass or a fail; nothing widens a token.
  - **Waivers.** `waivers: [{ check, issue, expires }]` in
    `Config/cloudflare-app.json` reports a failing or unknown check as `waived`
    through `expires` (UTC, inclusive), then as its real verdict. No sign-off.
    `delivery` and `security` cannot be waived: the entry is reported `refused`.
  - `doctor --adoption` prints the status line and the six checks above the
    legacy requirement list.

## 0.21.14

### Patch Changes

- 3e6f815: Add `NeCollectionTable` and `useClientCollection()`
  (narduk-libs#1400): one sortable, searchable, filterable table over rows the
  page holds, merging operator-portal's `KitTable` and `CollectionTable`. Header
  sort with missing values last in both directions and `aria-sort` on the header
  cell, a built-in toolbar (search, chips counted within the search, a count)
  from 25 rows, a number, `'always'` or never, groups (sorted within each group,
  or with `groupSort: 'across'` across all of them with a "Back to groups"
  control), row links, selection, a row limit with "Show all", the bounded-read
  footer, a missing-value prop and slot, explicit table roles, and a phone
  layout (cards or columns) with a 44px tap floor. The engine is also exported
  as pure functions (`collectRows`, `sortRows`, …), and `useClientCollection()`
  gives `NeDataTable` a client mode without changing its contract.

  The Explorer gains a `ne-collection-table` example and usage source.

## 0.21.13

### Patch Changes

- 1e94797: Pin `@narduk-enterprises/narduk-core` 2.23.1 and
  `@narduk-enterprises/narduk-auth` 1.33.7 (API-key authentication reads the key
  and its user in one statement, and the session refresh starts its two row
  reads together).

## 0.21.12

### Patch Changes

- 155de5c: Pin `@narduk-enterprises/eslint-config` 3.0.1 (type-aware lint of
  `.vue` files keeps one TypeScript program instead of building one per file).

## 0.21.11

### Patch Changes

- 6f5bf79: Pin `@narduk-enterprises/narduk-mapkit` 2.15.0 (crisp national-zoom
  vector tiles on 2x and 3x screens).

## 0.21.10

### Patch Changes

- b98d96d: `createPmTilesTileSource().getMaxZoom()` reads the header through the
  reader. It called a detached `PMTiles.getHeader`, which throws, so it always
  answered `undefined`: a vector overlay over a PMTiles archive never overzoomed
  and drew nothing, and hit nothing, past the archive's deepest zoom. A failed
  header read now reaches `onError`.

## 0.21.9

### Patch Changes

- 94a2848: Build plugins keep `Intl.DateTimeFormat` off the hydration path
  (#1380). `build-meta` and `build-info.client` no longer format the build time
  during plugin setup: the client-only `build-time-local` meta tag and the
  `[build] ...` console line appear after `app:mounted` once the browser is
  idle, and `window.__NARDUK_BUILD__.localBuildTime` is formatted on first read.
  The formatter is built once on first use and shared by both plugins and every
  `formatBuildTimeLocal` caller. Output, the `__NARDUK_BUILD__` fields and
  `__NARDUK_BUILD_LOGGED__` marker, and the server-rendered `build-time` and
  `build-version` markers are unchanged; SSR HTML does not differ.
  create-narduk-app: pin the new narduk-core.
- 6a1f3b2: narduk-core ships three first-paint defaults (#1369), each
  overridable by the app's own config and switchable off with
  `nardukCore.performance`: `ui.experimental.componentDetection: true` (the
  entry stylesheet carries only the Nuxt UI themes the app renders; in the
  fixture it drops from 194 KB to 57 KB), a `build:manifest` hook that sets
  `prefetch = false` on every entry and `preload = false` on script entries (no
  `modulepreload` or `prefetch` links in the page head; stylesheet preload
  stays), and
  `experimental.defaults.nuxtLink.prefetchOn: { visibility: false, interaction: true }`.
  Detection never scans a module, so core also names the `U*` components that
  narduk-ai, narduk-analytics and narduk-seo render when they are installed;
  narduk-auth and narduk-shell already name their own. Opt out with
  `performance: { componentDetection: false }`, `{ resourceHints: false }` or
  `{ linkPrefetch: false }`. An app that renders a Nuxt UI component only
  through a module outside this repo lists it:
  `ui.experimental.componentDetection: ['UCard']`. create-narduk-app: pin the
  new narduk-core.
- e50abc0: Self-host the design-system fonts instead of linking Google Fonts
  (narduk-libs#1366). narduk-core now declares Instrument Sans (400/500/600/700)
  and IBM Plex Mono (400/500/600) to `@nuxt/fonts` for any app that loads the
  `narduk-ui` tokens or the `narduk-shell` theme, with `global: true` because
  both sheets set the families through custom properties (`--ns-font-text`,
  `--ns-font-mono`, `--ne-font-sans`, `--ne-font-mono`) that `@nuxt/fonts` does
  not scan. The files ship same-origin from `/_fonts/`; an app's own
  `fonts.families` entry for a family wins by name. No local override is needed
  any more.

  status-runtime (major): `designSystemFontLinks` was a render-blocking
  `fonts.googleapis.com` stylesheet plus two preconnects, about 900 ms of mobile
  first paint on riverstat.us. It stays exported so a spread keeps building, but
  is deprecated and always empty. Upgrade narduk-core to this release in the
  same change as status-runtime, or the app renders the system fallback faces.
  An app that spreads the export can delete the spread; one that declared the
  two families locally (riverstatus) can delete that block.

  create-narduk-app: pin the new narduk-core.

- ad252ce: narduk-core: the `@nuxt/icon` css-mode stylesheet scan leaves the
  hydration path (#1379). Stock `NuxtIconCss` reads every rule of every
  stylesheet on the first client icon mount (about 10% of the hydration task on
  a 194 KB Tailwind and Nuxt UI app at 4x CPU throttle, 10.4 to 11.2 ms median);
  a client-only Vite transform now looks the icon class up in the inline
  `<style>` text instead, where the server's icon style and any client-injected
  one live. Markup, CSS and pixels are unchanged (built fixture: identical first
  paint with JavaScript off, identical hydrated screenshot and DOM, zero
  `cssRules` reads versus three), and an icon the server did not render is
  mounted exactly as before. The app's `icon` config is untouched. The transform
  stands down under UnoCSS, when `@nuxt/icon`'s `css.js` no longer matches the
  pinned 2.5.1 source (build warning), or with `NARDUK_ICON_CSS_SCAN=upstream`
  at build time. create-narduk-app: pin the new narduk-core.
- b68bc6b: narduk-core: hydration no longer waits on `GET /api/runtime/public`
  (#1368). A live SSR response now embeds the request's full public overlay in
  the payload (a new `runtime-public-payload` server plugin; the Nitro
  `00-runtime-public` plugin leaves it on `event.context.runtimePublicOverlay`),
  and the browser `runtime-public` plugin applies it synchronously, so no Worker
  round trip sits between the entry script and the mount. Every key (deployment
  target, preview-safe mode, auth, analytics) is still applied before any plugin
  that `dependsOn: ['runtime-public']` runs. HTML with no trustworthy embedded
  overlay (prerendered pages, or a server that predates this plugin) keeps the
  awaited fetch; embedded values older than a minute (cached HTML) are refreshed
  in the background. `/api/runtime/public` is unchanged. create-narduk-app: pin
  the new narduk-core.

## 0.21.8

### Patch Changes

- 57f22a4: narduk-data client: `product.encoding: 'gzip'` reads a release file
  published as a gzip of its JSON (riverstatus#387). The manifest SHA-256 is
  checked against the compressed bytes, which are stored as published; they are
  then decompressed under `product.maxDecodedBytes` (default 16 MiB, cancelled
  mid-stream at the ceiling) and parsed as before. Encoding and the decoded
  ceiling are part of the cache key. Reads without `encoding` are unchanged.
  create-narduk-app: pin the new narduk-core.

## 0.21.7

### Patch Changes

- 213e739: narduk-data client: opt-in `trustValidatedStoreHits: { mark }` skips
  the schema walk on a store hit this build already validated (#1370). On
  `store.put` the client writes `x-narduk-validated: <mark>` only when the
  schema returned its input structurally unchanged; on a hit whose header equals
  `mark` and whose checksum verifies, it returns the decoded JSON without
  running the schema (`validate` still runs). An upstream read, a missing or
  different mark, a prefetched copy and a schema that strips or transforms keys
  all validate as before, and a hit another build marked is re-marked after a
  clean parse. Off unless the option is set; an empty or non-header-safe `mark`
  leaves it off. create-narduk-app: pin the new narduk-core.

## 0.21.6

### Patch Changes

- 58fa791: narduk-mapkit: paint vector tiles off the main thread.
  `serveVectorTileWorker` (in `./vector-tiles`) hosts decode and paint in one
  worker: it keeps each tile it decodes and paints it on an `OffscreenCanvas`.
  `createWorkerTileService` (in `./client`) is the main-thread half; pass its
  `decode` and `painter` to `createVectorTileOverlaySource`, which gains an
  optional `painter`. A style function crosses to the worker as data through
  `portableVectorTileStyle(name, params, factory)`. Anything the worker cannot
  paint (no `OffscreenCanvas`, a plain style function, an unknown factory, a
  missed reply) is painted on the main thread as before, and hit-testing and the
  highlight stay on the main thread. MapKit is handed a `bitmaprenderer` canvas
  by default, because MapKit JS 6 draws a returned `ImageBitmap`'s translucent
  pixels darker than the same pixels from a canvas. create-narduk-app: pin the
  new narduk-mapkit.

## 0.21.5

### Patch Changes

- f96461d: Add optional desktop rail collapse, configurable widths, section
  disclosures and asset icons to NeAppShell. Existing shells retain their
  expanded defaults; mobile drawers always render full labels.

## 0.21.4

### Patch Changes

- be3ff69: Selection highlight and one hit resolver (narduk-libs#1345 L10/L11).
  `resolveHit` asks a point layer, the vector-tile overlay's `hitTest` and a
  caller-supplied area tester in the order given and returns one result typed
  `point`, `line` or `area`, or `null`; a layer after a hit is not asked. The
  tolerance is `DEFAULT_MOUSE_HIT_TOLERANCE_PX` (8, today's default; also used
  for a pen) or `DEFAULT_TOUCH_HIT_TOLERANCE_PX` (22, half the 44-point touch
  target), each overridable. The overlay source gains `setHighlight` /
  `clearHighlight` / `highlightImageForTile` / `setHighlightHost`: every cached
  piece whose `si` equals the highlighted id is drawn on its own overlay in the
  caller's style, from the decoded cache only, without re-reading, re-decoding
  or repainting the base tiles; a tile that arrives later shows it, an
  overzoomed tile highlights from its ancestor, and `VECTOR_TILE_MISSING_ID`
  never matches. Everything new is optional.
- 7be597c: Label layer that avoids marks (narduk-libs#1345 L9).
  `createLabelLayer` places caller-supplied anchors (text, position, priority,
  first zoom, optional id) on a canvas without covering an obstacle or another
  label: higher priority first, ties on a stable key, a label that does not fit
  is dropped for the frame and is never moved or shrunk. Only anchors in the
  view plus a margin are considered, a per-frame cap defaults to 200, text is
  measured once per distinct string and style in a bounded cache, a halo keeps
  it legible, and colours and font come from the caller's style. Pixel-ratio
  aware; repaints coalesce through the render scheduler. `labelAt` is the hit
  test, and `resolveHit` accepts a `label` layer kind (the existing result types
  are unchanged). The point layer gains `obstaclesInView(view, marginPx?)`, the
  visible dots as screen circles from its typed arrays, and exports the
  projection the label layer shares. Everything new is optional.
- a2e5de2: Vector tile overlays get a read queue, a byte budget and overzoom
  (narduk-libs#1345 L5/L6/L4). Tile reads go through a bounded queue
  (`readConcurrency`, default 6) served newest first; a read for a zoom the map
  has left is dropped before it starts or aborted through the `AbortSignal`
  `tileBytes` already accepts, and is neither reported to `onError` nor cached.
  The decoded-tile cache evicts least-recently-used tiles by total decoded bytes
  (`cacheBytes`, default 64 MiB, `Infinity` to disable) alongside the
  `cacheSize` count cap; a tile larger than the whole budget still paints but is
  not retained. `maxDataZoom` (defaulting to the archive's max zoom through the
  new `archive` option and `PmTilesTileSource.getMaxZoom`) paints tiles above it
  from the ancestor at that zoom, scaled and clipped into the child, with one
  read and one decode shared by every descendant; the class-table key follows
  the display zoom and `hitTest` answers from the ancestor.
  `createPmTilesTileSource` no longer reports an aborted read to `onError`.
  Every new option is optional.

## 0.21.3

### Patch Changes

- bc97f1c: Add a canvas point layer for the national gauge map (narduk-libs#1345
  L1): paint dots into tile images from columnar typed arrays, restyle a class
  column from memory without re-projecting, and answer `nearestPoint` for a tap.
  Reserved class bytes keep no-data and not-reporting visually distinct from
  each other and from the lowest real class; nothing defaults to zero.
- a51613a: Colour a national river network from columnar `so` / `si` / `ri` and
  a class table, paint in colour-width batches with stream-order then severity
  and an optional casing, and restyle through the registry's swap-when-drawn
  path so the overlay never blanks (narduk-libs#1345 L7/L3/L2). The existing
  per-feature style function keeps working. Reserved class bytes 254 (gauge not
  reporting) and 255 (no gauge, neutral water) stay distinct from unknown, and a
  table whose version or length does not match the tiles paints unknown rather
  than a wrong colour.

## 0.21.2

### Patch Changes

- f917ff7: Security: `GET /api/notifications` and
  `GET /api/notifications/unread-count` no longer answer any API key. A session
  still reads without a scope; an `nk_` key now needs the new
  `auth:notifications:read` scope (or `*`), and a key that has other scopes,
  such as an app's household MCP key, or none gets 403. Previously only the
  mutation routes (`auth:notifications:write`) were scoped, so any key could
  read its owner's notifications (harbor#841). `AUTH_NOTIFICATION_SCOPES.read`
  is exported beside `.write`. Consumers that read notifications with a key must
  add `auth:notifications:read` to that key; no in-repo consumer does.

## 0.21.1

### Patch Changes

- 3c697a3: Add an opt-in desktop bounce guard (narduk-libs#1336), ported from
  harbor#801: the new `./bounce-guard.css` subpath, loaded by
  `nardukShell: { bounceGuard: true }` or imported by hand. It turns off the
  elastic overscroll and swipe-to-history on the page, stops scroll chaining
  from shell panes and Nuxt UI overlays, locks the page to the
  `[data-app-shell]` shell, and releases it in print, all in `@layer base`.
  `NeAppShell` now carries `data-app-shell` on its root. Nothing changes for an
  app that does not opt in.

## 0.21.0

### Minor Changes

- b77de55: `narduk-lint` and `narduk-stylelint` are strict: 0 errors, 0
  warnings. Logan, 2026-10-01: "lets get back to being strict in narduk
  apps.....i think we be strict 0 errors 0 warnings and see if i notice it
  again". This supersedes the 2026-09-18 warning budget (narduk-libs#531) and
  the 2026-09-28 7-day expiry.

  **Breaking for consumers.**

  - Any warning fails the run, exactly like `--max-warnings 0`, whether or not a
    budget file exists. A new warn-level rule shipped in these packages now
    turns every consumer that violates it red when it upgrades; that is the
    accepted trade-off, and there is no opt-in "next pack".
  - A `lint-budget.json` (or `stylelint-budget.json`) that still allows warnings
    (a rule or file count above 0, or a `maxWarnings` above 0) fails with a
    message to fix those warnings and delete the entries. Its entries no longer
    permit anything. An empty file passes with a notice to delete it. An app
    with `{"strict": true, "maxWarnings": 10, "rules": {}}`, the file
    `create-narduk-app` used to scaffold, must delete it.
  - Neither tool ever writes a file. `--accept-new-rules` is removed (exit 2),
    `--max-warnings` is still refused, and `--ci`, `--local`, `--no-write` and
    `--verbose` are accepted and do nothing.
  - `max-lines` yields one warning per oversize file, which a budget could not
    see grow. It now fails like any other warning.

  `create-narduk-app` stops scaffolding `apps/web/lint-budget.json` and its
  `AGENTS.md` quality bar now says 0 errors, 0 warnings. It pins the new
  eslint-config major.

  `narduk-app-tools` patch: its generated capability catalog carries the new
  `stylelint-config` description.

## 0.20.2

### Patch Changes

- 2092a8f: narduk-auth can now act as the OAuth 2.1 authorization server for an
  app's MCP endpoint, so a user adds the app to claude.ai or ChatGPT as a custom
  connector by pasting its `/mcp` URL and signing in. Opt in with
  `nardukAuth.mcpOAuth: { enabled: true, scopes, requiredScopes }`. It serves
  protected resource metadata (RFC 9728), authorization server metadata (RFC
  8414), client ID metadata documents and dynamic client registration, the
  authorization code flow with PKCE (S256 only), audience-bound access tokens
  (RFC 8707), rotating refresh tokens and revocation (RFC 7009), all through the
  pinned `@cloudflare/workers-oauth-provider` 1.2.1 with its storage in the new
  `auth_oauth_kv` D1 table (migration `0005_mcp_oauth.sql`, hashed tokens only).
  Apps get a consent page at `/oauth/authorize` (override it with their own page
  and the `useMcpOAuthConsent` composable), `defineMcpOAuthPolicy` for who may
  connect and how changes are attributed, `resolveMcpOAuthPrincipal` /
  `mcpOAuthUnauthorized` for the MCP route, and `/api/auth/mcp/grants` to list
  and revoke connected apps. API keys (`nk_…`) are unchanged. Apps that do not
  enable it get no new routes. The generator pins the new narduk-auth minor.
- 19dc965: The `foundation:check` artefact's `contract.source` and the
  `narduk-app dev` nvault-route message now cite the agent-infrastructure
  `docs/standards/` copies of the web-foundation plan and the secrets matrix
  instead of company-hq paths (company-hq is retiring into the Operator Portal).
  No behaviour change. The generator pins the new narduk-app-tools patch. Two
  comment and README pointers in `eslint-config` and `narduk-shell` follow the
  same repoint.

## 0.20.1

### Patch Changes

- 547ab38: `narduk-app ship` no longer refuses a release when only the pnpm
  peer-resolution hash of a migration-carrying package changed (for example
  after a `@types/node` bump). The check now compares the resolved package
  version on the removed and added lockfile lines and ignores the `(peer-hash)`
  suffix. The generator pins the new narduk-app-tools patch.

## 0.20.0

### Minor Changes

- 6290e37: Generated apps no longer get the `deploy:dev`, `deploy:local`,
  `deploy:hotfix`, `hotfix:check` and `hotfix:build` scripts, the
  `.github/workflows/validate.yml` explicit-validation caller, or the
  Development-mode and local-hotfix docs. Use `pnpm ship` (`narduk-app ship`)
  for the workstation fast path on a committed branch; the generated
  `docs/workers-builds.md` now has a short Ship section in place of Development
  mode.

### Patch Changes

- 2ccf531: The D1 promote template's "Require an eligible uploaded version"
  dry-run step now sets `GITHUB_TOKEN`, which the ship guard in
  `versions-promote` needs before its dry-run exit.
- bed375c: `foundation:check` sub-check 5.1 is now named "class callable pinned
  @v1 or a 40-char SHA", and its `unknown` detail no longer cites the retired
  company-hq `Config/workflow-adoption-matrix.json`; a hand-rolled-CI exemption
  is a `foundation_exception` in company-hq's registry, which an app's own CI
  still cannot read, so the verdict stays `unknown`.
- 0398bed: Retire deployment certification sub-check 12.10 at the user's
  direction. Rollback mode no longer determines certification; existing manifest
  values, generated defaults and rollback execution remain unchanged.
  Expand-contract migration checks, historical-reader compatibility and the
  other deployment checks remain required.

## 0.19.1

### Patch Changes

- b2f2590: Register the optional analytics click directive on the server with a
  no-op stub, so server-rendered tracked links remain available before
  hydration. Client validation and click capture keep their existing behavior.

## 0.19.0

### Minor Changes

- 70d5353: Generated apps get `narduk-app ship` in place of `deploy-hotfix`:
  root `ship:check`, `ship:build` and `ship` scripts (the `ship` script reads
  the app's og-image and session build secrets and its deploy credential from
  nvault), a ship section in the generated deployment doc, and the promote job
  snippet grants `pull-requests: read` and passes `GITHUB_TOKEN` so
  `versions-promote`'s ship guard can prove a shipped PR landed.

### Patch Changes

- 155467c: Add a typed, privacy-safe analytics event suite with bounded pending
  delivery, consistent app/route/release context, opt-in foreground engagement
  and session identity, strict host-only PostHog cookies, consumer journey
  assertions, and app-owned analytics catalogs in newly generated apps. Existing
  capture APIs and collection feature defaults remain supported.
- cca4386: Fix request tracking after reset, duplicate subscriptions during a
  grace period, and subscription keys that match Object prototype properties.
  Bound the analytics response cache even when all entries are fresh. Reject
  fractional Influx windows, invalid timeouts and missing window markers, and
  concatenate large query results without exceeding the JavaScript argument
  limit. Use UTC calendar subtraction for analytics date ranges across
  daylight-saving transitions. Honor caller cancellation before AI chat requests
  and between retries. Start KV cache TTLs after production and re-check expiry
  after asynchronous KV and D1 cache reads.

## 0.18.1

### Patch Changes

- 400d896: The env catalog names nvault, not Doppler, as the home of every
  shared value:

  - **New `nvault:<project>/<environment>/<config>/<key>` source kind.**
  - **Rehomed:** `GH_PACKAGES_READ`, the three apple-maps `APPLE_*` keys (the
    canonical `apple/prd/mapkit-signing`, agent-infrastructure#1657) and the
    auth authority trio `AUTH_AUTHORITY_URL`, `SUPABASE_ANON_KEY` and
    `SUPABASE_SERVICE_ROLE_KEY` (`narduk-auth/prd/app`) now point at nvault.
    `TURNSTILE_*` and `XAI_API_KEY` stay on the retired `narduk/tokens` until
    they have an nvault home (agent-infrastructure#2131), and a test stops that
    list from growing.
  - **Removed:** `GSC_SERVICE_ACCOUNT_JSON` and `POSTHOG_PERSONAL_API_KEY`. The
    operator portal now reports analytics for every app
    (agent-infrastructure#1692), so no app Worker holds a shared reporting
    credential. narduk-core's runtime status no longer lists them as missing.

- 8111ec0: Strict privacy mode no longer sends exception message text.
  `$exception_list[].value` becomes `(redacted)`, and `$exception_message` and
  `redacted_message` are dropped. The type, stack and route pattern stay. Before
  this change, strict mode sent narduk-core's `redacted_message`, which strips
  only query strings and email addresses. As a result, an ofetch
  `[GET] "/api/records/<id>": 404` or an app's `No skill named "<name>"` still
  left the browser with the record in it.

## 0.18.0

### Minor Changes

- e53de7a: narduk-core's CSP baseline now allows `https://p.nard.uk`, the estate
  PostHog proxy every narduk-analytics app is enrolled with, on `script-src` and
  `connect-src`. Before this, an app that enforced the strict preset
  (`security.headers: { enabled: true, enforce: true }`) blocked every PostHog
  request, because the preset resolves at build time and cannot read the
  deploy-time `POSTHOG_HOST` the legacy middleware adds (cloudflarestat-us#7).
  The legacy baseline lists it too, so the two stay identical.
  `baseline: 'self'` still drops it.

  `create-narduk-app upgrade` now applies the enforced CSP preset to apps
  scaffolded before narduk-libs#1228 instead of only warning about foundation
  item 10. Two new units: `apps/web/nuxt.config.ts` gains
  `nardukCore.security.headers: { enabled: true, enforce: true }` when it states
  no `security.headers` at all, and `apps/web/package.json` gains the
  `nuxt-security` devDependency when the app has none (run `pnpm install`
  afterwards). An existing soak or opt-out is reported, never rewritten, and an
  analytics app on narduk-core 2.19.0 or older is held until narduk-core is
  bumped, since enforcing on that baseline would block PostHog.

### Patch Changes

- 7760bb6: Private apps' CI now starts. The shared-workflow caller grants
  `actions: read` and `pull-requests: write` beside `contents` and `packages`:
  the pinned workflow's preview job asks for `pull-requests: write` and its
  reuse-plan and e2e-plan jobs ask for `actions: read`, and GitHub rejects a
  caller that grants less with a zero-job `startup_failure`. `upgrade` adds the
  missing grants to an existing caller whenever it touches `ci.yml`, keeps every
  grant the app already wrote, and reports rather than widens a grant the app
  set narrower or a one-line `permissions:` value.

## 0.17.0

### Minor Changes

- 6f95036: Emit and upgrade the complete repository gate (company-hq
  NAC-GATE-PARITY, §3.11), and harden the promote template to
  NAC-DEPLOY-CONFORM.

  - **Generated scripts.** Root `foundation:check:coverage`,
    `foundation:check:toolchain` and `foundation:check:deployment`
    (web-foundation items 9, 11 and 12), each writing one JSON artefact under
    `foundation-check/` like the reference app.
  - **Private CI.** `extra-scripts` also names `foundation:check:coverage`,
    `foundation:check:toolchain` and `foundation:check:deployment` beside
    `foundation:shared-ui-pinned`. Items 1-7 (`foundation-check: true`) and item
    10 (`quality-level: standard`, on the pull request's preview) were already
    wired.
  - **Public CI.** After `quality:static`, a "Repository gate" step runs items
    8, 9, 11 and 12. Item 10 is a new step that serves this commit's `build:ci`
    Worker on 127.0.0.1 with `narduk-app e2e-serve` and runs the published
    `narduk-app foundation:check:security-headers` against it. It never reads
    production. Items 1-7 are **not** run in a public app's CI: sub-check 5.1 is
    `UNKNOWN` app-side by specification (company-hq WEB-FOUNDATION-CHECK.md item
    5), so `foundation:check` exits 2 whatever the app does. The workflow says
    so in a comment instead of tolerating that `UNKNOWN`.
  - **`upgrade`.** The `ci.yml` unit now also completes the gate. On a private
    caller it appends the missing gate scripts to `extra-scripts` (keeping the
    app's names and quoting), sets `quality-level: standard`, and adds
    `performance-budget-args: --app-dir apps/web` where `standard` needs it. On
    a public workflow it inserts the two steps. It never writes a
    `quality-opt-out`. A caller with `preview-checks: none` and no recorded
    security-headers opt-out keeps its level and reports `unresolved` (printed
    `partial` after `--write`). The four gate scripts are create-only in
    `package.json`, and the AGENTS.md quality bar follows the level the caller
    will have after the run.
  - **Promote template** (`docs/workers-builds.md` excerpt,
    `docs/deployment/promote-d1.steps.yml`). The gate admits only a successful
    push or dispatch CI run on `main` from this repository. It promotes main's
    head only when `ci / Required` passed in one of main's own CI check suites.
    The newest attempt wins by check-run id, so a queued or in-progress re-run
    fails closed. The automatic rollback step is replaced by a manual-recovery
    notice (`rollback.mode: manual`). The D1 steps now take `VERIFIED_SHA` from
    the gate output instead of `workflow_run.head_sha`, which is empty on a
    dispatch and can name an older commit than the one the gate promotes.

  Minor, not patch: generated CI and `upgrade`'s writes change for every app.
  Compatibility risks: a private app upgraded to `quality-level: standard`
  starts running the performance budget and the preview header probe, and fails
  until its CSP is enforced (upgrade warns when the Nuxt config shows no
  `enforce: true`). A public app's CI now fails on a FAIL or UNKNOWN from items
  8-12.

### Patch Changes

- 2971e61: Make the analytics runtime-config type boundary work with generated
  Nuxt consumer configs that require their own app and Nitro keys. Preserve the
  same runtime object and module-default guarantees, and strengthen the consumer
  typecheck fixture to reproduce the TS2352 failure seen in Buoys.
- 6f95036: Correct `docs/deployment-migrations.md` on rollback. It said a
  promote workflow may run `narduk-app deploy rollback` automatically after
  failed live proof. The deployment standard declares
  `deployment.rollback.mode: manual` and sub-check 12.10 fails `"auto"`, so no
  promote workflow rolls back on its own. The failed run prints the version
  production left and the command, and a person runs it. Documentation only; no
  behavior changes. create-narduk-app moves with the narduk-app-tools pin.
- 745ee4f: Model MapKit's padded visible rectangle in the shared testing fake.
  Reading and writing the rect now preserve annotation scale when a phone
  selection pans beneath changing map chrome, using the measured container or
  configured viewport fallback.
- fbbce8f: A duplicate upload of one commit is now a one-click recovery instead
  of a stall until the next merge (narduk-libs#1233). Workers Builds sometimes
  dispatches one trigger twice for one push, so two Worker versions carry the
  same commit tag and `versions-promote` refuses with `ambiguous-version` (exit
  4). Nothing in a version's metadata tells a double dispatch from a second
  uploader, so the refusal stays.

  `narduk-app deploy versions-promote` now accepts `--version-id` beside
  `--sha`, where it used to reject the pair. Given both, it promotes the named
  version only if that version is in the searched listing and its `workers/tag`
  is the `--sha` commit; otherwise it exits 3 and deploys nothing.
  `--gate-verified`, the production-branch check and the refusal to go older
  than the live version all still apply. The `ambiguous-version` detail now
  lists the candidates newest first and prints the recovery for each:
  `gh workflow run promote.yml --repo <repo> --ref main -f verified-sha=<sha> -f version-id=<id>`.
  A `--version-id` promote without `--sha` behaves as before.

  The generated `docs/workers-builds.md` `promote.yml` excerpt takes an optional
  `version-id` dispatch input. It is optional because `ci.yml`'s
  `promote-dispatch` sends only `verified-sha`. The `gate` job still reads
  `ci / Required` from the check-runs API, and it fails a recovery dispatch
  unless `verified-sha` is main's current head and that check concluded
  `success`. It passes the version to `versions-promote` as `--version-id`,
  alongside `--sha` rather than in its place. The inert
  `docs/deployment/promote-d1.steps.yml` takes the SHA and version from the gate
  job's outputs, so its dry run no longer stops the recovery at the duplicate.
  It also no longer reads `workflow_run.head_sha`, which is empty under a
  dispatch.

  `promote.yml` is app-owned, so `upgrade` does not rewrite it. Each existing
  app adds the input and gate lines from its runbook excerpt.

## 0.16.1

### Patch Changes

- fd428d9: `narduk-lint` gives every budget entry that allows a warning a 7-day
  expiry. Recording an entry (`--accept-new-rules`, or a non-strict file's local
  run) stamps `"expires": { "<rule>": "YYYY-MM-DD" }` beside `rules`: the record
  day plus 7, in UTC. That date is the last day the warnings pass, so an entry
  recorded on 2026-09-28 reads `"2026-10-05"` and fails from 2026-10-06 00:00
  UTC. From then on an entry that still has warnings fails (exit 1) locally and
  in CI alike, and the message names the rule, its count, the expiry and the
  fix. The `maxWarnings` ceiling is unchanged.

  **Upgrading fails a strict budget that has entries.** A strict
  `lint-budget.json` whose entries allow warnings but carry no `expires` date
  (every such file written by 2.6.0 or earlier) fails, locally and in CI, from
  the first run of this version until you run `pnpm run lint --accept-new-rules`
  once and commit the result. That command stamps every undated entry with today
  plus 7, so those warnings must then be fixed within the week. A non-strict
  file's local run stamps undated entries itself. A budget with no entries, the
  generated default, behaves exactly as before.

  narduk-lint never moves an existing expiry: re-running `--accept-new-rules`, a
  hand-raised count and a lowered count all keep it. The entry leaves the file
  only when a whole-package run sees its rule at zero; if the rule comes back,
  it is new debt with a new date. Only a whole-package run writes the budget:
  run from the budget file's directory (compared on real paths), with no path
  but that directory and no `--ignore-pattern`. Any other run, including a
  sibling directory pointed back with `--budget`, a subdirectory, or `.` plus
  another path, is narrowed: it never writes, refuses `--accept-new-rules`, and
  still fails what it saw. A run with lint errors never writes either, since a
  file that fails to parse hides its warnings. Package lint scripts should
  therefore be plain `narduk-lint`, with any exclusions in the ESLint config.

  What this cannot stop, documented in DESIGN.md: eslint-config 2.6.0 and
  earlier drop `expires` whenever they rewrite the file, so a stale install
  strips the dates (run `pnpm install` after pulling this bump, before linting);
  an ESLint config edit that ignores the files or turns the rule off clears the
  entry, and undoing it records the warnings again with a new date; a renamed
  rule is a new key with a new date; and a hand edit to the file.

  A malformed date, or a date for a rule with no entry, exits 2. `runNardukLint`
  takes an injectable `now` clock for tests.

  The generated AGENTS.md quality bar says that each recorded warning expires 7
  days after it is recorded, and the generator release picks up the new package
  pin.

## 0.16.0

### Minor Changes

- 2d5d088: Default a no-flag scaffold that lands on public exposure to
  `seo,analytics` capabilities (Logan, askme 2026-09-28, narduk-libs#1229).
  Without them, a public app's `narduk-app foundation:check` failed item 3.1
  (missing narduk-seo/narduk-analytics) on day one; the fix is additive and does
  not change any explicit `--capabilities`/`--capability` invocation, including
  an explicit empty or otherwise different list, or an authenticated app's
  (unchanged, empty) default. `upgrade` is unaffected: it always infers an
  existing app's capabilities from its own manifests/dependencies rather than
  applying this default.

  Minor, not patch: this changes generated output for the common no-flag CLI
  invocation, which is user-visible behavior a consumer may reasonably pin
  against, even though no public API signature changed.

### Patch Changes

- a7d76f3: `deployment-check` names the `malformed` and `invalid`
  deployment-block outcomes explicitly when reporting `adoption: invalid`; the
  reported adoption is unchanged, and a future outcome kind now fails the type
  check instead of silently reading as invalid.
- 4da2968: Add the instrument mark renderer and path geometry at
  `./instrument-marks`, with opt-in `marks: 'instruments'` styling. This moves
  reusable SVG/DOM behavior out of Buoys without changing the existing `./marks`
  disc API or its default stylesheet. Product thresholds, labels, colors and
  lens selection stay in the app.

  Also share `useMapKitLayoutSettle` for bare MapKit hosts, preserving the
  measured tile-layout repair while restoring inline height and cancelling
  pending frames on disposal or replacement.

  Add opt-in `chrome: true` Vue map controls, keyboard menus, notices and
  instrument legends so apps supply product inputs without copying reusable UI
  behavior.

- 32489bd: Add opt-in shared edge storage and stale-while-revalidate to the
  published data client. Bound and checksum cached artifacts, expire manifests
  using an explicit write timestamp, coalesce background refreshes, and enforce
  a non-renewing hard age on failures. A cold isolate can reuse immutable bytes
  without downloading the product again; existing clients retain their defaults.
  Expose request-phase instrumentation so apps can keep their own timing without
  copying the cache implementation.
- d037d7e: `NardukBarChart` and `NardukPieChart` keyboard navigation no longer
  detach the focus tick: an error while moving focus now reaches the app's
  `errorHandler` instead of surfacing as an unhandled promise rejection.
- cb0c602: Server warnings from the KV helpers (`kvGet`, `withKVCache`) and the
  dev-only nonce-CSP and preference cache warnings now go through the request
  logger (narduk-logging) instead of `console.warn`, so they carry the request
  ID and honour `LOG_LEVEL`; a logging failure never breaks the response.
- e4560eb: Default the local `siteUrl` (used whenever `--site-url` is omitted)
  to `http://127.0.0.1:<port>` instead of `http://localhost:<port>`.
  `nuxt-site-config` (pulled in transitively by the `seo` capability) flags a
  `localhost` hostname as an invalid site URL and can resolve
  `useSiteConfig().url` to a different host than the literal `siteUrl` the
  generator wrote everywhere else (`nuxt.config.ts`'s `site.url`,
  `Config/social-previews.json`, the runtime `public.siteUrl`). That split made
  every fresh `--capabilities seo` (or default-capabilities, once
  `@narduk-enterprises/create-narduk-app`'s `seo,analytics` default applies)
  scaffold's rendered `og:image` mismatch its own `Config/social-previews.json`
  default, failing `social-previews.spec.ts`'s default-route check
  (`Default route did not select defaultImage.path`) in every new app's own CI,
  independent of any other capability or config choice. `127.0.0.1` carries the
  same "local dev" meaning without tripping that check.

  Patch, not minor: this only changes the _unconfigured_ local-dev default,
  which is not meant to be relied on past `narduk-app deploy` (every deployed
  app has a real `--site-url`), and no public API/CLI surface changed.

- da9d090: Test-only: the SSR preload hydration tests call unhead 3's
  synchronous `renderSSRHead`/`renderDOMHead` without `await`, clearing the
  package's last lint warnings. No runtime change.

## 0.15.0

### Minor Changes

- 34e9517: New apps start on the coding-standards quality defaults (SPEC S1–S3,
  2026-09-27):

  - **Lint ceiling.** `apps/web/lint-budget.json` is
    `{"strict": true, "maxWarnings": 10, "rules": {}}`. That means zero warnings
    normally and at most 10 recorded with `--accept-new-rules` in a pinch,
    enforced by `narduk-lint` from eslint-config 2.6.0. An older `narduk-lint`
    ignores the field.
  - **Supply chain.** `pnpm-workspace.yaml` sets `minimumReleaseAge: 1440` and
    excludes `@narduk-enterprises/*`. The generator pins estate versions
    published minutes before it, and without the exclusion the first install
    fails for a day after every release. A comment names
    `minimumReleaseAgeExclude` as the path for an urgent security bump. The
    dependency install-script allowlist moves from the root `package.json`
    `pnpm.onlyBuiltDependencies` into `pnpm-workspace.yaml` as `allowBuilds`,
    the form `pnpm approve-builds` writes and pnpm 11 keeps. It lists exactly
    the packages with install scripts in a generated tree: `esbuild`,
    `unrs-resolver` and `workerd` allowed, `core-js` and `vue-demi` refused on
    purpose. `sharp` and `@parcel/watcher` are dropped: sharp 0.35 has no
    install script, and nothing in the tree builds `@parcel/watcher`. Both files
    are seed, so existing apps are unaffected.
  - **Quality bar.** The managed AGENTS.md router region gains ten checkable
    one-line rules, each linking its coding-standards chapter: lint warnings
    (move to `narduk-lint` with a strict budget and `maxWarnings` in the next
    change), `defineUserMutation` / `withValidatedBody` on mutating routes,
    admin-only `/api/admin/**`, honest loading/empty/error states, 320/375 px
    phone widths, SSR-safe time, the narduk-core nonce CSP, `expectAccessible`,
    the performance budget, and tests that CI actually runs.
    `create-narduk-app upgrade` adds the bar to an existing app's region;
    nothing outside the region moves.

- 081f23f: New private apps run the shared workflow's `quality-level: standard`
  (narduk-enterprises/workflows#158), and a fresh scaffold passes all three of
  its gates. Minor, not patch: new apps get new CI gates, two new
  devDependencies and a different `nuxt.config.ts`, and the package exports a
  new `ciQualityLevel` option.

  - **Workflow pin.** `nuxt-cloudflare.yml` moves from `1513b2a` to `59825ef`,
    the first commit that declares `quality-level`. `upgrade` moves an older pin
    forward as before. It never adds `quality-level`, so an existing app does
    not get the gates from a pin bump.
  - **CI caller.** The private `ci.yml` passes `quality-level: standard` and
    `performance-budget-args: '--app-dir apps/web --font-total-budget-kb 140'`.
    The budget runs from the repository root, so it has to be pointed at the
    workspace app, with the same budget the app's own script uses.
    `preview-checks` stays at `og`, which the security-headers probe needs.
  - **Enforced CSP.**
    `nardukCore.security.headers: { enabled: true, enforce: true }`, with the
    `nuxt-security@2.6.0` peer. The seo scaffold no longer prerenders `/`. A
    prerendered page is a static asset served with no Content-Security-Policy,
    so the probe failed on the home page of a fresh seo app.
  - **Font budget.** `fonts.defaults.subsets: ['latin']` now applies to every
    scaffold, not only seo. The default Google Fonts subsets of Inter and Outfit
    came to 211.6 KiB, over the 140 KiB font total.
  - **Accessibility.** The home e2e spec calls narduk-testkit `expectAccessible`
    (with the `@axe-core/playwright@4.13.0` peer), and the non-seo
    `nuxt.config.ts` sets `htmlAttrs.lang`. A fresh app failed axe's
    `html-has-lang` without it.
  - **Quality bar.** When the app's `ci.yml` passes `quality-level: standard`,
    the AGENTS.md CSP, accessibility and performance lines state those gates,
    and a new line says CI runs the standard level and that an opt-out needs a
    written reason in `quality-opt-out`. Otherwise those lines stay adoption
    steps. `upgrade` reads the level from the app's own `ci.yml`, so a refreshed
    block does not claim a gate that app's CI does not run. A public app, which
    does not call the shared workflow, keeps the adoption wording.

### Patch Changes

- d679c3d: Documentation only: the README now documents the mutation wrappers
  (`definePublicMutation`, `defineUserMutation`, `defineAdminMutation`,
  `defineCronMutation`, `defineUserQuery`, `defineAdminQuery`) and the body
  helpers (`withValidatedBody`, `withOptionalValidatedBody`,
  `requireMutationBody`), with an example. It covers the fixed order (rate
  limit, then auth, then body parse, then handler), the options, how a
  validation failure is answered, and when to use `defineValidatedHandler`
  instead. No code changes. The generator release picks up the new package pin.
- 432df2c: `narduk-lint` reads an optional total ceiling from
  `lint-budget.json`: `"maxWarnings": <non-negative integer>`. When the total
  warning count is above it, the run fails (exit 1) locally and in CI alike,
  whatever the per-rule entries allow, and the output names the total, the
  ceiling and each rule's count. No run records entries that would put the
  recorded total past the ceiling: `--accept-new-rules` (and a non-strict file's
  automatic recording) fails and names what it refused, while lowering and
  clearing entries still happen. A value that is not a non-negative integer is a
  configuration error (exit 2). Local rewrites keep the field.

  Without the field nothing changes, so no consumer turns red on upgrade.
  `--max-warnings` stays refused; its message now points at the budget field.
  `{"strict": true, "maxWarnings": 10, "rules": {}}` is the estate default: zero
  warnings normally, at most 10 recorded on purpose in a pinch, adopted by each
  app in its next change. The generator release picks up the new package pin.

## 0.14.11

### Patch Changes

- ef42e97: Anonymous requests no longer get a session cookie. Since narduk-auth
  1.28.0 the global session-refresh middleware read the session on every page,
  404 and API request through h3's `useSession`, which seals and sets a new
  30-day `nuxt-session` cookie whenever the request has none (narduk-libs#1214).
  The middleware now skips a request that carries no session cookie (or h3
  session header): there is nothing to revalidate. It also answers
  nuxt-auth-utils' `GET /api/_auth/session` as signed out (`{}`) in that case,
  so the client's session fetch on load does not mint one either. A request that
  carries a session is revalidated as before, and a revoked one is still
  rejected and cleared (#442).

  A session cookie that does not unseal (tampered, a rotated password, or older
  than `maxAge`) is replaced with a fresh empty session, so every later read in
  the request sees signed out, and `/api/_auth/session` answers `{}` for it.

  narduk-core now seeds `runtimeConfig.session.name` (`nuxt-session`) and
  `runtimeConfig.session.maxAge` (30 days), and its session helpers read both
  keys from `runtimeConfig.session`. nuxt-auth-utils reads the same config, so
  the two agree on the cookie name and lifetime. Before, nuxt-auth-utils had no
  `maxAge` and would still serve the user of a replayed cookie that core had
  refused as too old. An app-set `runtimeConfig.session.name` or `maxAge`, or a
  `NUXT_SESSION_NAME` / `NUXT_SESSION_MAX_AGE` override, now applies to both.

  narduk-core adds `peekLayerUserSession(event)`, which reads the session
  without ever writing a cookie (`null` when there is none or it does not
  unseal), and `hasLayerUserSession(event)`. `requireAuth` and narduk-auth's
  `getCurrentSessionUser` now read through the peek, so an anonymous 401 or a
  pure session read no longer sets a cookie. `getLayerUserSession`,
  `setLayerUserSession` and `replaceLayerUserSession` are unchanged: sign-in
  still creates the session. The generator release picks up the new package
  pins.

## 0.14.10

### Patch Changes

- 860c051: `coreModules` registers `@nuxt/icon` 2.5.1, which narduk-core now
  depends on, after seeding the local-only icon contract and before `@nuxt/ui`.
  `@nuxt/ui` 4.11.1 declares the icon module as a dependency Nuxt resolves from
  the app root, and pnpm does not expose that transitive package, so a consumer
  that does not list `@nuxt/icon` itself failed the build with
  `Could not load .nuxt/nuxt-icon-client-bundle`. Apps still do not need to list
  the module. An app that lists it before narduk-core keeps the existing order
  warning (narduk-libs#467). The generator release picks up the new narduk-core
  pin.
- fa85548: `foundation:check` item 2.3 now reads GitHub Packages with
  `GH_PACKAGES_READ` ahead of `GH_TOKEN` and `GITHUB_TOKEN` (narduk-libs#1196).
  The #698 fix put it last, so any shell that also exported a general-purpose
  GitHub token, such as an agent lane's repository-scoped `GH_TOKEN`, sent that
  token instead, could not see the package, and item 2.3 went `unknown` under
  `gh-packages-run`. The order is now `NODE_AUTH_TOKEN`, `GH_PACKAGES_READ`,
  `GH_TOKEN`, `GITHUB_TOKEN`, and an exported-but-empty name counts as unset.
  CI, which exports `NODE_AUTH_TOKEN`, resolves the same credential as before.
- d76c0a0: `narduk-app db migrate` waits, bounded, for a live migration lock
  held by an older deploy, instead of failing at once (narduk-libs#1189). Two
  Workers Builds from back-to-back merges used to leave production on the older
  commit because the newer build's migrate failed on the older one's lock.

  Under Workers Builds the lock owner now carries the commit as
  `<uuid>:<WORKERS_CI_COMMIT_SHA>:<committer time>`, with the time from
  `git log -1 --format=%ct`. The table schema does not change. A run waits only
  on a holder building the same commit or an earlier one. An older build never
  waits on a newer one
  (`[db] superseded: ... held by a newer commit <sha>; not waiting`), so the
  wait itself never makes it deploy last. Deploy-step ordering is not covered:
  the lock is released before `narduk-app deploy` runs, and a warm no-op migrate
  takes no lock (narduk-libs#704). See narduk-libs#1207.

  - **Budget:** 300 s by default with `--workers-build-only`, and 0, the old
    behaviour, elsewhere. `--lock-wait-seconds <n>` or
    `NARDUK_MIGRATION_LOCK_WAIT_SECONDS` sets it, up to a maximum of 1200 s. It
    counts wall-clock waiting time only; Wrangler latency on the final read and
    the migration itself come on top.
  - **While waiting** it prints a `waiting on another deploy (owner, since)`
    line, polls with backoff, and starts over from a fresh read once the lock is
    released.
  - **These fail at once** with the unchanged
    `Could not acquire D1 migration lock` error:
    - a newer or same-second different commit;
    - an unknown holder, such as a bare-UUID owner from an older release;
    - a run with no commit identity;
    - a lock at least 600 s old by D1's clock;
    - the run's own uncertain insert;
    - an unreadable row or age;
    - a spent budget.

  It never releases or overwrites another owner's lock.

- 9f5c4fe: A non-dev build that carries the committed `NUXT_OG_IMAGE_SECRET`
  placeholder now fails unless `NARDUK_CLOUDFLARE_BUILD=1` is set and none of
  `WORKERS_CI`, `WORKERS_CI_BRANCH`, or `NARDUK_ALLOW_LOCAL_WRANGLER_DEPLOY` is.
  A plain `build` and a `cf:build` without that variable used to be accepted and
  are now refused.

  The generated `build:ci` sets `NARDUK_CLOUDFLARE_BUILD=1`, and so do most
  hand-written `cf:build` scripts and `hotfix:build`. When narduk-seo accepts
  the placeholder on that signal, it writes `.narduk-build-ci` into the Nitro
  output after compile. `narduk-app deploy` already refuses an output holding
  that file (`deploy` and `versions-upload`, and through them `deploy-local`,
  `deploy-hotfix`, and `development deploy`), so a placeholder-signed output
  cannot be published through `narduk-app` whichever script built it, including
  with `NARDUK_ALLOW_LOCAL_WRANGLER_DEPLOY=1`. A plain `wrangler deploy` outside
  `narduk-app` does not read the marker. A real secret is accepted and writes no
  marker. `nuxt dev` and `nuxt prepare` stay permissive.

  narduk-app-tools' refusal message now names both writers of the marker and
  asks for a `cf:build` with real secrets. The generator release picks up the
  new pins.

- 2985f13: Setup fails the build when the resolved `@unhead/vue` is 3 or newer
  and the resolved `nuxt-schema-org` is below 6.3.0 or `nuxt-seo-utils` is below
  8.5.0. That mix peers on Unhead 2 and silently empties JSON-LD and drops
  `og:site_name` and the twitter tags. The app's own copies are what get
  checked, so an override or a direct older dependency cannot hide behind this
  package's pins. Unhead 2 with the older packages still builds. A version that
  cannot be read fails closed. The generator release picks up the new narduk-seo
  pin.

## 0.14.9

### Patch Changes

- 70acc8a: `narduk-app deploy deploy` and `narduk-app deploy versions-upload`
  refuse an `.output` that contains `.narduk-build-ci`. That file means
  `build:ci` baked the public test-only `NUXT_SESSION_PASSWORD` and
  `NUXT_OG_IMAGE_SECRET` into the Worker. The message names `.narduk-build-ci`
  and `cf:build`. `deploy-local`, `deploy-hotfix`, and `development deploy`
  publish through those commands, so a marked output cannot go out on those
  paths either. `--dry-run` prints the same fact and exits 0, because a dry run
  publishes nothing.

  `build:ci` writes `.narduk-build-ci` next to the Nitro output it just
  produced: `apps/web/.output` on the apps/web layout, and `.output` on a
  root-layout app. `upgrade` picks the directory from the layout it already
  infers, so an upgraded app gets the marker without a generated deploy-script
  guard. A later `cf:build` replaces `.output` and drops the marker. `build:ci`
  now also refuses to run when `WORKERS_CI`, `WORKERS_CI_BRANCH`, or
  `NARDUK_ALLOW_LOCAL_WRANGLER_DEPLOY` is set. `narduk-app deploy` treats a run
  as a dry run only when Wrangler would parse it as one: `--dry-run false`,
  `--dry-run=false`, `--no-dry-run` and the camel-case spellings are a publish,
  so the guards apply. GitHub Actions `build:ci` is unchanged.

## 0.14.8

### Patch Changes

- 9b4a207: Bare `narduk-app doctor` now runs the dependency audit alongside the
  prerequisites and prints one verdict line first: `DOCTOR PASS|WARN|FAIL`
  (narduk-libs#376). It can newly exit 1 on an undeclared high or critical
  advisory; accept or bump it as `doctor --audit` describes. The audit runs at
  the nearest `pnpm-lock.yaml`, without leaving the git repository, so a
  generated app's `pnpm run doctor` in `apps/web` audits the root lockfile.
  `--json` keeps the old fields and adds `verdict`, `line`, `exitCode` and
  `audit`. The generated app README describes the new behaviour.
- 3029d69: `foundation:check:shared-ui-pinned` warns when a UI app depends on
  `@nuxt/ui` through a range (narduk-libs#1033). narduk-core, narduk-shell,
  narduk-auth, narduk-seo, narduk-analytics and narduk-ai render Nuxt UI and pin
  it exactly. The warning is a `[WARN]` summary line and an `advisories` entry
  in the JSON artefact; it changes neither the result nor the exit code.
  Generated apps already pin `@nuxt/ui` exactly, so they see no warning.
- 5ebe212: `upgrade` reads `.npmrc` (a scoped registry line, then an unscoped
  `registry=` line, then the lockfile) before rewriting
  `.github/dependabot.yml`, comparing registry hosts rather than URL substrings.
  A GitHub Packages app is not given the `npm.nard.uk` placeholder registry, an
  `npm.nard.uk` app is not given a GitHub Packages registry, and a file that
  already targets the app's registry with an npm update block and cooldown 0 is
  left untouched. An unknown registry does not create a placeholder-token file.
- 6b68cdb: `upgrade` appends the `narduk:e2e-policy` block to
  `docs/e2e-testing.md` when the markers are missing, the same way it appends
  the router block to `AGENTS.md`. The surrounding prose stays put. A
  `narduk:unmanaged` header still opts the file out.
- 9209fea: `upgrade` reads the checkout it is pointed at: root Nuxt app versus
  `apps/web`, the wrangler file that exists (`wrangler.json`, `wrangler.jsonc`,
  or `wrangler.toml`, or `nativeManifests.wrangler`), and a literal
  `devServer.port` (comments and nested objects do not count). `databaseBackend`
  comes from the Nuxt config or a D1 binding. An existing migrate command is
  left alone. Auth inferred from `@narduk-enterprises/narduk-auth` is not
  dropped when no D1 binding is found. `--only apps/web/wrangler.jsonc` selects
  the checkout's wrangler file.
- 70a376b: `upgrade` moves a `nuxt-cloudflare.yml` caller pin forward when
  bundled workflows history shows it is older than this generator's pin,
  including pins this package did not ship itself (`9685e3d3`, `2a27d457`). A
  newer pin (`94a3ba46`) stays where the app put it. A SHA missing from that
  history is unresolved, never clean, and is not rewritten.

## 0.14.7

### Patch Changes

- ce41177: `narduk-app development enter` refuses while an app-owned publish
  path is still armed against the target it would enroll
  (agent-infrastructure#1679): a component `deploy:dev` that runs anything but
  `narduk-app development deploy` (the template's root
  `pnpm --filter web run deploy:dev` forward to it passes when pnpm itself,
  asked with `pnpm --filter web ls`, selects exactly that one package), a
  `deploy:dev` key declared more than once (a merge of `main` into a
  pre-conversion branch keeps both and JSON keeps the last), a
  `predeploy:dev`/`postdeploy:dev`, or any script in the root or a component's
  `package.json` that sets `NARDUK_ALLOW_MANUAL_PROMOTE` or
  `NARDUK_ALLOW_LOCAL_WRANGLER_DEPLOY` itself or through a checkout file it runs
  (guards that only read it, or name it in a message printed straight to stderr
  — an `echo`/`printf … >&2` outside any pipe, capture or function, or a JS
  `console.error`/`console.warn`/`throw new Error(…)` literal — pass, unless
  something in scope can capture, redirect or rewire that output — `2>&1` after
  anything but a stdout discard, a pipe into an interpreter that reads stdin,
  any `eval`, or a JS file that reads a child's stderr and names the excused
  file or a script whose chain reaches it; a plain-stdout `echo`, `${NAME:=1}`
  and any string that is run, such as `sh -c "npx cross-env …"`, count). The dry
  run names each one; `enter --refresh` and a resumed entry refuse too;
  `development status` shows one that a later merge re-armed. Entry reads the
  checkout and never edits it, so a refusal leaves the app byte for byte as it
  was and exit has nothing to restore.
- 6042ed1: create-narduk-app: the generated `.github/dependabot.yml` declares
  npm.nard.uk as a scope-less `npm-nard-uk` registry, and the npm update lists
  it (#1129). Dependabot's proxy now refuses egress to hosts the file does not
  declare, so a scaffold without it got a 403 on every `@narduk-enterprises/*`
  lookup and silently stopped receiving internal-package updates. The token is
  the org-level `NPM_NARD_UK_PLACEHOLDER` Dependabot secret, which holds a
  non-credential value; the mirror is anonymous. The entry carries no `scope:`,
  which would make Dependabot discard the committed `.npmrc`. Existing apps
  adopt it with
  `create-narduk-app upgrade . --only .github/dependabot.yml --write`.
- c3f3521: `POST /api/auth/api-keys` now refuses, with a 403, an API-key caller
  that asks for no scopes unless that key holds `*` (narduk-libs#1122). An
  unscoped key keeps full admin reach on route-scoped admin routes, so a key
  holding `auth:api-keys:write` could otherwise mint its way past
  `requireAdminRouteScopes`. Sessions, and keys holding `*`, can still mint
  unscoped keys. narduk-core's `requireAdminRouteScopes` docs drop the caveat
  that pointed at this gap.
- 9f180e2: Add the admin page blocks (components backlog item 20,
  narduk-libs#267): `NeAdminListPage` (page header, search, filters slot,
  `NeDataTable` and `NePager`, all reading and writing one `useCollection()`),
  `NeAdminDetailPage` (`NeDetailView` under a page header, gated by
  `NeStatePanel`, with an optional delete that asks through `useConfirm()`
  before `onDelete` runs) and `NeAdminEditPage` (a sticky-save `NeForm` with a
  cancel action, held behind `NeStatePanel` until the record has loaded). They
  compose the existing pieces with no behaviour of their own. Their prop types
  are exported from the package root.

  The eslint-config and narduk-app-tools shared-component lists name the three
  so the drift and item-13 tests match `narduk-shell`'s registry. Explorer
  inventory, catalog and usage ship beside the components.

  `create-narduk-app` takes the patch because it pins `narduk-shell` in
  generated apps; its `PACKAGE_VERSIONS` literal is not hand-edited. The
  generator's `admin` capability scaffold is not part of this change.

## 0.14.6

### Patch Changes

- 24a81ad: `narduk-app development` deploys: a Cloudflare request that never
  completed now says which request and why, e.g.
  `Cloudflare GET /workers/scripts did not complete (TimeoutError: …; cause none)`,
  and keeps the original error as `cause`. The deploy receipt's `failure`
  records the same text, so a timeout, a DNS failure and a reset connection can
  be told apart (narduk-libs#1096). No token, account id or response body is
  included, and writes are still never retried.
- 1300651: Add `narduk-app doctor --all`: one command with one verdict line,
  `DOCTOR PASS|WARN|FAIL -- <reason>`, followed by each leg's own report. It
  composes the existing legs and reimplements none of them: bare `doctor`'s
  prerequisites, `doctor --adoption` (foundation, toolchain, shared-UI, coverage
  and deployment checks, plus the security-header and live probes with
  `--live`), and `doctor --audit`. Exit 1 only on FAIL. An undecided adoption
  requirement or an unreachable registry reads WARN, never red. `--json` prints
  the verdict and all three leg reports as one object. Bare `doctor`,
  `--adoption` and `--audit` are unchanged (#376).
- c0e54c4: Add `narduk-app ensure-generated <file...> -- <command...>` and
  `narduk-app check-starter-identity`, the shared versions of the
  `ensure-generated-files.sh` and `check-starter-identity.mjs` copies
  template-derived apps carry, with the same rules (#1019).
- 881452e: Supabase backend: a social-only session (no `email` provider) must
  have signed in within `RECENT_SIGN_IN_WINDOW_SECONDS` (10 minutes) to set its
  first password through `POST /api/auth/change-password`; an older session gets
  403 `reauthentication_required`. Before, it could set a password with no
  proof, sign in with it, and so satisfy the recent-sign-in window that account
  deletion relies on (narduk-libs#1075). Recovery sessions are exempt.
- 5c87827: narduk-auth: `POST /api/auth/mfa/enroll` and
  `POST /api/auth/mfa/verify` answer
  `501 MFA is only available when Supabase auth is enabled.` on the local
  backend (#1048). They used to answer the Supabase-session 401, which reads as
  an expired session and sends the user to sign in again for nothing.
- d062de8: narduk-auth (#1060):

  - `resolveRequestPrincipal(event, { allowNative: true })` no longer throws 404
    or 503 on an app without native sign-in (no native clients, or not the local
    backend). A request carrying a bearer that is not an `nk_` key now resolves
    the session, or `null`, as the README says.
  - Starting a passkey ceremony answers the fixed 503 and logs the cause when
    `@simplewebauthn/server` throws while generating options, not only when it
    fails to load. Before, the caller got an opaque 500.
  - The `clientDataJSON` decoder is strict base64url. Whitespace, standard
    base64's `+` and `/`, a lone trailing character and surplus padding are
    refused. Both decoders already failed closed, and tests now pin this one.
  - Tests cover the 503 on both finish ceremonies and on a failed
    `@simplewebauthn/server/helpers` load.

- f6bcea4: narduk-auth: a local-backend session now follows the users row's
  sign-in methods (#1042). When a password has been set, or an Apple ID linked,
  since the cookie was issued, the next request clears `needsPasswordSetup` and
  adds `email` or `apple` to `authProviders`, and the refresh rewrites the
  cookie. In practice this reaches other live sessions through Apple linking;
  setting a first password by email link already signs every other session out.
  The refresh now compares `needsPasswordSetup`, `authProvider`, `authProviders`
  and `emailConfirmedAt` as well as email, name, isAdmin, recoveryMode and aal.
  Providers the row cannot see, such as a passkey sign-in, are kept;
  Supabase-backend sessions are unchanged.
- 78527a7: narduk-auth: an `auth_sessions` row's expiry is now enforced on the
  Supabase backend as well as the local one (#1043, part). That covers every
  session read path and `getCurrentSupabaseContext`, which could otherwise
  refresh an expired row back to life. Before, a Supabase cookie was accepted on
  an expired row while it was inside its revalidation window or when the
  Supabase refresh failed recoverably, until a login sweep happened to delete
  the row. A Supabase session that made no request for 30 days (the row's
  window, which a refresh slides) now signs in again.

  Upgrading from narduk-auth below 1.28.0: a Supabase row written before 1.28.0
  holds the access token's expiry, about an hour, not the 30-day lifetime, and
  is refused once that hour has passed. On an app that upgrades straight from
  below 1.28.0, every Supabase user not active in the hour before the deploy
  signs in again, once; the new sign-in writes a 30-day row. From 1.28.0 a row
  is rewritten at its next refresh, so only users idle since that upgrade are
  affected, and the login sweep was already deleting their rows.

- b10dad2: narduk-auth: the session-grant validator plugin refuses to start
  while `runtimeConfig.nardukSessionGrantRequired` resolves to anything but
  `true` (#1040). The module sets the flag at build time, but
  `NUXT_NARDUK_SESSION_GRANT_REQUIRED=false` could override it at runtime
  without anything noticing. The validator is still attached to every request
  whatever the per-request config says, so an override that only reaches
  request-time config (possible on Cloudflare with older compatibility dates)
  still fails closed.
- ee59247: narduk-auth: `GET /api/_auth/session` (nuxt-auth-utils' own route) no
  longer returns the user of a revoked session (#1041). The route read the
  sealed cookie and never asked the session-grant validator, and clearing the
  session did not stop it, because h3 re-reads the request's cookie. The
  `auth-session-refresh` middleware now answers `{}` for a cookie whose grant is
  revoked, expired or unreadable.
- 97b3cec: narduk-core: new `requireAdminRouteScopes(admin, scopes)` lets an
  admin route opt into an API-key scope (#971, "scopes per route, opt-in"). A
  key that carries scopes must hold the ones the route names, or `*`. A key with
  no scopes keeps its full admin reach, and admin sessions are unchanged. The
  helper refuses a non-admin itself. A narrow key holding `auth:api-keys:write`
  can still mint an unscoped key (#1122). `GET /api/runtime/status` now names
  `runtime:status:read`, so an admin-owned key minted for another purpose (for
  example `['registry:read']`) is refused there with 403.
- 48048b9: `shared/utils/units` adds `formatLatitude`, `formatLongitude` and
  `formatCoordinate`: a position with hemisphere letters in decimal degrees,
  degrees and decimal minutes, or degrees-minutes-seconds, rounded once and
  carried so it never prints `60′`. `useFormatters()` binds it as
  `format.coordinate` (narduk-libs#995).
- 01090c4: Add `readWorkerIdentity(event)`, which reports the deployed source
  revision and the Worker version from the `version_metadata` binding (default
  `CF_VERSION_METADATA`), and let `/api/health` surface it through
  `runtimeConfig.nardukHealth.identity` (app-named response headers, and an
  optional `identity` body field) so apps stop overriding the route to add
  deploy identity (#1022).
- 6530d76: The shared `narduk/ignores` baseline now also ignores generated test
  output at the lint root (`coverage/`, `playwright-report/`, `test-results/`),
  so `narduk-lint` no longer lints `vitest --coverage` output and a second
  `quality` run no longer fails on unbudgeted warnings (#902).
- 2c5e67a: `import-x/no-cycle`, `import-x/named`, `import-x/default` and
  `import-x/export` now check local TypeScript code (#973). The pinned import-x
  resolver used to resolve `./b.ts` but not `./b` or `./b.js` from a `.ts` file,
  which is how TypeScript sources spell local imports, so these four rules never
  followed a local import. It now resolves TypeScript extensions and the `.js` →
  `.ts` alias, and `import-x/extensions` lets the export map parse the resolved
  `.ts` file.

  The four rules move from `error` to `warn`, so the bump turns no consumer red.
  New findings land in `lint-budget.json` and ratchet down from there, and
  making the rules `error` again is a follow-up. A strict budget needs
  `narduk-lint --accept-new-rules` once to record the new counts. `.vue` files
  are resolved but not parsed for exports. On narduk-core, lint heap and time
  are unchanged: about 2.1 GB peak RSS and about 25 s both before and after.

- 70c0170: Minimal-code pass (#1037), no behavior change in any route or policy.
  Two exports are removed: `isLinkLocalIPv6Hextet` (a Nitro server auto-import
  in apps) and `prependNitroErrorHandler` (importable from
  `@narduk-enterprises/narduk-core/server/error-sanitizer`); nothing in
  narduk-libs uses either. narduk-core drops `isLinkLocalIPv6Hextet`, moves the
  Nitro error-handler prepend into one module-side helper that orders the
  sanitizer and the JSON no-store handler in a single call (the runtime
  `prependNitroErrorHandler` copy, used only by tests, is gone), and marks the
  unused `getSessionGrantValidator` deprecated. narduk-auth keeps its
  per-request session and user row reads in one keyed cache.
- f65e0ba: Add `NeProse` (narduk-libs#1005): a markdown document rendered in the
  suite's type scale — h2/h3 headings (a `#` h1 is demoted to h2, since the page
  header owns the h1), paragraphs, nested ordered and unordered lists, fenced
  code with its language, aligned tables, blockquotes, rules, and inline code,
  bold, italic and links. Takes `source` (markdown) or a pre-parsed `blocks`
  AST.

  The markdown subset is parsed by a small, pure, dependency-free parser
  exported from the package root as `parseProse()`, with `proseOutline()` to
  build a table of contents: every heading gets a unique slug `id`. Rendering is
  element by element with no `v-html`, so raw HTML in the source is text, and a
  link keeps its `href` only for `http(s):`, `mailto:` or a scheme-less
  (relative, `#`, `?`) target; `javascript:` and every other scheme render the
  text alone. The AST and prop types (`NeProseProps`, `NeProseBlock`,
  `NeProseInline`, `NeProseHeading`, …) are exported for the design kit to
  mirror.

  The eslint-config and narduk-app-tools shared-component lists name `NeProse`
  so the drift and item-13 tests match `narduk-shell`'s registry. The libs
  explorer gains the `ne-prose` example its coverage check requires.
  `create-narduk-app` takes the patch because it pins `narduk-shell`.

- 9a99983: Add `NeSkipLink` and `NE_MAIN_ID` (narduk-libs#977). `NeSkipLink` is
  a plain `<a href="#main-content">`, never a RouterLink, that moves keyboard
  focus to its target when followed: it adds `tabindex="-1"` to a target with no
  tabindex, keeps one it already has, and leaves native fragment navigation
  alone. It is hidden until focused and styled from the NE tokens. `NE_MAIN_ID`
  (`'main-content'`) is its default target, auto-imported by the module for
  `<main :id="NE_MAIN_ID">` and exported from the package root. `NeAppShell`'s
  own skip link is now an `NeSkipLink`, so following it moves focus into the
  shell's `<main>`.

  The eslint-config and narduk-app-tools shared-component lists name
  `NeSkipLink`, so an app-local component of that name is reported as shadowing
  the shared one.

  The Libs Explorer gains an `NeSkipLink` usage page.

- 672f77a: narduk-auth, narduk-seo, narduk-analytics and narduk-ai now declare
  `@nuxt/ui` as a peer at exactly `4.11.1` (#1033). Each package renders Nuxt UI
  components and none declared it. This is the version narduk-core already
  depends on and narduk-shell already requires as a peer, so an app on
  narduk-core already installs it. An app on another `@nuxt/ui` version now gets
  pnpm's peer warning.
- 486d76a: Add `NeDataAttribution`, a consistent "Data from <source>, updated
  <time>" credit driven by a structural `NeDataSource` (name, http(s)-only href,
  licence, publish time) and formatted through `./format` with a required zone
  and a caller-supplied `now`, and `NeLegalPage`, a legal-page layout with a
  formatted "Last updated" date and a table of contents.
  `privacyPolicyTemplate()` and `termsOfServiceTemplate()` return section
  structure whose every body is a marked placeholder — no legal wording ships
  (narduk-libs#388, "Build, wording later"). A page stays a visible,
  `data-ne-legal-status="draft"` draft until the app sets `wordingApproved` and
  no placeholder remains; `hasLegalPlaceholders()` lets an app's own test guard
  the launch.

  `NeDataAttribution` and `NeLegalPage` join the eslint-config and
  narduk-app-tools shared-component lists and the libs-explorer inventory, and
  the legal-template helpers are auto-imported by the module.

## 0.14.5

### Patch Changes

- 60a0fa6: narduk-app-tools: add `narduk-app auth agent-key create`
  (narduk-libs#782). It creates a non-login user (no password, an undeliverable
  `.invalid` address) and an API key for it in one D1 batch, writing the `users`
  timestamps that hand SQL left out. The raw key goes only to the stdin of the
  secret-sink command after `--` (such as the guarded nvault setter), never to
  argv, stdout or a file, and D1 stores its SHA-256 hash. `--app-url` proves the
  key with `GET /api/auth/api-keys` (401 without it, 200 or a missing-scope 403
  with it). narduk-auth's README now says `GET /api/auth/me` is session-only and
  names the endpoint that proves a key.
- d65a7a8: `deleteCurrentUserAccount` / `deleteCurrentUserAccountBridge` now
  re-authenticate a Supabase caller against Supabase
  (`verifySupabaseAccountDeletionCredentials`) when the caller passes no
  `verifyCredentials` hook (narduk-libs#1051). An app that built its own delete
  route on the public helper used to fall through to the local password-hash
  check, which a Supabase-provisioned user (no local hash) skipped, so `{}`
  deleted the account. A principal without a session backend (an API key) takes
  the app's backend, so on a Supabase app it fails closed with 401, and the
  Supabase session it re-authenticates must belong to the account being deleted:
  a key beside someone else's session cookie also gets 401.
  `verifySupabaseAccountDeletionCredentials` takes an optional `{ userId }` for
  the same binding, and a `verifyCredentials` hook now receives `{ userId }` as
  its third argument, so passing that function as the hook keeps the binding.
  Supply `verifyCredentials` only to replace the check with your own.
- 0f2e149: narduk-auth: Sign in with Apple on the local D1 backend
  (narduk-libs#164, library side). New `GET /api/auth/apple/start` and
  `POST /api/callbacks/auth/apple` run Apple's web flow (`form_post`, state
  cookie, SHA-256 nonce) and verify the identity token natively against Apple's
  JWKS (`iss`, `aud`, `exp`, nonce), with no hosted auth and no client-secret
  JWT. `startOAuthFlow` and `signInWithNativeApple` no longer 501 on the local
  backend when `AUTH_APPLE_SERVICES_ID` / `AUTH_APPLE_NATIVE_CLIENT_IDS` are
  set, and `users.apple_id` is populated. `/api/auth/runtime-public` reports
  `appleEnabled`, which the login and register cards use instead of requiring
  the Supabase backend. An existing account links to an Apple ID only when the
  app has proven its email.
- e4c5dcb: narduk-core: the estate error page (`./app/error-page`) gains seams
  so apps wrap it instead of forking it (narduk-libs#976): `copy` (title and
  description per status, with a `default`), `links`, `homeLabel`, `homeTo`,
  `retryLabel`, `layout`, `ui` colour classes in place of hardcoded
  `text-primary`, an awaited `onBeforeClear(error, action)` hook whose failures
  never block recovery, and an `#actions` slot. The detail redaction outside
  `previewSafeMode`, `noindex, nofollow`, and the request id cannot be
  overridden. With no new prop set, the page renders as before. The export's
  type declaration covers every new prop.
- a29099c: `./format` adds `calendarDateIn` and `isSameCalendarDay`: the
  calendar date of an instant in a named zone as a sortable `YYYY-MM-DD` key,
  read from `Intl`'s parts rather than the `en-CA` formatted-string trick five
  apps hand-rolled. Both are also on `createFormatters()`'s bound set
  (narduk-libs#992).
- f5e3293: narduk-app-tools: `foundation:check:coverage` sub-check 9.8 flags a
  file that fetches `https://data.nard.uk` directly instead of through
  narduk-core's `createNardukDataClient` / `fetchNardukDataJson`
  (narduk-libs#373). It fails when narduk-core is a dependency and warns
  (`unknown`) otherwise. A file that names either shared entry point, or only
  links to the origin, is not reported.
- 8d88b3d: `<AppMapKit>` no longer throws a `TypeError` when `createPinElement`
  or `itemLabel` is set at mount and later becomes `undefined`. The pin layer's
  wrappers read the live prop with optional chaining, the same way `pinGeometry`
  and `itemKey` already did: a missing glyph renders an empty one, and a missing
  label writes the empty accessible name the pin layer defaults to (#1038).
- adcaf7a: `NeDataTable` can make a missing cell read as a word instead of a
  fixed em dash. `missingText` on the table sets it for every cell, and
  `missingText` on a `NeDataColumn` (a string, or a function of the row)
  overrides it for that column. The text is drawn visible and `text-dimmed`, so
  sighted and screen-reader users read the same word ("unreported", "unset",
  "not claimed"). With neither set, the table keeps the em dash with "No value"
  for a screen reader, as before (#1059).
- e49a414: Add
  `resolveBuildDeploymentTarget(env?, { productionBranch?, default? })` under
  `@narduk-enterprises/narduk-seo/shared/deploymentTarget`, returning
  `{ target, source }` from the explicit deploy-target variables, then the
  Workers Builds / Pages branch, then a default. The module now falls back to
  the branch when no `NARDUK_DEPLOY_TARGET` (or `NUXT_PUBLIC_` equivalent) is
  set, so a branch build is noindexed as `preview` and a `main` build counts as
  `production` for `hostAwareIndexing` without a `nuxt.config.ts` write-back. A
  build with neither variable keeps today's unset target (narduk-libs#999). Apps
  that deploy production from another branch set `nardukSeo.productionBranch`
  (default `main`).
- d092fec: Add
  `sitemapUrlsFromListing(items, { loc, lastmod?, changefreq?, priority? })`
  under `@narduk-enterprises/narduk-seo/shared/sitemapFromListing`: a pure
  helper that turns a listing of entities into `@nuxtjs/sitemap` URL rows. It
  keeps input order, skips items whose `loc` builder returns a blank value,
  dedupes by `loc` (first wins) and normalises `lastmod` to an ISO string. The
  README gains a "Programmatic SEO kit" section tying it to the structured-data
  composables and the OG image pipeline (narduk-libs#375).
- 6e7286c: narduk-core: `useShare`, native share with a clipboard fallback and a
  cancel-aware outcome (narduk-libs#994). New explicit export
  `@narduk-enterprises/narduk-core/app/share`: `share(content, { fallback })`
  answers `'shared' | 'copied' | 'cancelled' | 'failed'`. A dismissed sheet is
  `'cancelled'` and never overwrites the clipboard. Any other share failure
  falls back to the clipboard, and a clipboard refusal is reported.
  `copy(text)`, `copied` and a hydration-safe `canNativeShare` come with it;
  `createSharer` is the Vue-free half. Nothing is auto-imported.
- 9434163: narduk-core: `useStoredState`, a hydration-safe, validated,
  failure-tolerant Web Storage ref (narduk-libs#993). New explicit export
  `@narduk-enterprises/narduk-core/app/stored-state`:
  `useStoredState(key, options)` holds the default on the server and first
  paint, applies the stored value after mount, validates it, writes changes back
  and offers `.clear()`; `createStoredState` is the Nuxt-free half. Every
  storage access, including the `window.localStorage` property itself, is
  try/caught. `usePersistentTab` now resolves its storage through the same
  guarded accessor, so blocked storage no longer throws from its restore or its
  write watcher. Nothing is auto-imported.

## 0.14.4

### Patch Changes

- cbfcc73: Add `server/utils/chatCompletions`: `chatCompletion` /
  `chatCompletionJson`, a provider-neutral OpenAI-compatible chat client with
  `baseUrl`, `maxTokens`, JSON mode, a per-attempt timeout, a 5xx/network retry,
  usage in the result and sanitized H3 errors that never carry the raw provider
  body (#985). `grokChat` is unchanged.
- badb7d0: Add `narduk-app dev:seed`: loads `seed/{d1,kv,r2}/<BINDING>/`
  fixtures into Wrangler's local D1/KV/R2 with the Cloudflare credential
  variables removed from the child, so a checkout (or a cloud agent container)
  reaches a seeded local environment with no production credential. Generated D1
  apps get a starter `apps/web/seed/` fixture and a `dev:seed` script (#378).
- 36976a4: Add `narduk-app manifests validate` and `validateCloudflareManifest`:
  the wrangler ↔ `Config/cloudflare-app.json` parity check (bindings and crons
  as sorted sets, `deployment.accountId`, `workersDev`/`previewUrls`) that apps
  carried as their own drifted `validate-manifests.mjs` copies, parsed with
  `jsonc-parser` (#996).
- 918cbe1: narduk-auth: add `server/utils/request-principal` (narduk-libs#980).
  `resolveRequestPrincipal(event, options)` returns the caller, or `null` for an
  anonymous caller or a recovery-mode / MFA-step-up session that the
  restricted-session allowlists refuse for this request, so tenancy guards keep
  their own 401/404 choice without skipping the rules `requireAuth` applies. API
  keys (`allowApiKey`, with optional `requiredApiKeyScopes`) and native bearers
  (`allowNative`) are opt-in; `emailVerified` comes from narduk-auth's proof,
  not the raw session field. `resolveTenancyUserId` is a ready-made
  narduk-tenancy `resolveUserId`. `session-privilege` also exports
  `sessionPrivilegeRefusal`, the non-throwing form of
  `assertSessionPrivilegeAllowsRequest`. The narduk-tenancy README's guard
  example now uses `resolveTenancyUserId`.
- 830f3ed: Supabase account deletion (narduk-libs#1052, the rest of #923): a
  social-only account (no `email` provider) now needs a recent sign-in — its
  `auth_sessions` row created within `RECENT_SIGN_IN_WINDOW_SECONDS` (10
  minutes) — or the delete answers 403 `reauthentication_required`; it used to
  delete with no re-authentication at all. The upstream session created by the
  current-password check (deletion and password change) is signed out with
  `scope: 'local'` once the check passes. Invited or magic-link users with the
  `email` provider are held to the password on purpose, and the comment and
  README now say so.
- abb9b15: narduk-core: D1 bound-parameter chunking counts parameters, not
  values (narduk-libs#988). `chunkD1BoundValues`, `runD1Chunked` and
  `collectD1ChunkedRows` take `parametersPerValue` and `reservedParameters`,
  derive the chunk size from them, and throw at call time when an explicit
  `chunkSize` would overrun. New `chunkD1Rows(rows, table)` sizes multi-row
  `INSERT` chunks from the table's column count. With no new option set,
  behaviour is unchanged.
- 39046cb: Deprecate `LayerAppShell`, `LayerChromelessShell` and
  `LayerDashboardShell` in favour of narduk-shell's `NeAppShell` (components
  backlog item 18, narduk-libs#265). They will be removed in the next
  narduk-core major. Behaviour is unchanged: this adds `@deprecated` JSDoc and a
  README migration mapping only, with no runtime warning, since core's own
  `app.vue` and `dashboard` layout still render them.
- 3026594: `formatCompact` no longer throws a `RangeError` when
  `minimumFractionDigits` is above its default ceiling of one digit; the ceiling
  rises to meet it. `formatPercent` now honours `minimumFractionDigits` /
  `maximumFractionDigits` like the other number formatters instead of dropping
  them; its one-digit default applies only when none of `digits` or the pair is
  given (narduk-libs#937).
- 4276bf3: narduk-core: keyset cursors for cursor-mode list routes
  (narduk-libs#987). New explicit export
  `@narduk-enterprises/narduk-core/server/list-cursor`: `encodeListCursor`
  renders a versioned base64url cursor bound to the route's endpoint, sort and
  hashed `bind` values; `readListCursor` / `decodeListCursor` read it back and
  refuse any mismatch with one `400 cursor_invalid`; and `keysetAfter` is the
  tie-safe seek predicate (`(a > ?) OR (a = ? AND b > ?) ...`) that stops rows
  sharing a timestamp from being skipped across a page boundary. Nothing is
  auto-imported.
- d0a4ba0: `useLocalBusinessSchema` now emits its `openingHours` strings (the
  schema.org text form, `'Mo-Fr 09:00-17:00'`) under `openingHours`. They used
  to land under `openingHoursSpecification`, whose range is structured
  `OpeningHoursSpecification` objects, so every page that passed opening hours
  shipped invalid LocalBusiness JSON-LD (narduk-libs#944). The option type is
  now exported as `LocalBusinessOptions`.
- b5932aa: `declutter()` (`./marks`) now sizes its merge grid from the largest
  item radius, so overlapping discs with a radius above 24 px merge wherever
  they sit on screen instead of depending on grid position (#933).
- 8a551eb: Add the marketing sections (components backlog item 21,
  narduk-libs#268): `NeHero`, `NeFeatureGrid`, `NeCta` and `NeMarketingFooter`,
  thin themed wrappers over Nuxt UI's `UPageHero`, `UPageGrid` + `UPageFeature`,
  `UPageCTA` and `UFooter`. Each takes its primitive's own props and slots
  unchanged and adds only the suite's token classes through the primitive's `ui`
  prop (the headline and feature icons read `--ne-accent`, the CTA panel
  `--ne-radius-panel`, the footer a `--ne-hairline` rule); a caller's `ui`
  merges after them and wins a conflict. Their prop types are exported from the
  package root.

  The eslint-config and narduk-app-tools shared-component lists name the four so
  the drift and item-13 tests match `narduk-shell`'s registry. Explorer
  inventory, catalog and usage ship beside the components.

  `create-narduk-app` takes the patch because it pins `narduk-shell` in
  generated apps; its `PACKAGE_VERSIONS` literal is not hand-edited
  (`versions:sync` re-pins it at `release:version`). The generator's
  landing-page scaffold is not part of this change.

- 39046cb: Name `NeAppShell` as a narduk-shell shared component, so the
  no-local-copy lint rule and foundation item 13 recognise an app-local copy of
  it, and the drift and item-13 tests match narduk-shell's registry
  (narduk-libs#265). The libs explorer gains the `ne-app-shell` example its
  coverage check requires.
- 39046cb: Add `NeAppShell` (components backlog item 18, narduk-libs#265): the
  opt-in application frame — a rail of labelled, always-expanded sections whose
  active item comes from the router, with ArrowUp/ArrowDown/Home/End focus
  movement, a drawer only below Nuxt UI's `lg` breakpoint, `rail-top` /
  `rail-bottom` / `navbar` / `navbar-right` slots, and one `<main>` with a skip
  link. Built on `UDashboardGroup`, `UDashboardSidebar`, `UDashboardNavbar` and
  `UNavigationMenu`. Nothing is registered as a layout and nothing is
  scaffolded.

  New module options `accent`, `structure` and `sections` pass through
  `app.config.nardukShell` as a default the app's own `app.config.ts` beats.
  `accent` / `structure` set `--ne-accent` / `--ne-structure` app-wide,
  teleported overlays included, through one head `<style>`; with neither set
  nothing is written. `useNardukShellSections()` is auto-imported (also with
  `components: false`): shared, SSR-safe rail state seeded from `sections`.

- 9f8e206: `mapOverviewCamera` (`./marks`) frames a point set that straddles the
  antimeridian on its own data. It used a plain min/max of longitudes, so any
  crossing set spanned 360 degrees minus its short arc and always fell back to
  `NORTH_AMERICA_OVERVIEW`. Longitudes are now unwrapped around their largest
  gap before the outlier trim (the rule `computeLongitudeSpan` uses); `span.lng`
  is the short arc and `center.lng` is normalised to -180..180. A set whose
  largest gap already sits across +/-180 is framed exactly as before
  (narduk-libs#932).
- a703b1b: Passkey routes now answer 503 "Passkeys unavailable: server
  misconfiguration" and log the cause when `@simplewebauthn/server` fails to
  load, instead of an opaque 500 (narduk-libs#892). The library, including its
  `helpers` entry, is now imported lazily on the first ceremony rather than at
  module load, so a load failure such as #786's missing Reflect polyfill rejects
  where it can be answered. The error and its `cause` chain are logged under
  `AppAuth`; the cause never reaches the response. `readPresentedChallenge`
  decodes base64url with the platform `atob`, so the pure ceremony checks no
  longer import the library at all. Successful ceremonies behave as before.
- 1ad30f8: `hitTestPolygonOverlays` no longer reports a hit for a point inside a
  polygon's hole. A drawable's `rings` are `[outer, ...holes]` and the overlay
  layer draws the holes empty, so containment is now even-odd across rings; a
  tap on the empty water of a lake no longer selects the surrounding polygon,
  and falls through to a polygon drawn inside the hole (narduk-libs#931).
- 591f07c: Account deletion now re-authenticates Supabase email+password users
  against Supabase. `POST /api/auth/account/delete` only checked the local
  `users.password_hash`, which Supabase-provisioned users never have, so on the
  Supabase backend a request with `{}` deleted the local user and the upstream
  identity with no password. A linked user with a stale local hash had the
  opposite problem: deletion demanded the old local password. On a Supabase
  session the route now verifies `currentPassword` with `signInWithPassword`,
  the same check password change uses, and never consults the local hash
  (narduk-libs#923).

  `deleteCurrentUserAccountBridge` (and its `deleteCurrentUserAccount` alias)
  accepts a new optional `verifyCredentials` hook that replaces the local hash
  check; the new `verifySupabaseAccountDeletionCredentials` export is the
  Supabase one. Provider-only accounts and the local backend behave as before.

- 9e0f2f2: Supabase logout now revokes only the current session upstream.
  `POST /api/auth/logout` called `signOut()` with no options, and
  `@supabase/auth-js` defaults that to `{ scope: 'global' }`, which revoked
  every session the user held at the authority: their other devices, and every
  other app on the same Supabase project, were signed out within one
  revalidation window. It now calls `signOut({ scope: 'local' })`
  (narduk-libs#921). The local backend is unchanged.
- 1e4b5fe: Add `narduk-testkit e2e check|setup|run` (narduk-libs#997), the
  shared replacement for the `scripts/setup-playwright-browsers.mjs` and
  `scripts/run-web-e2e.mjs` copies in 13 apps. `check` launches Chromium
  headless (an existing executable is not proof it starts) and quotes the launch
  error; `setup` runs the app's `playwright install chromium` into the ambient
  `PLAYWRIGHT_BROWSERS_PATH` or Playwright's shared machine cache, never a
  per-checkout one; `run` checks, then runs `playwright test` with the default
  config, `--project=web` only when the caller chose no project (Playwright
  accumulates repeated `--project` flags), and `--import tsx` once when the app
  has tsx. `playwright/config` also exports `resolveBrowserCachePath(env)` and
  `withDefaultProject(args, project)` for apps that keep a custom runner.
- 471374e: Add `server/kit/vitest` with `nuxtVitestAliases({ appRoot })` and
  `server/kit/nitro-runtime-stub` (narduk-libs#998). The helper builds Vite
  `resolve.alias` entries for Nuxt's `#` and `~` aliases from the table Nuxt
  writes (`.nuxt/tsconfig.json`), so `#layer`, `#narduk-core/schema` and
  `#narduk-core/postgres-runtime` follow narduk-core's `module.ts` (including
  the postgres backend) instead of hand-copied paths. It never aliases a bare
  package name, keeps exact and prefix keys distinct, and throws naming
  `nuxt prepare` when the table is missing. `nitropack/runtime` (anchored) and
  `#imports` point at one stub with `useRuntimeConfig`, `setTestRuntimeConfig`,
  `resetTestRuntimeConfig` and a throwing `useEvent`.
- 5d93591: Add `@narduk-enterprises/narduk-testkit/e2e/readiness`:
  `registerReadinessSetup` is the body of the preset's `setup` project (base URL
  → `/api/health` status `ok|degraded` plus optional app assertions → warm each
  listed route once), so apps stop repeating per-spec `beforeAll` readiness
  guards (#1000).
- b3c821f: New `@narduk-enterprises/narduk-core/server/wait-until`, the
  background-work helper five apps hand-rolled (#991). `resolveWaitUntil(event)`
  returns the runtime's `waitUntil` bound to its owner, looking at
  `event.waitUntil`, then the Cloudflare `ExecutionContext`, then
  `event.context.waitUntil`, and walks a Nitro internal fetch to its SSR parent
  event. `runInBackground(event, task, { onError, fallback })` hands the task to
  it with its rejection observed, and detaches or awaits it when no `waitUntil`
  exists; it never rejects. `withD1Cache` now uses the same resolver for its
  stale refresh, so the refresh also survives an internal fetch.

## 0.14.3

### Patch Changes

- 47f7131: A key minted by another API key can no longer outlive it
  (narduk-libs#920). `POST /api/auth/api-keys` from an API-key caller clamps a
  child with no `expiresInDays` to the calling key's expiry, and refuses with
  403 an explicit expiry past it, or `null` under a key that expires. A `*` key
  can no longer renew itself for another 90 days before it expires. Session
  callers are unchanged. narduk-core's `AuthUser` gains an optional
  `apiKey: { id, expiresAt }` naming the key behind an `api-key` principal.
- f17ce87: Each `createAppDatabase()` accessor now memoizes its own per-request
  Drizzle instance. They used to share one `event.context._appDb` slot, so
  whichever accessor ran first on a request fixed the schema for every later
  one. On signed-in requests that was narduk-auth's `useAuthBridgeDatabase`,
  from its session middleware, so the app's `useAppDatabase(event)` got auth's
  schema and its relational queries could not see the app's tables (#919).
  `event.context._appDb` is no longer written; the type stays, marked
  deprecated.
- b462046: `GET /api/admin/users` and its `/api/users` alias now accept an
  admin-owned API key only when it carries the new `auth:admin:users:read` scope
  (or `*`). `PUT /api/admin/users/role` is now session-only, so no API key can
  grant or revoke admin, whatever its scopes. Admin sessions are unchanged.
- 591863c: Closed signup can no longer be bypassed by exchanging a self-signup
  confirmation token as `type=invite`. An exchange now counts as an invite only
  when the verified Supabase user has `invited_at` set, which GoTrue records
  only when an operator invites someone. A client-chosen `type` or a stored PKCE
  `redirectType` is no longer enough.
- b565b01: narduk-charts: `niceScale` no longer loops forever when a domain
  spans only a few ULPs (#927). It widens such a range the same way as
  `min === max`, and it builds ticks by index.

  narduk-charts: domain and histogram math no longer spreads every value into
  `Math.min`/`Math.max`, which threw a RangeError past ~100k values (#929).
  Internal `arrayMin`/`arrayMax` loop helpers replace those calls.

  narduk-charts: `useChart` starts observing its container again when `width`
  goes from set to unset (#934), so a chart that was pinned to a fixed width no
  longer sticks at 600px.

  narduk-charts: `NardukBarChart` bars grow from zero instead of the domain
  floor (#928), so negative values hang below (or left of) the zero line.
  Stacked bars keep separate positive and negative totals, and the stacked
  domain covers both.

- 4b85a74: `composable-primary-export` and `require-use-prefix-for-composables`
  now check aliased named exports (`export { helper as useCartHelper }`). Both
  rules looked the export up by its alias instead of the local declaration it
  names, so every renamed export was skipped.
- 02b999f: New `@narduk-enterprises/narduk-core/server/utils/shared-secret`:
  `requireSharedSecret(event, { secretKey, fallback?, header?, unsetStatus?, rejectStatus?, rejectMessage? })`
  checks any static inbound secret in constant time, `hasSharedSecret` is its
  non-throwing twin for "session OR token" guards, and `timingSafeEqualText` is
  exported (narduk-libs#979). `requireCronAuth` is now a wrapper over it and
  behaves as before.
- 6a12081: `requireCronAuth` now compares the bearer token with `CRON_SECRET` in
  constant time instead of with `!==`, which exits at the first differing
  character (narduk-libs#871).
- 5ed9665: `withD1Cache` now hands its stale-window background refresh to the
  request's `waitUntil`, trying `event.waitUntil`, then the Cloudflare
  `ExecutionContext`, then `event.context.waitUntil`. Before, a Worker could
  cancel the refresh once the response was sent, so the row stayed stale and
  every request in the window started another refresh that could also be
  dropped. `_meta.cachedAt` now reports when the served value was written
  (`expires_at` minus `ttlSeconds`) instead of the time of the current request.
- 804410d: `narduk-app doctor --audit` is the doctor's dependency-audit leg
  (#376). One `pnpm audit --json` call, cached per `pnpm-lock.yaml` hash for up
  to 12 hours, gives one verdict line. It FAILs only on a high or critical
  advisory that the app has not accepted in `narduk-app.json`
  `security.acceptedAdvisories` (`{ "id", "reason", "expiresOn"? }`), and it
  prints the line to paste, saying first when a patched version makes the bump
  the fix. Low and moderate advisories never count. An unreachable registry or a
  missing lockfile is UNKNOWN and exits 0, an expired `expiresOn` is a WARN, and
  a declaration that no longer matches is a "remove this entry" note. Bare
  `doctor` is unchanged. `create-narduk-app` scaffolds `narduk-app.json` with an
  empty list and adds a how-to section to the app README.
- 8b0e555: Registry auth no longer routes the retired `@narduk-geo` scope
  (#140). Its last consumer, farm-analytics, is retired.
  `patchPackageRegistryNpmrcContent` (narduk-platform) and `renderRegistryAuth`
  / `narduk-app registry-auth` (narduk-app-tools) now write only the
  `@narduk-enterprises` route. They drop a stale `@narduk-geo:registry=` line
  the same way they already drop `@loganrenz:registry=`. The exported constants
  `MAPKIT_PACKAGE_REGISTRY_SCOPE` (narduk-platform) and `NARDUK_GEO_SCOPE`
  (narduk-app-tools) are removed. A GitHub code search across narduk-enterprises
  and loganrenz found no importer outside narduk-libs.
- 6f2f1ee: `foundation:check` no longer holds an app without Nuxt to the Nuxt
  modules (#157). An app with no `nuxt.config.*` at a known path and no `nuxt`
  dependency gets sub-check 2.1 on `narduk-testkit`, `narduk-app-tools` and
  `eslint-config` only, and 2.1c (`narduk-core`), 2.3 (when `narduk-core` is not
  a dependency) and 3.1/3.2/3.3 report `not-applicable`, with "not a Nuxt app"
  and the reason in the detail. They never report `pass`. The eslint-config
  README names `composeSharedConfigs()` as the supported ESLint route for an app
  without Nuxt.
- 5de0ec4: The shared `narduk/imports` block sets
  `import-x/ignore: ['node_modules']`, so `import-x/no-cycle`, `named`,
  `default` and `export` no longer parse installed packages' sources and type
  trees. In narduk-core that walk held about 3.4 GB of heap: peak RSS falls from
  5.2 GB to 1.8 GB, lint time from about 85 s to 28 s, and the messages are
  identical. A cycle cannot run through an installed package, and TypeScript
  already checks named and default imports from one (#789). narduk-core's `lint`
  script drops its 4096 MB heap stopgap and runs under the repo's 3072 MB
  default again.
- 4b85a74: `no-locale-date-format-in-ssr-text` now matches `no-render-clock` on
  what counts as render code. It no longer reports locale date formatting inside
  a `v-on` / `@event` handler, which only runs after a user event. It now
  reports formatting inside a synchronous array callback
  (`items.map((i) => i.at.toLocaleDateString())`) or an IIFE at the top of
  `<script setup>` or inside `computed()`, which runs during server render.
- 4b85a74: `narduk/no-raw-define-event-handler-in-mutation-routes` stops its
  "composed inside an approved wrapper" exemption at a function boundary
  (narduk-libs#886). `defineUserMutation(defineEventHandler(…))` is still the
  wrapper's own composition, but a raw `defineEventHandler` declared inside the
  wrapped route's callback is a new, unwrapped handler and is now reported.
  `create-narduk-app` is a companion patch because it pins eslint-config.
- 9ff6496: The admin PostHog pages, devices, entry-exit, referrers and insights
  routes now scope the shared project to this app by host: the `$current_url`
  host must equal the configured domain's host or be a subdomain of it, the same
  test recordings uses. A `$current_url` substring match used to count any app
  whose host contains this one, and any URL carrying the domain in its path or
  query. With no domain configured these routes now return no data, as
  recordings does, instead of dropping the filter and returning every app's
  traffic (#924). `buildPosthogCurrentUrlClause` returns `AND false` for a blank
  domain, and the new `buildPosthogCurrentUrlHostMatch` gives the bare HogQL
  expression.
- 4b85a74: The Cloudflare Workers module-scope analyzer treats a
  `new Promise(executor)` executor as running during module evaluation, which it
  does: the executor runs synchronously during construction (narduk-libs#887).
  The four rules built on it (`no-worker-global-scope-operations`,
  `no-worker-global-scope-db-clients`, `no-supabase-client-in-global-scope`, and
  the rest) now report a `fetch`, `new Pool` or `createClient` inside a
  module-scope `new Promise((resolve) => …)`, whether the executor is inline or
  a named function. Work the executor defers (`setTimeout`, `.then`) stays
  unreported. `create-narduk-app` is a companion patch because it pins
  eslint-config.
- ffae997: The runtime-env readers now accept wrangler `vars` that are JSON
  booleans or numbers. Workers expose those on `env` as JS values, not strings,
  and the readers used to treat them as empty.

  - `"NUXT_PUBLIC_ALLOW_GEOLOCATION": true` now reads as `true`. It used to read
    as `false` and skip the runtime-config fallback.
  - A number now reads as its string form.
  - An object or array var, or a value `readRuntimeBoolean` cannot recognise,
    now falls through to the runtime-config fallback instead of returning
    `defaultValue` or an empty string.

- f63937e: New `@narduk-enterprises/narduk-core/server/scheduled-jobs`, the
  Cloudflare cron dispatcher that seven apps hand-rolled (#990).
  `defineScheduledJobs()` is one Nitro `cloudflare:scheduled` plugin,
  `runScheduledJobs()` serves a plain Worker's `scheduled`, and
  `declaredCrons()` / `cronParity()` check the jobs against wrangler
  `triggers.crons`. A job runs only on a cron it declares, and each job runs
  behind its own error boundary under `Promise.allSettled`. One failing job
  therefore no longer skips the others, as Nitro's serial hooks did when
  operator-portal's export stopped its retention prune. An optional D1 lease
  (compare-and-swap upsert, released by lease id; `SCHEDULED_JOB_LEASES_SQL`)
  keeps a cron run and a manual trigger from overlapping.
- fcc7c01: The narduk-shell module now registers `src/runtime` with Tailwind
  through Nuxt UI's `ui.css` `@source` lines. When an app turns
  `ui.experimental.componentDetection` on, it also adds the `U*` components the
  suite renders (narduk-libs#978). narduk-shell is a module, not a layer, so
  before this a utility that only a `Ne*` component used was never generated in
  a consuming app, and with detection on the suite's `U*` components lost their
  themes. This is the same fix narduk-auth got in #700.
- 0ab6fb1: `broadcastSSE` now removes a connection whose write rejects, which is
  how a closed or errored stream reports a client that went away. It used to
  catch only a synchronous throw, so a dead connection stayed on its channel and
  every later broadcast raised another unhandled rejection.
- 0a28489: `createFakeR2Bucket().put()` no longer ignores what a real bucket
  enforces (#916). It honours the `R2Conditional` form of `onlyIf`: it resolves
  `null` and writes nothing when the condition fails, so create-if-absent via
  `etagDoesNotMatch: '*'` works. It throws on the `onlyIf` forms it does not
  emulate (a `Headers` object, a weak `W/` etag). It rejects an `md5`/`sha*`
  checksum that does not match the body, and parses a `Headers` passed as
  `httpMetadata`. `writeHttpMetadata()` writes all six stored fields, not only
  content-type and cache-control.

  The `narduk-testkit/d1` harness records statements when they execute, not when
  they are prepared (#922). A per-item loop over one reused prepared statement,
  which is the shape of every drizzle `.prepare()`d query, now counts once per
  item, so `expectStatementBudget` and `scaleMatrix` catch that N+1. Each
  `batch()` member counts as one statement, and a statement prepared but never
  run no longer counts.

- 5187a1e: The generated `apps/web/scripts/validate-manifests.mjs` strips
  `wrangler.jsonc` comments and trailing commas with a string-aware scanner
  instead of a regex, so a `"*/15 * * * *"` cron no longer pairs with the
  `"**/*.mjs"` glob to crash `manifests:validate`. It also sorts the wrangler
  crons before comparing them with the manifest's (#914). The file is a seed: an
  existing app picks up the fix by copying the new script from a fresh scaffold.

## 0.14.2

### Patch Changes

- 2d7da38: `upgrade` now appends the `narduk:router` block to an existing
  `AGENTS.md` that has no markers, instead of reporting it unmanaged. The rest
  of the file is untouched, and a `<!-- narduk:unmanaged -->` header still opts
  out. The block also names the app's shared `@narduk-enterprises/*` packages
  and points at `narduk-app doctor` and `create-narduk-app upgrade`. A file with
  only one marker of the pair is reported `unresolved` and left alone
  (narduk-libs#377).
- 8212ffd: `POST /api/auth/api-keys` now refuses, with 403, to let an API-key
  caller mint a scope it does not hold itself. A key holding only
  `auth:api-keys:write` can no longer mint a wildcard (`*`) key; `*` is mintable
  only by a key that holds `*`. Session-authenticated users are unaffected
  (narduk-libs#858).
- 3b03a43: Make development mode survive a GitHub repository rename. The client
  resolves the origin-named repository once through `GET repos/{owner}/{name}`,
  which follows a rename, to its canonical name and numeric id.
  `development exit` now accepts a validation run whose repository and head
  repository carry that id, where it used to reject every run of a renamed
  repository by comparing full names. Workflow holds, restores and run
  cancellations address the canonical name, so no write goes through a redirect.
  Activation records, receipts and validation history keep the key they were
  created under.

  `create-narduk-app` takes the patch because it pins `narduk-app-tools` in
  generated apps.

- b55dea5: The development-mode migration classifier treats the name an
  `ALTER TABLE ... RENAME TO` moves a table to as the file's own, so the rebuild
  that renames the original table out of the way and later drops it no longer
  reports a spurious `drop-table` (#876). `deploy-local` now refuses a blank,
  non-https or local `SITE_URL` before it builds, migrates or deploys, rather
  than after production has moved (#877); `--no-probe` still skips the check.
- 61462de: The canonical-host redirect now always stays on the canonical origin.
  Before this, a raw request path such as `/.//evil.com` normalised to
  `//evil.com`, and the middleware resolved that as a scheme-relative URL,
  answering with a 308 to `https://evil.com/` (narduk-libs#444, CANON-1).
- f43caf2: Fix two narduk-charts rendering bugs. `macd()` no longer returns
  signal values before the MACD line exists; the signal now starts
  `signalPeriod` samples after the line's first real value (#867).
  `NardukBarChart` with `stacked` or `stackedPercent` on a `log` or `symlog`
  axis now ends each stack where the axis places its total, so equal totals line
  up regardless of how they split across series (#873). Linear stacks are
  unchanged.
- 71a1f22: Dependabot `safe`-lane merges now reach production.
  `dependabot-merge.yml` starts main CI with `GITHUB_TOKEN`, and a run started
  that way fires no `workflow_run`, so Promote never saw it (narduk-libs#787).
  The generated `ci.yml` gains a `promote-dispatch` job for exactly that case: a
  bot-dispatched run on `main`. After every CI job has passed, and only while
  the commit is still main's head, it dispatches `promote.yml` with
  `verified-sha`. The job waits on nothing. `docs/workers-builds.md` now shows
  the `workflow_dispatch` input and a `gate` job for the app-owned
  `promote.yml`. Whatever started the run, the gate promotes main's head once
  the latest `ci / Required` on that commit has passed, so a queued Promote
  replaced in the concurrency group loses nothing. An app that hasn't adopted
  this gets a notice instead of a failure; any other API error fails the job.
  `ci.yml` is pin-managed, so existing apps copy the job by hand.
- bfdb770: `deploy-local` now names `GH_PACKAGES_READ`'s registered route
  (nvault `github/prd/narduk-enterprises-packages-read`) when that key is
  missing, rather than sending the operator to the app's config, which holds no
  copy of it. The README shows the combined `nvault run` invocation (#333).
- 786568d: HEAD-as-GET now carries the caller's socket address to the inner GET
  as Nitro `_platform.clientAddress` context, not as a synthesised
  `cf-connecting-ip` header. A route that trusts `x-forwarded-for` now resolves
  a HEAD to the same client as its GET, where before every client behind a proxy
  shared the proxy's bucket for HEAD. The default configuration keeps its
  per-socket identity, and no client-settable input gains precedence
  (narduk-libs#683).
- 776c0a1: The legacy enforcing CSP no longer allows
  `https://pagead2.googlesyndication.com` in `script-src` for every app. An app
  that serves AdSense adds the origin itself with
  `runtimeConfig.public.cspScriptSrc` / `CSP_SCRIPT_SRC`, plus the frame and
  connect origins its ads need (narduk-libs#459).
- 31c907d: Redact plural secret keys (`tokens`, `secrets`, `passwords`,
  `accessTokens`, `dbPasswords`, …) in the TypeScript, Python, Go and Swift
  sanitizers. LLM usage counts such as `inputTokens` and `total_tokens` stay
  visible (narduk-libs#872).
- e473c74: `createMapKitFixedWindowRateLimit` no longer keeps a window for every
  client it has ever seen. Expired windows are dropped as time passes, and a new
  `maxKeys` option (default 10,000) caps the live windows; past the cap the
  oldest is dropped and that client starts a fresh window. The per-client
  `cf-connecting-ip` keying in the docs is now bounded under traffic from many
  addresses.
- e473c74: `<AppMapKit>` zoom-to-fit frames points either side of the
  antimeridian the short way round. `mapKitBoundingRegion` now measures
  longitude with the same largest-gap span as `computeCoordinateBounds`, so
  points at 179.5 and -179.5 frame a 1-degree strip centred on 180 instead of a
  359-degree arc centred on 0.
- f2869f8: `NeDetailView` decides "unavailable" from the value, not by comparing
  the rendered text with the placeholder (narduk-libs#875). A reported `'N/A'`,
  or a reported `'—'` against the default placeholder, now renders as a reported
  value instead of being muted and stamped `data-ne-detail-unavailable`. A
  present value that its `format` cannot render (a quantity with no unit, money
  with no currency, a date with no zone, a non-number under a numeric format) is
  still unavailable. `create-narduk-app` is a companion patch because it pins
  narduk-shell.
- dc6be99: The default social image plugin no longer throws from its `useHead`
  getter (narduk-libs#874). An app with `defaultOgImage` and no usable site URL
  (unset, unparsable, or plain HTTP on a public host) used to fail SSR on every
  page. It now renders the page without the default `og:*` tags and logs one
  `[narduk-seo] Default social metadata skipped: …` warning per process.
  `defaultSocialMeta()` itself still rejects unsafe input, now with a clear
  message when the site URL is missing.
- 57cf7b8: `GET /api/auth/session/exchange` now enforces the `authLogin` rate
  limit, like its POST twin. Before this, the GET route ran the Supabase code
  and `token_hash` exchange without any throttle (narduk-libs#879).
- e1146b4: `upgrade`'s dry-run diff renders a created managed file as additions
  only (`@@ -0,0 +1,N @@`) and an emptied one as removals only, instead of
  showing a phantom blank line on the empty side.
- cc50347: `narduk-app development validate` works from a contributor host while
  the repository is enrolled from another workstation (narduk-libs#827). Without
  a local activation record it checks GitHub: when the held workflows are
  disabled, it requests validation, so a PR can get its `ci / Required` result.
  When none is held, it refuses and names them, instead of claiming that normal
  delivery validates pushes. `development status --remote` on such a host also
  lists the held workflows.

## 0.14.1

### Patch Changes

- 89249cf: Development mode now proves and reports Worker script triggers
  (narduk-libs#756). After `wrangler triggers deploy`, `deploy:dev` reads the
  live cron schedules back and ends `unproven` instead of `verified` when the
  declared crons are not in force. `development status --remote` shows
  declared-vs-live crons and routes (zone routes plus custom domains) for each
  component, and `development enter` reports the same mismatch at entry. A live
  read that fails is reported as `unknown`, never as in sync.

## 0.14.0

### Minor Changes

- b59c4a8: Scaffold new apps on TypeScript 6.0 (`6.0.3`), inside the
  D-TOOLCHAIN-1 `~6.0.3` baseline (narduk-libs#307).

  The generated root `package.json` now pins exact `typescript: 6.0.3` (inside
  the baseline `~6.0.3` range; the generator pins every dependency exactly)
  instead of `5.9.3`. The rest of D-TOOLCHAIN-1 (Node 24 through
  `.node-version`, `engines.node`, the current shared-workflow pin and the
  `github-actions` Dependabot block) had already landed, so this was the last
  stale point. The workspace moves in the same change: every narduk-libs package
  now builds and typechecks with TypeScript `~6.0.3`, so a scaffolded app and
  the packages it consumes are compiled with the same major.

### Patch Changes

- 8f4a177: Scope admin PostHog session recordings to `POSTHOG_DOMAIN` so a
  shared project cannot list another app's replays, and include the domain in
  the recordings cache key.
- 70168be: Standard-mode analytics now strips fragments, sensitive query keys
  and page text without enabling strict privacy; IndexNow submit keeps URLs on
  the site host; the env catalog treats INDEXNOW_KEY as unique per app.
- 1dc62db: Add `narduk-app db create` and fail `foundation:check` on the
  placeholder D1 id (narduk-libs#662).

  `foundation:check` sub-check 1.5 fails any `d1_databases[].database_id` (top
  level or any `env.<name>`) that is still the scaffold placeholder
  `00000000-0000-0000-0000-000000000000`, naming `narduk-app db create` and the
  raw `wrangler d1 create <name>` step. The placeholder builds, dry-runs and
  tests clean, so this is the first gate that notices the database does not
  exist. A fresh `create-narduk-app` scaffold with a database now fails 1.5, and
  only 1.5, until it is provisioned; a `--no-database` scaffold is unaffected.

  `narduk-app db create [--checkout <dir>] [--binding <NAME>] [--dry-run] [--json]`
  creates the one database a placeholder binding stands for: it refuses when the
  id is already real, takes the name from `Config/cloudflare-app.json` (never an
  argument), requires an explicit account (`account_id` or
  `CLOUDFLARE_ACCOUNT_ID`), writes the returned id into the wrangler config the
  manifest names with comments and formatting intact, prints the id and account,
  and never deletes.

  The generated `apps/web/wrangler.jsonc`, `README.md` and
  `docs/workers-builds.md` now say how to create the database.

- 1dc62db: `narduk-app e2e-serve` now drops service bindings to Workers outside
  the E2E run instead of letting workerd refuse to start
  (`binding "ENGINE" refers to a service "…", but no such service is defined`),
  and names each one on stderr. A binding back to the Worker itself is kept,
  nothing is written into the app tree, and `--keep-service-bindings` passes the
  config through untouched for an app that runs the target Worker alongside.
  Dropping needs the app's wrangler at 4.99.0 or later (narduk-libs#788).
- 1dc62db: `narduk-app deploy versions-promote` accepts
  `--gate-verified "<check>@<sha>"`, the promote workflow's attestation that the
  gate check passed on a commit (narduk-libs#400, option 2). The value splits on
  its last `@` and needs the full 40-character SHA. The promote refuses with
  `gate-mismatch` (exit 9), before touching anything, when the attested SHA is
  not the commit being promoted or the resolved version's `workers/tag` is not
  that commit. It logs the attested check and SHA and reports them as
  `gateVerified`. The flag is optional: without it the promote runs as before
  and warns that no gate attestation was passed. The generated
  `docs/workers-builds.md` promote excerpt and the `promote-d1.steps.yml` dry
  run now pass `--gate-verified "ci / Required@$VERIFIED_SHA"`.
- 1dc62db: `verify --live` diagnoses a stale local NXDOMAIN (narduk-libs#783).
  When the system lookup fails with `ENOTFOUND` / `EAI_AGAIN` but 1.1.1.1 /
  8.8.8.8 resolve the host, the report adds a distinct `dns` UNKNOWN assertion
  ("local resolver has a stale negative answer") with the public addresses and
  the remedies, instead of reading like a dead deployment; the exit code
  stays 2. The new `--resolver public` probes through the public resolvers'
  answer while keeping the hostname for TLS SNI and `Host`. Live probe responses
  also carry the transport's `errorCode`.
- c6653d8: Resolve the active Worker version from provider deployment allocation
  instead of versions-inventory list position, page the deployments list the
  same way as versions when `result_info` is present, and add bounded
  preview-alias identity convergence with aggregated post-convergence
  diagnostics (narduk-libs#47).
- 429fd81: Refuse a never-expiring wildcard API key and cap its lifetime at 90
  days (narduk-libs#168). `create-narduk-app` is a companion patch so the
  generator pin moves with auth.
- 0c5bf3d: Load a Reflect metadata polyfill on the Workers path so narduk-auth
  passkey routes no longer 500 when tsyringe evaluates without
  `Reflect.getMetadata` (narduk-libs#786). `create-narduk-app` is a companion
  patch so the generator pin moves with auth.
- 8226f05: Address narduk-charts lint findings deferred at eslint-config
  adoption (#131). `create-narduk-app` releases alongside because it pins
  narduk-charts.
- 7484b7d: Carry the options the retired standalone narduk-charts repository
  published as 2.6.0 on 2026-09-23: line-series `spanGaps`, `mode: 'points'`,
  `marker` (`radius`, `filled: false` rings), `opacity` and `showValues` /
  `formatValue`; point annotations' `ring`; `xTickIndices` with thinning on
  narrow charts; and bar `yMin` / `yMax`, `showXAxis`, `showYAxis`, `showGrid`,
  `showLegend` and `padding`. narduk-libs continues from 2.6.0, the registry's
  `latest`, so this release is the first to ship those options together with
  narduk-libs' 2.5.x fixes and the `./spark` export. The package docs now name
  narduk-libs as the only source and release path. `create-narduk-app` releases
  alongside because it pins narduk-charts.
- 1df13cb: Add `@narduk-enterprises/narduk-charts/spark`: axis choice, SVG path
  generation (optional timestamp X via `times`), and 24h/7d/30d trailing-window
  helpers for micro-sparklines. The Vue line-chart sparkline recipe is
  unchanged. `create-narduk-app` releases alongside because it pins
  narduk-charts.
- 7766d90: `composeSharedConfigs()` and `createAppLintConfig()` accept
  `communityLayer: false` so a caller can take a capability pack without the
  shared community plugin tail (`import-x`, `unicorn`, `promise`, `security`,
  `regexp`, `eslint-comments`, `vitest`, Vue house style). Baseline ignores,
  typescript-eslint project rules, and console hygiene stay on. Today's default
  stays on for every existing caller (narduk-libs#167).
- 1dc62db: Revoke an API key by setting `revoked_at` instead of deleting its
  row, so `last_used_at`, `key_prefix` and the scopes survive as the audit trail
  a suspected leak needs (narduk-libs#806).

  - narduk-core: migration `0008_api_key_revoked_at.sql` adds the nullable
    `api_keys.revoked_at` column (ISO text). `authenticateApiKey` refuses a
    revoked key (`null`); `authenticateD1ApiKey` answers
    `{ ok: false, reason: 'revoked' }`, a new member of
    `D1ApiKeyAuthFailureReason`. The new
    `revokeApiKey(db, id, { userId?, now? })` sets the column and keeps the row.
    Run the app's migrations before deploying this version: both authenticate
    functions read the new column. A Postgres app adds it with
    `ALTER TABLE api_keys ADD COLUMN revoked_at text;`.
  - narduk-auth: `DELETE /api/auth/api-keys/:id` revokes through `revokeApiKey`
    (an already-revoked key answers 404), and `GET /api/auth/api-keys` no longer
    lists revoked keys.

  `create-narduk-app` is a companion patch so the generator pins move with core
  and auth.

- 1dc62db: narduk-core and narduk-auth register the files they render with
  Tailwind and with Nuxt UI's component detection (narduk-libs#700). Nuxt UI
  adds an `@source` and scans for `U*` components only in Nuxt layers, and both
  packages are modules, so their utilities existed only when a Nuxt UI theme
  happened to name the same class, and `ui.experimental.componentDetection`
  dropped the themes of components only they render.

  - narduk-auth adds its `app/` directory to the `@source` lines in Nuxt UI's
    `ui.css`: `/auth/callback`, `/auth/confirm` and the sign-in pages keep
    `px-4`, `font-bold`, `min-h-[calc(100vh-8rem)]` and their card widths.
  - With `componentDetection` on, both modules add the Nuxt UI components their
    own files render (core's `UButton` on the error page and the `UDashboard*`
    shell; auth's `UAlert` and `UCard`, among others) to the detection list. An
    app no longer lists module files or components to turn detection on.
  - narduk-core exports the helper as
    `@narduk-enterprises/narduk-core/nuxt-ui-sources` (`registerNuxtUiSources`)
    for other modules that ship app files.

- 73c6246: Add `nardukCore.auth` (default `true`) so a site with no accounts can
  skip `nuxt-auth-utils` and the empty `session.password` seed
  (narduk-libs#169). `auth: false` does not install the session module and does
  not register `/api/_auth/session`. With `app` on it registers a signed-out
  `useUserSession` so the dashboard layout still renders, and the build stops
  with a clear error if `@narduk-enterprises/narduk-auth` is installed with
  nothing else providing `nuxt-auth-utils`. Existing apps keep today's install.
  `create-narduk-app` is a companion patch so the generator pin moves with core.
- ab81821: Downstream modules can add CSP sources through
  `nuxt.hook('narduk-core:csp', allow => ...)` without forking the estate
  policy. The hook is applied before the policy is resolved, and a contribution
  that arrives too late to merge fails the build instead of silently dropping
  (narduk-libs#410). `create-narduk-app` is a companion patch so the generator
  pin moves with core.
- 1dc62db: Document in the README that on the `cloudflare-module` preset,
  nitropack 2.13.4 reads the whole request body into memory before h3 or any
  route handler runs (narduk-libs#458). Only Cloudflare's edge limit (100 MB on
  Free and Pro) bounds that read. The package's own ceilings
  (`defineValidatedHandler` `maxBodyBytes`, the 64 KiB CSP report cap) bound
  parsing, not the read. The note says why there is no Content-Length gate and
  when to re-test: when the Nitro pin moves, or on Nitro v3, whose Cloudflare
  handler does not buffer. No runtime change.
- 3052028: Resolve Cloudflare bindings on Nitro internal SSR fetches so a nested
  `useFetch` / `$fetch` keeps the Worker `DB` (narduk-libs#49). When an event
  carries no `event.context.cloudflare`, the worker-env resolver behind
  `useDatabase`, KV, Hyperdrive and rate-limit helpers now falls back to the
  isolate env Nitro's cloudflare presets set on `globalThis.__env__` for every
  fetch and scheduled event; with neither present it still fails closed. No
  `AsyncLocalStorage.enterWith()`, which workerd does not implement.
  `create-narduk-app` is a companion patch so the generator pin moves with core.
- 9cb7dbf: Add `useLiveProduct(refresh, { intervalMs, updatedAt? })`, the
  recommended replacement for a bare `useIntervalRefresh` when the refreshed
  data is user-visible live content (narduk-libs#374). Polling pauses while the
  page is hidden and refreshes at once on return when a poll fell due;
  overlapping refreshes share the run in flight (`useInFlightTracker`), and
  `refresh()` never rejects, keeping a failure in `error`. Its `updatedAgo` ("3
  minutes ago") reads `formatRelative` against `useSsrNow`, and nothing runs
  until mount, so neither the label nor `pending` can mismatch the server
  render. It takes any refresh callback and fetches nothing itself.
- d8f4366: `defineValidatedHandler` now accepts `authorize`, which runs after
  params and query pass and before the body is read, so an unauthenticated
  caller never pays for the payload or the body schema (narduk-libs#371).
  Mutation helpers map a `ZodError` onto the same `VALIDATION_FAILED` 400, so
  caller key names no longer land in `statusMessage`. `create-narduk-app` is a
  companion patch so the generator pin moves with core.
- c6ec7da: development deploy: receipts carry per-step timings (`steps`,
  `totalSeconds`) and print the slowest steps. Every verified deploy queues full
  validation of the deployed commit (a capture commit for a dirty tree) to a
  detached worker that pushes `narduk-validation/<sha>/<uuid>`; one worker per
  repository, the newest SHA wins, superseded automatic runs are cancelled and
  their branches deleted, and a push that fails twice shows as `NOT PUSHED` in
  `development status`. deploy:dev refuses a capture that changes protected
  paths (`deployment.development.protectedPaths`, migration directories,
  Wrangler binding or Durable Object changes) unless run with `--gated`, and
  refuses after a `red-main` issue has been open for 24 h unless
  `--red-main-fix <issue>` names it. New
  `development rollback --to <known-good build>`; automatic rollback on failed
  proof is off unless `deployment.development.rollback` declares
  `automatic: true` with a `rehearsalRef`, and it pages instead of crossing a
  Durable Object, binding or non-expand-only migration change.
  `exec --operation migration` applies the expand-only rule (12.9): a drop or
  rename refuses unless it is a declared contract migration already landed on
  the production branch. For an app that declares no `deployment.migrations`
  (12.9 NA), files already on the production branch before the hold took effect
  (recorded as `migrationBaseline`; `enter --refresh` recovers it for an
  existing enrollment from the checkout's reflog, never from the current ref)
  are not judged; files that landed during the hold always are. An app that
  declares `deployment.migrations` (expand-contract) has every file judged.
- 10aca7a: development deploy now reconciles Worker crons and routes after
  promote. Version upload and `POST {script}/deployments` carry code only, so a
  trigger change in wrangler.jsonc previously never applied. The deploy path now
  runs `wrangler triggers deploy` from the artifact's resolved config
  (`.output/server/wrangler.json`, falling back to the source Wrangler file when
  the artifact omits those keys).
- feafb59: development enter refuses an already-disabled held workflow unless it
  is retired or `--accept-prior-state` is journaled. Adopting
  `disabled_manually` as `desiredState` silently left CI and promote off after
  exit (narduk-libs#754). Exit and `development status` now name any workflow
  restored to a disabled state.
- 9cb7dbf: `narduk/component-directory-structure` and
  `narduk/no-shadowed-shared-component` find a component's `components/` root by
  path segment instead of `indexOf('components/')` (narduk-libs#777). A checkout
  directory whose name ends in `components` — a worktree such as
  `core-module-app-components/` — is no longer taken for the root, so a local
  `pnpm run quality` stops reporting every component as "folder depth 7". A
  nested `my-components/` folder no longer cuts the path in half when the shadow
  rule computes Nuxt's component name. Both go through a new, tested
  `segmentsAfter` helper in `path-scope`.
- 1dc62db: Add `NeMeter` to the shared-component lists in eslint-config and
  narduk-app-tools so they match narduk-shell's registry after #601.
- 1c10b9b: Add `NeSearchInput` to the shared-component lists in eslint-config
  and narduk-app-tools so they match narduk-shell's registry after #815.
- a48e52e: `createAppLintConfig` no longer enables the theme-resolving
  `better-tailwindcss` rules just because `app/assets/css/main.css` exists or
  `tailwindcss` happens to resolve (narduk-libs#665). Pass `tailwindEntryPoint`
  to opt in. `create-narduk-app` is a companion patch so the generator pin moves
  with eslint-config; no generator source change.
- d880027: `foundation:check` items 1.1, 1.2, 1.4 and 1.5 are not-applicable
  when the app's only declared deployment target is not Cloudflare
  (narduk-libs#158). The checker reads `Config/project-lifecycle.json`
  `environments[].deploymentTargets[].provider`, or `Config/coolify-app.json`
  when there is no `Config/cloudflare-app.json`. A Worker that sets
  `worker.nitroPreset` (or `worker.framework`) to `none` is the same: 1.1 no
  longer fails a hand-rolled `src/index.ts` Worker that has no Nitro build. Item
  1.3 still requires `manifests:validate`. Items 3.1/3.2 read
  `access.exposureClass` from `Config/coolify-app.json` when the Cloudflare
  manifest is absent, so a Coolify public site is still asked for narduk-seo and
  narduk-analytics.
- 9cb7dbf: A generated private app now ships `.github/actionlint.yaml` declaring
  the self-hosted runner labels its workflows name — `proxmox` and `linux-ci`
  (`dependabot-merge.yml`), plus `proxmox-deploy` for the D1 `preview-d1.yml`
  template — so the shared workflow's required `caller-lint` job no longer fails
  a fresh app's first CI run with `label "proxmox" is unknown`
  (narduk-libs#778). The labels come from the same arrays the `runs-on:` blocks
  are written from, the file is a managed `upgrade` target like the workflows it
  describes, and a test re-runs actionlint's runner-label rule over every
  emitted workflow. Public apps name no self-hosted label and get no file.
- 0309559: Generated apps now route `@narduk-enterprises/*` to the anonymous
  `https://npm.nard.uk` mirror, drop the Dependabot `registries:` block, and
  install without a GitHub Packages token. `scripts/gh-packages-run.mjs` stays
  as opt-in break-glass and is unused by the default `cf:build` and CI paths
  (narduk-libs#568).
- 1dc62db: `upgrade` no longer reads an app as an `seo` app just because it
  depends on `nuxt-og-image` (narduk-libs#825). Since narduk-seo made
  `nuxt-og-image` an optional peer (#809), generated SEO apps pin
  `nuxt-og-image@6.8.0` beside `@narduk-enterprises/narduk-seo`, so the default
  `useSeo()` path still emits `/_og/` cards and the #316 packed-consumer proofs
  keep their `/_og/` assertions. That put a third-party package in the `seo`
  capability's package list. When an app has no `narduk.capabilities` block,
  `upgrade` works out its capabilities from its dependencies, and any match in
  that list counted, so an app with `nuxt-og-image` and no `narduk-seo` was read
  as `seo`. Now only `@narduk-enterprises/*` packages identify a capability.
- 4fda255: Generated private CI now ships a GitHub-hosted
  `Runner group onboarding` job so a repo missing fleet runner-group membership
  gets a workflow log and annotation instead of an indefinite `queued` with no
  output (narduk-libs#625).
- 427d98f: Add a Go slog.Handler adapter that emits the shared narduk-logging
  record contract (narduk-libs#206).
- b6a06b6: Clear the narduk-mapkit lint suppressions left by first-time
  eslint-config adoption (narduk-libs#138).
- a032e64: `rectBeside`, a leader overlay, and `hoveredId` for AppMapKit (design
  round 2, narduk-libs#517).

  `rectBeside(rect, frame, point, anchor, options)` on `./client` is pure camera
  math beside `refreshMapKitMapLayout`: it returns the visible map rect that
  places a coordinate beside a DOM rect, with a gap, a vertical target, and one
  extra zoom step when the station is clustered.

  `MapKitLeaderOverlay` follows an annotation's screen point on every region
  change, draws a line to an anchor element, and reports when the point is off
  screen. `<AppMapKit>` accepts the same overlay as the `leader` prop and emits
  `leader-offscreen`.

  `hoveredId` (`v-model:hovered-id`) sits beside `selectedId`. The matching pin
  host carries `data-mapkit-hovered`; hover never adds or removes annotations.

- 9cb7dbf: `narduk-app db migrate` starts far fewer wrangler processes
  (narduk-libs#704). On `--local`, every inspection read — the table list,
  ledger shape and rows, both legacy ledgers, the lock owner and adoption
  evidence — now goes to wrangler as one multi-statement `--command`, so an
  inspection is at most two processes whatever the history. A run that finds
  nothing to apply or adopt and no lock row now returns after that read, without
  taking the lock, and a run whose work another runner already finished skips
  the redundant post-apply read. Against real wrangler on a local D1 with 19
  migrations, a warm (no-op) run went from 20.1 s to 3.3 s. On `--remote` a warm
  run drops from 15 processes to 5, and no remote path starts more processes
  than before: statements are still sent one per process there, because that
  path's multi-statement reply is not proven here. Each migration file is still
  applied and recorded on its own, and a retained lock still fails the run.
- a07c87b: Add `NeCard`, `NeCardList` and `NeDetailView` (item 17, #264).

  The eslint-config and narduk-app-tools shared-component lists name those three
  plus `NeSearchInput` so the drift and item-13 tests match `narduk-shell`'s
  registry. Explorer inventory, catalog, and usage ship beside the components.

  `NeCard` wraps `UCard` with media, title, badge, stat rows and actions.
  `NeCardList` renders the same collection state as the table (`v-model:state`
  or `:collection`) with `NeStatePanel` and `NePager` built in, so one page
  toggles cards and table. `NeDetailView` is a key-value panel: label, value,
  format, unit, and an unavailable message that never looks like zero.

  The pin literal in `create-narduk-app`'s `PACKAGE_VERSIONS` is deliberately
  not hand-edited: `versions:check` requires it to equal narduk-shell's live
  `package.json` version, and `versions:sync` re-pins it when `release:version`
  runs.

- 1dc62db: `NeDataTable` owns its sideways overflow and floors width-less
  columns (narduk-libs#684, proven in operator-portal's `CollectionTable`).
  `UTable`'s root is now the named scroll box (`data-ne-data-table-scroll`), and
  it and the outer wrapper carry `min-w-0 max-w-full`, so one long unbreakable
  string scrolls the table, never the page, even inside a flex or grid parent.
  `NeDataColumn` gains an optional `width` (any CSS length, set on the header
  cell); once any shown column declares one, the table takes
  `min-width: max(100%, calc(<each width, or 200px for a width-less column> + …))`
  from `sm` up through `--ne-data-table-min`, so every width-less column keeps
  at least 200px and the box scrolls instead. A table that declares no widths
  renders as before; `stickyHeader: 'page'` keeps no scroll box and no floor.
- 9cb7dbf: `NeDataTable` now declares its slots (narduk-libs#780). A consumer's
  `<template #status-cell="{ row }">` type-checks under `vue-tsc` /
  `nuxt typecheck`, and `row` is the table's own row type, so the local typed
  wrapper apps wrote to get past TS2339/TS7053 can be deleted. The slot shape is
  exported as `NeDataTableSlots<T>` (with `NeDataTableCellSlotProps`,
  `NeDataTableGroupSlotProps` and `NeDataTableBreakSlotProps`) for a wrapper
  that forwards them.
- 1dc62db: Add `NeMeter` and the unreported treatment (#601, #602).

  `NeMeter` is one value against a known ceiling — a filled track with the
  figure beside it (`4,200 / 5,000`), in a `block` or `inline` variant. The fill
  is clamped to `[0, max]`; the figure and `aria-valuetext` always carry the
  real value, and a `max` of zero or less is a ceiling with no room rather than
  a division by zero. It is a plain element with token-read scoped CSS:
  `UProgress` is a `progressbar` whose `null` is the indeterminate "working on
  it" state, which is the wrong reading twice over.

  A figure with no producer now has its own look, distinct from zero and from
  stale. `theme.css` gains `--ne-hatch` and `--ne-hatch-soft` — 1px diagonal
  hatches derived from `--ne-ink-dimmed` and `--ne-line-strong`, declared in
  every scheme block — and the README documents the CSS contract under "The
  unreported treatment". `NeMeter` takes `:value="null"` and renders the hatched
  track, an em-dash and a `role="img"` named "…: not reported" (never
  `aria-valuenow="0"`). `NeKpiTile`'s existing `null` value now renders the same
  way: the em-dash on the soft hatch, named "Not reported", with
  `data-state="unreported"`. A reported `0` is unchanged in both.
  `isUnreported`, `NE_UNREPORTED_TEXT`, `NeMeterProps` and `NeMeterVariant` are
  exported from the package root.

  The styling-contract test now allows a `font-family` / `box-shadow` /
  `border-radius` declaration whose whole value is one `var(--ne-*)` or
  `var(--ui-*)` read, and still rejects raw values and `var()` fallbacks.
  Explorer inventory, catalog and usage ship beside the component.

- 8994b95: Add `NeSearchInput`: the debounced search field beside a collection
  (item 14, #261), the other half of `NeFilterBar`. Explorer inventory, catalog,
  and usage ship beside the component so the private showcase stays complete.

  `v-model` is the applied term, not the keystroke — the box updates as you type
  and the model updates after 250 ms, the same window `useCollection` uses for
  `q`. Bind `v-model="c.q"` with `:debounce="0"` so the two windows do not
  stack. The trailing clear empties the box and the model in the same tick; a
  reset that waited out the debounce would keep the previous term live after the
  reader asked it to stop. Length is the list-query contract's 200-character
  ceiling, so a `q` that cannot travel is never typed.

  The pin literal in `create-narduk-app`'s `PACKAGE_VERSIONS` is deliberately
  not hand-edited: `versions:check` requires it to equal narduk-shell's live
  `package.json` version, and `versions:sync` re-pins it when `release:version`
  runs.

- 408ad37: README only: point secret-backed local flows at nvault instead of
  Doppler, which is retired except the `ne` root store. `create-narduk-app`
  releases alongside because it pins both packages.
- 7ae3a16: Fill the SSR `__NUXT__` payload from Worker public bindings, so
  Workers Builds no longer ships an empty `gaMeasurementId` / `posthogPublicKey`
  when the Worker has the keys (buoys#133).

  Workers Builds does not inject `wrangler.json` `vars` into `nuxt build`, and
  Nuxt's own request-time overlay only maps `NUXT_PUBLIC_*` names. Apps that
  wrote `process.env.GA_MEASUREMENT_ID || ''` shipped an empty page payload
  while `/api/runtime/public` was correct.

  **narduk-core**: a new `00-runtime-public` Nitro plugin runs
  `applyRuntimePublicOverlay(event)` on every page request (not `/api/` or
  `/_nuxt/`) before SSR. It writes the browser-only overlay keys
  (`RUNTIME_PUBLIC_SSR_KEYS`: analytics keys and PostHog flags,
  `allowGeolocation`, `twitterSite`, `seoSearchActionUrlTemplate`) onto the
  request's own `runtimeConfig.public` clone. `previewSafeMode`,
  `deploymentTarget`, the URLs and the auth keys keep their build values on the
  server, because the 5xx sanitizer and narduk-auth read them from the same
  object; the client plugin still applies the full overlay. Preview hosts still
  blank analytics, and `analyticsPrivacy: 'strict'` is untouched. The overlay
  also accepts `NUXT_PUBLIC_GA_MEASUREMENT_ID` /
  `NUXT_PUBLIC_POSTHOG_PUBLIC_KEY` / `NUXT_PUBLIC_POSTHOG_HOST` after the short
  names, and the module seeds `gaMeasurementId` / `posthogPublicKey` so Nuxt's
  native `NUXT_PUBLIC_*` overlay has keys to fill.

  **narduk-analytics** seeds `posthogPublicKey` and accepts the same
  `NUXT_PUBLIC_*` aliases at build time. **narduk-platform** catalog notes,
  **narduk-app-tools** README and the **create-narduk-app** runbook document
  that `cf:runtime-var` is the contract and a `nuxt.config.ts` wrangler reader
  is not.

  **Upgrade (Buoys and any app with the same workaround):** bump
  `@narduk-enterprises/narduk-core` (and `narduk-analytics` if pinned), delete
  the app-local `wrangler.json` reader, drop `NUXT_PUBLIC_GA_MEASUREMENT_ID` /
  `NUXT_PUBLIC_POSTHOG_PUBLIC_KEY` wrangler copies kept only as Nuxt aliases,
  and keep the short names in wrangler `vars`.

- 1dc62db: `@narduk-enterprises/narduk-seo/shared/hostAwareIndexing` exports
  `canonicalRobotsPolicy(hostname, canonicalHostname, options)`, which returns
  the full robots directive for a request host:
  `'index, follow, max-image-preview:large'` (exported as `hostAwareIndexRule`)
  on the canonical host and `'noindex, nofollow'` everywhere else. Options cover
  route-level `indexable: false`, `additionalCanonicalHostnames` for aliases
  such as `www.`, and overrides for both directive strings. Apps that carry
  their own `robotsForHostname` and hardcoded canonical hostname can use it
  instead (narduk-libs#836).
- 8affc4a: narduk-seo no longer hard-depends on nuxt-og-image. The package is an
  optional peer at 6.8.0. Static-card apps omit it and set
  `ogImage.enabled: false`. Runtime OG or build-time prerender cards
  (`ogImage.zeroRuntime: true`) add `nuxt-og-image@6.8.0` themselves --
  `zeroRuntime` still installs the module and only disables the request-time
  renderer. If the peer is missing, the layer skips `installModule`, registers a
  no-op `defineOgImage`, and `useSeo` falls back to the static image. A missing
  peer is a silent skip on the default/static path and when the app set only
  `ogImage.zeroRuntime: true`; the layer warns only when the app set
  `ogImage.enabled: true`. Generated SEO apps pin `nuxt-og-image@6.8.0` so the
  default `useSeo()` path still produces `/_og/` cards (narduk-libs#316).

  The three image-size highs that originally filed narduk-libs#170 are already
  gone at nuxt-og-image 6.8.0 (`image-size` is not in the lockfile). This change
  is the coupling half.

  On npm.pkg.github.com / npm.nard.uk the abbreviated packument drops
  `peerDependenciesMeta`, so an optional peer can still install as required
  (package-delivery#7). The module skip is what keeps a consumer that does not
  have the package able to build. Whether the install tree is actually free of
  nuxt-og-image depends on the registry's packument until the npmjs.org move.

- ca67c3f: Add tag-based E2E quarantine to
  `@narduk-enterprises/narduk-testkit/playwright/config`: `@quarantine` via
  `quarantineDetails`, `grepInvert` on the `pr` / `web` projects so a tagged
  spec is excluded from the PR project, a `quarantine` project that collects the
  tag, and `assertPlaywrightQuarantineCollection` so a vitest guard fails when
  Playwright collects an untagged or wrongly tagged file (narduk-libs#520).
  `create-narduk-app` is a companion patch so the generator pin moves with the
  testkit release.
- d7c1ace: The E2E `page` fixture now names the page URL and the mismatched node
  when Vue logs a hydration mismatch. An `addInitScript` wraps `console.warn`
  and serialises `location.pathname`, the node's `outerHTML`, and its parent as
  the warning fires, so a later `goto` cannot drop the details. Apps that build
  an E2E artifact can spread `VUE_E2E_HYDRATION_MISMATCH_DETAILS_DEFINE` into
  `vite.define` so production Vue keeps those node arguments
  (`__VUE_PROD_HYDRATION_MISMATCH_DETAILS__`). `create-narduk-app` is a
  companion patch so the generator pin moves with the testkit release.
- f10064d: Add `@narduk-enterprises/narduk-testkit/playwright/config`, a
  Playwright preset with `setup` / `pr` / `web` projects, `fullyParallel: true`,
  and `workers: 2` (the measured default from the Buoys e2e-parallel-config
  experiment). Specs declare a tier in the filename so an undeclared file is not
  collected by every project. Viewport filtering is collection-time via project
  metadata. `create-narduk-app` is a companion patch so the generator pin moves
  with the testkit release.
- 4a3178b: `create-narduk-app upgrade` now writes only the top-level Workers
  Cache key on an existing `apps/web/wrangler.jsonc`. Bindings, routes and
  account stay app-owned. An explicit `cache.enabled: false` is left alone
  (narduk-libs#672).
- f84b7de: `verify --live --expect-sha` reads `x-build-version` from the health
  route when one is enabled. A prerendered smoke path (generated SEO apps
  prerender `/`) is a static asset and has no Worker header, so exact-SHA live
  proof no longer depends on that route (narduk-libs#781). `--no-health` still
  falls back to the smoke path.

## 0.13.4

### Patch Changes

- 1716307: Exclude the private Libs Explorer from the shared capability catalog
  so foundation coverage does not treat the showcase as an app-adoptable
  package.
- 42019f6: Pin SSR hydration for `NardukLineChart` and `ChartTooltip`. The
  components are unchanged; these are the first hydration tests in the package,
  added while narrowing riverstatus#204 — they server-render each component,
  hydrate that exact markup and assert that Vue raised no warning, which is the
  only place a hydration mismatch is visible.

  `create-narduk-app` releases alongside because it pins narduk-charts.

## 0.13.3

### Patch Changes

- dfa8d39: Fix three defects that made core's own components break in a
  consuming app, where core is installed as a module:

  - LayerAppFooter (`useSsrNow`), AppBreadcrumbs (`toRef`) and `useFormHandler`
    (`readonly`) called names the app runtime import bridge did not inject, so
    they threw `ReferenceError` during SSR and failed prerendering. The seo and
    analytics admin panels had the same gap for `useOgImagePreviewResolver`,
    `normalizeOgPreviewSections`, `useAdminGaOverview`, `useAdminGscPerformance`
    and `useAdminPosthogDashboard`. All are now bridged, and a test scans every
    bridged app file so the lists cannot drift again.
  - `main.css` now declares `@source` for core's `runtime/app`. Tailwind skips
    `node_modules`, so utilities used only by core components were never
    generated; LayerAppHeader's desktop nav (`hidden md:flex`) stayed hidden at
    every width.

## 0.13.2

### Patch Changes

- 1b14eaf: Add `nardukAnalytics.privacy: 'strict'` for apps whose pages hold
  private records. PostHog then runs with no autocapture, rage clicks, dead
  clicks, heatmaps, session replay, surveys, `/flags` request or remote
  extensions, and a final `before_send` hook reduces every URL, pathname and
  referrer property — including `$set`, `$set_once` and nested web-vitals
  payloads — to the matched route pattern, drops page titles and element text,
  and reports exception messages only in narduk-core's redacted form. GA4
  receives route patterns as `page_path`, `page_location` and `page_title`, with
  Google signals and ad personalisation off. The option is build-time and wins
  over an app's own `runtimeConfig.public.analyticsPrivacy`; the runtime-public
  overlay never carries it, so a Worker variable cannot switch a strict app back
  to standard. Standard apps see no change.
- e8a373e: Health checks can fail at `notice` severity: the entry publishes
  `result: 'fail'` with `notice: true` and its `detail`, and the report's
  `status` does not move, so a monitor matching `"status":"ok"` does not page.
  `registerFreshnessCheck` takes an optional `noticeAfter` below `warnAfter` for
  the aging band of a three-band freshness policy. The docs no longer describe
  `degraded` as something that does not take the app down: to a `"status":"ok"`
  monitor it pages like `error` (#414).
- 12f3294: `runAtomicBatch(db, statements)` runs a group of writes as one
  transaction on D1 (`batch()`) or better-sqlite3 (`$client.transaction`), so
  apps stop copying tenancy's dual-driver helper (#201).
- e87803e: `types/**/*.d.ts` joins Nuxt's generated app, server, shared and node
  tsconfigs, so a `nuxt/schema` runtime-config augmentation in `types/` types
  its keys instead of leaving them `unknown` with no error (#669). An
  augmentation that was inert before can now surface type errors it was hiding.
- d8aec20: narduk-seo no longer ships its own copy of `LayerAppFooter`
  (narduk-libs#743). It registers `LayerNetworkFooter` globally and adds it to
  `appConfig.nardukCore.footer.after`, so narduk-core's footer renders the
  network row. The footer an app sees is unchanged. This needs narduk-core
  2.11.0 or later, and the peer range now says so.

## 0.13.1

### Patch Changes

- 3f8eac8: The `/api/admin/**` GA, Search Console, Indexing and PostHog routes
  register only when the app has a database: an app declaring
  `nardukCore.databaseBackend: 'none'` (or `NUXT_DATABASE_BACKEND=none`) no
  longer ships routes `requireAdmin` could only ever refuse.
  `nardukAnalytics.admin` overrides either way (#524).
- 551e39a: The canonical-host redirect takes a host list:
  `CANONICAL_REDIRECT_HOSTS` (or `runtimeConfig.public.canonicalRedirectHosts`)
  redirects only the named hosts, such as `www`, to the canonical origin and
  serves every other host where it was asked, so `*.workers.dev` previews keep
  working. It needs no `ENFORCE_CANONICAL_HOST`, and a `*.workers.dev` entry is
  ignored (#515).

## 0.13.0

### Minor Changes

- e6c9263: `.github/dependabot.yml`'s npm update now splits into two groups by
  `update-types` over the same packages: `safe` (minor + patch) and `majors`
  (major), `open-pull-requests-limit: 2`. A new generated
  `.github/workflows/dependabot-merge.yml` merges the `safe` lane once CI is
  green on its exact PR head; `majors` and the `github-actions` lane stay a
  deliberate person/agent PR. This replaces the old single all-in `dependencies`
  group (gonogo#104, the reference shape): apps on the old canonical shape
  (`open-pull-requests-limit: 10`, ~10 groups) stacked roughly ten open PRs that
  all edited `pnpm-lock.yaml`, so merging any one conflicted the rest, and a
  single combined group let one breaking major hold every harmless patch bump
  red behind it (riverstatus#215).

  `create-narduk-app upgrade` delivers `.github/workflows/dependabot-merge.yml`
  to existing apps as a new whole-file managed target alongside the refreshed
  `.github/dependabot.yml`.

  `narduk-app-tools`' `foundation:check` gains an advisory-only print (not a
  `FoundationSubCheck`, since this framework has no warning tier) that flags a
  `.github/dependabot.yml` npm update reproducing the old stacking shape:
  `open-pull-requests-limit` above 2, or npm groups not split by `update-types`
  into a safe and a majors lane. It never affects the check's `score`, `result`,
  or `exitCode`.

### Patch Changes

- 8ec9bb9: Tooling carpool: the migration runner refuses a contract-owned D1
  database named by its `database_name` as well as its id (#637); foundation
  item 5.2 accepts the canonical Dependabot recipe, an npm update routed through
  a registry scoped to `@narduk-enterprises` (#241); a failed schema-adoption
  probe names the adoption, says the migration has no receipt yet, and says how
  to record it or correct the evidence (#600).
- 1bca010: `deployment.liveProof.healthAuth: "anonymous" | "authenticated"`
  (default `anonymous`). An authenticated health route stays declared,
  `deploy hotfix` and `development deploy` skip the anonymous health assertion,
  item 12.3 says so, and the adoption live read reports requirement 12 unknown
  instead of failing a 401 (#585).
- bad1b0d: Two foundation checks for the components-library plan
  (narduk-libs#260). `narduk-app foundation:check:no-local-copy` (item 13) fails
  when an app depends on a shared UI package and keeps its own copy of one of
  its components. `narduk-app foundation:check:list-routes` (item 14) fails when
  a GET server route reads pagination from its query without narduk-core's
  `parseListQuery`. Each writes its own JSON artefact and uses the usual exit
  codes: 0 pass, 1 fail, 2 unknown. The README documents both.
- ff26c60: `narduk-app doctor` warns when a worker whose `main` is Nitro's
  `.output/server` lacks `no_bundle`, `find_additional_modules` or `base_dir`.
  Without them, wrangler re-bundles the build and every server-rendered 404/500
  comes out empty (#245).
  `deploy versions-promote --wait-for-version <seconds> [--wait-interval <seconds>]`
  re-lists while the commit's version is absent, so a Workers Build that
  finishes after CI no longer turns an unbroken merge into exit 3 (#695). The
  default is 0, which keeps today's single look.
- 5747011: Three small narduk-core changes.

  - `readBoundedBody` and `readBoundedJson` are exported server utils
    (narduk-libs#565). They read an upstream body with a hard size ceiling,
    cancelling the stream once it passes `maxBytes`, and throw
    `BoundedBodyTooLargeError`, or your own error via `tooLarge`. The
    narduk-data client already read its bodies this way. The README documents
    it. An app with its own util of the same name gets a duplicate auto-import
    warning; delete the app's copy.
  - `x-build-version` reads `WORKERS_CI_COMMIT_SHA` before it asks `git`
    (narduk-libs#584). A Workers Build no longer depends on its checkout
    carrying `.git` to stamp the commit.
  - `defineRateLimitedHandler` given an async handler returns
    `EventHandler<Request, Promise<Response>>`, not `Promise<Promise<Response>>`
    (narduk-libs#653). Runtime behaviour is unchanged, and the cast in
    `definePublishedDataHandler` is gone.

- 02b6c1a: The CSP report route answers 204 without reading any body that is not
  `application/csp-report` or `application/reports+json`, and limits each client
  to 60 reports a minute (rate-limit key `csp-report`); a request of any other
  type is answered before the limiter and never counts against it (#444).
- b0dca25: `LayerAppFooter` has an extension point for extra rows
  (narduk-libs#743). It renders an `after` slot below its content, and by
  default that slot renders the global components listed in
  `appConfig.nardukCore.footer.after`. A module can now add a footer row without
  shipping its own copy of the footer. The README documents it.
- 45ea540: `consumeRateLimit(event, options, path?)`:
  `defineRateLimitedHandler`'s decision step as a non-throwing verdict, for a
  route the app cannot wrap, such as a module's token route (#413). The wrapper
  now calls it, so the two share one counter key, store, binding and override
  surface.

  `shared/utils/units` adds knots (`metresPerSecondToKnots`,
  `knotsToMetresPerSecond`), the inverse of every existing conversion, and
  `compassPoint16(degrees)` with `NE_COMPASS_POINTS_16` (#518).

- 02b6c1a: `upgrade` creates a missing `manifests:validate` script but no longer
  rewrites one an app has already given a body, so an app whose own proofs run
  under that name keeps them (#468).
- 85cd719: `narduk/no-csrf-exempt-route-misuse` and
  `narduk/require-csrf-header-on-mutations` take an `exemptPaths` option: the
  app's `nardukCore.csrf.exemptPaths`. A route it covers is CSRF-exempt to both
  rules, so it must verify a credential header rather than the browser CSRF
  header (#510).
- f395bd6: The shared imports block now sets `import-x/resolver-next` to
  eslint-plugin-import-x's own Node resolver (narduk-libs#562). With no resolver
  set, import-x fell back to its legacy `node` probe, which crashed
  `import-x/no-cycle` on a `vitest.config.ts` with "node with invalid interface
  loaded as resolver". An app that turned `import-x/no-cycle` off for its
  `vitest.config.ts` can drop that override. narduk-core and narduk-auth have
  dropped theirs.

## 0.12.5

### Patch Changes

- 1759259: Foundation check 12.7 now needs narduk-core **2.10.1** or later
  before an app turns on Workers Cache, up from 2.2.4. Cores from 2.2.4 to
  2.10.0 still let Cloudflare store a thrown JSON 404 as Nitro's `no-cache`
  (narduk-libs#493). An app with the switch on and an older core now fails 12.7;
  upgrade narduk-core or remove the `cache` block.

  New `docs/workers-cache.md`: the standard for turning Workers Cache on in an
  existing app (narduk-libs#435), with its preconditions, the wrangler change,
  the `verify --live --edge-cache-path` proof, purging and rollback.

- a7e08a4: Apps can brand the password setup and reset emails through the
  `narduk-auth:email` Nitro hook. A template that throws or drops the link falls
  back to the default email. `sendAuthEmail` sends an app's own account email,
  such as an invitation, from the configured sender.
  `registerLocalUserWithProvenEmail` and `confirmSessionEmailWithProof` create
  or confirm an account for an address the app has just proven by redeeming a
  single-use token it emailed there, so an invited person sets a password and is
  in without a second confirmation email.
- 0da668a: Core migration `0007_api_key_hash_index.sql` adds a unique index on
  `api_keys.key_hash` (#168). Every API-key authentication looks the key up by
  its hash, and without the index each one scanned `api_keys`, including a
  request presenting a well-formed but fabricated key. The D1 and Postgres
  schemas declare the same index. Apply it with the app's migrate script
  (`narduk-app db migrate`). A Postgres app adds it with its own DDL.
- 5ac629e: The seeded `@nuxt/icon` client bundle now includes `lucide:check`,
  `lucide:copy` and `lucide:link`, which `AppCopyButton` and `AppShareButtons`
  render. The build now warns when an app lists `@nuxt/icon` before narduk-core
  without setting `icon.fallbackToApi: false`: `@nuxt/icon` has then already
  installed with the Iconify API fallback, which an enforcing CSP refuses
  (narduk-libs#467). The README states the module order.
- 1759259: A thrown error answered as JSON now leaves `private, no-store`
  (narduk-libs#493). For an `/api/*` or `.json` path,
  `Accept: application/json`, a CORS fetch or curl, Nuxt hands the error to
  Nitro's own handler, which sent `Cache-Control: no-cache` on every 404 and
  bypassed the `error-cache` plugin. Workers Cache stores `no-cache`, so an app
  with `"cache": { "enabled": true }` stored its API errors. A new prepended
  Nitro error handler, `json-error-no-store`, answers those errors itself with
  Nitro's status and body and `private, no-store`, and strips any CDN headers a
  route set before it threw. HTML errors and `nuxt dev` are unchanged.
- 0da668a: New apps ignore `/foundation-check/`, where the root
  `foundation:check` script writes `foundation-check.json` (#652). A cold
  scaffold's first local run no longer leaves an untracked directory. The
  artefact stays at the same path, so a failed run can still be read. Existing
  apps add the line by hand; most already have.
- 0da668a: New apps get a strict `apps/web/lint-budget.json`,
  `{ "strict": true, "rules": {} }` (#713). A warning in a rule with no budget
  entry now fails `pnpm lint` in a fresh app, instead of being recorded as that
  rule's budget and passing. Adopt one on purpose with
  `narduk-lint --accept-new-rules`. Needs `@narduk-enterprises/eslint-config`
  2.2.0 or later, which the generator already pins (2.2.1). Existing apps are
  unchanged until they add the key.
- 2d25947: Generated apps now override `miniflare>undici` to `^7.29.1`.
  Miniflare pins undici exactly, and below 7.29.1 each D1 call a test makes
  through the testkit harness costs about 6.5ms instead of about 2ms. That is
  enough to push seed-heavy suites past their CI timeouts (narduk-libs#740). The
  testkit README documents the override for existing apps.

## 0.12.4

### Patch Changes

- 056105e: Bump `@nuxt/ui` from `4.8.1` to `4.11.1` everywhere the layer pins
  it: the `narduk-core` dependency, the `narduk-shell` peer and dev pins, the
  `narduk-ai` and `design-system-build` dev pins, and the `create-narduk-app`
  generator manifest (following the same coordinated-pin pattern as 8f693b1).

  A consumer app already on `@nuxt/ui@4.11.1` (buoys#287) failed
  `nuxt typecheck` against narduk-core's `AppTabs.vue`:

  ```
  error TS2345: Argument of type '{ ... items: TabsItem[] | undefined; ... }' is
  not assignable to parameter of type '... items?: TabsItem[] | undefined; ...'.
    Type 'import(".../@nuxt+ui@4.8.1/.../Tabs.d.vue").TabsItem[] | undefined' is
    not assignable to type 'import(".../@nuxt+ui@4.11.1/.../Tabs.d.vue").TabsItem[]
    | undefined'.
  ```

  Two different `@nuxt/ui` installs (narduk-core's pinned `4.8.1` and the app's
  own `4.11.1`) produced structurally distinct `TabsItem`/`AvatarProps` types
  that TypeScript will not unify, even though both come from the same package
  name. Matching narduk-core's declared version to the app's removes the
  duplicate-copy mismatch.

  `nuxt typecheck` passes clean in narduk-core against `4.11.1` with no source
  changes; no other breaking change between `4.8.1` and `4.11.1` touched
  anything in this workspace.

  Consumer migration: an app that declares `@nuxt/ui` itself must move its own
  pin to `4.11.1` in the same change that takes this release. `narduk-shell`'s
  peer is exact, so any other version is a peer conflict, and `narduk-core`
  carries `@nuxt/ui` as a dependency, so a different app-level pin resolves a
  second copy -- the duplicate-copy failure this release removes.

  Refs narduk-enterprises/buoys#287.

- e61a56d: `narduk-app doctor` now refuses a rate-limit `namespace_id` that is
  not a positive decimal integer, such as `"abc"`, `"0x1F"`, `"0120"`, `-5` or
  `1.5` (#509). Scaffold ids and ids declared twice were already refused,
  including across `env.*` overlays.

## 0.12.3

### Patch Changes

- bbe7a1a: Document a post-merge deploy assertion for apps whose Workers Build
  deploys directly: a job that runs
  `narduk-app verify --live --expect-sha "$GITHUB_SHA"` over a build-length wait
  and names the Workers Build on failure (narduk-libs#597).
- 0e1a1ee: `foundation:check:deployment` enforces the expand-only half of
  `deployment.migrations.compatibility: "expand-contract"` (#399). New sub-check
  12.9 fails an app-owned D1 migration that drops or renames a table, view or
  column, because `narduk-app deploy rollback` restores code, never a schema. A
  deliberate contract migration is declared under
  `deployment.migrations.contractMigrations` (`path`, `sha256`, `reason`),
  pinned to the checksum the migration ledger records, and the failure prints
  that entry. An app with such a migration in its history adopts the rule by
  listing it once.

  `deployment.rollback.mode` now defaults to `manual` in new apps. Nothing ever
  read `"auto"`, so a generated app was declaring an automatic safety net it did
  not have. New sub-check 12.10 fails `"auto"`; the value still parses, so older
  manifests do not stop the tools. The generated deployment doc now says what
  actually triggers a rollback: only the app's own promote step, after a
  completed promotion fails its live proof. A failed migration triggers nothing.

- 2a35b4e: `foundation:check:coverage` gives each shared capability one of three
  states: `absent`, `adopted` or `forked` (#620). A capability is `forked` when
  an app pins the package and also carries its own copy of the package's
  internals. It is reported with its files and line count, and it no longer
  counts as adopted. Item 9.1 names it but does not fail, because some forks are
  deliberate and tracked.

  The signal is opt-in per capability, through `forkStems` in the generated
  catalog. Today only `narduk-mapkit` declares one (`mapkit`). A file counts
  when a directory segment of its path, or its own name, equals the stem, and it
  imports no package named for that stem.

  Inventory rows gain `state` and `fork`. `adopted` is now true only for
  `state: "adopted"`.

- ca8f56f: Generated apps run `foundation:check:deployment` and
  `foundation:check:shared-ui-pinned` with `--checkout ../..`, the repository
  root. They used to pass `--checkout ..` from `apps/web`, which is `apps/`, and
  item 12 read that as "no deployment block, not applicable" with exit 0 (#679).

  The foundation checks now exit 1 when `--checkout` has no `package.json`,
  naming the directory and the fix, so the old path cannot pass quietly. This
  covers `foundation:check` and its `:shared-ui-pinned`, `:toolchain`,
  `:deployment` and `:coverage` variants. **An app scaffolded before this fix
  must change `--checkout ..` to `--checkout ../..` in `apps/web/package.json`**
  before it takes this version.

- 24805a6: `better-tailwindcss/no-unknown-classes` no longer reports classes the
  app defines itself (#55). `createAppLintConfig` collects class selectors from
  the Tailwind entry stylesheet and the `.css` files it imports, including
  `@narduk-enterprises/narduk-ui/tokens.css`, and from every Vue SFC `<style>`
  block under `appRootDir`. It passes them to the rule as one exact-match
  `ignore`. A typo, or a Tailwind variant on an app-defined class, is still
  reported.
- c67b585: The generated `docs/deployment/promote-d1.steps.yml` now starts with
  two credential-free steps. They run `foundation:check:deployment` on the exact
  SHA being promoted, and refuse to migrate unless sub-check 12.9 passes. Only
  12.9 is judged, so another sub-check's UNKNOWN does not block a promotion.
  Worker rollback restores code, never a schema, so automating rollback beside
  the migrate step is safe only with this check in front of it (#399). The
  deployment-migrations runbook specifies the same ordering. It also names the
  check as a precondition for any promote workflow that runs
  `narduk-app deploy rollback` automatically.

  Existing apps copied the template once. To adopt, paste the two new steps
  above the dry-run step.

- 671fbf3: Adds `useCurrentLocation()`, a consent-first "near me" location read
  (#385). Nothing is read until `locate()` is called from a user gesture. Each
  call is one `getCurrentPosition`: it never watches, polls or reports a
  coordinate, and server rendering is a no-op.

  It keeps four failure outcomes apart. `denied` means the person refused.
  `blocked` means the page's own Permissions-Policy forbids geolocation;
  Chromium reports that as a denial, and the composable tells the two apart.
  `unavailable` means no position could be had, and `timeout` means none arrived
  in time.

  Fixes `NUXT_PUBLIC_ALLOW_GEOLOCATION` having no effect with the
  `security.headers` preset on. Before this change only the legacy middleware
  read it, so the app reported `allowGeolocation: true` and still sent
  `geolocation=()`. The preset now grants `geolocation=(self)` from it at build
  time. An explicit `permissionsPolicy.geolocation` still wins.

## 0.12.2

### Patch Changes

- 3dce8b4: Foundation item 11.3 no longer fails a job that calls a shared
  workflow with no Node input, such as `cursor-review.yml`. It no longer tells a
  caller of a `node-version`-only callable to use `node-version-file`, an input
  that callable does not declare; 11.1 still holds that caller's literal to
  `.node-version`. Workflows are also evaluated per job, so one job's
  `node-version-file` no longer satisfies another job in the same file.
- e42c8c9: `narduk-app doctor` checks Cloudflare rate-limit namespace ids
  (#433). A `ratelimits` binding, top level or under `env.*`, fails if it uses a
  scaffold id (`1001`, `50110`, `50121`, `50300`), if its id is declared more
  than once, or if it has no `namespace_id`. `namespace_id` is unique per
  account, so any of those shares counters with another Worker or environment.
  An app with its own unique ids passes.

  `create-narduk-app` writes the new app's own namespace prefix into
  `wrangler.jsonc`, derived from the Worker name by narduk-core's scheme, beside
  a commented example binding. It still emits no binding, because the limiter
  needs none.

- 8943c9e: `narduk-lint` can now fail a warning in a rule that has no budget
  entry. A `lint-budget.json` carrying `"strict": true` gates every rule: a new
  rule's warnings exit non-zero, naming the rule and its locations, instead of
  being recorded as the rule's budget and passing (#673). Adopt a new rule's
  current count deliberately with `narduk-lint --accept-new-rules`, which
  refuses to run in CI or with `--no-write`. A budget file without `strict`
  keeps the old record-and-pass behaviour and now says so on every run.
  narduk-timeseries fixes the one warning that behaviour had let through.
- b47ddc7: `narduk-testkit/d1`: `createD1QueryHarness` now runs on Miniflare 5,
  which every Wrangler from 4.129 ships. It converts its options with
  Miniflare's own `convertV4MiniflareOptions` when that exists and passes them
  unchanged to Miniflare 4.

  `create-narduk-app`: generated apps pin `wrangler` 4.136.3 and
  `@cloudflare/workers-types` 5.20260922.1. The older Wrangler's Miniflare
  brought `sharp` and `undici` versions with high advisories.

- c541ef4: Add `waitForVueHydrated(page)`, a real hydration barrier. It waits
  until the Vue app has mounted and Nuxt's `isHydrating` is `false`.
  `waitForHydration` only ever waited for the document `load` event, which on a
  Nuxt page fires before hydration. It is now deprecated with unchanged
  behaviour, and `waitForPageLoad` is the same wait under an accurate name. The
  shared auth, notifications and user-profile contract suites, and the
  generator's e2e fixtures and audit spec, now use `waitForVueHydrated`.

## 0.12.1

### Patch Changes

- df7568d: Stop published server code from depending on a consumer-side
  runtime-config augmentation.

  `narduk-core` ships raw `.ts`, and a consumer's Nitro type program types
  `useRuntimeConfig(event)` as `@nuxt/schema`'s `RuntimeConfig`
  (`Record<string, unknown>`). `useHyperdriveConnectionString` indexed
  `hyperdriveBinding || 'HYPERDRIVE'`, which is `{} | string` there, so every
  consumer failed with TS2538 while this package's own `nuxt typecheck` stayed
  green (narduk-libs#656, the same gap as #649). The legacy security-headers
  middleware had the same shape on `public.appVersion` and the `csp*Src` keys: a
  truthiness guard narrows `unknown` to `{}`.

  Server code that reads a key the module actually writes now goes through
  `coreRuntimeConfig(event)`. The type names only those keys —
  `hyperdriveBinding` and the public version, CSP, and geolocation defaults from
  `src/module.ts` — and leaves everything else `unknown`. A
  `tsconfig.consumer-server.json` project, run from the package's vitest suite,
  compiles the shipped `runtime/server/**` against that unaugmented view and
  fails if the view stops rejecting a direct `hyperdriveBinding` index.
  `create-narduk-app` is a companion patch so the generator pin moves with core.

- 7aeacad: Add owner-enrolled development mode (company-hq#781).
  `narduk-app development` gains `deploy`, `status`, `enter`, `pin`/`unpin`,
  `exec`, `validate`, `handoff`, `resolve` and `exit`. The optional
  `deployment.development` capability declares targets. A host-private
  activation record grants custody. Deploys capture the checkout, dirty edits
  included, and gate, build, upload, promote and prove the exact build ID under
  a target lock shared with hotfixes. Entry holds classified workflows and
  Workers Builds triggers and restores them exactly on exit, after the merged
  release commit passes explicit validation. Existing apps are unchanged until
  an owner enrolls them. See `docs/development-mode.md`.

  create-narduk-app now emits a `deploy:dev` script, a private-app explicit
  validation caller (`.github/workflows/validate.yml`, `narduk-validation/**`
  pushes only) and a Development mode section in `docs/workers-builds.md`. It
  never declares the capability.

## 0.12.0

### Minor Changes

- ed86373: Scaffold a declared AI-crawler policy, and a `security.txt` only when
  the app supplies a contact.

  An app generated with the `seo` capability now writes `aiCrawlers: 'allow'`
  into its `narduk-seo` block. That is the value narduk-seo already defaulted
  to, so nothing about the served site changes; what changes is that the policy
  is visible in `nuxt.config.ts` instead of being an unstated default, which is
  where an app goes to tighten it to `'disallow'` or to a per-agent
  `{ allow, disallow }` split.

  The new `--security-contact <uri>` flag (and the `securityContact` option)
  adds an RFC 9116 `securityTxt` block. It has **no default on purpose**: a
  scaffold cannot know who receives a vulnerability report, and a published
  `/.well-known/security.txt` naming an address nobody reads is worse than no
  file at all, because a reporter believes they have reported. An app that
  passes the flag publishes the file; an app that does not publishes nothing.

  The value is checked rather than pasted through. A contact must be a
  `mailto:`, `https:` or `tel:` URI, or a bare address, and may not contain a
  line break -- `security.txt` is a line-oriented format, so an unchecked
  newline would let a value inject a second `Contact:` line. A contact passed
  without the `seo` capability is refused at the call, not silently dropped,
  because the option it would land in does not exist in that generated config.

  `create-narduk-app upgrade` does not touch either setting on an existing app:
  `apps/web/nuxt.config.ts` is not a managed target, so an app that has
  tightened its crawler policy or moved its security contact keeps both.

- 13115ca: A new app's `apps/web/wrangler.jsonc` enables Workers Cache
  (`"cache": { "enabled": true }`), so `setCacheProfile`'s `CDN-Cache-Control`
  and `Cache-Tag` bind at the edge instead of being inert headers advertising a
  TTL the app does not have (narduk-libs#435). Without the block Cloudflare
  invokes the Worker on every request and never stores the response, which is
  what Buoys shipped: correct cache headers and no `Cf-Cache-Status`.

  On by default is safe because the narduk-core this generator pins keeps
  uncacheable responses out of a shared cache: thrown 4xx/5xx/429 are
  `private, no-store` (narduk-libs#429), nonce-CSP SSR HTML is too, and a route
  that picks no profile at all is `private` rather than left to Cloudflare's
  heuristic. `foundation:check` item 12.7 fails the block against an older
  narduk-core, so an app that downgrades core is told rather than silently
  storing error pages. `cross_version_cache` is left unset: a deployment
  partitions the cache by Worker version, and sharing across versions wants an
  app-specific reason.

  Enabling storage is a repository fact, not a live one. Prove a real hit with
  `narduk-app verify --live <production-url> --edge-cache-path <route>`; a
  `*.workers.dev` preview cannot show one.

  Existing apps are unaffected: `apps/web/wrangler.jsonc` is not an `upgrade`
  managed target, so `create-narduk-app upgrade` does not add the block to an
  app that already exists. Item 12.7 reports those apps `not-applicable` and
  says the edge headers are inert.

### Patch Changes

- 07bde95: Stop the published server sources from depending on a consumer-side
  runtime-config augmentation.

  `narduk-analytics` ships raw `.ts`, so a consumer compiles `server/**` inside
  its own Nitro type program — where the runtime-config augmentation this module
  registers does not take effect. Every `runtimeConfig` key is `unknown` there,
  and a truthiness guard narrows `unknown` to `{}`, so `config.ownerTagSecret`
  flowing into a `string` failed in every consumer while this package's own
  `nuxt typecheck` stayed green.

  Server code now reads config through a package-owned
  `analyticsRuntimeConfig(event)` accessor whose `AnalyticsServerRuntimeConfig`
  type promises only what `src/module.ts` actually defaults, so the same types
  hold in this workspace and in a consumer. A new
  `tsconfig.consumer-server.json` project, run from the package's vitest suite,
  compiles the shipped `server/**` against a deliberately unaugmented ambient
  context so the gap cannot reopen silently.

- 62b7b79: Stop the unhandled `/api/_auth/session` SSR error in apps that have
  not configured auth (narduk-libs#540). `coreModules` still installs
  `nuxt-auth-utils` (dashboard chrome uses `useUserSession`), but passes the
  module's existing `auth.loadStrategy: 'none'` unless the app already set a
  strategy, has a session password (`NUXT_SESSION_PASSWORD`, `SESSION_PASSWORD`,
  or `runtimeConfig.session.password`), or lists `narduk-auth` /
  `nuxt-auth-utils` in `modules`. A no-auth fixture SSRs without that fetch and
  without an error log. `create-narduk-app` is a companion patch so the
  generator pin moves with core.
- c7a6b59: Declare `narduk-core` as a peer range instead of an exact-pinned
  dependency.

  Both packages carried `@narduk-enterprises/narduk-core` as `workspace:*` in
  `dependencies`, which publishes as an exact pin. An app upgrading narduk-core
  therefore kept a second, older copy alive underneath these two — and
  narduk-core is a Nuxt module that appends global CSS to `nuxt.options.css`, so
  which copy's stylesheet wins comes down to module resolution order rather than
  anything the app declares.

  `narduk-core` now sits in `peerDependencies` at `>=2.6.3 <3.0.0` with a
  `workspace:*` `devDependencies` entry for these packages' own builds and
  tests, matching `narduk-uploads`. The consuming app owns the single resolved
  version.

  Released as a minor rather than a patch because it changes the published
  manifest shape: an app that reached narduk-core only transitively through
  these packages must now resolve it itself. Every generated app already
  declares narduk-core directly — it is the first entry in the generator's Nuxt
  `modules` list — and pnpm and npm both auto-install a missing peer, so no
  estate app is expected to need a change.

- 62b7b79: New server util
  `definePublishedDataHandler(handler, { profile, tags?, vary?, fallbackMessage?, rateLimit? })`
  for public published-data reads (narduk-libs#514). It applies the cache
  profile only after the handler succeeds, so an error never advertises a
  cacheable posture. An internal failure without a `statusCode` is logged and
  answered with a sanitized 503, and a deliberate `createError` passes through
  unchanged. Rate limiting goes through `defineRateLimitedHandler` and is
  applied only when `rateLimit` is passed. It is auto-imported, so an app with
  its own `definePublishedDataHandler` in `server/utils` (Buoys) should replace
  its local copy when it adopts this release. `create-narduk-app` is a companion
  patch so the generator pin moves with this core minor.
- b672613: Fix two entries in the generated `.gitignore` that never matched what
  they were meant to ignore.

  `.narduk/recovery` contains an embedded slash before the trailing one, which
  git anchors to the directory holding the `.gitignore` — the repository root.
  `narduk-app` actually writes recovery artifacts under
  `apps/web/.narduk/recovery/`, which the anchored pattern never matched, so
  they landed in `git status` and could be staged by `git add -A`
  (narduk-libs#624, evidence in narduk-enterprises/austin-rising-runners#3).
  Replaced with the unanchored `.narduk/`, which matches at any depth.

  `@narduk-enterprises/narduk-testkit` writes visual-audit artifacts to a
  hard-coded `output/playwright/visual-audit`, and nothing in the generated
  `.gitignore` covered `output/` even though it ignores every other Playwright
  artifact root (`playwright-report`, `test-results`, `blob-report`,
  `all-blob-reports`). A visual audit run left PNG output staged and invisible
  to every gate (narduk-libs#630, evidence in
  narduk-enterprises/austin-rising-runners#10, merge c7d3e59 committing 2.8 MB
  of screenshots). Added `output` alongside the existing Playwright entries.

  Neither change touches an existing app's committed `.gitignore` — only apps
  generated after this release get the corrected patterns.

- 9452204: Document verified persona injection for local hotfix credentials
  whose registered nVault key names differ from Wrangler's environment variable
  names.

  Preserve runtime variables through generated Wrangler configuration so local
  hotfix uploads support Wrangler 4.90.1, whose versions-upload command does not
  yet accept the equivalent CLI flag.

- 7b99efb: `doctor --adoption --live` and `foundation:check:security-headers`
  now probe the paths the app declares in `deployment.liveProof`, instead of a
  hard-coded `/`, `/api/health` and `x-build-version`.

  Requirement 5 reads the build stamp from `liveProof.smokePath` under the
  header `liveProof.buildVersionHeader`, requirement 12 reads
  `liveProof.healthPath`, and requirement 8 points its header probe at the
  declared smoke path. With no `--path`, `resolveProbeUrls` now reads the base
  URL exactly as given rather than resolving `/` against it, so a
  `--base-url https://app.example/login` probes `/login`.

  `foundation:check:deployment` item 12.3 already requires those fields, so the
  declaration always existed and the tools simply did not read it. On an
  authenticated app -- one whose root correctly refuses an anonymous request --
  that reported a working delivery path as undecided (R5) and a working health
  contract as failing (R12), and rewarded an app that left its health route open
  to anonymous callers over one that did not. A required `unknown` blocks
  declaration, so this was not a cosmetic verdict.

  The old values remain the fallback for an app that declares no `liveProof`
  block, so an app declaring the defaults is unaffected. `DeploymentArtefact`
  gains `declaration.liveProof`, and `AdoptionLiveReading` gains `smokeUrl`,
  `healthUrl` and `buildVersionHeader` so a report names the routes it actually
  read.

- de5abe4: Add an explicit local incident hotfix command with a clean commit
  snapshot, offline frozen install, required app checks, isolated build
  credentials, confirmed production target, version promotion, live proof and a
  durable failure receipt. Ship the operator runbook and generator scripts.
  Existing deployment commands remain compatible.

  Prevent the shared live probe from forwarding caller-provided request headers,
  including Cloudflare Access credentials, through cross-origin redirects.

- 62b7b79: Point `homepage` and `bugs.url` at narduk-libs instead of the
  archived `narduk-enterprises/narduk-mapkit` repo (narduk-libs#540). The
  Changesets fixed group is empty and `narduk-mapkit-nuxt` stays ignored, so
  this patch does not pull the frozen adapter; the adapter's matching metadata
  is updated in tree without a release. `create-narduk-app` is a companion patch
  so the generator-owned mapkit pin moves with it.
- c574403: core: answer `HEAD` on file-based API routes

  h3's router matches the request method exactly, so a `*.get.ts` file route
  registers `handlers.get` and nothing else and every `HEAD` to an API path fell
  through to a 404 — including `/api/health`, the path apps enrol for uptime
  monitoring. A monitor probing with `HEAD`, the conventional choice for a
  liveness check, saw the app as down. RFC 9110 §9.3.2 requires `HEAD` to be
  identical to `GET` minus the body.

  A new server middleware answers `HEAD` on `/api` paths by re-entering the app
  with `GET` and returning that response's status and headers with no body, so
  the two cannot drift and a failing health check still surfaces as its real
  status rather than as a cheap `200`. Pages are untouched: the Nuxt renderer is
  bound to no method and already answers `HEAD`.

  The re-entering request carries the caller's identity. Headers already
  forwarded survive the hop untouched; a caller identified only by its socket
  has that address carried inward explicitly, because the inner request has no
  socket and would otherwise join every other `HEAD` in the single `'unknown'`
  rate-limit bucket. A client-chosen forwarded address is never promoted to the
  trusted identity header.

- 2671ccd: The production error sanitizer can no longer throw.
  `sanitizeProductionError` assigned `statusText` unguarded, and
  `'statusText' in error` is true for a getter with no setter, so the write
  threw in strict mode, escaped into Nitro's error handling, and turned a
  correct status into a 500 with the original error discarded. `message`,
  `statusMessage` and the `delete` of `data` and `cause` could fail the same
  way, with worse consequences.

  Every field is now scrubbed defensively, falling back to
  `Object.defineProperty` so an inherited accessor is shadowed by an own data
  property and the value is actually removed rather than merely not throwing.
  One field that resists both paths no longer aborts the rest of the pass.

- 0f43a24: Stop pinning `/_og/**` to `prerender: false`, so OG images for
  prerendered pages are actually generated (narduk-libs#170).

  `nuxt-og-image` emits an _unsigned_ `/_og/s/...` URL while a page is
  prerendered and relies on the prerender crawler to bake that image to a file.
  The pin stopped the file being produced, so the unsigned URL fell through to
  the runtime handler, which rejects it with `403 Missing URL signature` as soon
  as a signing secret is configured -- which every deployed build requires. SSR
  pages were never affected; they take the signed `/_og/d/...` branch.

  **This changes your build output.** Each prerendered page that renders a card
  now writes one image file into the app's static assets, counting against the
  Workers per-file size and total file-count ceilings, and build time grows with
  the number of such pages. A baked card is exactly as stale as the page it was
  built from, so a card that must track data moving between deploys does not
  belong on a prerendered route. Apps that ship only a static `defaultOgImage`
  are unaffected; set `ogImage.zeroRuntime: true` or `ogImage.enabled: false` as
  before.

- b672613: Declare `vue-router` as a peer dependency of narduk-core.

  `runtime/app/components/app/LayerAppHeader.vue` imports the type
  `RouteLocationRaw` from `vue-router`, and `runtime/` is in narduk-core's
  published `files`, so that bare specifier ships to every consumer. narduk-core
  declared `vue-router` nowhere — not in `dependencies`, not in
  `peerDependencies` — so it resolved only because `vue-router` is a dependency
  of `nuxt` (`^5.2.0` per `nuxt@4.5.2`'s own `package.json`), which every
  consumer has today. A pnpm install with a restricted `hoist-pattern`, or a
  `node-linker` setting that suppresses that hoist, would get
  `TS2307: Cannot find module 'vue-router'`.

  Same shape as the `@nuxt/schema` phantom dependency closed in #382 — it was
  found by that PR's published-surface scan and deliberately left out to keep
  that PR scoped (narduk-libs#383). The range mirrors what `nuxt@4.5.2` itself
  declares, so any Nuxt app already has a satisfying copy and this declaration
  adds no install.

  `@narduk-enterprises/create-narduk-app` moves in lockstep because it pins
  narduk-core's version in `PACKAGE_VERSIONS`.

  **Consumer impact.** `patch`, not `minor`: this declares a dependency that was
  already required at runtime for every consumer today (any app using
  narduk-core already brings in `nuxt`, which already brings in `vue-router` —
  narduk-core's own type import has always needed it to resolve), it does not
  add a new runtime requirement. A consumer already on `vue-router >=5.2.0` —
  which is every consumer today, since that is what `nuxt@4.5.2` itself pulls in
  — sees no change: no new install, no version bump forced on their lockfile, no
  new peer warning. A consumer on an older, unsupported `nuxt` that resolved a
  pre-5.2.0 `vue-router` would newly see a peer range warning on their next
  install, surfacing a version this package already silently depended on rather
  than creating a new one.

## 0.11.1

### Patch Changes

- 693f7d3: security.headers: let a first-party-only app opt out of the estate
  CSP baseline

  `security.headers.baseline` selects which third-party origins an app inherits
  before its own `allow` is applied. It defaults to `'estate'`, so no existing
  app's policy changes.

  `baseline: 'self'` inherits none of them: every directive is `'self'` plus
  whatever the app names in `allow`. It exists because `allow` can only add,
  which left an app reaching no third party unable to enforce the strict nonce
  policy without widening its CSP — trading `script-src 'unsafe-inline'` for the
  eleven `BASELINE_ALLOWLIST` origins, eight of them on `connect-src`.

  The nonce, `'strict-dynamic'`, HSTS, `frame-ancestors`, `form-action`,
  `object-src`, the report route and style-src's `'unsafe-inline'` are
  unchanged, and the resulting policy is a strict subset of the `'estate'` one.

  Closes #560.

- eb07a18: Declare who owns each D1 schema: `deployment.databaseOwnership`

  `deployment.migrations` had to cover **every** D1 binding exactly once, which
  is right for a database whose schema is its migration history and wrong for
  one whose schema is owned by a contract and applied by a refresh job. The only
  way such an app could declare migrations for the rest of its estate was to
  manufacture a migration baseline for a database nobody migrates -- a false
  claim that the ledger describes that schema.

  `Config/cloudflare-app.json`'s deployment block now accepts an optional
  `databaseOwnership` array giving every binding exactly one owner: `migrations`
  (resolving to an entry in `deployment.migrations.databases`) or `contract`
  (naming the schema contract file and the package script that proves it).
  Absent, nothing changes -- an app that migrates everything keeps working with
  no config edit.

  The load-bearing part is at the runner, not the validator:
  `migrationDatabase()` is the single function every migration path uses to
  reach D1, and it refuses a contract-owned binding before any provider call.
  `db migrate --database READ_MODEL`, `db status`, `db migrate-deployment`,
  baseline capture and baseline registration are all refused, as is a wrangler
  config pointing another binding name at the contract-owned database id. The
  contract-owned database is also absent from the minimal wrangler config the
  deployment runner is handed.

  `foundation:check:deployment` sub-check 12.8 now applies the same coverage
  rule from the same implementation -- a contract-owned binding passes without a
  source manifest, while an uncovered or doubly-owned binding still fails -- and
  `doctor --adoption` requirement 6 reads that sub-check.

## 0.11.0

### Minor Changes

- d3f91b4: feat(create-narduk-app): a fresh scaffold reaches a green first CI
  run

  Six independent defects sat between `create-narduk-app` and a green `main`,
  and four were invisible until after the first push (narduk-libs#617).

  **The scaffold failed the gate its own CI runs.** Generated CI calls the
  shared workflow with `foundation-check: true`, which fails the build on `FAIL`
  _or_ `UNKNOWN`. A fresh scaffold produced a decided FAIL on item 1.2 —
  `apps/web/wrangler.jsonc` exists but `Config/cloudflare-app.json` does not —
  plus UNKNOWNs on 1.4/3.1/3.2 for want of `access.exposureClass`, and a FAIL on
  1.1 once a build had run. The first CI run of every new app was red by
  construction and nothing inside the app could fix it. The generator now emits
  `Config/cloudflare-app.json`: schema version, product, worker, `access`
  (`public` or `authenticated-public`, from `--exposure`) and the bindings
  mirror. What it cannot know — `product.repository`, the account id, domains,
  the narduk-v1 `deployment` block — is absent rather than fabricated, the same
  rule `wrangler.jsonc`'s missing `account_id` already followed. Absent leaves
  the app NOT ADOPTED for deployment, which is the truth before onboarding.

  **`quality:static` was weaker than the gate that judges it.** It called
  `build`, where CI calls `build:ci`; on any `seo` app `build` throws on an
  empty `NUXT_OG_IMAGE_SECRET`, so the local gate went red where CI was green.
  It now builds with the script CI builds with.

  **The scaffold failed its own `quality:static` three ways.** Long free text —
  a display name, a description, a site URL — pushed `const X = '…'` past the
  generated Prettier `printWidth: 100`, so `format:check` failed on the
  generator's own output; the emitter now breaks those declarations exactly
  where Prettier breaks them, and the e2e heading assertion binds its name to a
  const so that line is fixed-width at any input length. `knip` reported
  `narduk-logging` (reached through `runtimeConfig`, no named import) and
  `eslint` (backing `narduk-lint` and `eslint.config.mjs`) as unused; both are
  now declared ignores.

  **`xaiApiKey` leaked into apps without the `ai` capability.** It was emitted
  unconditionally into `runtimeConfig`. `narduk-ai` declares that key itself
  with a validator, and under `defu` an app-side `''` is a defined value that
  _wins_ — so the line both advertised a key to capability sets that never asked
  for one and defeated the module's own validation for the sets that did.
  Removed.

  **The generated README now names the three gates** — `quality:static`
  (credential-free, offline, what you run), `foundation:check` (reads the
  registry, exits 2 on UNKNOWN, deliberately not chained), `quality` (adds the
  browser suite) — and, for a private app, warns before the first push that CI
  runs on self-hosted manifest-routed runners: without runner-group membership
  the first workflow run sits `queued` indefinitely with no error, no timeout
  and no log.

  A new end-to-end test in `narduk-app-tools` runs the real `foundation:check`
  against a real generated app, before and after a build, and asserts `PASS`
  with zero unknowns — the claim nothing in this repository previously made.

### Patch Changes

- e82eb47: Make a generated app's root `lint` run prettier as well as eslint.

  `lint` is the command a contributor or agent reaches for, and it was eslint
  only. The formatting gate CI fails on is a different script -- the root
  `format:check`, which the shared callable runs as the first entry in
  `extra-scripts` -- so a prettier-only diff passed locally and failed CI,
  costing a whole cycle for whitespace. Nothing a person naturally types ran
  both; only `quality:static` chained them.

  Root `lint` now composes the root `format:check`. The root one, not
  `apps/web`'s: only it reaches `.changeset/`, root Markdown and `.github/`.
  `lint:fix` and `quality:fix` are unchanged -- they already chain
  `prettier --write` through `format` -- and `quality:static` keeps its own
  explicit `format:check` first, so the fastest check still fails fastest and
  the chain does not depend on how `lint` happens to be composed today.

  narduk-libs#628.

## 0.10.12

### Patch Changes

- fa2f123: fix(narduk-core): put the base element styles in `@layer base` so an
  app's theme wins

  `main.css` is appended to `nuxt.options.css` after the consuming app's own
  stylesheets, and its `body` and `h1`–`h4` rules were unlayered. Unlayered CSS
  beats every layered rule regardless of source order, so those defaults could
  not be overridden by an app at all: measured on lakestat-us, the app's own
  `body { color: var(--gs-ink); background: var(--gs-page) }` lost, and the page
  computed `#fff`, slate-700 and Inter instead of the app's palette.

  Both rules now sit in `@layer base`, which is where Nuxt UI already ships the
  same body declarations. `.font-display` stays unlayered, because an app opts
  into that class by name rather than inheriting it.

## 0.10.11

### Patch Changes

- 9f6038a: Stop the `playwright-dev-port` suite asserting a hash property the
  dev-port derivation never had. Four worktree paths into a 1000-port span
  collide at the birthday rate (0.599%), which is the rate the old single-sample
  test failed at — it blocked the narduk-core 2.6.3 release on 2026-09-19. The
  suite now asserts what the implementation actually promises: derived ports
  spread widely enough that lanes are practically unable to collide, and a
  residual collision stays loud rather than silently attaching to another lane's
  dev server. Test-only; `resolveLocalDevPort` behaviour is unchanged.
  `create-narduk-app` moves only because it pins the testkit version it
  generates against.
- 159e762: Re-release so the generator's `@narduk-enterprises/narduk-shell` pin
  moves with that package's `NeFilterBar` release (0.4.0 → 0.5.0).

  The pin literal in `src/manifest.ts` is deliberately not hand-edited here:
  `versions:check` requires it to equal narduk-shell's **live** `package.json`
  version rather than a preview of its next one, so `versions:sync` re-pins it
  when `release:version` actually runs. This changeset is what makes that
  release happen in the same wave, which is what `release-plan:check` asks for.

## 0.10.10

### Patch Changes

- ecc731b: Pin generated apps to `@narduk-enterprises/narduk-core` 2.6.3, whose
  report-only security-headers preset no longer emits
  `upgrade-insecure-requests` — a directive browsers ignore in a report-only
  policy and Chromium logs a console error for on every document load.

## 0.10.9

### Patch Changes

- 2e5959d: Pin generated apps to `@narduk-enterprises/narduk-app-tools` 0.13.1,
  whose runner-ledger guard no longer refuses a migration for mentioning the
  bookkeeping tables in a comment.

## 0.10.8

### Patch Changes

- 52ab505: Add a reviewed D1 baseline process: immutable schema/ledger capture,
  full-schema comparison, explicit metadata-only registration for untracked
  schemas, and a shared disposable-local cutover proof. Preserve historical
  fixtures across package upgrades and stop rechecking superseded legacy schema
  probes after stable checksum adoption. Document app-owned review, data-proof
  limits and migration-before-promotion onboarding.

## 0.10.7

### Patch Changes

- 176cbaf: Decode vector tiles, off the main thread, behind a new
  `./vector-tiles` entry.

  `createMvtDecoder` reads Mapbox Vector Tiles with `@mapbox/vector-tile` and
  `pbf`, and `serveVectorTileDecoder` hosts it in a worker that
  `createWorkerDecoder` (in `./client`) talks to, correlating replies by id and
  transferring buffers both ways so nothing is copied. The protobuf dependencies
  are reachable only from `./vector-tiles`, so a consumer of `./client` never
  bundles a parser; a test walks the import graph and fails if that changes.

  A decoded tile is now columnar -- an `Int16Array` of coordinates plus two
  `Uint32Array` indexes -- rather than an object per point, which is the
  difference between a 256-tile cache retaining about a gigabyte and retaining
  about a hundred megabytes. `buildDecodedVectorTile` packs one,
  `decodedVectorTileBytes` and the new `cacheBytes` measure what is retained,
  and `vectorTileFeatureCount` reads the feature count back.

  Tile bytes are posted as a tight buffer, so a `Uint8Array` that views part of
  a larger allocation decodes correctly and its parent buffer is not detached.
  Requests for an address already in flight join that read instead of starting a
  second one, and `cacheBytes` now counts an estimate of the property payload
  rather than geometry alone.

- 1c64619: Answer a tap on a painted vector tile, and wire the overlay to a Vue
  scope.

  `source.hitTest({ coordinate, zoom, tolerancePx })` returns the nearest
  feature within a screen-pixel radius, with the properties the archive carried.
  It reads only tiles the cache already holds, so it is synchronous and can
  answer inside a gesture; a tap on an undrawn tile misses rather than fetching.
  Distance is measured to the nearest point on a segment, not to a vertex, and
  the probe reaches into neighbouring tiles when it lands within the tolerance
  of an edge -- wrapping at the antimeridian, stopping at the poles -- so a
  river drawn a pixel inside the next tile is still tappable.
  `projectToTilePoint`, `hitTestTile` and `hitTestNeighbours` are exported for
  callers that hold their own tiles.

  `useMapKitVectorTiles()` in the Nuxt module -- which this changeset cannot
  name, because the adapter is frozen at 2.0.x (narduk-libs#405, #421) -- builds
  the PMTiles reader and the overlay source, rebuilds them when the archive url
  changes, repaints a style change from the decoded tiles rather than
  refetching, and terminates the decoder worker with the Vue scope. The worker
  factory and the `pmtiles` reader stay the app's, because a published worker
  chunk is the one thing Vite, webpack and Nuxt do not agree on.

  Two client interfaces were also corrected against the browser types they stand
  in for: `VectorTileCanvasContext.strokeStyle` was too narrow for a real
  `CanvasRenderingContext2D`, and `VectorTileWorkerPort.postMessage` was
  declared so that a real `Worker` could not satisfy it. Both are now proven
  assignable by typecheck-time tests.

## 0.10.6

### Patch Changes

- 3a10f40: Gate narduk-v1 promotion and shared previews on compatible D1
  migrations. Add explicit deployment target selection, read-only
  checksum/history status, a per-database migration lock with conservative
  failure recovery, SQL-only preview bundles, foundation coverage checks, and
  one-shot workflow onboarding templates.
- 8cd6999: Refuse an existing D1 application schema with no recorded migration
  history, even when a source manifest contains no SQL. Require reviewed
  baseline evidence instead of reporting an untracked read model current or
  replaying its schema.
- d077c85: Add a vector-tile canvas overlay source to `./client`.

  `createVectorTileOverlaySource` paints decoded vector tiles to a canvas and
  returns the `imageForTile` function the async tile overlay and the layer
  registry already take, so a dense network stays off MapKit's overlay list.
  Decoded tiles are cached, so `setStyle()` repaints from memory without a
  refetch or a re-decode. The decode step is injected, which keeps this entry
  free of protobuf dependencies and lets an app decode in a worker.

  `createPmTilesTileSource` and `createPmTilesFetchSource` read a PMTiles
  archive over HTTP range requests, taking the reader and the `fetch` they use
  so tests need no network. A missing tile, an empty tile and a failed read all
  resolve to `null` and report through `onError`, instead of throwing into the
  map.

## 0.10.5

### Patch Changes

- e34b2da: `<AppMapKit>` now infers the app's item type in an SFC template
  (narduk-libs#573, K-1). The exported type keeps only the generic construct
  signature, so `create-pin-element`, `item-key`, `item-label`, `pin-geometry`
  and the `#callout` scope accept callbacks narrowed to the app's own item type
  without a cast. A vue-tsc template fixture in `tests/nuxt/template/` gates it.
- 20d72a9: `narduk-mapkit/nuxt` auto-imports `useMapKitView()` and
  `useMapKitFullscreen()`, lifted from buoys. `useMapKitView()` owns the map
  behind a map-first page's `<AppMapKit>` -- camera, frame, zoom tier, padding,
  basemap, the `./marks` layer and fullscreen -- and takes the scoped runtime
  from `map-ready` (K-10). A map-first app no longer copies buoys'
  `utils/mapkit/*` and view composables to draw marks. The `./testing` fake map
  now models `showsMapTypeControl`.

## 0.10.4

### Patch Changes

- 80dde89: Generated apps pin `@narduk-enterprises/narduk-app-tools` 0.11.0,
  whose `verify --live` can prove a host behind Cloudflare Access.
- ef39ebf: Add `@narduk-enterprises/narduk-mapkit/marks`, the point-map mark kit
  lifted from buoys (narduk-libs#517): the declutter engine, label placement,
  keyed mark layer, DOM pin builders, frame and camera math, and IQR overview
  framing. The Nuxt module gains an opt-in `marks` option that adds the marks
  stylesheet (`MAPKIT_MARKS_CSS`) after the host chrome.

## 0.10.3

### Patch Changes

- 81051b0: Narduk Data client: send `redirect: 'manual'` instead of `'error'`,
  which the Cloudflare Workers runtime rejects before any response arrives. A
  redirect is still an `http` failure and is never followed (#563).

## 0.10.2

### Patch Changes

- 448e86f: `createNardukDataClient` no longer re-downloads an unchanged release
  when its TTL lapses. If the manifest still names the same release and artifact
  checksum, the client keeps the cached value (and its object identity) and
  fetches only the manifest.
- 7142305: `useSsrNow(key, { tickMs })` also re-reads the browser clock when the
  page becomes visible again, so a viewer returning to a background tab sees
  current relative ages at once instead of after the next (throttled) tick. The
  listener is registered only for a ticking clock and removed on unmount. This
  closes the last gap between `useSsrNow` and the Buoys map clock it
  generalises. `create-narduk-app` is a companion patch so the generator pin
  moves with the core patch.

## 0.10.1

### Patch Changes

- 4599aa7: `createNardukDataClient` can now read a release's secondary
  artifacts, the ones the manifest lists in `artifacts[]` beside the primary
  `artifact`. Set the new `NardukDataProduct.entryPath` option to a
  release-relative path, for example
  `consumer/lakes/texas/canyon-lake/history-1y.json`.

  - The path may have several segments, each of which must be a plain name.
  - The entry is checked against its own listed SHA-256, with the usual timeout,
    retry, single-flight, memo, stale-if-error and freshness handling.
  - A release that does not list the entry fails with the new `NardukDataError`
    reason `'missing'`, so consumers can answer "not published" rather than
    reporting an outage. It never falls back to the primary artifact.

  Reads without `entryPath` are unchanged (#552).

- 4ba5d02: AppLightbox gains optional thumbnail rails (0–2 labelled rails, each
  with its own keyboard axis) and a `side` slot for per-picture details.
  `AppImage` wraps remote pictures with loading and failed states.
  `AppSnapStrip` is a horizontal scroll-snap strip with an en-dash position
  readout (narduk-libs#529). `create-narduk-app` is a companion patch so the
  generator pin moves with the core minor.
- c1c8b42: Add the narduk-shell data-table family — `NeDataTable` (UTable preset
  with column groups, units, tabular numerals, the missing dash, day/group rows,
  a pinned first column, the phone column-set switch, the break row, and
  loading), `NeSortHeader`, `NeCsvDownload`, plus `toCsv` / `parseSort` from the
  package root — and extend `NePager` with `pageSizes`, `mode` (`pages` | `more`
  | `auto`), `moreStep`, `maxLimit` and `update:limit`. narduk-timeseries gains
  `bucketReadings` (1h / 3h / 1d min/avg/max; missing is `null`, not `0`).
  create-narduk-app is patched because it pins narduk-shell (narduk-libs#528).
- dd1a7d9: `createConsoleTracker` accepts URL-scoped ignore rules
  (`{ text: RegExp; url?: RegExp }`) and records 4xx/5xx response URLs so an
  object rule's optional `url` matches the request that actually failed. Bare
  `RegExp[]` call sites stay unchanged (narduk-libs#134). `create-narduk-app` is
  a companion patch so the generator pin moves with the testkit release.

## 0.10.0

### Minor Changes

- 92835a1: Generated apps lint through `narduk-lint`: `apps/web`'s lint script
  is `nuxt prepare && narduk-lint` (no more `--max-warnings 0`), and the
  generator emits an empty `apps/web/lint-budget.json` (`{ "rules": {} }`).

## 0.9.9

### Patch Changes

- bb37590: Pin generated apps to the narduk-core release with `useSsrNow` and
  migration `0006_user_id_indexes.sql`, and the narduk-testkit release with the
  `./d1` query harness. A newly generated app applies `0006` with its first
  `db:migrate:local` / `cf:deploy`.
- 36d9e18: `./testing` fake: a second `mapkit.init()` while the first token
  exchange is pending, or after it succeeded, is now an idempotent no-op instead
  of throwing `FakeMapKitNotImplemented` (K-7, narduk-libs#522). No new token is
  requested, the first call's options stand, and the call is logged as `init`
  with detail `ignored`. A second `init()` after a failed exchange still runs a
  new exchange, so `retry()` stays testable. New conformance tests pin the rect
  camera (K-5: `visibleMapRect`, `setVisibleMapRectAnimated`, `MapRect` /
  `MapPoint` / `MapSize`, `Map.MapTypes`) against the Web-Mercator maths buoys'
  shim used, in vitest and through `fakeMapKitInitScript()`, so buoys can delete
  both shims.
- 36d9e18: The Nuxt module's `/api/mapkit-token` route now applies **no rate
  limit by default** (narduk-libs#485). Since #436 it limited every app to 30
  requests per 60 s per routed origin; that ceiling is now opt-in.
  `ModuleOptions.rateLimit` is optional and has no default: set
  `nardukMapKit: { rateLimit: { limit, windowSeconds } }` to keep a ceiling. A
  limiter an app mounts on `event.context.nardukMapKit.rateLimit` still wins,
  with or without the option. With per-client keying of the default no longer
  needed, narduk-libs#512 is moot.

  Logan's decision (askme, 2026-09-18 14:23 CT): "whatever the least restrcitive
  reasonable option is.....i do NOT want rate limits to come up again....its
  super annoying and not a problem".

  `create-narduk-app` picks up the generator-owned narduk-mapkit pin.

## 0.9.8

### Patch Changes

- 8da7e33: Generated apps pin the narduk-core release that keys IPv6 rate-limit
  callers by `/64`, adds `nardukCore.csrf.exemptPaths`, and documents
  account-unique `namespace_id`s.
- 05b3ef9: Pick up narduk-core's per-request header strip on shared-cacheable
  responses and narduk-app-tools' edge-cache proof (narduk-libs#412, #418, #435)
  in newly generated apps' pins.
- c16bdfd: `foundation:check` now reads the registry for sub-check 2.3 from the
  project's own `@narduk-enterprises` scope route (narduk-libs#498). The reader
  takes the last `@narduk-enterprises:registry=` line in the checkout's
  `.npmrc`, the same rule as the shared CI workflows. A repo that routes the
  scope to the `https://npm.nard.uk` mirror, or to any other registry that is
  not GitHub Packages, is read anonymously. The reader sends no `Authorization`
  header there, so it needs no `NODE_AUTH_TOKEN`/`GH_TOKEN`/`GITHUB_TOKEN`.
  Repos with no route line, or a route to `npm.pkg.github.com`, keep the
  existing GitHub Packages Bearer read and its scope-probe 404 corroboration.
  Other scopes such as `@narduk-geo` stay on GitHub Packages.

  `create-narduk-app` takes a patch so generated apps pin the fixed
  `narduk-app-tools`.

- a82dc2d: Pick up the generator-owned pin bumps from narduk-logging 0.3.0 (the
  `QueryCounter` statement / round-trip counter, narduk-libs#325) and the
  dependents it re-releases.
- 49d2606: Pick up the generator-owned narduk-mapkit 2.2.0 pin (the Worker-safe
  token-route limiter export, narduk-libs#485).

## 0.9.7

### Patch Changes

- ad7a156: Give generated CI a committed test-only `NUXT_OG_IMAGE_SECRET` so
  `nuxt build` does not fail closed.

  narduk-seo now throws on a non-dev build when runtime OG is enabled and the
  secret is empty. Public `quality` / `browser` jobs set the Playwright
  placeholders as plain `env:` values (not repository secrets). The private
  reusable workflow cannot inherit caller env, so the same placeholders prefix
  `build:ci`. The Workers Builds runbook requires `NUXT_OG_IMAGE_SECRET` and
  `NUXT_SESSION_PASSWORD` as Build variables — Worker secrets are runtime-only.

- ad7a156: Ignore generated Wrangler `.dev.vars` secrets, and make `cf:build`
  authenticate before it installs.

  The scaffolded `.gitignore` now lists `.dev.vars` / `**/.dev.vars` /
  `.dev.vars.*` with a `!.dev.vars.example` carve-out, matching the existing
  `.env` pattern. Root `cf:build` runs a committed `scripts/gh-packages-run.mjs`
  (process-scoped temp userconfig from `GH_PACKAGES_READ`, then
  `pnpm install --frozen-lockfile`) so a Workers Builds dashboard that sets
  `SKIP_DEPENDENCY_INSTALL=1` actually has `node_modules` and registry auth
  before `nuxt build`. `narduk-app gh-packages-run` is the same helper for
  post-install callers.

## 0.9.6

### Patch Changes

- fe58c5f: SSR HTML is never shared-cache storable on an app that serves the
  nonce CSP (`nardukCore.security.headers` in `enforce` or `report-only` mode),
  because nuxt-security writes one per-request nonce into both the HTML and the
  CSP header and an edge cache would replay it to every visitor
  (narduk-libs#435). `setCacheProfile` refuses a cacheable profile on a page
  render with the new `nonce-csp-html` suppression reason, and a new
  `nonce-csp-cache` Nitro plugin pins `Cache-Control: private, no-store` on the
  final `text/html` response and strips `CDN-Cache-Control`,
  `Cloudflare-CDN-Cache-Control`, `Surrogate-Control`, `Cache-Tag`, `Expires`
  and `Age` however they got there. JSON API routes and Nuxt `_payload.json`
  responses keep their profile and stay edge-cacheable. In development, a page
  that asked for a cacheable profile logs one warning per path.

  `@narduk-enterprises/create-narduk-app` only re-releases so its pinned
  `@narduk-enterprises/narduk-core` version follows this patch
  (`scripts/check-generator-release-plan.mjs`'s generator-pin rule) — no
  generator behavior changes.

- cf8e05e: `<AppMapKit>` no longer loads `mapkit.core.js` twice
  (narduk-libs#469). The SSR preload's `useHead()` now runs during the server
  render only. Through 2.1.2 it also ran on the client, where unhead's DOM
  renderer had to recognise the server's `<script>` by hashing every attribute
  on it. Under a nonce CSP (narduk-core `security.headers`) the browser hides
  the tag's nonce as `nonce=""`, the hash never matched, and unhead appended a
  second copy, which MapKit reports as `Mapkit namespace already exists`. On the
  client, Apple's `@apple/mapkit-loader` is now the tag's only owner: it adopts
  the server's tag on an SSR page load and injects the single tag on a
  client-side navigation.

  `@narduk-enterprises/create-narduk-app` only re-releases so its pinned
  `@narduk-enterprises/narduk-mapkit` version follows this patch
  (`scripts/check-generator-release-plan.mjs`'s generator-pin rule). The
  generator's behavior does not change.

## 0.9.5

### Patch Changes

- 7ae9278: Thrown 4xx/5xx responses — including a 429 from
  `defineRateLimitedHandler` — now carry `Cache-Control: private, no-store` and
  drop `CDN-Cache-Control`, `Cloudflare-CDN-Cache-Control`, `Surrogate-Control`,
  `Cache-Tag`, `Expires` and `Age`, even when the route had already set a
  cacheable profile (e.g. `setCacheProfile(event, 'live')`) before throwing.
  Nitro's own error page otherwise ships `Cache-Control: no-cache`, which
  Cloudflare Workers Cache _stores_ and revalidates once an app turns on
  `"cache": { "enabled": true }`; `no-store` / `private` are the documented
  opt-out. This is a safe precondition for narduk-libs#435 (making
  `setCacheProfile`'s edge header actually hit) — do not enable Workers Cache in
  a consuming app until this release.

  The header-strip list that already backed the `preferences-cache` plugin
  (narduk-libs#386) moved to a new framework-free
  `runtime/shared/utils/shared-cache.ts` so the error path reuses it rather than
  duplicating it; `preferences.ts` re-exports the same names it always has, so
  no consumer import changes.

  `@narduk-enterprises/create-narduk-app` only re-releases so its pinned
  `@narduk-enterprises/narduk-core` version follows this patch
  (`scripts/check-generator-release-plan.mjs`'s generator-pin rule) — no
  generator behavior changes.

## 0.9.4

### Patch Changes

- 766ce96: Fix the estate CSP baseline refusing GA4's Google-signals beacon
  (narduk-libs#472). A GA4 property with Google signals enabled sends a second
  `page_view` beacon straight to `https://www.google.com/g/collect` (not a
  `*.google-analytics.com` host), with an `<img>` fallback at the same origin
  when `fetch`/`sendBeacon` is unavailable. Both the strict nonce-CSP baseline
  (`runtime/shared/security-headers.ts` `BASELINE_ALLOWLIST`) and the legacy
  enforcing middleware (`runtime/server/middleware/securityHeaders.ts`
  `BASELINE_CONNECT_SRC`) now allow `https://www.google.com` on `connect-src`;
  the legacy middleware's `img-src` already carries an `https:` wildcard that
  covers the same host, so it needed no change. A property that runs with Google
  signals off never sends this beacon and does not need the host.

  create-narduk-app re-releases so its generated package pins follow the
  narduk-core patch and its dependents.

- 86bdb58: Make `deployment.previewBindings` real, so item 12.4 can pass with
  non-production branch builds on (narduk-libs#473, deployment-standard design
  §3.3 option A).

  **The build now isolates a preview.** A `previewBindings` entry may name its
  preview resource with wrangler's own fields: `id` for KV, `database_id` and
  `database_name` for D1, `bucket_name` for R2. On a Workers Build whose
  `WORKERS_CI_BRANCH` is not `productionBranch`,
  `narduk-app deploy versions-upload` writes `.wrangler.deploy.preview.json`
  with every D1, KV and R2 binding rebound, and uploads with it. The rebinding
  is all or nothing. When any binding lacks its preview resource, or names a
  production one, the build keeps `.wrangler.deploy.production.json` exactly as
  before and prints a `WARNING`. `deploy`, the production branch, runs outside
  Workers Builds, an explicit `--env` target and apps without a valid
  `narduk-v1` block are unchanged.

  **12.4 checks the config the build would upload.** It runs the same planner
  against the app's own wrangler config.

  - It reports `pass` when every binding is rebound to a resource that is not a
    production one.
  - It reports `fail` when a preview entry names no binding of its kind, or when
    a preview id, name or bucket is a production one in any scope.
  - It stays `unknown` for bare names, a D1 entry missing its id or name, a TOML
    app config, or bindings in a second Worker's config.

  The artefact gains `previewConfig`, and the summary prints a `preview` line.

  A binding listed twice in one `previewBindings` kind now makes the block
  invalid. Before this change, the second entry was silently shadowed by the
  first.

  `create-narduk-app` adds `.wrangler.deploy.preview.json` to the generated
  `.gitignore` and `.prettierignore`.

## 0.9.3

### Patch Changes

- 62c69e0: Bump the pinned `@narduk-enterprises/narduk-mapkit` version to 2.1.2,
  so a newly generated app starts on the release that builds a late-mounted
  `<AppMapKit>` rather than on 2.1.1. No generator behavior changes — this only
  keeps the generator's own release in step with the release-plan guard's
  generator-pin rule (`scripts/check-generator-release-plan.mjs`), which
  requires a companion release whenever a changeset moves a package the
  generator pins by version literal.

## 0.9.2

### Patch Changes

- 554ae27: Bump the pinned `@narduk-enterprises/narduk-mapkit` version to 2.1.1,
  so a newly generated app starts on the release that fixes the ten adoption
  defects (narduk-libs#422) rather than on 2.1.0. No generator behavior changes
  — this only keeps the generator's own release in step with the release-plan
  guard's generator-pin rule (`scripts/check-generator-release-plan.mjs`), which
  requires a companion release whenever a changeset moves a package the
  generator pins by version literal.

## 0.9.1

### Patch Changes

- fa41027: Bump the generated-app pin for `@narduk-enterprises/narduk-core` (and
  the workspace dependents Changesets will move with it) so a fresh scaffold
  gets the empty `colorMode.classSuffix` and the report-only CSP that omits
  `upgrade-insecure-requests`. The generator templates do not set `classSuffix`
  themselves.
- cbee698: Fix the generated deployment runbook's promote snippet, which told
  every new app to promote the wrong commit (narduk-libs#451 defect 2).

  The snippet passed `--sha "$GITHUB_SHA"`, but the promote job runs on
  `workflow_run`, where `GITHUB_SHA` is the default branch's head at trigger
  time rather than the commit whose run completed -- so a commit that never
  passed `ci / Required` could reach production. The runbook now shows a
  `workflow_run` workflow excerpt binding `VERIFIED_SHA` to
  `${{ github.event.workflow_run.head_sha }}`, uses it for both the promote and
  the live proof, and states why `$GITHUB_SHA` is wrong there. It also records
  that the `--sha` lookup is bounded by `--max-versions` rather than capped at
  ten, and that a lookup finding nothing exits 3 and must be a red job.

- a1efa4e: Patch release alongside the `@narduk-enterprises/narduk-uploads`
  patch (the upload byte cap is now enforced while the body is read) so
  `@narduk-enterprises/create-narduk-app` can refresh its pinned
  `narduk-uploads` version in `src/manifest.ts`.
  `scripts/check-generator-release-plan.mjs` requires a generator release
  whenever a package it pins changes version. No generator behavior changes.

## 0.9.0

### Minor Changes

- 6b17cdf: Add `narduk-app e2e-serve <port>`, the shared prebuilt-Worker
  Playwright launcher the estate `nuxt-cloudflare` callable assumes every
  narduk-app has (narduk-libs#447).

  It serves an already-built `.output/server/index.mjs` through the app's own
  `wrangler` (`unstable_startWorker`, watch off), binds 127.0.0.1 only, refuses
  to compile a fallback, and writes `[e2e-serve]` startup notes to stderr so a
  stalled start is visible in Playwright's webServer log. Real worker errors
  pass through; the only filtered stderr is workerd's client-abort
  `kj::getCaughtExceptionAsKj() … ::write(…): Broken pipe` /
  `Connection reset by peer` block, lifted with its tests from Buoys `5b040144`
  (buoys#124 / PR #128).

  `create-narduk-app` now scaffolds `playwright.config.ts` so
  `E2E_PREBUILT_ARTIFACT=1` runs `narduk-app e2e-serve <port>` and the default
  stays `nuxt dev`, and documents that path in the generated e2e guide.

## 0.8.0

### Minor Changes

- 2c9f995: Teach a newly generated app the Narduk deployment standard
  (company-hq#745, deployment-standard design §2.1/§3.2; Logan approved every
  recommended option on 2026-09-17).

  `docs/workers-builds.md` previously taught the pre-standard model: a
  production deploy command that **deploys**, and non-production branch builds
  enabled for trusted branches. Both are now wrong, and the second is a live
  safety hole.

  - Both Cloudflare deploy commands are now `pnpm run cf:deploy:preview`, which
    runs `narduk-app deploy versions-upload`: it uploads a version that serves
    no traffic. A production command that deploys puts a `main` push straight
    into production, which is the one thing the standard exists to prevent. The
    doc says why the two are the same command and that the name is historical.
  - Non-production branch builds now start **disabled**. A version captures its
    binding _configuration_ but not the state behind it, and
    `preview_database_id` / `preview_id` / `preview_bucket_name` apply to
    `wrangler dev` only, so a branch build of an app that binds production D1,
    KV or R2 reads and writes production data from every pull request. The doc
    states the hazard and the exit from it: create a preview resource per
    binding, list them under `deployment.previewBindings`, then turn branch
    builds on.
  - The runbook now carries the exact `deployment` block to paste into
    `Config/cloudflare-app.json` at onboarding, plus the promote, live-proof and
    rollback commands.
  - A new `foundation:deployment` script runs
    `narduk-app foundation:check:deployment --checkout ..`.

  The generator still does not create `Config/cloudflare-app.json` itself. That
  file records live Cloudflare facts a checkout cannot know, onboarding owns it,
  and this generator does not hold a continuing relationship with an app's
  configuration. It emits the block to paste and a check that reads it.

  ## Review round 1

  The `deployment` block the runbook tells a new app to paste was ~24 hand-typed
  string literals, and the only assertions on it were substrings. Adding one
  required key to the schema would have shipped a generator whose paste-this
  block fails the very check it tells you to run — discovered by the first app
  to try it, not by CI. The block is now serialized from a single object, and
  the generator test extracts the fenced block, parses it, and asserts it equals
  `narduk-app-tools`' committed `fixtures/default-deployment-block.json` — which
  that package's own suite pins to `defaultDeploymentBlock()` and to
  `readDeploymentBlock` accepting it. The pin is a fixture rather than an import
  because the published generator must require nothing at runtime, and because
  CI's per-package gates run `pnpm --filter <name>` without building a workspace
  sibling's `dist`. Add a required key to the schema and `narduk-app-tools` goes
  red; update its fixture and this generator goes red until it emits the new
  block.

### Patch Changes

- 49e249b: Repin the generator's `@narduk-enterprises/narduk-app-tools`
  dependency to the release carrying the deployment-standard promote, rollback
  and live-proof commands. No generator behaviour changes.
- 8e6c388: Generate a `playwright.config.ts` that resolves its local dev port
  through `@narduk-enterprises/narduk-testkit/playwright/dev-port` instead of
  `Number(process.env.PLAYWRIGHT_PORT) || <scaffolded port>`, and add
  `@narduk-enterprises/narduk-testkit` to the generated app's root
  devDependencies so the root config can resolve it.

  A linked worktree of a generated app now gets its own derived port and refuses
  to reuse a server it did not start, which is what stops two lanes on one
  machine from silently testing each other's branch (narduk-libs#417). The
  primary checkout and CI keep the scaffolded port, so no pipeline behaviour
  changes.

- 96d1d4b: Refresh the generator's `@narduk-enterprises/narduk-seo` pin for the
  security.txt / AI-crawler policy release.
- 0c4ddd9: Bump the pinned `@narduk-enterprises/narduk-testkit` version to track
  its new `server/handlers` handler test harness (narduk-libs#380). No generator
  behavior changes — this only keeps the generator's own release in step with
  the release-plan guard's generator-pin rule
  (`scripts/check-generator-release-plan.mjs`), which requires a companion
  release whenever a changeset moves a package the generator pins by version
  literal.
- 77945b9: Move the generator's pinned `@narduk-enterprises/narduk-core` version
  — and the dependent pins that follow it — to the release carrying
  `defineValidatedHandler`. The generator emits these versions as string
  literals, so Changesets cannot see the coupling and the release-plan gate
  requires the generator to move with them. No generator behaviour changes.
- cfa085f: Re-pin the generated app's layer versions so a newly generated app
  starts on the narduk-core release that carries the narduk-data product client.

  No generator behaviour changes: the templates, prompts and generated files are
  identical. This is the pin refresh `scripts/check-generator-release-plan.mjs`
  requires whenever a generator-owned package is released, so a generated app
  does not start life on a narduk-core older than the one the estate just
  shipped.

- 310121b: Add `@narduk-enterprises/narduk-mapkit/testing`: a deterministic,
  offline fake of MapKit JS v6 for component and end-to-end tests.

  The fake is modelled on a measured spike against real MapKit JS 6.0.128 rather
  than on the documentation alone. It covers `load()` with library gating,
  `init()` with the `configuration-change` and `error` events (Apple's seven
  `ConfigurationErrorStatus` values verbatim), scriptable authorization outcomes
  including the measured origin-mismatch shape (the same token retried three
  times, `authorizationCallback` invoked exactly once, then `Unauthorized`), an
  injected access-key clock, `mapkit.Map`, the three annotation classes, and the
  value types. Anything it does not model throws
  `FakeMapKitNotImplemented: <member>` instead of silently answering
  `undefined`.

  A separate inspection surface records an operation log with per-annotation
  add/remove counts, so a component test can assert a reconciliation budget --
  "updating 1 of 600 pins touched 1 annotation, not 600" -- rather than only a
  final-state outcome. `fakeMapKitInitScript()` serialises the whole fake for
  Playwright's `page.addInitScript`; it is one self-contained function, so there
  is no bundler step and no second implementation.

  `./testing` is a dev-time export: it carries no runtime dependency, and an
  import-graph test asserts no production entry point can reach it. The fake's
  public types are declared structurally, so the published `.d.ts` resolves
  without Apple's types installed, while a type-level conformance suite compares
  it member by member against `@types/apple-mapkit` v6 and fails typecheck on
  drift.

  `@narduk-enterprises/create-narduk-app` gets a patch release so it can refresh
  its pinned `narduk-mapkit` version in `src/manifest.ts`
  (`scripts/check-generator-release-plan.mjs` requires a generator release
  whenever a package it pins changes version). No generator behavior changes.

- 31a43a7: Correct published packaging declarations so they match what these
  packages already require at install time. This is not a runtime change.

  Nine Nuxt modules already depend on `@nuxt/kit` `^4.0.0`, which does not run
  on Nuxt 3, but advertised `peerDependencies.nuxt` as `>=3.16.0`. The peer is
  now `>=4.0.0`, matching narduk-shell and narduk-mapkit-nuxt. `narduk-core` and
  `narduk-realtime` also raise `@nuxt/schema` to `>=4.0.0` so it matches `nuxt`.
  `narduk-core` and `narduk-analytics` add exact `./app/types/*` entries for the
  `.ts` files that the `*.d.ts` export pattern could not resolve. The analytics
  key exports runtime `const`s, so it carries `types` then `import` then
  `default`. Core `./app/types/api` stays types-only because that file is
  interfaces. `narduk-app` declares `zod` `^4.4.3` as an optional peer (kept in
  `devDependencies`) so consumers that typecheck `./server/request-body` can
  resolve `z.ZodType` without warning HTTP-only consumers. `narduk-shell`
  tightens `vue-router` to `^5.3.1` so the published package matches `@nuxt/ui`
  `4.8.1` and the workspace override.

  ## Operator action

  The Nuxt 4 peer (`nuxt` and, where declared, `@nuxt/schema`) is a
  consumer-visible floor raise, so the nine modules that advertised Nuxt 3 ship
  as `minor`. Every narduk-app in the estate is already on Nuxt 4; Buoys is on
  4.5.2. A remaining Nuxt 3 app cannot take this release — and already could not
  run these modules, because they depend on `@nuxt/kit` `^4.0.0`.
  `create-narduk-app` is a companion patch so generator pins move with the
  minors. `narduk-app` (optional zod peer) and `narduk-shell` (vue-router
  already at UI 4.8.1) stay `patch`.

- e8e6892: Patch release alongside the `@narduk-enterprises/narduk-logging`
  minor release (request ID `cf-ray` fallback, `Server-Timing` emitter,
  slow-route logging) so `@narduk-enterprises/create-narduk-app` can refresh its
  pinned `narduk-logging` version in `src/manifest.ts`
  (`scripts/check-generator-release-plan.mjs` requires a generator release
  whenever a package it pins changes version). No generator behavior changes.
  `narduk-app-tools`, `narduk-realtime`, `narduk-shell`, and `narduk-testkit`
  release together with the generator per the workspace's own linked-release
  contract; none of them changed.

  `@narduk-enterprises/narduk-mapkit-nuxt` is deliberately **not** in that list.
  It is frozen at 2.0.x (`packages/modules/narduk-mapkit/docs/api-2.1.md` §a)
  and its source on `main` is now the 2.1 contract, so any release from `main`
  would publish a 2.1 adapter under a 2.0.x version number. The freeze is
  enforced by the Changesets `ignore` entry in `.changeset/config.json`; this
  changeset only stops naming it.

## 0.7.0

### Minor Changes

- 1af628c: Scaffold the single-source toolchain shape, and single-source the
  generator's own copy of it.

  A generated app now declares its Node version once, in `.node-version`, and
  its pnpm version once, in the root manifest's `packageManager`. Both workflows
  read those rather than restating them: `ci.yml` passes
  `node-version-file: .node-version` to the shared workflow (workflows#97),
  `copilot-setup-steps.yml` passes the same to `actions/setup-node`, and
  `pnpm/action-setup` drops its `version:` input so it resolves `packageManager`
  itself — the shape the shared `nuxt-cloudflare.yml`'s own pnpm step already
  uses. `engines.node` and `volta.node` stay as mirrors, because Volta and npm
  can read a version from a manifest and nowhere else. Node literals in a
  generated app fall from six sites to three; pnpm from three to one plus a doc
  row.

  **No `.nvmrc`.** Every consumer in this estate that reads it also reads
  `.node-version` (setup-node, fnm, mise); the only tool that reads `.nvmrc` and
  not `.node-version` is `nvm`, which is not the installed manager here — and
  Volta, which is, reads neither, only `package.json`. A second dotfile with no
  exclusive consumer is a drift site. `narduk-app foundation:check:toolchain`
  still accepts an app-kept `.nvmrc` as an optional mirror and fails only if it
  disagrees.

  Inside the generator, `24.21.0` appeared in four places and `10.33.4` in
  three, so a bump was a grep. `manifest.ts` now exports `NODE_VERSION`,
  `PNPM_VERSION` and `PACKAGE_MANAGER`, and every emission site — the manifest,
  the two workflows and the Workers Builds connection table — reads them.

  **The shared-workflow pin moves to `6f56678` (workflows#97).** This is not
  optional: a reusable workflow rejects an input it does not declare, so a
  caller passing `node-version-file` to the previous pin would fail at startup.
  That commit also adds an always-run required `caller-lint` job which
  actionlints the **calling** repository's own workflows and audits them for
  workflow-level concurrency, a top-level and a per-job `permissions:` block,
  per-job `timeout-minutes`, and 40-character SHA pins. Every job this generator
  emits now carries a job-level `permissions:` block for that reason (a
  job-level block replaces the workflow level rather than merging with it), and
  `tests/toolchain-single-source.test.ts` re-runs the gate's own rules over the
  generated output so the templates cannot drift back. The pin deliberately
  stops at `6f56678` rather than main's tip; #99 and #100 are separate
  decisions.

  `.node-version` is deliberately **not** a managed target of the `upgrade`
  codemod. A Node version is the same class of fact as a dependency pin, which
  `ownership.ts` already excludes on the grounds that D-TOOLCHAIN-1 gives
  Dependabot estate package currency — managing it would make the generator
  re-impose its own Node on every app it touched, the continuing sync
  relationship this repository's AGENTS.md forbids. `copilot-setup-steps.yml`
  stays managed whole-file, and is now safer for it: the file no longer carries
  a version literal at all, so re-applying it cannot move an app's toolchain
  behind its back.

- 7181db7: Add a `create-narduk-app upgrade [dir]` codemod that re-applies the
  units the generator still owns in an already-scaffolded app, as a reviewable
  diff (narduk-enterprises/company-hq#745). It is dry-run by default — printing
  a unified diff and exiting 1 when a managed unit has drifted, so CI can use it
  as a check — and `--write` applies exactly what the dry run printed. `--only`
  limits a run to one path and `--json` prints the machine-readable report.

  Ownership is explicit and deliberately narrower than "the generated file", so
  app-owned content is never clobbered: the shared-workflow **pin** inside an
  app-owned `.github/workflows/ci.yml`, the **whole** `copilot-setup-steps.yml`
  and `dependabot.yml`, the marker-delimited `narduk:router` **region** of
  `AGENTS.md` and `narduk:e2e-policy` region of `docs/e2e-testing.md`, and the
  named contract **script bodies** in the root `package.json` (`build:ci`,
  `foundation:check`, `manifests:validate`, and the `db:migrate:*` pair on an
  app with a database). Everything else the generator emits is seeded: written
  once and never read again. Any managed file can be disowned with a
  `narduk:unmanaged` header comment. The generator's `AGENTS.md` template now
  emits the router markers so new apps are opted in from scaffold.

  Also bumps two stale GitHub Action pins in the generated workflows —
  `actions/checkout` to v7.0.1 and `pnpm/action-setup` to v6.1.0, both verified
  tag-to-SHA upstream. Running the new codemod against the reference app is what
  surfaced them: the app was current and the template was a release behind.

- f0a74b3: Bring the generated scaffold to parity with the Buoys reference app
  shape (narduk-enterprises/company-hq#745): explicit `@nuxt/icon` module
  registration (fixes an `UNLOADABLE_DEPENDENCY` build failure), a pinned
  `nitro-cloudflare-dev` devDependency, a `copilot-setup-steps.yml` workflow, a
  corrected `.github/dependabot.yml` shape (single `directory`, `github-actions`
  ecosystem group), root `build:ci` / `foundation:check` / `manifests:validate`
  scripts plus the `@narduk-enterprises/narduk-app-tools` devDependency that
  back them, a generated `apps/web/scripts/validate-manifests.mjs` pre-deploy
  check, new `CONTRACT.md` and `docs/workers-builds.md` templates, a Playwright
  `setup`/`chromium` project split, and a generic `docs/e2e-testing.md` plus
  `apps/web/tests/e2e/visual-audit.spec.ts` skeleton built on narduk-testkit's
  `playwright/ui-quality` toolkit (`consoleTracker`, full-page and named-locator
  capture). Every generated file remains Prettier-canonical under the package's
  own format:check.
- 9051c12: Document the shared error page and exception capture in generated
  apps, and prove a generated app never shadows them.

  narduk-core supplies the error page through Nuxt's `app:resolve` hook only
  when the app has not provided one, so a generated `apps/web/app/error.vue` —
  even a placeholder — would silently take the estate page out of every new app.
  A generator test now asserts that no generated file is an `error.vue` and that
  no generated source registers a `vue:error`, `app:error` or Nitro `error`
  listener.

  New `docs/error-page.md` in the generated repository covers what the page
  shows, its E2E selectors, where exceptions are reported, how to subscribe
  another destination, and how to override or wrap the page; README links to it.

### Patch Changes

- cbaf741: Scaffold the estate E2E flake policy into new apps, so a flaky test
  cannot report green from the first commit.

  The generated `playwright.config.ts` now sets `retries` to 1 in CI (was 2) and
  enables `failOnFlakyTests` for push/default-branch runs: a test that fails and
  then passes on its retry FAILS the merge rather than being reported as
  flaky-but-green. Pull requests keep the single retry as a cheap defence
  against browser-pool noise — the merge to the default branch is where the
  suite has to be believed. `trace: 'on-first-retry'` is unchanged and is now
  the trace on the one retry that exists.

  The tier is resolved from `GITHUB_EVENT_NAME`, a GitHub Actions default
  environment variable exported into every step, so a reusable workflow does not
  have to forward it. The branch is fail-closed: anything not recognisably a
  pull-request event, including an unset variable, takes the strict path, so a
  missing variable can only make the gate harsher, never green. The generated
  config prints the policy it resolved (`[e2e] flake policy: ...`) once per run,
  from the runner process only, so which policy a run used is readable in the
  log instead of inferred.

  The scaffolded `docs/e2e-testing.md` gains a matching **Flake policy** section
  and a **Quarantine convention**:
  `test.fixme(<condition>, '<repo>#<issue> -- <YYYY-MM-DD> -- <owner>')`, why it
  is `fixme` rather than `skip`, and how a test leaves quarantine. A scaffold
  that ships `failOnFlakyTests` without telling anyone how to quarantine a flake
  teaches exactly the retry-hides-it habit the policy exists to end.

  `@narduk-enterprises/narduk-testkit` exports fixtures, contracts and
  UI-quality helpers but no Playwright config preset — there is no
  `defineConfig` in its source and no `./playwright/config` export — so the
  generator's scaffold is the only place in this repository that can own this
  policy today. Existing apps carry it in their own `playwright.config.ts`.

- b59907e: The scaffolded no-seo `nuxt.config.ts` head drops its `twitter:card`
  and `twitter:image` meta entries and keeps the full Open Graph set, including
  `og:image:width` / `og:image:height`. A fresh app therefore starts clean
  against the shared browser-console contract instead of emitting tags Unhead 3
  reports as deprecated (narduk-libs#349).
- 119042d: Move the optional `@opentelemetry/*` peer and dev ranges from the
  0.208 / 2.x-early line to `^0.222.0` / `^2.11.0`.

  The experimental `0.2xx` packages pin their stable siblings exactly, so
  `^0.208.0` forced `@opentelemetry/core@2.2.0` on every consumer that opts into
  the OTLP sink. That version carries GHSA-8988-4f7v-96qf (unbounded memory
  allocation in W3C Baggage propagation, medium), first fixed in
  `@opentelemetry/core@2.8.0`. `@opentelemetry/sdk-logs@0.219.0` is the first
  experimental release pinning `2.8.0`; `0.222.0` is the current matched line
  and resolves `@opentelemetry/core@2.11.0`.

  The generator is released alongside it because its manifest hard-codes the
  exact pins of the packages this release moves.

  The peers stay optional, so a consumer that never calls `createOtlpSink` is
  unaffected. The sink's API surface — `LoggerProvider({ processors })`,
  `OTLPLogExporter`, `SeverityNumber`, `ReadableLogRecord` — is unchanged across
  the move.

- 39c28ff: Raise the `sharp` runtime dependency from `^0.34.5` to `^0.35.4` in
  `narduk-app-tools` and `narduk-testkit`, and release the generator so its
  hard-coded pins for both packages move with them.

  `sharp` is a published runtime `dependencies` entry in both packages, so the
  fix only reaches consumers through a release. `0.35.4` closes two
  high-severity inherited advisories: GHSA-f88m-g3jw-g9cj (libvips
  CVE-2026-33327, CVE-2026-33328, CVE-2026-35590, CVE-2026-35591, fixed in
  0.35.0) and GHSA-rgj7-g3m4-5g8c (libheif GHSA-g89c-p67h-r497 and
  GHSA-2jg2-4ch7-h545, fixed in 0.35.4).

  `sharp@0.35` raises its Node floor to `>=20.9.0` and drops the `install`
  script, so a platform without a prebuilt `@img/sharp-*` binary must now fall
  back to WebAssembly or build libvips by hand. Neither package declares
  `engines`, and the estate runs Node 24, so no supported consumer loses a
  platform. The call sites — `metadata()`, `stats()`, `resize()`, `toFormat()`,
  `ensureAlpha().raw()`, `failOn` and `limitInputPixels` — are unchanged in
  0.35.x; the removed `failOnError` and `paletteBitDepth` APIs were never used.

## 0.6.3

### Patch Changes

- fc816c4: `foundation:check` sub-check 2.3 (narduk-core N-1 window) now raises
  the default registry-read timeout from 4000 ms to 20000 ms, overridable via
  `NARDUK_FOUNDATION_REGISTRY_TIMEOUT_MS`, and retries up to twice with backoff
  on timeout/network-error/5xx responses only -- never on 401/403/404. This
  fixes false-`unknown` (blocking) results on the on-prem runner's slow GitHub
  path (narduk-libs#341). Fail-closed semantics are unchanged: a genuinely
  unreachable registry still reports `unknown` after exhausting the retry
  budget.

  `@narduk-enterprises/create-narduk-app` gets a patch release alongside this to
  refresh its `narduk-app-tools` pin in `src/manifest.ts`
  (`scripts/check-generator-release-plan.mjs` requires a generator release
  whenever a package it pins changes version); no generator behavior changes.

- 1cda2f5: Update the generator's pinned `@narduk-enterprises/narduk-testkit`
  version to the release that blocks, rather than empty-fulfils, optional
  telemetry in the console tracker's stub profile.

## 0.6.2

### Patch Changes

- 1fe3dde: Update the generator's pinned `@narduk-enterprises/narduk-testkit`
  version to the release that adds the console tracker's deterministic telemetry
  profile. Generated apps keep today's behavior: the profile is opt-in and the
  default stays `'live'`.

## 0.6.1

### Patch Changes

- 76aba10: Retire branding-based status-app classification. Keep subcheck 3.4 as
  explicitly not-applicable and continue checking actual web capabilities.
  Legacy status-runtime consumers remain supported; new apps do not need that
  package.

## 0.6.0

### Minor Changes

- 26c8d05: Scaffold apps with no database.

  `--no-database` (or `--database=none`, or `databaseBackend: 'none'` through
  the API) generates an app that declares
  `nardukCore: { databaseBackend: 'none' }`, so narduk-core's shared
  `/api/health` reports `database: "not_applicable"` and stays `ok` rather than
  degrading a publication-only app.

  - No D1 binding in `wrangler.jsonc`, no `server/database/schema.ts`, no
    `#narduk-db` alias, no `drizzle/` migrations and no
    `migrations.sources.json`.
  - No `db:migrate:local` / `db:migrate:remote` scripts, and `cf:deploy` deploys
    without a migration step.
  - `drizzle-orm` and `drizzle-kit` are left out of the generated manifests.
  - The `auth` capability is rejected with no database, because sign-in stores
    users, sessions and API keys in the app database.
  - The JSON report records the resolved `databaseBackend`.

  The default stays D1, and a D1 scaffold is byte-identical to the previous
  release.

### Patch Changes

- 8f693b1: Pin `@nuxt/ui` at `4.8.1` everywhere the layer pins it: the
  `narduk-core` dependency, the `narduk-shell` peer and dev pins, the
  `narduk-ai` and `design-system-build` dev pins, and the `create-narduk-app`
  generator manifest.

  `@nuxt/ui` 4.6.1 added `build.transpile.push('reka-ui')` (nuxt/ui#6286), which
  makes Vite bundle `reka-ui` per importer on the server as well as the client.
  Without it, an app that also declares `reka-ui` directly renders SSR markup
  from its own copy while hydrating against Nuxt UI's pinned copy, which
  produced the `Hydration node mismatch` failures in buoys. 4.8.1 also carries
  the fix for GHSA-gj2h-2fpw-fhv9 (medium, `@nuxt/ui < 4.8.1`) and widens the
  `typescript` peer to `^5.6.3 || ^6.0.0`. The only breaking change between
  4.6.0 and 4.8.1 is `UInputMenu`'s `autocomplete` prop being renamed to `mode`,
  which nothing in this workspace uses.

  Consumer migration: an app that declares `@nuxt/ui` itself must move its own
  pin to `4.8.1` in the same change that takes this release. `narduk-shell`'s
  peer is exact, so any other version is a peer conflict, and `narduk-core`
  carries `@nuxt/ui` as a dependency, so a different app-level pin resolves a
  second copy — the duplicate-copy failure this release removes.

- 8abb3c8: Update the generator's pinned `@narduk-enterprises/*` versions to the
  coordinated release that ships narduk-core 2 (Pinia 4 and `@pinia/nuxt` 1).
  Generated apps do not list `pinia` directly, so the generator's behavior does
  not change beyond the new pins.
- 8abb3c8: Run generated app CI on Node 24.21.0 and emit matching `.nvmrc`,
  `engines.node` and Volta declarations from one constant. This matches the Node
  24 minimum the shared ESLint configuration already requires. Correct that
  package's stale Node 22 documentation. The repository's own CI, release jobs
  and root runtime pin also move to Node 24.21.0; package JavaScript output
  targets retain their existing compatibility range.
- 8abb3c8: Retire the implicit Doppler execution in `narduk-app dev`
  (narduk-libs#321).

  **Breaking for existing callers of `narduk-app dev`.** The command used to run
  every child through `doppler run`, with `--project` / `--config` selecting a
  Doppler project and config — an implicit dependency on the retired app-secret
  store. It now runs one child process through an explicit credential route:

  - no `--credentials` (the default) runs the child directly, so an app whose
    local development needs no secrets has no secret-store dependency at all;
  - `--credentials nvault` requires a complete `--project` / `--environment` /
    `--config` selector and runs
    `nvault run -p <project> -e <environment> -c <config> -- <command>`, the
    registered local credential route, whose values stay process-local
    (company-hq `docs/SECRETS-MATRIX.md`, plane 4);
  - `--dry-run` prints the resolved command without running it.

  The retired invocation
  `narduk-app dev --project <app> --config dev -- <command>` now fails with a
  message naming both replacements, rather than silently starting a dev server
  without the environment it used to receive. `--credentials doppler` fails the
  same way. Doppler `ne/*` root provisioners remain a separately approved
  provider-root exception and are not an application development credential
  source.

  The exported `buildDopplerRunArgs` is replaced by `buildNvaultRunArgs`,
  `buildDevInvocation` and `formatDevInvocation`.

  Generated apps start Nuxt directly: the web `dev` script is now
  `nuxt dev --host 127.0.0.1`, and the generated README documents the nvault
  route an app adopts when it later needs credentials locally.
  `narduk-app deploy-local` is a different command and still reads Doppler
  `narduk/tokens`; it is unchanged.

- 8abb3c8: Stop overriding `nuxt-og-image` to 6.7.2 in generated SEO apps, so
  they use the release that `@narduk-enterprises/narduk-seo` pins. New apps now
  pin Nuxt 4.5.2, which supplies Unhead 3 for that module set's
  `treeShakeUseSeoMeta` transform, and Tailwind 4.3.2, whose Vite plugin
  supports Nuxt 4.5's Vite 8.

  Run the generated browser-test server with Nuxt's `TEST` flag so it excludes
  the interactive DevTools module. Normal `dev` keeps DevTools available.

## 0.5.2

### Patch Changes

- 2e9d424: Pin the narduk-core and narduk-auth releases that add
  `databaseBackend: 'none'` and registered health checks.

## 0.5.1

### Patch Changes

- 994551d: Read only the parsed HTML head during social-preview crawler checks,
  retaining the head byte limit and all metadata checks without downloading
  unrelated SSR payloads.

## 0.5.0

### Minor Changes

- 6d7d26d: Make Workers Builds preview exposure explicit and independent of
  repository visibility. Public apps receive workers.dev and version-preview
  defaults; authenticated apps keep both closed. Generated SEO and runtime
  configuration mark branch builds as previews, and onboarding documents the
  required Git connection and binding isolation.

## 0.4.1

### Patch Changes

- 45ff93c: Refresh the generator's pinned `@narduk-enterprises/narduk-shell`
  version to pick up the package-root import-protection fix (narduk-libs#295).
  No generator behavior changes beyond the pinned version bump.

## 0.4.0

### Minor Changes

- 3578eef: Scaffold a `.github/dependabot.yml` with one Dependabot group
  (`narduk-libs`, patterns `@narduk-enterprises/*`) using
  `directories: ['/', '/apps/*']` so the update covers the root lockfile and the
  `apps/web` manifest that holds the estate pins (components-library-plan.md §2
  item 6, narduk-libs#253). Generated apps now carry one bot config:
  `renovate.json` is no longer scaffolded (D-TOOLCHAIN-1 prefers Dependabot;
  item 5.2 already accepts either). `@narduk-enterprises/narduk-auth` is dropped
  from `pnpm.overrides`: nothing in the estate depends on narduk-auth, so the
  override could never collapse a second copy, and Dependabot does not update
  that field. The estate overrides that ARE load-bearing are covered in a
  separate changeset. The registries block reads the org-level Dependabot secret
  `NARDUK_PLATFORM_GH_PACKAGES_READ`. A live Dependabot run against a generated
  app is not possible from the PR VM; empirical proof is a follow-up.
- 1a7a036: Generator: lint packs and narduk-shell by default
  (components-library-plan.md §2 item 4, narduk-libs#251).

  - Adds the `design-system` and `nuxt-ui` capability packs to the four already
    hardcoded (`core`, `correctness`, `complexity`, `formatting`) in both
    `apps/web/eslint.config.mjs` (`createAppLintConfig`) and the root
    `eslint.config.mjs` (`composeSharedConfigs`), so every new app starts on the
    Nuxt UI element discipline, the Tailwind v4 token tier, and the three
    legacy-API guardrails from day one.
  - `@narduk-enterprises/narduk-shell` joins the default module list
    (`nuxt.config.ts`) and the default runtime `dependencies`, unconditionally
    and not behind a capability flag — the same way narduk-core always ships —
    with an exact pin. The pin is `0.0.0`: narduk-shell has never been published
    (item 1 shipped the skeleton without a release, and every wave-2 component
    item since has left its changeset unconsumed), and the pin has to equal the
    package's live on-disk version for `versions:check`, not a preview of its
    next release.
  - Adds a `charts` capability that pins `@narduk-enterprises/narduk-charts`,
    the one existing capability package that is not itself a Nuxt module (no
    `nuxt` peer, no `module.ts`) — it is excluded from the generated
    `modules: [...]` array for that reason, and added to the generated app's
    `knip.json` `ignoreDependencies` because nothing in the scaffold imports
    from it directly yet.
  - Extends the narduk-libs `packed-consumer-smoke` fixture
    (`scripts/release-packages.mjs`) so the generated release-smoke app renders
    `<NeStatusBadge>` alongside `LayerAppHeader`, and asserts its label is
    visible in a real browser via Playwright — proof that the packed
    narduk-shell tarball registers and renders a component, not just that
    `nuxt build` succeeds. `@narduk-enterprises/narduk-shell` is added to
    `assertExactGeneratedPackagePins`'s required-package set alongside the other
    always-shipped packages.

  No override entry is added to the generated app's `pnpm.overrides` for
  narduk-shell: it has no runtime `@narduk-enterprises/*` dependency of its own,
  and nothing else in the workspace ships it as a `workspace:` **runtime**
  dependency today (`design-system-build` depends on it only as a devDependency,
  which `tests/workspace-override-safety.test.ts` deliberately excludes) — so
  there is no second copy an override could collapse.

- 09b35f7: Generated apps collapse every workspace-published estate pin, and run
  `foundation:check:shared-ui-pinned` (narduk-libs#282 review).

  - **`pnpm.overrides` regains `@narduk-enterprises/narduk-core` and gains
    `narduk-logging`, `narduk-platform` (always) and `narduk-mapkit` (mapkit
    capability).** pnpm replaces a `workspace:` specifier with the _exact_
    version of that workspace package at publish time, so a published estate
    package carries a hard pin on whatever its sibling's version was that day.
    Two different exact pins on one package in one tree is two installed copies
    — for a Nuxt module two registrations and two `useRuntimeConfig` namespaces,
    for a contracts package two copies of the zod schemas its consumers are
    supposed to share. Two shapes produce that second pin: **one publisher plus
    the app's own direct pin** (`narduk-core` ships
    `narduk-logging: workspace:*`; `narduk-mapkit-nuxt` ships
    `narduk-mapkit: workspace:*`), and **two or more publishers with no direct
    pin at all** — `narduk-platform` is a runtime `workspace:*` dependency of
    `narduk-core`, `narduk-ai` _and_ `narduk-auth` while a generated app names
    it nowhere. `narduk-core` is both at once (four publishers and a direct
    pin). A package with one publisher and no direct pin needs no override and
    gets none, which is why `narduk-app` (shipped by `narduk-auth` alone) is
    absent; `@narduk-enterprises/narduk-auth` is absent because nothing in the
    estate depends on it, so its override was inert. The accepted cost is that
    Dependabot does not update `pnpm.overrides`, so a grouped bump resolves back
    to the override until it is bumped by hand: a stale single copy is
    recoverable, two live copies are not. An override also asserts the estate is
    mutually compatible at the pinned versions; `versions:sync` keeps those pins
    on the workspace versions, which is the set built and tested together. A new
    test derives the whole set from the live workspace manifests — publishers
    counted over the installed closure, direct pins intersected, devDependency
    edges excluded because a published package's devDependencies are never
    installed by its consumers — so a new `workspace:` edge cannot reopen the
    hole silently.
  - **New scripts `foundation:shared-ui-pinned` (root and `apps/web`), wired
    into `quality:static`.** The command reads manifests only and needs no
    registry credential, so it runs where the generated install step has already
    dropped the GitHub Packages token. narduk-libs' own `packed-consumer-smoke`
    job expands the generated `quality` chain, so the check also runs against a
    really-installed generated app on every narduk-libs PR. The generated CI for
    a **private** app calls the shared `nuxt-cloudflare.yml` workflow rather
    than `quality:static`, so `foundation:shared-ui-pinned` is named in its
    `extra-scripts` too — otherwise that half of the fleet would ship the script
    and never run it.

- fb0c50c: Add app-owned social preview generation and validation: default
  artwork, explicit route coverage, initial HTML checks, crawler image
  downloads, and distinct dynamic route images. The SEO module gains an opt-in
  global static fallback and canonical OG URLs, with explicit previews for
  public noindex pages. New scaffolds include artwork sources, metadata, route
  inventory, build gates, and crawler acceptance. Existing apps opt in through
  the migration guide; no fleet synchronization occurs.

### Patch Changes

- 699b5da: Refresh the generator's pinned `@narduk-enterprises/narduk-auth`
  version so new apps pick up the Auth* suite-bar docs and tests. No generator
  behavior changes beyond the pinned version bump.
- 54577ac: Refresh the generator's pinned `@narduk-enterprises/narduk-core`
  version to pick up the `getClientIp` export (`server/utils/client-ip`). No
  generator behavior changes beyond the pinned version bump.
- 837c1eb: Refresh the generator's pinned
  `@narduk-enterprises/narduk-mapkit-nuxt` version so new apps pick up the
  AppMapKit suite-bar docs and tests. No generator behavior changes beyond the
  pinned version bump.

## 0.3.7

### Patch Changes

- 3c0a608: Refresh the generator's pinned `@narduk-enterprises/narduk-app-tools`
  version to pick up item 5.2's `.github/dependabot.yml` acceptance
  (narduk-libs#233). No generator behavior changes beyond the pinned version
  bump.

## 0.3.6

### Patch Changes

- b69913a: Bump the package's own toolchain to the estate baseline (company-hq
  D-TOOLCHAIN-1, 2026-09-10): `typescript` `~6.0.3` (was `^5.9.3`),
  `@types/node` `^24` (was `^22.19.19`), and every `@typescript-eslint/*` plus
  `typescript-eslint` dependency to `^8.70.0` (was `^8.65.0`). `engines.node`
  moves to `>=24.0.0`.

  No public API or config-output change. `tsconfig.json` gains
  `"ignoreDeprecations": "6.0"` because `tsup@8.5.1` injects a deprecated
  `baseUrl` into its own DTS build program under TypeScript 6 regardless of this
  package's own tsconfig (TS5101); `"types": ["node"]` was already present, so
  the TS6 Node-builtins issue (TS2591) that the same migration hit on the
  superseded v1 `narduk-eslint-config` line did not recur here.

  Consumers pinning `engines.node: >=24.0.0` on install must be on Node 24;
  anyone still on Node 22 who picks up this version will hit
  `ERR_PNPM_UNSUPPORTED_ENGINE` (a warning under this repo's default
  `engine-strict: false`, but a hard failure under a consumer's own
  strict-engine setting).

  `create-narduk-app` is a generator-owned package whose `src/manifest.ts`
  hardcodes the exact `@narduk-enterprises/eslint-config` version newly
  scaffolded apps pin (`scripts/sync-generator-package-versions.mjs` keeps it in
  sync with each package's own `package.json` version at release time).
  Releasing eslint-config `2.0.2` without a matching create-narduk-app release
  would leave that pin stale, so this changeset bumps create-narduk-app too -- a
  metadata/version sync only. No source, template, or toolchain change to
  create-narduk-app itself; it still targets TypeScript 5.9/Node 22 and is
  unrelated Wave 1 work.

## 0.3.5

### Patch Changes

- d66fe65: Release the app generator with the updated analytics package pin.

## 0.3.4

### Patch Changes

- 05515cd: Add the required `mapkit_js` scope to dynamically signed MapKit JS
  tokens so Apple accepts the token at its JavaScript bootstrap endpoint.

## 0.3.3

### Patch Changes

- e202cfd: Disable analytics identifiers, loading, and replay on noncanonical
  Workers/Pages preview hosts and explicit nonproduction deployments. The same
  immutable version keeps production analytics when promoted to its canonical
  hostname.

  Avoid a client lifecycle warning while retaining noindex robots metadata on
  noncanonical hosts.

- 37c03e2: Publish the server-only module package Nuxt config fragment once as
  `@narduk-enterprises/narduk-core/nuxt-module-package-config`, and consume it
  from `narduk-tenancy`. A `packages/modules/*` package that ships no `app/`
  tree and sets no explicit `srcDir` keeps the package root as srcDir, so
  `nuxt typecheck` otherwise pulls `eslint.config.mjs` and the untyped `.mjs`
  sources of `@narduk-enterprises/eslint-config` into the type project
  (narduk-libs#176).

  Pin `create-narduk-app`'s own `prettier` devDependency to the one workspace
  version (`3.9.4`). Its published manifest declared the exact `3.8.3`, so a
  consumer installing it from the packed artifact — outside the workspace where
  `pnpm.overrides` applies — resolved a prettier that formats a multi-member
  union differently from CI, re-creating narduk-libs#175 one hop out.

## 0.3.2

### Patch Changes

- aaf5549: Change the shared PostHog session replay default to off. Apps can
  continue to opt in with `POSTHOG_SESSION_REPLAY_ENABLED=true`; the build
  default and Worker runtime overlay now agree.

## 0.3.1

### Patch Changes

- 1cdd600: Run the generator when its CLI path contains spaces or resolves
  through a symlink, including macOS `/tmp`. Keep programmatic imports inert.

## 0.3.0

### Minor Changes

- 6297a08: Route core logging through the shared Narduk Logging package while
  retaining old imports, calls, scopes and legacy verbosity. New generated apps
  configure service identity, info-level logging and request completion
  summaries explicitly.

## 0.2.9

### Patch Changes

- 6197f80: Refresh generated app manifests alongside the upcoming shared runtime
  releases so their package pins include the new core media-CSP support.
- 1b3e90f: Regenerate application dependency pins for the media CSP release of
  narduk-core and its dependent packages.

## 0.2.8

### Patch Changes

- b342b11: Generate three Chromium shards for private and public apps. Require
  public static checks, browser shards and merged reports to succeed; retain
  failure screenshots and videos alongside retry traces. Preserve the pinned
  shared workflow and separated private runner routes introduced in #181.
- 48e71ca: Add opt-in browser authorization for native clients using one-time
  S256 PKCE codes, rotating opaque credentials, and revocable D1 sessions.
  Persist optional local email verification proof for consumers that bind
  invitations to verified addresses. Existing consumers retain their current
  behavior until enabling the features after applying the additive migration.

## 0.2.7

### Patch Changes

- ef064f2: Generate pinned CI with bounded concurrency and timeouts. Private
  apps use the shared Nuxt workflow with separate Linux and isolated-browser
  routes; public apps remain GitHub-hosted. Preserve every quality gate and
  clean temporary registry auth.

## 0.2.6

### Patch Changes

- 8b11738: Fix three generated-app defects that made a fresh scaffold fail its
  own quality gate (narduk-libs#172 and siblings).

  - `apps/web/nuxt.config.ts` emitted a `site: { name, url }` block for every
    capability set, but `site` is a nuxt-site-config key that only reaches the
    app through `@nuxtjs/seo`. A core-only or auth-only scaffold failed
    `nuxt typecheck` with TS2353 on its first run. The block, and the
    `routeRules` prerender entry beside it, are now emitted only for the `seo`
    capability.
  - The committed `.npmrc` carried
    `//npm.pkg.github.com/:_authToken=${GH_PACKAGES_READ}`. pnpm 10 warns
    `Failed to replace env in config` whenever the variable is absent and pnpm
    11 does not expand environment variables in a project `.npmrc` at all, so
    the line is now dropped entirely: the committed file is scope routing only.
    The generated CI workflow instead writes the org secret to a `umask 077`
    userconfig under `$RUNNER_TEMP` and points `NPM_CONFIG_USERCONFIG` at it for
    the install step alone. The generated README documents that path and no
    longer mentions the retired Doppler fallback.
  - New `apps/web/server/tsconfig.json` extending
    `../.nuxt/tsconfig.server.json`. The shared eslint config's type-aware pack
    resolves each file through the nearest `tsconfig.json`, and
    `apps/web/tsconfig.json` extends `.nuxt/tsconfig.json`, whose `include`
    excludes `server/**` — so the first server directory an app added
    (`server/durable/`, `server/tasks/`, ...) failed lint with "was not found by
    the project service".

## 0.2.5

### Patch Changes

- 46c9165: Restrict self-serve password links to requests whose origin matches a
  configured loopback app URL. Public deployments fail before issuing a token
  when the development shortcut is enabled. Local Nuxt and Wrangler fixtures
  remain supported.

## 0.2.4

### Patch Changes

- 5e35fae: Generated auth-capable apps now carry
  `pnpm.peerDependencyRules.allowAny` for `@simplewebauthn/browser` and
  `@simplewebauthn/server`.

  narduk-core depends on `nuxt-auth-utils`, whose **optional** passkey helpers
  still declare `@simplewebauthn/*@^11` — a range upstream has not moved
  since 2024. narduk-auth implements WebAuthn itself against its own
  exact-pinned v13 and never calls those helpers, so the two versions never meet
  at runtime. Without this rule, every auth-capable app's first `pnpm install`
  reports an unmet peer for a feature it does not use.

  This also releases the generator alongside the narduk-auth minor so its pinned
  `@narduk-enterprises/narduk-auth` version moves with it
  (`scripts/check-generator-release-plan.mjs`).

## 0.2.3

### Patch Changes

- fbc9504: Bump the generated app's pinned
  `@narduk-enterprises/narduk-mapkit-nuxt` version so new apps scaffold onto the
  release that actually fixes the package's publish-time build (the prior pin
  bump shipped alongside a version that failed to publish).

## 0.2.2

### Patch Changes

- 8b48dba: Companion release for the narduk-core patch that moves
  `@narduk-enterprises/eslint-config` from a runtime dependency to an optional
  peerDependency (narduk-libs#154). No generator behavior change; this bumps the
  generator alongside its pinned `@narduk-enterprises/narduk-core` version per
  `scripts/check-generator-release-plan.mjs`.
- 74ca377: Bump the generated app's pinned
  `@narduk-enterprises/narduk-mapkit-nuxt` version so new apps scaffold onto the
  release that fixes the package's publish-time build.
- cc5bbbb: Release alongside the `narduk-app` minor bump (the new HTTP error +
  requestBody contract). `@narduk-enterprises/narduk-auth` depends on
  `@narduk-enterprises/narduk-app` via `workspace:*`, so Changesets'
  `updateInternalDependencies: "patch"` policy cascades a patch release to
  narduk-auth — which is itself a generator-owned pinned package
  (`create-narduk-app`'s `PACKAGE_VERSIONS`). This keeps the generator's pin in
  sync with that cascaded release. No behavior change in the generator itself.
- 0f2262a: Release alongside the `narduk-core` minor bump
  (`readApproximateLocation`) so the generator's `PACKAGE_VERSIONS` pin for that
  package ships at the version it is synced to. `create-narduk-app` writes that
  pin verbatim into every scaffolded app's `package.json`, so a release that
  moves the pinned package without republishing the generator leaves new apps
  pinned to a version the generator no longer names. No behavior change in the
  generator itself.
- 1721a1c: Pick up the `@narduk-enterprises/narduk-auth` minor release (opt-in
  `AUTH_LOCAL_PROVIDERS` advertisement for the local auth backend) in the
  generator's pinned package versions. No generator behavior changes.

## 0.2.1

### Patch Changes

- ee7452c: Bump the generated app's pinned `@narduk-enterprises/narduk-auth`
  version so new apps scaffold onto the release that consolidates the package's
  same-origin redirect guards.
- e5a0b33: Release alongside the `narduk-mapkit` / `narduk-mapkit-nuxt` patch
  bumps so the generator's `PACKAGE_VERSIONS` pins for those two packages ship
  at the versions they are synced to. `create-narduk-app` writes those pins
  verbatim into every scaffolded app's `package.json`, so a release that moves
  the pinned packages without republishing the generator leaves new apps pinned
  to a version the generator no longer names. No behaviour change in the
  generator itself.
- 927f7e3: create-narduk-app: pick up the `@narduk-enterprises/narduk-app-tools`
  minor release (`foundation:check`, D-WEBFOUND-2 Q5(a)/Q9(a)) so a freshly
  scaffolded app pins the version that ships the new command. No generator
  behavior changes; this is the release-plan companion changeset required
  whenever a generator-owned package pin moves (company-hq#628).
- d6e098e: Make the scaffolded `playwright.config.ts` port overridable via
  `PLAYWRIGHT_PORT`, flowing into `baseURL`, the `webServer` url, and the
  `webServer` command's `PORT` env. Previously the port was a fixed literal, so
  when two or more agent lanes (or a lane plus the developer) worked the same
  generated repo concurrently in separate worktrees, the second Playwright run
  would silently attach to the first lane's dev server and test the wrong build
  — with a green result (narduk-libs#62).

## 0.2.0

### Minor Changes

- 0fd5ee9: create-narduk-app: fix the `mapkit` capability to scaffold the live
  `@narduk-enterprises/narduk-mapkit` / `@narduk-enterprises/narduk-mapkit-nuxt`
  packages at `2.0.0` instead of the dead `@narduk-geo/narduk-mapkit*` scope
  pinned at `1.0.0` (narduk-libs#123). The `@narduk-geo` scope has not published
  since 1.1.1 and cannot publish again (narduk-mapkit#17); narduk-mapkit
  republished under `@narduk-enterprises` at `2.0.0` on 2026-08-28. A freshly
  scaffolded mapkit app previously installed a frozen, unpatchable dependency
  from a scope that no longer resolves for new consumers.

  The generated `.npmrc` now routes only `@narduk-enterprises/*` to GitHub
  Packages — the `@narduk-geo:registry=...` line is dropped, since every scoped
  package a generated app depends on now lives under `@narduk-enterprises`. The
  generated README note and the generated Renovate `matchPackageNames` group are
  updated to match.

### Patch Changes

- 7883246: create-narduk-app: stop scaffolding a health-check stub that shadows
  narduk-core's real one.

  Every generated app includes `@narduk-enterprises/narduk-core` as an implicit
  module (`moduleList()`), which registers a real DB-probing `/api/health` route
  via `addServerScanDir`. The generator also wrote an app-local
  `apps/web/server/api/health.get.ts` returning a trivial `{ ok: true }` stub —
  Nitro resolves an app-local `server/api/*` route before a module's scanned
  contribution with the same path, so every scaffolded app silently lost the
  real auth-table/D1/Postgres health check behind a stub that always says OK
  (company-hq#453 R4 audit finding). The generator no longer emits that file;
  narduk-core's own health route is now what a generated app actually serves.
  Patch: removes generated output only, no exported API changed.

## 0.1.15

### Patch Changes

- db8b0de: Generate the committed `.npmrc` auth line in the plain
  `${GH_PACKAGES_READ}` interpolation form.

  npm does not implement `${VAR-default}` substitution: it leaves the whole
  reference unsubstituted and sends the literal string as the token, so the
  generated `${GH_PACKAGES_READ-UNCONFIGURED}` line returned
  `401 ... cannot be authenticated with the token provided` even when the
  variable was set correctly. pnpm does implement the default form, which is how
  the shape passed review twice -- the estate tests on pnpm. A committed file
  has to work under whichever client runs it, so the plain form is the only
  correct one. The generator test pinned the broken string, asserting the defect
  rather than catching it; it now pins the plain form.

  Closes #93.

## 0.1.14

### Patch Changes

- 6575caf: Refresh the generated app's `@narduk-enterprises/narduk-testkit` pin
  to the release that adds the deterministic-capture, request-accounting and
  fixture-server subpaths. Generator behaviour is unchanged; this is the pin
  refresh `release-plan:check` requires when a generator-owned package version
  moves.

## 0.1.13

### Patch Changes

- 71340c8: Generate one packages-read credential name instead of three. The
  generated CI no longer sets a redundant `NODE_AUTH_TOKEN` alias, and no longer
  gives `actions/setup-node` the `registry-url`/`scope` inputs that made it
  write a competing userconfig `.npmrc` against that alias with
  `always-auth=true`. The committed `.npmrc` already routes both scopes and
  reads `GH_PACKAGES_READ`, so CI now maps the org secret into that single name.
  The generated README states both halves of the pair.

## 0.1.12

### Patch Changes

- 1d017c7: Persist sealed user-session cookies for 30 days by default so mobile
  browsers do not discard authentication when the browser is backgrounded or
  reclaimed. Callers can still provide a shorter or longer `maxAge` override.

## 0.1.11

### Patch Changes

- fa7670b: Render provider-aware login copy so email-only applications do not
  advertise Sign in with Apple.

## 0.1.10

### Patch Changes

- 8adb1ec: Add an opt-in local email/password setup and recovery pathway
  informed by the reusable PACC TRAC and Harvest Tracker patterns: digest-only,
  email-bound, single-use links; explicit redemption; safe local redirects;
  generic request responses; and persistent lockout. This is additive to local
  auth, leaves the Supabase pathway unchanged, and explicitly does not replace
  or bypass Cloudflare Access as an app's outer gate.

## 0.1.9

### Patch Changes

- 048670e: Track the @narduk-enterprises/eslint-config patch (the Tailwind theme
  override now requires the design-system capability pack) in generator-owned
  package pins.

## 0.1.8

### Patch Changes

- 95ec690: `@narduk-enterprises/eslint-config` v2: the estate lint config moves
  into narduk-libs (per HB-10 / D-DEMOTE-1 and narduk-libs#50), rebuilt for
  ESLint 10 on a replace-by-default basis — maintained third-party plugins
  wherever they cover the intent, 45 bespoke rules surviving out of 103 (every
  one with tests and no `testMode` bypasses), the proven-inverted hydration
  rules and dead Nitro security gates rebuilt against the executed deep-review
  proofs, legacy presets and the frozen nuxt-ui spec tier removed, and every
  code-corrupting autofixer gone. Consumer API (`createAppLintConfig`,
  `composeSharedConfigs`, the 14 capability packs) is signature-compatible;
  adopting v2 requires ESLint `^10` (peer). License corrected to UNLICENSED
  (D-PKG-5).

  **Three consumer-visible tightenings** land with the adversarial-hardening
  pass (full account in `DESIGN.md`):

  1. **Pack globs are nesting-safe.** `server/**`, `workers/**` and the auth
     pack's globs now match at any depth. A repository linted from an outer
     `cwd` — any monorepo, any app one level down, and every layer package's
     `runtime/server/**` — previously received **no** server or Cloudflare rules
     at all. Expect first-time findings in newly-covered trees. The two core
     rules the packs carry are gated out of `tests/**` and friends so the
     widening does not sweep in test code.
  2. **A route named like a test is a route.** `server/api/x.post.test.ts` is
     deployed by Nitro as `POST /api/x.post.test`, and the `.test.` infix no
     longer exempts it from the security tier. Inside a route tree only a real
     test or fixture _directory_ exempts a file. Move colocated route suites
     under `tests/` or `__tests__/`.
  3. **`no-restricted-imports` is order-independent.** All three contributing
     packs now assign one shared option, so a trailing `cloudflare` entry can no
     longer erase the relative-import and layer-source patterns — which it did
     for every consumer using `nardukTemplateStrictCapabilityPacks`. Those
     patterns start applying again. A portable Nuxt layer (no `#server/*` alias
     for its own sources) should assign the new
     `PORTABLE_LAYER_RESTRICTED_IMPORTS_RULE` export to its server glob rather
     than switching the rule off.

  Also fixed in the same pass: five ways to walk past a security rule by
  renaming a binding (an aliased `defineEventHandler`, a runtime-derived HTTP
  method, `.raw` lifted off drizzle's `sql`, a destructured `db.query` receiver,
  and `limit: undefined`), and `no-legacy-overlay-model`'s blindness to
  camelCase `modelValue` bindings. Every one ships with the fixture that proved
  it as a regression test.

  Sibling packages: the shared config is now consumed via the workspace
  (`workspace:*`) and their `eslint` devDependency moves to `^10.8.0`. Adopting
  v2 also swept their stale `eslint-disable` comments onto the replacement rule
  ids and cleared the findings the fixed path gates newly surface. Three
  behaviour-neutral source edits came with that sweep: `narduk-core` adds
  `import.meta.client` early returns to three handlers that were already
  client-only (clipboard copy, share-link copy, avatar canvas resize);
  `narduk-auth`'s `runtime-public` endpoint drops a `process.env` merge layer
  that `readWorkerRuntimeEnv` already supplied and that the merge order
  discarded; and `narduk-app-tools` swaps one `split().join()` for
  `replaceAll()`. The five layer packages (`narduk-core`, `-auth`, `-seo`,
  `-ai`, `-uploads`) assign the portable-layer import rule in their own configs,
  and `narduk-core` and `-uploads` carry scoped, commented exceptions for the
  pre-existing conditions their newly-linted `runtime/server/**` trees surfaced.

## 0.1.7

### Patch Changes

- d22cd3d: Import Nuxt runtime helpers explicitly in packaged analytics plugins
  so consumer builds hydrate without relying on ambient package-source
  auto-import transforms.

## 0.1.6

### Patch Changes

- e030789: Configure the local Lucide server and core-header client bundles
  before Nuxt UI installs its icon module, and generate the core module before
  Nuxt UI so that ordering remains deterministic in packed consumers.

## 0.1.5

### Patch Changes

- 256c696: seo: make the Narduk network directory endpoint injectable with no
  default

  The network directory endpoint is now supplied by the consuming app through
  `nardukSeo.networkDirectoryUrl` (or `NUXT_PUBLIC_NARDUK_NETWORK_DIRECTORY_URL`
  at runtime) and has **no built-in default**. When it is unset the feature
  disables itself: `/api/narduk-network/sites` performs no outbound fetch,
  `useNardukNetworkDirectory()` skips its request, `/narduk-network` renders an
  empty directory, and `LayerNetworkFooter` omits the directory link. Failing
  quiet is deliberate — the directory is a marketing cross-link surface, not a
  gate.

  Previously the endpoint was derived from a package-owned catalog hostname, so
  every app installing this package polled a host it never chose. A published
  library must not pin its consumers to one origin.

  BREAKING CHANGES:

  - `NARDUK_DEFAULT_CATALOG_BASE_URL` is no longer exported.
  - `resolveNardukNetworkDirectoryUrl(value)` now takes the full directory URL
    (not a catalog base URL) and returns `null | string` instead of `string`.
  - `resolveNardukCatalogBaseUrl(value)` returns `null | string` instead of
    falling back to a hardcoded hostname.
  - `/api/narduk-network/sites` responses gained `configured: boolean`, and
    `catalogUrl` / `directoryUrl` may now be `null`.
  - Apps that want `/narduk-network` populated must set the new option;
    upgrading without setting it turns the directory off rather than repointing
    it.

- e4c8262: Replace implicit reliance on `narduk-core`'s Nuxt auto-imports
  (`useAppFetch`, `formatBuildTimeLocal`, `useLogger`, `requireAdmin`) with
  explicit imports from `@narduk-enterprises/narduk-core/*` subpaths.

  These composables/utils were previously called as bare globals, which only
  resolves when a consuming app registers `narduk-core`'s Nuxt module with its
  default options (`app: true`). A consumer that narrows the module surface (for
  example `{ app: false, server: true }`, used by `spacex-ipo` to avoid a
  component-registration collision with `narduk-seo`'s own `LayerAppFooter`)
  fails `nuxt typecheck` with `Cannot find name 'useAppFetch'` the moment it
  also depends on `narduk-seo` or `narduk-auth`, because those packages'
  composables/components still assumed the global was present.

  No behavior change: each site now imports the exact same function it was
  already calling implicitly.

  Bump `create-narduk-app` in step so its generated-app pins for `narduk-seo`,
  `narduk-auth`, and `narduk-analytics` refresh to these patched versions.

## 0.1.4

### Patch Changes

- 0783806: Track the @narduk-enterprises/narduk-seo minor (host-aware runtime
  indexing) in generator-owned package pins.
- 0783806: Restore a warning-free packed consumer install after upstream Nuxt
  4.5 drift.

  `nuxt-og-image` moves from 6.7.2 to 6.7.4. 6.7.2 pinned `oxc-parser@^0.138.0`,
  which cannot satisfy the `oxc-parser@>=0.140.0` optional peer that `unctx@3`
  declares once `@nuxt/kit@4.5.0` is resolved, so a Nuxt-less external consumer
  install emitted an unmet-peer warning.

  The generated app now pins `@nuxt/kit` to its exact `nuxt` version, and pins
  `nuxt-og-image` to the 6.7.2 release built for that `@nuxt/kit`. The generator
  pins `nuxt` exactly while the Narduk modules depend on `@nuxt/kit@^4.0.0`, so
  before this the app resolved a `@nuxt/kit` newer than its own `nuxt` as soon
  as upstream published a Nuxt minor, and inherited that kit's transitive
  dependency block instead of the one its pinned Nuxt was built with.

## 0.1.3

### Patch Changes

- a783f18: Ignore stale package-manager entrypoints and fall back to the
  executable installed in `PNPM_HOME`, keeping repeated migration runs
  independent of `PATH`.

  Update generated-app package pins for the corrected app-tools release.

## 0.1.2

### Patch Changes

- 435cc56: Run Wrangler through the package manager entrypoint that launched
  `narduk-app`, avoiding PATH-dependent migration failures on repeated CI
  invocations.

  Update generated-app package pins for the corrected app-tools release.

## 0.1.1

### Patch Changes

- 7848187: Publish the generator with the exact neutralized package versions
  produced by this release.
