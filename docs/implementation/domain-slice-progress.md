# Domain implementation slice — 2026-10-12

Related issues: #2, #5, #6, #8, #9, #16. ADR-001 (#15) is accepted; browser playtest issue #19 is in progress.

Implemented code includes command-driven purchase/tasting, persisted tasting history,
recipe editor Undo/Redo restoration, atomic event rewards and persisted occurrence keys,
and quest progress derived from accepted facts. Money has one owner in inventory;
story progress stores no duplicate wallet.

The separate prototype cooking evaluator reads the new main-branch numeric catalogs.
All six score axes, flavor values, cost and diagnostic match the three supplied fixtures.
`specialToppingCount` is interpreted as the catalog's `regional` topping tag (onion
and octopus); the catalog has no separate special tag. This interpretation needs review.

The prototype cooking session now supports broth/seasoning/topping techniques, event-based
unlock checks, non-mutating previews, gram-based stock validation and idempotent atomic
tasting consumption. This remains a separate prototype contract; it does not convert
the older count-based GameSession inventory. Animation and UI timing are not inputs.

The prototype session can also save and restore its full draft, gram inventory, tasting
result/history, revision and applied transaction IDs through an injected save port.
Prototype schema 1 saves migrate to schema 2 with an empty history while
preserving consumed inventory and transaction IDs. Saves with a different cooking rules
version are rejected rather than silently re-evaluated.

Prototype techniques now explicitly declare the agreed `single_press` interaction mode.
Applying the same technique to the same target again leaves the recipe and revision
unchanged, so a repeated press cannot commit a duplicate domain change. No timing,
manual heat input, minigame mode, or animation state enters the evaluator/session API.

Confirmed tastings in both the count-based session and the mass-based prototype append
immutable recipe-history revisions with automatically derived change IDs and the optional
player's improvement-reason localization key. Repeated transaction IDs do not duplicate
inventory consumption or history. A domain comparison helper returns stored before/after
results and score deltas only when rules versions match; it never re-evaluates old recipes.

The general save contract accepts schema 0 and migrates missing recipe history, editor
undo state, and story occurrence history into schema 1 while preserving existing game
state and applied command results. Unknown schemas and mismatched record content versions
are rejected. This is a pure migration contract with an injected in-memory port; disk and
browser persistence remain pending ADR-001.

Run from repository root:

```sh
npm ci
npm run typecheck
npm run data:check
npm run test:integration
npx vitest run tests/unit/prototype-cooking.test.ts tests/unit/recipe-history.test.ts
npx vitest run tests/unit/prototype-cooking-session.test.ts tests/unit/prototype-inventory.test.ts tests/unit/prototype-cooking.test.ts
npx vitest run tests/unit/prototype-data-validation.test.ts
npx vitest run tests/unit/recipe-diff.test.ts tests/unit/recipe-history.test.ts tests/unit/game-session.test.ts tests/unit/command-replay.test.ts
npm run typecheck
npm run demo:cooking
```

Observed demo results: clear chicken 68 / 45 coin; roasted onion 77 / 50 coin;
sea breeze 87 / 84 coin. Data check: 23 JSON files, 4 locale pairs, 54 module dependencies.
The data checker checks JSON syntax, locale key parity, module dependency existence and
prototype recipe/catalog references against event and asset IDs (asset status remains
unchanged). This is focused contract validation, not complete JSON Schema validation.
Focused cooking/history verification: 4 test files, 12 tests passed; TypeScript typecheck passed.

Known limitations:

- Prototype mass-based recipes/evaluator are not yet wired to the older count-based
  GameSession recipe and inventory. Do not silently convert grams to units.
- Legacy cooking-domain test expects 97 but its legacy formula returns 61; this failed
  check is retained, not skipped or rewritten. The new prototype fixtures pass.
- The domain supports injected SavePort implementations. The playable browser prototype
  now includes a localStorage adapter; durable cross-device/cloud saves remain absent.
- The journal currently projects unlocked ingredient/technique knowledge, saved recipe
  revisions and actual tasting diagnostics as read-only entries, with kind/query filtering.
  Locked knowledge uses one generic localization key and omits descriptions/tags; search
  does not match hidden IDs or text. Prototype tasting comparison and retry-draft operations
  are also implemented. Typed region and recipe navigation targets are emitted from
  story unlock rewards and recipe contents. Shop/offer links come from the matching entries
  in the existing ingredient-offer catalog and expose offer IDs (plus vendor IDs when
  present); locked ingredients expose no such links. Dedicated vendor/stock/availability
  data is still missing. Annotations and user-facing journal navigation UI remain.
- Event unlock rewards now record the first game day for ingredients and techniques, and the
  injected five-region exploration service records ordered-independent, idempotent visits
  with first-visit day. GameSession persists both facts through the existing save port, and
  the journal exposes region and knowledge discovery days from those saved facts.
- Event context is supplied by the caller; full dialogue/objective orchestration and
  calendar-authoritative seasonal availability remain to implement.
- Browser prototype UI now connects the mass-based cooking session, six-axis preview,
  12 topping slots, single-press onion roasting, tasting/improvement, Undo/Redo and save/load.
  PixiJS draws geometric bowl/soup/noodle/topping placeholders; real artwork remains absent.
- Manual browser operation verified start, add topping, roast, taste, Undo/Redo, JA/EN,
  save/reload/continue. Actual pointer drag, all-12 fill/13th rejection, screen-resize behavior,
  accessibility review and performance measurement remain unverified.
- Button behavior is contract-tested at the domain/session level only; pointer/touch/Enter,
  disabled-reason presentation, animation skip/cancel and concurrent UI input need a GUI.
- Review is deferred at the user's request. No modules or assets are marked complete.
- Existing local artwork is excluded from this code change.

TRADE01 procurement domain slice (focused implementation; not complete): added an
injected catalog-backed procurement service with vendor offer listing, availability,
finite or unlimited stock semantics, safe-integer quantity/currency checks, atomic
wallet/inventory/stock updates, receipts, and idempotent replay. The existing purchase
command now uses the service and persists receipt/stock in GameState saves. No production
vendor, price, unlock, seasonal schedule, restock or rescue data was invented; the
service consumes declared catalog fields only. Shop UI, confirmation UX, simultaneous
multi-client coordination and all remaining TRADE01 acceptance criteria remain open.
Finite stock is stored separately from catalog definitions and initialized for new and
legacy saves. The single GameSession owner commits returned command state, so a second
purchase is checked against the first committed stock. Validation: `npm run typecheck`,
25 focused tests across procurement, command replay, GameSession and EventEngine,
`npm run data:check` (24 JSON files, 4 locale pairs, 54 module dependencies),
and `git diff --check` passed. Performance was not measured; this is pure domain logic.
The service also exposes a non-mutating quote with owned quantity, current stock, unit
price, total, availability and localization reason key. Tests cover stock, funds, invalid
amount and no-mutation behavior.
Purchase validation also rejects corrupted non-integer/negative wallets and unsafe
post-purchase inventory totals before any state change. Verification: 4 focused suites,
21 tests passed; typecheck, data check and diff check passed. Multi-process atomicity and
production shop definitions remain outside this in-memory state-owner implementation.

TRADE01 recovery slice: added `BasicStockRestockService`, configured by an injected
minimum-recipe ingredient-quantity policy rather than guessed production values. It only
tops up deficits, uses a game-day idempotency record, grants no money, marks supplied
quantities non-tradeable, and consumes those tags along with recipe tasting consumption.
`BASIC_STOCK_RESTOCK` routes through GameSession/Command and preserves state through the
save port. A test demonstrates zero money/zero stock -> recovery supply -> successful
tasting -> save/load/replay. BAL01 recovery quantities and production wiring/UI remain
unconfigured. Focused validation at initial implementation: 4 suites/24 tests, typecheck,
data check and diff check
passed. No sale path exists yet; non-tradeable quantities are tracked for future sale
validation, not claimed as fully enforced against a not-yet-implemented sale command.
The policy now has a versioned unknown-JSON loader that rejects empty, fractional,
nonpositive and unsafe quantities before service construction. Rescue Command rejects
blank idempotency tokens. Latest verification: 4 focused suites/32 tests, typecheck,
data check and diff check passed. No production recovery quantities are committed pending
BAL01 balance data.
Recipe consumption also rejects malformed inventory quantities or inconsistent
non-tradeable tags before decrementing. Latest verification after this guard: 4 focused
suites/33 tests, typecheck, data check and diff check passed.
Added an application-layer `GameSessionFactory` to compose new/continued title actions
with a single validated optional restock policy and shared save/exploration dependencies.
No production policy is silently enabled; absent configuration returns the explicit
`restock_policy_unavailable` command result. Factory tests cover new game, continue,
daily duplicate prevention, missing policy and invalid policy. Verification: 4 focused
suites/25 tests and typecheck passed.

SYS01 title-domain slice: SavePort now enumerates its slots, and `TitleMenuService` reports
valid/corrupt/unreadable saves, gates continue through the save migration/validation path,
requires explicit confirmation before replacing any existing slot (including corrupt
saves), and deduplicates repeated start requests by request ID. Settings/credits/title
navigation return engine-neutral scene intents. This is not a rendered title UI; settings
storage, platform-specific controls, prologue scene and user-operation tests remain.
Save validation now also classifies invalid timestamps as corrupt. Verification: 5 focused
suites/21 tests, typecheck, data check and diff check passed.
SYS01 preferences now have a versioned settings model and injected Web Storage adapter
for locale (ja/en), BGM/SE volume, reduced motion and input-help visibility. Values are
validated before write; corrupt JSON is reported without silent reset. Preference storage
is independent of GameState progress saves. Persistence-across-service-recreation and
validation tests pass. This is a storage/domain contract, not rendered settings UI or
device-level restart verification.
SYS01 in-game flow now keeps the same `GameSession` as the settings return target. A
saved-state fingerprint lets the engine-neutral router request confirmation only when
leaving a dirty session for title; cancel restores the exact session, confirm clears the
session and navigation stack. Focused tests preserve a modified recipe plus Undo/Redo
state through settings open/close and cover save/return confirmation. Renderer-level
navigation and input tests remain pending ADR-001.
Pause-menu navigation now offers resume, session-backed save and settings; title-leave
confirmation can originate from either game or pause menu, and cancellation restores the
correct origin without corrupting the back stack. Failed SavePort writes leave the
session dirty. Verification: 4 focused suites/22 tests, typecheck, data check and diff
check passed.
`TitleFlowCoordinator` now connects title New Game/Continue results to `GameFlowRouter`
and exposes only engine-neutral action IDs. Application exit is omitted for web regardless
of callback presence and is allowed for desktop only when both host capability and an
exit callback are supplied. Title new/continue/session routing, settings/credits back
navigation and web/desktop exit policy have focused tests. This does not implement a
native desktop bridge or rendered controls, and the P0 prologue is still not launched.
COOK catalog construction is now a renderer-independent function that validates already-
loaded documents, while filesystem loading lives in a separate Node adapter. This keeps
the domain module browser-importable without resolving ADR-001 or changing prototype
balancing data. Focused tests check the six/three draft catalog, negative technique flavor
deltas, mismatched versions, duplicate/dangling IDs, input-mode rejection, and detached
output. This is data-loading groundwork only; Issue #16 and cooking UI/scoring acceptance
remain open.
COOK01 now supports engine-neutral topping add/remove, gram quantity and normalized vessel
placement edits. The editor fills the first vacant slot, keeps broth/noodles outside the
12-slot array, and rejects a thirteenth topping without mutation. Recipe-only Undo/Redo is
owned by `PrototypeCookingSession`; tasting inventory commits are not undoable. Save schema
v3 persists both editing stacks and migrates v1/v2 saves with empty stacks. Focused tests
cover 12-slot use, overflow atomicity, quantity/placement, save-load undo/redo, and keeping
tasting consumption outside undo. Rendered drag input and visual layering remain pending.
COOK02 now updates the broth's resulting visual asset in the same immutable technique
application that records the technique ID; a focused test confirms both the result and
that the source recipe remains unchanged. COOK03 tests independently vary roast/stock
techniques and ingredient quantity and assert calculated flavor deltas, rather than only
matching fixture outputs. COOK04 now has an engine-neutral feedback mapper returning
existing localization keys and diagnostic structure. Customer preference deltas and
overall comment thresholds require injected policy because production values are not
specified; no default threshold is claimed. Its focused tests cover deterministic output,
unknown diagnostics, policy injection, and input immutability.
PLATE02 now has an engine-independent ellipse placement mask using normalized vessel
coordinates. It supports containment and nearest-boundary projection for pointer release,
validates malformed inputs, and tolerates floating-point error at the boundary. The
current vessel geometry is explicitly a placeholder ellipse; no final art mask, renderer
hit-testing, or performance measurement is claimed. Three focused geometry tests pass.
PLATE04/05 groundwork now converts between a caller-supplied vessel viewport rectangle
and normalized vessel coordinates in both directions. It intentionally preserves
out-of-range pointer locations and exposes a separate bounds predicate so a future UI can
warn or offer recovery rather than silently moving ingredients. Focused tests verify
round-trip stability at multiple viewport sizes, out-of-bounds behavior, and invalid input.
This remains renderer-independent math; actual pointer capture and browser resize handling
wait for ADR-001.
PLATE04 now has a renderer-independent pointer gesture object that preserves the grab
offset, previews movement without mutating the source placement, rejects locked slots,
and returns a commit candidate only on release. Outside-ellipse candidates remain intact
and include a nearest-boundary suggestion for an explicit recovery choice; cancel returns
the original placement. The cooking session also exposes COOK04 feedback only after a
confirmed tasting, without changing its score or inventory. Gesture and integration tests
are focused; actual OS/browser pointer capture remains untested pending the UI stack.
TUT01 now has an injected, validated step-catalog service wired through GameSession and
GameSessionFactory. A step is presented once its prerequisites and scene context match;
completion is separate and requires its declared committed command/event/UI fact. Only
newly applied GameCommands, successful RecipeCommands, and committed story events are
observed. Pending facts are saved in `GameState.tutorialProgress`, consumed when a step is
completed, and restored after load; skippability and dependency cycles are validated.
An explicitly `draft_content` localized prototype catalog now covers PRO001, soup choice,
one topping, tasting, and a region visit. The matching JA/EN keys and GameSession region
visit fact are tested. It does not yet cover PRO002 dialogue, technique learning, the
improvement retry, PRO003 narrative/region unlock, or tutorial UI/highlighting. Initial
stock safety is also not configured, so this is not a complete or soft-lock-proof tutorial.

ASSET03 now has read-only manifest auditing for duplicate IDs, malformed statuses, unsafe
or missing deliverable paths, and physical file listing; it never mutates status. A
separate EFX validator checks the 24 declared effect IDs against the canonical asset
manifest, animation timing/frame metadata, attachment anchors, reduced-motion fallback,
and existing expected PNG frame headers/dimensions/alpha. Its CLI and focused fixture tests
are implemented. Current EFX manifest metadata passes, but 324 expected frame files are
missing from this checkout; atlas generation, frame alignment/loop visual review, alpha
fringe checks, cooking before/after and mask validation, packaging, and performance reports
remain unimplemented. No asset is approved or release-ready based on these checks.

FX01 now has a renderer-independent `SpriteSequencePlayer`: it samples frame indices from
caller-supplied monotonic time for `play_once` and `loop`, holds the final once-frame,
supports cancellation and reduced-motion only when a reviewed static frame index is
provided, and owns no timers or game state. Five focused tests cover frame selection,
loops, reduced motion, cancellation, and invalid timing. This is a timing core only;
atlas/frame loading, reduced-motion frame authoring, actual rendering, DialogueRunner event
wiring, and performance measurements remain pending.

FX03 now has an engine-independent `EffectPolicy` for one primary effect per target,
strictly-higher-priority replacement, optional concurrent overlay effects, same-line
deduplication across localization refreshes, target/session cancellation, and reduced-motion
presentation updates. Decisions explicitly declare that effects do not block pointer input.
Six focused tests cover arbitration, isolation, idempotent presentation, cancellation, and
invalid requests. It does not own renderer handles or visual static-frame selection; the
engine-neutral EmotionEffectController applies its decisions using injected ports.

FX02 now has an engine-independent `AnchorResolver` that maps normalized local markers onto
caller-supplied, already-scaled sprite bounds. It follows movement/scale, mirrors screen x
while preserving character-local left/right meaning, resolves eye corners as two points,
and applies offsets in local space. Four focused tests cover these transforms and malformed
inputs. Asset marker authoring, viewport/render integration, other character poses, and
visual verification remain pending; no final anchor values or performance result is claimed.

DIA03 now has an engine-neutral `EmotionEffectController` composing FX01/FX02/FX03. It
loads assets through an AbortSignal port, checks active request identity after async load
before presentation, binds/stops renderer handles, cancels by target/session, re-resolves
anchors dynamically, switches active playback to/from authored reduced-motion frames, and
passes a `blocksPointer:false` contract to the surface. Eight interaction tests cover late
load cancellation, stronger-effect replacement, same-line dedupe/retry, dynamic anchors,
motion preference changes, pointer non-interference, and loader failure recovery. Actual
manifest-backed asset loading/static-frame selection, DialogueRunner integration, browser
rendering, and performance/reduced-motion visual validation remain pending.

The PLATE04 pointer gesture is now connected to the mass-based `PrototypeCookingSession`
through `PrototypePlatingDrag`. A renderer can supply screen pointer coordinates, the vessel
viewport and placement mask; previews remain transient, an in-mask release commits exactly
one placement edit to the session's Undo stack, and cancel/outside-mask/stale-revision
results do not overwrite recipe state. The viewport used at pointer-down is retained for
the full gesture. Focused interaction tests cover commit+Undo, cancel, outside release,
locked/empty/invalid slots and a concurrent recipe revision. This does not implement OS
pointer capture, rendered UI, final bowl masks or visual/performance validation. Verification:
`npm exec vitest run tests/unit/prototype-plating-drag.test.ts tests/unit/plating-pointer-drag.test.ts tests/unit/prototype-cooking-user-operation.test.ts`
(3 files, 9 tests), `npm run typecheck`, and `git diff --check` passed.

TRADE01 now includes `loadVendorOffers`, a pure adapter for already-loaded offer records.
It validates unique offer IDs, vendor/ingredient references, safe-integer nonnegative
prices, finite/unlimited stock, unlock flags, and localization reason keys, then returns a
detached map compatible with `GameState.catalog.offers`. A user-operation contract test
loads records, lists a vendor, quotes a purchase, and confirms the atomic receipt/wallet/
stock update. No vendor JSON or price/stock values are supplied because BAL01/TRADE01
production values and operating schedules remain unspecified; the complete purchase UI,
official data, and persistent cross-process concurrency remain open. Verification:
`npm exec vitest run tests/unit/vendor-catalog.test.ts tests/unit/procurement-service.test.ts tests/unit/basic-stock-restock.test.ts`
(3 files, 34 tests), `npm run typecheck`, and `git diff --check` passed.

Follow-up PLATE04/COOK01 contract hardening adds an explicit undoable `setToppingLocked`
operation, rejects non-boolean saved lock values, rejects fractional/out-of-range slot
indices for quantity/placement edits, and avoids revision/undo entries when quantity,
placement, or lock values are unchanged. Pointer operation coverage now exercises both
1280×720 and 1920×1080, then saves, restores, and undoes the committed drag. A tasting
regression also verifies that recipe Undo leaves the committed inventory and immutable
tasting history untouched. Verification: four focused suites, 26 tests, `npm run typecheck`,
and `git diff --check` passed.

PLATE03 now has a pure `autoArrangeRecipe` candidate selector and a session command. It
accepts vessel/data-version templates and a caller-supplied loss function, validates slot
coverage and placement-mask bounds, preserves every locked slot exactly, selects the
lowest finite loss, and uses a stable recipe/version/template hash for deterministic ties.
The selected arrangement is committed as one recipe edit and therefore participates in
Undo/Redo; empty/already-locked layouts are no-ops. Focused tests cover all 12 occupied
slots, lock preservation, best-candidate selection, stable ties independent of template
array order, invalid/outside candidates and session history. Actual vessel templates,
ingredient occupied masks/overlap permissions, objective weights, adaptive scaling and
visual acceptance are not yet authored, so this solver is integration-ready infrastructure
and PLATE03 remains incomplete. Verification: the auto-arrange, cooking user-operation
and cooking-session suites (3 suites, 22 tests), `npm run typecheck`, and `git diff --check`
passed.

The candidate data now has a versioned prototype loader and a checked-in
`auto-layouts.prototype.json` catalog with two explicit 12-slot templates for the single
placeholder ellipse bowl. Catalog validation resolves vessel IDs and verifies every
position is inside that vessel's declared placement mask; `npm run data:check` now runs
this validator and reports the draft template/vessel count. These ring layouts are draft
data only: no ingredient footprint/overlap metadata or collision loss has been introduced,
and the numbers are not approved visual placements. Seven focused auto-arrangement tests,
typecheck, data validation (26 JSON files, 54 module dependencies, two draft templates),
and `git diff --check` passed.

Plating asset-pipeline groundwork adds `deriveAlphaOccupancyMask`, a renderer-independent
conservative max-pooling conversion from caller-provided source alpha bytes to a normalized
binary grid, plus structural validation for persisted masks. This does not decode PNGs,
assign masks to ingredient records, or implement overlap/collision scoring; source artwork
and per-asset threshold/resolution decisions remain explicit integration work. Focused
mask and auto-arrangement tests (11 tests), typecheck, data validation, and `git diff --check`
passed.

The follow-up geometry evaluator consumes those occupied masks plus caller-declared
normalized sprite dimensions and candidate placements, then reports per-slot-pair overlap
cells and occupied cells outside the vessel ellipse at an explicit sampling resolution.
Its loss adapter requires caller-supplied nonnegative overlap/outside weights and explicit
slot-pair exemptions; it does not invent tag policy or tuning values. Layer/tag policy,
visibility/distribution/style scoring, real bowl masks and production footprint metadata
remain open. The geometry, alpha-mask and arrangement suites pass (15 tests); typecheck,
data validation (26 JSON files, 4 locale pairs, 54 module dependencies, two draft templates)
and `git diff --check` pass. Performance benchmarking and visual validation were not run.

ASSET03 now has a read-only `assets:mask` CLI path for non-interlaced 8-bit RGBA PNGs:
it validates PNG chunk CRCs and dimensions, decodes PNG scanline filters 0–4, extracts
alpha, and invokes the shared normalized occupancy conversion. PNG decoding is capped at
16 megapixels and emits JSON to stdout; it neither edits source art nor persists generated
masks/status changes. Unsupported PNG encodings are rejected. Focused PNG tests pass (2),
typecheck passes, and a CLI smoke run read local `top001.png` (1024×1024) into an 8×8 mask.
That local untracked art was only read and is not approved production data. Indexed-color/other
bit depths, interlacing, ICC handling, optimized derivatives, and license approval remain
out of scope.

`createArrangementGeometryScore` now adapts the measured mask geometry directly to the
deterministic candidate selector. A user-operation contract proves that, with explicit
test-only weights, the auto-arranger selects a separated two-topping candidate over an
overlapping one and reports the selected loss. Production masks, vessel geometry and score
weights are still not authored. The connected geometry/auto-arrangement suites pass
(12 tests); typecheck, data validation and `git diff --check` pass.

Normalized plating masks now support both the existing ellipse prototype and binary alpha
grids. Auto-arrangement template validation and geometry scoring accept either shape;
pointer release rejects transparent raster cells and suggests an occupied cell. A separate
alpha-aware hit test inverse-transforms pointer positions through sprite rotation/scale so
transparent sprite pixels do not count as hits. Footprints accept explicit normalized
anchorX/Y metadata, defaulting to center only when omitted; a source-pixel-to-normalized
adapter validates image dimensions instead of guessing them. No production anchors or real
bowl mask have been authored. Focused mask, drag, geometry and auto-arrangement suites pass
(30 tests), as does typecheck. Geometry samples
each rotated sprite's complete transformed bounds, including cells beyond the normalized
canvas, so off-canvas pixels count as vessel spill; a 16,777,216-sample guard bounds work.
`npm run data:check` passed (26 JSON files, 4 locale pairs, 54 dependencies and two draft
templates); visual validation remains pending.

An engine-neutral `buildPlatingRenderPlan` now emits the documented bowl/soup/noodle/
ingredient/garnish/front-rim/effect/gizmo order using asset IDs only. Toppings sort by
normalized y then slot ID; effects/garnishes retain catalog order, and gizmos appear only
when a nonempty slot is selected. `projectPlatingRenderPlan` adds placement transforms and
alpha-tight occupied bounds, while `pickPlatingIngredient` hit-tests reverse draw order and
falls through transparent sprite pixels. Locked toppings remain selectable but not
draggable; gizmos are bound to the selected slot as pointer targets. These supply a
renderer contract, not a renderer or asset loader. The combined render-plan/projection,
mask, geometry, auto-arrangement and drag suites pass (39 tests); typecheck and data
validation above also pass. Visual output and rendering performance remain unverified
pending ADR-001.

The follow-up domain hardening closes three data/flow gaps:
COOK04 now resolves all 14 high/low combinations across the seven prototype flavor axes
to JA/EN feedback keys; BAL01 compares story unlock seeds against the numeric catalog and
reports missing IDs, duplicate IDs, and visual-asset mismatches without inventing balance
entries; SYS01 reports save-slot enumeration failure and refuses to start a new game when
the storage check fails, protecting existing saves. Focused tasting/catalog/title tests
pass (15 tests), as do `npm run typecheck`, `npm run data:check` (26 JSON files, 4 locale
pairs, 54 dependencies, two draft templates), and `git diff --check`. A browser renderer is now
available in the separate #19 prototype; no performance measurement was performed.

The BAL01 seed/catalog comparison is now part of `npm run data:check` through
`tools/validate-balance-data.mjs`. Current known coverage is reported explicitly (6/13
ingredients and 3/12 techniques); the 16 missing narrative entries remain visible as
planned gaps instead of being fabricated or making the prototype validator unusable.
Duplicate IDs and conflicting image references remain hard validation failures. The
catalog contract suite (4 tests), `npm run data:check`, typecheck and `git diff --check`
pass. No runtime/performance measurement was applicable to this data-validation slice.

SYS01 browser settings UI now uses the existing engine-neutral `SettingsService` and
`WebStorageSettingsPort`, keeping locale, BGM/SE volume, reduced-motion, and input-help
preferences separate from the cooking progress SavePort. Settings can be opened from the
title or kitchen and returns to the originating screen without replacing the active cooking
session. JA/EN copy is localized. Validation: settings/save/cooking focused suites (3 files,
28 tests), `npm run typecheck`, `npm run data:check`, `npm run build`, and `git diff --check`
passed. Manual browser operation of the new settings screen and persistence across restart
remain unverified; volume values are persisted preferences only and are not connected to an
audio playback system. SYS01 acceptance and Issue #3 remain open.

The cooking screen's optional input-help setting now presents a state-derived, localized
prompt for the next useful player action: add a topping, taste after placement, or improve
after a confirmed tasting. It does not record or advance TUT01 completion; the formal
tutorial service remains separate, and story/map steps are not implemented in the browser
prototype. Verification: `npm run typecheck`, `npm run data:check` (26 JSON files, 4
locale pairs, 54 module dependencies, 2 draft layouts), `npm run build`, `git diff --check`,
and an HTTP 200 response from the running Vite root. Manual visual/browser interaction was
not verified in this turn because Windows Computer Use could not establish the browser URL.

The browser cooking screen's save-state icon now exposes a localized polite status and
tooltip for saved, failed, and not-yet-confirmed states, so assistive technology does not
have to infer persistence from a glyph. `npm run typecheck`, `npm run data:check` (26 JSON
files, 4 locale pairs, 54 dependencies, 2 draft layouts), and `git diff --check` pass.
The current in-app browser accessibility snapshot was verified on the title screen; the
kitchen save-state announcement was not manually exercised.

The title-page phase eyebrow is now localized through JA/EN dictionary keys instead of
leaving English copy on the Japanese screen. The in-app browser accessibility snapshot
confirmed `ブラウザー試遊版・フェーズ2` while the language control showed Japanese.
Verification: `npm run typecheck`, `npm run data:check` (26 JSON files, 4 locale pairs,
54 dependencies, 2 draft layouts), and `git diff --check` passed. English-mode rendering
and settings interaction were not manually checked.

The cooking canvas summary now exposes independent quantity controls for broth source
grams, broth volume in ml, and noodle grams. Each edit goes through the existing validated
`PrototypeCookingSession.setRecipe`, so evaluation, confirmed-consumption preview, undo/
redo, and SavePort all use the same recipe state. One bowl, one broth source, and one noodle
type are currently available in prototype data; no alternatives or economy values were
invented. A focused session test verifies independent edits, resulting inventory needs,
save/load, undo, and redo. Verification: `npm run typecheck`, focused session/inventory
suites (2 files, 19 tests), `npm run data:check` (26 JSON files, 4 locale pairs, 54 module
dependencies, 2 draft layouts), `npm run build`, and `git diff --check` passed. The changed
controls were not manually operated in the browser; non-prototype recipe component selection
remains future work.

Follow-up hardening added explicit engine-independent `setBrothSourceQuantity`,
`setBrothVolume`, and `setNoodleQuantity` operations. They validate positive finite values,
preserve no-op revisions, and route edits through the session's normal undo/save path;
`validateRecipe` now rejects invalid broth volumes. Focused prototype session/inventory/data
validation tests (3 files, 23 tests), `npm run typecheck`, `npm run build:domain`,
`npm run data:check`, `npm run build`, and `git diff --check` pass. The prototype evaluator
does not yet model water dilution from broth volume; no unapproved scoring formula was
invented. Manual browser input remains unverified.
