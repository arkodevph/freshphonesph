# Staff and customer messaging — December 1, 2026

Staff can open `/system/messages`, find a colleague and request access or message
within an authorized work relationship. Customer Service can switch between Team and Customers; customer requests
and replies continue through the existing support-case API. Customers use
`/portal/support` for their own requests and replies.

## Contract

- All active staff roles have a role-owned Messages page. The existing workspace
  shell, permissions and role isolation remain in place. Customers cannot use the
  staff directory, conversation or message endpoints.
- Direct conversations are visible only to their two participants, including when
  an unrelated reader is a System Admin. Private live-event hints use the same
  participant boundary; no message body is included in the hint.
- A canonical participant pair and scope identify one thread (direct or a specific task).
  `INSERT ... ON CONFLICT ... RETURNING` handles simultaneous starts in either
  direction. Self threads and customer recipients are rejected.
- A send is bound to its sender, client-generated retry identifier, conversation
  and body. The conversation lock serializes writes; the message, activity time
  and change event commit together. Repeating the same send returns its existing
  result. Reusing its identifier with different content returns a conflict.
- The live stream also accepts the existing REPORT_VIEW permission, allowing
  CEO/Owner to receive participant-scoped conversation hints. This grants no
  additional access to business records or unrelated conversations.
- Read cursors only advance to a valid message in the conversation. The browser
  marks the latest loaded message when its document is visible. This is an
  opened-conversation read state, not proof that a person read every message.
- History uses a sequence cursor and 50-message pages. Refreshes fetch missing
  pages until they overlap the retained messages, preserving an older-history
  cursor. A repeated cursor fails with a retryable error rather than looping.
  Responses from an obsolete selection are
  ignored. Drafts survive switching conversations and failed sends within the
  mounted workspace. Drafts are not persisted across page reloads.
- Customer messages retain the support module's case status, ownership,
  authorization and notifications. Resolved/closed cases disable replies. This
  increment adds no external messaging connector.
- Customer request failures remain visible inside the compose dialog and retain
  the draft. `/portal/support#new-request` opens that dialog; `#request-history`
  returns to the inbox. Support reply drafts are kept separately for each case.
- Directory results are capped at 50; conversation lists at 100. The directory
  supports name search. Larger staff-inbox pagination is a future extension.

## Baker reference brief

The user supplied `/tmp/codex-clipboard-QRQO8D.png` on December 1 and requested
WhatsApp's design while preserving Freshphones' colors. Baker inspected the actual
1920×1080 screenshot. Its app surface, excluding browser chrome, has a narrow
navigation rail, a chat list of approximately 31% of the remaining width, and a
larger conversation. WhatsApp version is unknown. Private screenshot content is
not application content and is not copied into the product.

The implementation uses Freshphones' existing navigation and a 32% desktop inbox,
with a flat full-height staff workspace, compact headers, pill search and inbox
switches, circular avatars/actions, two-line team rows, tighter message grouping,
small bubble radii and a bottom pill composer. Staff role labels remain in the
conversation header and colleague picker. Customer case status remains available.
Customer membership selection remains above its inbox; narrow screens show one
pane at a time. Calling, attachments, voice messages and groups are not exposed
because they are not implemented. The message canvas retains Freshphones' palette.

The earlier outer card, eyebrow and oversized empty-state slogan are superseded
by this reference. Quiet neutral selection and visible keyboard focus remain.
Role-wide form/button rules exclude the messaging workspace so they cannot turn
circular controls back into rounded rectangles or add nested input borders.
Customer bubbles use portal surface/accent tokens, including dark-mode action text.

Conversation panels retain the existing interruptible style spring. Native history
scrolling follows new messages only near the bottom. A ResizeObserver preserves
that follow position when the viewport/composer changes size; reading older
messages does not force a jump to the latest message. Short-screen inboxes scroll
as one region so pagination cannot squeeze their rows into an unusable strip.

Checks cover both themes at 1440/390/320, short 320×568, body-text contrast, visible
composers, inbox back/reopen and draft retention, keyboard compose dismissal,
rapid conversation reversal, reduced motion, sending/replying and retry behavior.
The retained reference brief is `.local/messaging-20261201/whatsapp-reference-brief.md`.
Physical devices, non-Chromium browsers, human screen-reader testing and user
acceptance remain unverified.

## Technical reference

OpenCLI inspected the substantive CSS Modules, global-CSS and production-ordering
sections of the official Next.js 16.2.9 source on December 1, matching the installed
version: [CSS guide](https://github.com/vercel/next.js/blob/3e37bb42d250b02897b07fd03130e38631cdfbbd/docs/01-app/01-getting-started/11-css.mdx).
The source supports scoped component styling and checking production CSS order;
the local browser checks establish whether these particular overrides work.
Captured content: `.local/messaging-20261201/reference-next-css.json`.

OpenCLI also inspected the repository's actual AccessGuard source at
[commit 51d891a](https://github.com/arkodevph/freshphonesph/blob/51d891a2b9ca5304dd21fe7292622ba1ca1da5dd/apps/api-ts/src/auth/access.ts).
The source authenticates the session, checks MFA/legal requirements and evaluates
`anyPermission` metadata through the existing permission helper. It supports adding
REPORT_VIEW to the stream's existing permission list; the local integration test
checks CEO stream entry and participant filtering separately. The substantive
captured body is `reference-auth-access-visible.json` in the evidence directory.

## Operation and evidence

Apply `20261201100000_staff_messaging` before starting the new API. It adds only
staff conversation/message tables, indexes and constraints. The migration has
been applied to the local preview database; production application remains
unverified. Rolling back the application need not drop these additive tables.
Dropping them would erase message history and is not a normal rollback step.

The focused integration test is registered in the standard API integration
command. It requires a dedicated local `TEST_DATABASE_URL` ending in `_test`.
Local evidence is retained under `.local/messaging-20261201/`: API authorization,
concurrency, retry, unread and paging checks; the support regression; web tests;
production build logs; browser harnesses and screenshots. The browser history
fixture reproduced 100 displayed messages instead of 112 after a live refresh
before the cursor fix. Final results and build identity are recorded alongside
these artifacts when verification completes.

## Final local verification

The optimized preview runs at `http://localhost:3000`, build `Ux-nTuGsO2TzVXh7zT2W6`, from
`.next-preview-b`. API health is available at `http://localhost:4101/api/health`.
The local services are `freshphones-messaging-final` and `freshphones-messaging-api`.

- Seven integration checks pass: six messaging checks (including CEO stream entry
  and participant filtering) plus the existing support-source regression.
- All 278 web tests pass. API type checking, full Next TypeScript, production build
  and page generation pass. The repository formatter reports zero changed-source
  formatting findings; its runtime-syntax equivalence assertions pass.
- All 41 optimized browser groups pass, covering staff/customer sends and live
  replies, CEO live replies, privacy, unread state, draft retention, lost-ack retry,
  both themes, contrast, exposed composers above mobile navigation, short-screen
  back/reopen, keyboard focus return, rapid reversal, reduced motion and every
  staff role design. Separate history checks retain all 112 messages across a
  live refresh and preserve older-message reading during viewport resize.
- No browser page/runtime errors were recorded. Network logs are not empty:
  the demo customer's unissued schedule returns409, and the deliberate lost-ack
  fixture returns503. Neither is presented as a clean-console result.
- The support page uses the layout's remaining height, including mobile navigation
  space. Reply success is confirmed by the live message bubble; the redundant
  per-message success toast is removed. Error recovery remains available.
- The client credential scan reports zero findings. Only this session's labeled
  synthetic preview messages and support requests were removed after capture;
  account, financial and unrelated business data were retained.

Evidence: `.local/messaging-20261201/verification.json`, `checks.json`,
`browser.log`, `history-browser.log`, `final-api-tests.log`, `final-web-tests.log`,
`source-hashes.txt` and desktop/mobile captures. Production migration, deployment,
physical-device testing and user acceptance remain unverified. Changes remain local.

## Compose correction after visual feedback

Current optimized build: `mwUW97goR8YOYRU_HNY3m`, `.next-preview-b`, service
`freshphones-messaging-dialog-preview`. Refresh `/system/messages` to load it.

The earlier checks opened and dismissed the picker but missed its geometry and
plain-Enter behavior. The user's screenshots exposed those gaps. The old preview
placed the native dialog at `(0,0)` with zero margins. A browser probe changing
only `margin:auto` centered it. Enter appended a newline and made zero POSTs;
both the textarea and its enclosing composer drew a focus outline.

The picker now explicitly centers itself, uses the existing modal spring and a
stable responsive frame, and scrolls only its body. The same native-dialog correction
applies to the customer request form. Filtering/loading cannot shrink the staff
picker. Close/dismiss retains focus return; reduced motion settles immediately.

Enter sends; Shift+Enter inserts a line break; composing IME text does not submit.
Typing focus returns after the send finishes if the user remains in that conversation
and has not focused another control. The composer/search use a single quiet focus
surface instead of layered blue outlines. A circular paper-plane action replaces
the up arrow. Private bubbles omit repeated You/Colleague labels.

Small appended message groups receive a 200 ms arrival animation; bulk/older-history
loads do not receive that animation, and reduced motion skips it. Sending one's own
message returns the history to the latest message; reading older history otherwise
retains its position.

Verification:278 web tests,28 dialog groups (COO, Finance, CEO and Customer; both themes;
1706/390/320 and reduced motion), the keyboard/focus/motion regression,112-message
history checks and all 41 real-API browser flow groups pass. The latter now send staff
and customer messages with Enter. No page/runtime errors were recorded; the known
demo schedule 409 and deliberate lost-ack 503 are recorded separately.

Evidence: `.local/messaging-dialog-20261201/verification.json`, `baseline.log`,
`margin-probe.log`, `interaction-before.log`, `interaction-after.log`,
`dialog-matrix.log`, `full-browser.log` and screenshots. Source: the installed
[Tailwind 4.3.3 margin reset](https://github.com/tailwindlabs/tailwindcss/blob/v4.3.3/packages/tailwindcss/preflight.css),
inspected through OpenCLI; raw capture `tailwind-reference-current.json`.
The user images are `/tmp/codex-clipboard-sNezGa.png`, `/tmp/codex-clipboard-U16KZ0.png`
and `/tmp/codex-clipboard-0mGifn.png`; their private content is not copied into UI.

## Selective messaging — December 2, 2026

This supersedes the original active-staff-to-any-staff initiation policy. Active staff access to the Messages page does not grant permission to contact every staff member.

- Direct supervisor/direct report pairs can message while their assignment is current, except CEO pairs. Sharing a role or department is insufficient.
- A task creator and its current assignee can open a separate thread for that task while TODO, IN_PROGRESS or SUBMITTED and not cancelled. Task reassignment, completion or cancellation disables further sends. The task thread never grants general direct-message access. Support cases have one assigned staff member; historical case authors do not become inferred staff relationships. Customer support remains on its existing case endpoints.
- All other contact requires one reason of 10–500 characters and recipient acceptance. CEO contact is an escalation request accepted by the CEO, or a deliberate CEO invitation that allows replies. Old threads alone grant no permission.
- Only the other participant can accept or decline a pending request. Neither side can send while it is pending. An administrator has no override to read or approve unrelated private conversations.
- Either participant can revoke or block. Blocking applies across the pair's direct and task threads, including new task threads. Only the blocker can unblock; unblocking leaves the blocked thread revoked. Existing participant history remains available, but each send rechecks current active staff status, assignment, scope, approved roles and grant state before idempotent replay or insertion.
- Accepted grants and CEO invitations bind to both current roles. A different role requires renewed permission; name/avatar edits preserve consent. Inactive or customer accounts cannot send. Restoring a previously approved role rechecks the same role-bound grant; an explicit block or revocation continues to take precedence. Authentication may separately invalidate a changed user's session.
- A sender can submit five requests in a rolling 24 hours, across recipients. Pending retries with unchanged roles and the same reason return the same thread without new audit/event entries; different content or a reverse pending request conflicts. Decline/revocation imposes a seven-day wait before another request. A block has no time-based bypass. If roles change while a request is pending, the original sender can renew it against current accounts; that renewal consumes a new request from the daily budget.
- Canonical-pair PostgreSQL advisory locks serialize starts, requests, decisions and sends across scopes. Starts, requests and access decisions acquire business advisory lock `740015` before participant locks, coordinating audited transitions with account changes and retention. User row share locks protect account snapshots; scoped task checks take a task share lock. Permission transitions, state, audit and private invalidation event commit together. Public responses omit supervisor IDs, versions, credentials and unrelated task details.
- Employee erasure is blocked when the employee authored staff messages or a nonempty messaging request reason, pending a separately approved disposition. Merely receiving a message does not trigger this blocker.

API additions: `POST /messaging/requests` with `{recipientId, reason}`; `POST /messaging/conversations/:id/access` with `{action}` (accept/decline/block/revoke/unblock). Conversation starts optionally accept `taskId`; recipient search returns `canStart` and the caller/recipient's eligible task choices. Conversation summaries return access state and send eligibility for the composer.

Migrations `20261202090000_selective_messaging` and `20261202100000_messaging_role_snapshots` retain all old messages and mark original threads LEGACY; eligible supervisor relationships are checked dynamically, and legacy CEO/unrelated pairs cannot send. They add scope/state/role snapshots and replace the pair-only unique index with pair+scope. API and web need a coordinated rollout: stop old API writers, apply migration, deploy the new API/contracts/web, verify the permission matrix, then reopen. The old pair-only INSERT is incompatible with the new unique index; do not run mixed API versions. Prefer a forward fix after real use; restoring a pre-migration backup would discard later writes. No production rollout was performed.

Local evidence and source references: `.local/selective-messaging-20261202/`. The preview database was backed up before migration (`preview-before.dump`); test migrations ran on a separate local database ending `_test`. Only synthetic QA records may be cleaned. Original user messages are retained. Exact original screenshot fidelity is unverified because its temporary source is unavailable; the established Freshphones messaging shell is retained.

### Resumed verification — December 2

The earlier resumed optimized preview used `http://localhost:3000/system/messages`, build
`Yc4vlxfBBp1VgXrd4TxHc` in `.next-preview-b`, service
`freshphones-selective-messaging-preview.service`. API health at port 4101 reports
a connected database.

The interrupted browser check expected the direct-message status label on a task
thread. Task threads retain their task title and show the locked-composer message
“Messaging access is required or has expired.” The corrected harness verifies that
message, the missing composer, API `canSend: false` and HTTP 403 on a forged send
after task completion. No application code changed during this continuation.

All eight recorded browser groups pass on this build with zero page/runtime errors,
including approval, Enter sends, revocation, pair blocking, request-error recovery,
closed-task enforcement and CEO invitations. Request dialogs were inspected at
390px light and short 320px dark; actions stay in bounds. The desktop approved
thread retains the established inbox/conversation shell. Exact original-reference
fidelity remains unverified because the supplied temporary image is unavailable.

The rerun against current source passes all 12 messaging/support integration tests
and API TypeScript checking.
The retained earlier web run passes all 278 tests; the optimized build log records
successful page generation. Scoped formatting reports zero findings and
`git diff --check` passes. This continuation changed the ignored browser harness
and this handoff only. Test accounts and their synthetic conversations were cleaned;
original user messages were retained.

Current evidence: `.local/selective-messaging-20261202/browser-verification.json`,
`browser-qa.log`, `resumed-api-tests.log`, `resumed-api-typecheck.log`,
`resumed-format-check.log` and desktop/mobile screenshots. No commit, push or
production rollout was performed. Physical devices, non-Chromium browsers and
user acceptance remain unverified.

### Landing verification — December 2

Fresh checks pass: 147 API unit tests, 282 web tests, API TypeScript checking,
API compilation and the optimized web build. All 46 integration files pass in
isolated freshly migrated local PostgreSQL databases, totaling 511 tests after
the affected-suite reruns. The original shared-database run exposed fixture
interference; isolation avoids relying on prior files' leftover records. The
numbering test now overrides the actual COO write budget. Obsolete Owner/CEO
stream-denial assertions were removed; messaging tests verify CEO stream access
and participant-only private events. The retained-inactive-Agent assignment
regression exposed a real bypass; removing the unchanged-ID exemption makes
Agent validation match managers and handlers. Its 13-test role-access rerun passes,
including rejection without mutation and clearing the invalid assignment.

The optimized preview uses build `4FmK3Eino1X-FMv3Vd0a_`. Browser history checks pass
for an initial one-message thread growing to 161 messages and a 112-message thread
growing to 272. Both retain every message in order, preserve older-page access
and record no page errors. Request failure/retry checks pass at desktop, 390px
and short 320px sizes. All four desktop/mobile delayed-reply success/failure
cases pass after switching away and returning to the original case.

Support request/history links pass at 1440px, 390px and short 320px sizes: direct
hash entry, same-route links with an open conversation, native hash changes and
the membership page's actual Next link. Same-route anchors are handled before
router navigation because hash-only Next navigation need not rerender or focus
a hidden mobile rail. Modified clicks, downloads and alternate targets retain
their normal browser behavior. Dialog dismissal does not reopen the consumed link.

Evidence is under `.local/ship-20261202/`: `validation.json`, `isolated-api/`,
`api-unit-final.log`, `web-tests-final2.log`, `api-typecheck-final.log`,
`api-build-final.log`, `web-build-final2.log`, `history-browser-final2.log`,
`customer503-browser-final2.log`, `reply-browser-final2.log`,
`support-hash-browser-final.log` and the settled dialog captures. The retained
upstream assignment source was inspected with OpenCLI at commit
`51d891a2b9ca5304dd21fe7292622ba1ca1da5dd` in `upstream-records.txt`.
Production migration and rollout, physical devices, other browsers and user
acceptance remain unverified.

## Leadership messaging and groups — December 3, 2026

CEO and COO can deliberately initiate direct conversations with any active staff member. The invitation enables staff replies. Pair-wide blocks, explicit revocation/decline, current account eligibility and role snapshots still apply. Reopening the same current invitation does not create another access event. Other staff keep the existing supervisor/task scope and recipient-acceptance flow.

The request form now explains its 10–500-character reason requirement and shows an associated validation error on submission, instead of silently disabling Send request for short input. Valid reasons are trimmed before submission; server failures retain entered text and allow retry. This behavior is present in every role's message form.

Messages → Groups lets SYSTEM_ADMIN and CEO create named groups with up to 100 selected staff members; the creator is included automatically. Those roles can publish to groups they belong to. Other members read updates. Important messages have an explicit label, and an update can contain a titled task/share link. Links accept HTTP(S) or `/system/` routes; opening a link preserves the destination's own access controls. Sending a task link does not assign a task or grant record access. Groups are private to their members, including for unrelated administrators. Creation, history, publishing, unread markers and live events enforce current staff status and membership in the API. Client send IDs make retries idempotent.

New endpoints: GET/POST `/messaging/groups`, GET/POST `/messaging/groups/:id/messages`, POST `/messaging/groups/:id/read`. Migration `20261203060000_staff_groups` adds separate group, membership and group-message tables without rewriting direct conversations. Apply it before deploying the new API/web. Retention blocks erasure of staff who created groups or authored group updates pending an approved disposition. Membership editing, member replies and file uploads are outside this version; share existing task/web links instead.

Verification and local-preview evidence: `.local/messaging-followup-20261203/`. All 14 PostgreSQL messaging integration scenarios and all 10 retention scenarios pass, including the new invitation/group boundaries, group retention blocker and negative authorization cases. API/web types pass. The full web suite passes 287/288 checks; the remaining role-design isolation failure is an existing COO `CollectionTrend` shared import outside this change. Browser checks cover request validation/retry, group creation, important task links, a lost acknowledgement retry, live member updates, draft preservation when switching inboxes, member views at 390/320px, Escape/focus return and reduced motion. Reconnect checks retain all 161 and 272 ordered group updates and the older-history cursor. Local preview database backed up before migration; no production rollout.

### Blocked-contact recovery and action colors — December 3

The staff directory now marks pair-wide blocked contacts before opening the request form. It returns only the viewer's relevant blocked conversation ID and whether the viewer owns the block. Selecting that contact explains “You blocked this conversation” or that only the colleague can unblock, then opens the existing conversation. The existing participant-only Unblock action remains available exclusively to the blocker. This correction does not silently remove saved blocks, grant leadership a block override or change unblocking/revocation policy.

Request, Accept, Unblock and group Create/Publish actions now use each workspace's action/on-action tokens; secondary actions use raised surfaces and subdued borders. Errors use the danger color and Important group updates use the workspace accent. Dark surfaces, existing native dialog/spring behavior and role-local design isolation remain intact. The supplied screenshot `/tmp/codex-clipboard-1fLzuC.png` showed the old white currentColor outlines; live inspection confirmed transparent primary buttons with white text/borders. API/audit evidence explains the actual demo COO–Agent block was saved December2, not caused by minimum reason validation. Evidence: `.local/message-access-color-20261203/`.
