# Build Status

## CEO operational access — 2026-12-07

The CEO now receives COO feature access while retaining the CEO dashboard and Cloud. Confidential HR still requires an explicit grant; Finance verification and technical administration remain separate. This supersedes older report-only CEO entries. See [implementation and rollout](176-ceo-coo-feature-access.md).

## Messaging requests, leadership and groups — 2026-12-03

Contact requests now explain the 10-character minimum and validate on submission. CEO/COO can initiate staff DMs; admins/CEO can create private staff groups and publish important updates with task/share links. Group membership, publishing, history, unread state and private live events are enforced in the API. Additive migration applied to the backed-up local preview. [Behavior and verification](175-staff-customer-messaging.md#leadership-messaging-and-groups--december-3-2026). Blocked contacts now explain ownership and open the existing Unblock control instead of presenting an invalid request form; request/group primary actions use workspace colors. Saved blocks remain enforced. Local changes; no production rollout.

## December 2 selective staff messaging

Staff messaging now requires a current supervisor relationship, a scoped active task, recipient acceptance, or a deliberate CEO invitation. Existing threads do not authorize unsolicited CEO contact. Requests, approvals, decline, revocation, pair-wide blocks, role-bound approval and request limits are enforced in the API. Customer support retains its existing case flow.

Landing verification passes 147 API unit tests, 282 web tests and 511 API integration tests across all 46 integration files, with each file run against an isolated freshly migrated PostgreSQL database. Two failing files were corrected and rerun: obsolete CEO stream-denial assertions and the retained-inactive-Agent assignment bypass. Batch-numbering tests now use the correct COO write budget. API typecheck/build, the optimized web build and the client-credential check pass.

Access transitions coordinate with account/retention writes; employee erasure blocks authored messages and request reasons pending separate disposition. Browser checks on build `4FmK3Eino1X-FMv3Vd0a_` retain all 161 and 272 messages after burst refreshes, preserve request/reply drafts and recover errors. Support request/history links pass at 1440px, 390px and short 320px widths, including links from an open conversation and the membership page. Current evidence: `.local/ship-20261202/validation.json` and adjacent logs/captures. Local migration and coordinated rollout details: [messaging guide](175-staff-customer-messaging.md#selective-messaging--december-2-2026). Prepared for protected-branch review; no production rollout.

## October 30 editable website enrollment form

Checklist #11 now includes landing-page intake and a COO/Records question builder: save/preview/publish, immutable revisions, assigned Agent review and existing assigned Manager approval. Website submissions do not enroll or reserve capacity. The local starter form is published to the existing Demo Agent; original applications retain answered wording. Current staff scopes, Finance-only verification, CEO reports and the My documents summary are preserved. [Guide and links](81-editable-public-enrollment-form.md).

594 distinct automated checks pass (107unit/validation,156web,331PG/API), plus contracts/API/web/landing builds/types and scoped formatting. Ten live browser groups pass with zero page errors. Both rehearsal and actual main migration preserve69tables/4,274rows; final original-business comparison preserves1,019rows in21tables. All four local services are healthy. Local/uncommitted; acceptance/deployment remain separate.

## October 30 printable application summary

Checklist #11's approved printable summary is implemented in the main local demo. Customers open **My documents → View application summary**, then download a PDF or print the selected membership's recorded details and original issued plan. Customer ownership is enforced server-side; raw applications/review notes, other members and payment activity remain private. Google Forms and signed agreements remain separate. No migration, new dependency or financial write is required.

43 PostgreSQL/API and 150 web checks, contracts/API/protected web builds, types and scoped formatting pass. Nine read-only live browser groups pass with zero page errors; independent Unicode PDF text/bounds review is clean. Main API/worker/web are healthy. Local/uncommitted; user/client acceptance and deployment remain separate. [Guide](79-printable-application-summary.md).

**#11 placement correction:** Post-move verification: seven focused web checks, optimized web build/types, scoped formatting and three read-only live browser groups pass with zero page errors. My documents placement, removal from My membership, selected-batch changes, 1440/390/320px light/dark layout, captured PDF download and Back to documents were verified.

## October 30 member withdrawals, replacement and refunds

**#3 and the linked replacement-admission path in #4 are implemented and verified
in the main demo.** Member explanation → assigned Agent review → COO decision;
refund resolution remains separate and discretionary. Dues continue until actual
replacement admission by the assigned Manager. The COO records CEO consultation
and selects unpaid continuation or an explicit new plan. Finance records actual
external refunds separately from incoming installment receipts. Historical
payments remain intact, and replacement preserves current occupancy (a full
eight-member batch stays at eight). [Workflow, roles and verification](77-member-withdrawals-main-demo.md).

**Combined validation: 531 checks pass** (88 API unit/reader, 143 web, 300
PostgreSQL/API scenarios in 26 isolated suites), builds/types, scoped formatting,
nine withdrawal browser groups, seven live main-API checks and five independent
PostgreSQL review groups. The migration preserves all existing values across 65
business tables; final comparison preserves 875 original rows/columns in 17
financial/member/evidence tables. The customer **My membership** batch-count
follow-up also passes seven main-browser groups. [Count/privacy guide](78-customer-batch-participation.md).
Local/uncommitted; user/client acceptance and deployment remain pending.

## October 30 update — batch capacity and internal positions

Checklist #5 is implemented and verified in the main demo. Eight real memberships determine capacity; four staff-only positions are display-only. The eighth approved membership auto-activates atomically, with authorized manual activation before full. Customer records and existing financial history remain private and preserved. 375 distinct automated checks, eight browser groups, types/builds and scoped formatting pass; original-row fingerprints match across 11 tables. Local/uncommitted, user acceptance pending. [Guide](75-batch-capacity-internal-positions.md).

## Calendar schedules and Agent numbering in main — October 30, 2026

Checklist #6 and #15 are integrated into the current port-3000 demo with normal
seeded accounts, current `BATCH_CREATE`/assignment permissions, Manager-approved
enrollment, multiple memberships, earnings, notifications and the preserved GCash
workspace. All **486 checks** pass (86 API unit/reader, 130 web, 270 PostgreSQL),
plus builds/types, scoped formatting and seven browser groups with zero page
errors. Both the migration rehearsal and live migration preserved all original
values in 64 tables; final backup comparison verifies original rows/columns in 17
operational/evidence tables. Fixed saved month-end validation when calendar fields
are omitted during an edit. Main API/worker/web are running. Local/uncommitted;
user/client acceptance, remote publication and deployment remain separate.
[Current guide](74-calendar-numbering-main-demo.md) ·
[Updated afternoon handoff](68-2026-10-28-afternoon-handoff.md).

## GCash review workspace — October 29, 2026

All four previously deferred enhancements are implemented locally and available in the main demo: a clearer queue, same-revision original PDF comparison with temporary browser unlock, audited transaction corrections with reopened review, and reversible whole-period archive/restore. Existing Records review access governs changes; originals, prior decisions and Finance-only payment verification are preserved. All 452 automated checks (79 API unit, 123 web, 250 PostgreSQL), API/web builds/types, scoped formatting and ten browser groups pass with zero page errors. The migration preserved all original values across 63 tables; final comparison of 14 operational/evidence tables confirms existing rows are unchanged. Local/uncommitted on `feature/gcash-review-workspace`; user/client acceptance and deployment remain separate. [Workspace guide and evidence](73-gcash-review-workspace.md) · [expanded afternoon handoff](68-2026-10-28-afternoon-handoff.md).

## GCash PDF reading and upload passwords

The main GCash upload reads PDF text or scanned pages (Tesseract), accepts an
optional transient password, and stores a per-revision transaction table for
Records to check. Financial verification is unchanged. Existing uploads remain
valid without extraction. Verification: 168 automated checks, API/web builds/types,
11 browser groups and unchanged original financial/assignment data. Main services
are running. [Current guide](72-gcash-pdf-reading.md).

## Evening update — multiple batch memberships (2026-10-28)

Checklist #10 is implemented and verified in the main local demo. One member/customer login can switch among independently scheduled batch memberships; existing Agent submission and assigned Manager approval remain. Original identities, account links, schedules and verified credit are preserved. Types/builds, 22 focused database scenarios, web/API/Redis checks and main browser/PDF verification pass. The broader regression exposed one retention-age issue, now fixed with all nine retention cases rerun successfully. Local/uncommitted; user acceptance pending. [Implementation and test guide](70-multiple-batch-memberships.md).

## Evening update — GCash available in the main demo (2026-10-28)

Full-history GCash PDF upload, clarification/correction and Records review now run at
`http://localhost:3000/system/gcash-history`. Main login's **Preview a workspace**
uses the existing **Batch handler** and **Records & monitoring officer** accounts;
separate isolated credentials are no longer needed. Finance/COO read evidence only;
Owner / CEO stays report-only. Finance alone verifies money.

228 automated checks pass (44 PostgreSQL integration, 68 API unit, 116 web), API
types/build and optimized web build/types pass, and seeded-login/full-workflow
browser checks passed. Original data was preserved. Main integration is local and
uncommitted; user acceptance remains pending. [Current guide](69-gcash-history-main-demo.md).

Owner and CEO now use one report-only business role, **Owner / CEO**. Legacy OWNER
normalizes to CEO; technical maintenance uses SYSTEM_ADMIN. See [the role merge](67-owner-ceo-role.md).
Validated with 375 automated scenarios, types/builds, preserved-data migration and
desktop/mobile browser checks. Existing identities remain separate and unchanged.

## Role access alignment — 2026-10-28

The approved business roles, COO role administration, current assignment scope and
Agent enrollment with assigned Batch Manager approval/COO oversight are implemented
and verified locally. CEO remains report-only; Finance alone verifies money.
HR delegation, legacy Analytics reassignment and catalog ownership remain undecided.
Actual teams/batches must be assigned by COO; no real roster was guessed.

Validation: 370 automated tests pass (181 PostgreSQL integration, 68 API unit,
108 web, 13 Redis); one optional Redis interruption test skipped. Typechecks,
API/web builds, formatting, migration preservation and all local role previews passed.
Browser-tested Agent submission → Manager approval → Agent status, CSR lookup and mobile.
The integrated preview is running at http://localhost:3000/login. Changes remain local
and uncommitted in the shared checkout. See [the role matrix, evidence and workflow
limits](66-role-access-alignment.md).

## Scheduled installment earnings — 2026-10-28

Item 2 of the October 26 workflow notes is implemented locally: scheduled
installment amounts per batch and member, with monthly, bi-monthly (15th and
month-end) and every-two-month periods. Includes batch filtering, member drill-down, complete
scope totals, pagination and CSV/XLSX downloads. Existing schedules and financial
records are unchanged. The API requires `REPORT_VIEW` for reads and exports.

Validation passed: 106 web tests and 20 API integration tests (six focused
earnings, ten existing reports, four CEO access), API/web typechecks, optimized
web preview build and ten browser check groups covering real data reconciliation,
period selection, drill-down, pagination, exports, zero periods, retry, both
themes and 390/320px layouts. Browser page errors: zero. SQL plans were captured
on the small local dataset; production-scale acceptance remains open.

Concurrent role/access edits required isolating the reporting source and Prisma
client for validation. The dedicated review preview runs at
`http://localhost:3002` with API port 4102, preserving the other session's preview.
Source changes remain in the main checkout; manual acceptance by Jaycee is
pending. See [Scheduled installment earnings](65-scheduled-installment-earnings.md).

## CEO client-portal design — 2026-10-26

CEO now follows the existing customer portal's full-width brand header, gray
navigation, illustrated blue/blush banner, summary panel, typography and card
styles. Small screens have Dashboard/Reports bottom navigation. Existing charts
and report reading remain; other staff/customer layouts and backend access are
unchanged. All 98 web tests, web typecheck/build, format/diff checks and six layout
browser groups plus fourteen chart browser regression groups passed. The local preview is rebuilt. Details:
[CEO client-portal design](64-ceo-client-portal-design.md). Deployment remains deferred.

## CEO report visualizations — 2026-10-26

The report-only CEO overview now includes interactive 3/6/12-month collections,
payment-status counts and full-scope outstanding batch rankings. All five live
and saved report families include comparisons from their own data. Net credit,
pending claims, signed corrections, current balances and captured figures have
explicit labels. No write permissions, migrations or dependencies were added.

Local checks: 179 automated tests (67 API unit, 98 web, 10 report integration,
4 CEO authorization), workspace typechecks, API/web builds, formatting/whitespace,
two query plans and fourteen browser check groups. Browser coverage includes
keyboard, themes, mobile, request races, errors/retry, zero data, historical
figures, filters/CSV and retained Finance authoring. Details and evidence limits:
[CEO report visualizations](63-ceo-report-visualizations.md). Deployment remains deferred.

## CEO report-only portal — 2026-10-26

The client-authorized CEO slice adds a distinct `CEO` role, maps existing business
Owner accounts with an audited migration, and limits the portal to executive
overview and report reading. `REPORT_WRITE` separates saving/analysis from report
viewing. API guards also deny unannotated operational routes; personal account
security/notices remain available. Finance verification stays exclusive to Finance.
Other client workflow changes and external deployment remain deferred.

Local verification: 64 API unit, 92 web, 77 core integration, 4 CEO integration,
8 report integration, 1 report-analysis and 9 authentication/MFA tests passed
(255 total), plus workspace typechecks, API/web builds, formatting and whitespace
checks. Migration rehearsal preserved identity/credentials and payment history.
Real browser checks covered all five existing report families, exports, all thirteen
blocked operational routes, light/dark/mobile, retained Finance authoring and the
customer portal. Local preview uses the migrated `_preview` database. Details:
[CEO access](62-ceo-report-only-access.md). This is local implementation evidence,
not production deployment or named client UAT.

> **2026-10-08 architecture update (documentation only):** Neon PostgreSQL and Better Auth
> replace the planned Supabase database/Auth stack. On 2026-10-09 the user reaffirmed Redis
> for live events and background workers; Redis Streams/BullMQ and Better Auth/MFA are
> implemented locally, together with shared abuse rate limiting. Production provisioning, proxy/quota acceptance and private
> object storage selection remain open. See [the decision record](20-v6-architecture-decision.md)
> and [Redis runbook](53-redis-events-workers.md).

Implementation status for the NestJS/Prisma API and Next.js interface. Earlier entries record
historical delivery evidence; use the current acceptance and handoff sections for release decisions.
The former backend has been removed, and its historical test count is not a current check.

NestJS is the sole backend. Prisma owns database schema and migrations. Delivery gates are in
[17-full-scope-workflow.md](17-full-scope-workflow.md); row-level coverage is in
[18-scope-traceability-matrix.md](18-scope-traceability-matrix.md).

## Current implementation review — 2026-10-12

The earlier 14-item gap list now has **13 Built non-AI items** and **one AI item
Deferred - funding**. The application features for catalog/availability, sample payments,
FAQ search, public support, HR approvals, Support source, submitted report analysis,
legal notices/version tracking, retention/deletion, Better Auth/MFA, Redis events,
Redis workers and broader abuse limits are implemented. The authentication item follows
the approved Better Auth/Neon replacement of the earlier Supabase plan.

Business configuration, publication/activation, production provisioning and named UAT
are tracked as acceptance work. See the [item-by-item implementation checklist](18-scope-traceability-matrix.md#earlier-14-item-gap-list--implementation-review-2026-10-12).

Verification of the current local `feature/reports-page` checkout, including existing
uncommitted changes:

| Check                                                                 | Passed                         |
| --------------------------------------------------------------------- | ------------------------------ |
| API unit tests                                                        | 63                             |
| Web tests with `NEXT_PUBLIC_API_BACKEND=typescript`                   | 71                             |
| PostgreSQL business/auth/retention integration tests                  | 152                            |
| Redis events/workers, including an actual isolated Redis interruption | 14                             |
| Abuse limits, including isolated Redis stall/outage recovery          | 23                             |
| Synthetic private S3 version/local-copy erasure                       | 1                              |
| **Total**                                                             | **324 — no failures or skips** |

Workspace typechecks and the API build passed. All **34 active migrations** applied
to fresh audit databases; the local preview also has 34 applied migrations. Tests used
disposable databases, a separate test Redis container and a synthetic local MinIO bucket.
The disposable resources were removed after verification. Production services, policies
and acceptance records were not changed by this review.

## TypeScript foundation

### Redis live events and background workers — 2026-10-09

Scopes #11–12 now use Redis Streams for committed event distribution and a separate BullMQ
worker process for notification delivery, reminders and already authorized file cleanup.
One stream reader per API replica replaces per-browser event polling when Redis is enabled;
current Better Auth sessions and business permissions still govern each hint. Durable database
outboxes, bounded attempts, fenced leases, frozen email payloads, provider idempotency,
reconciliation and reconnect snapshots protect restart/outage recovery. Local Redis has AOF
persistence, authentication, no eviction and loopback exposure. Production provisioning,
capacity/UAT and deployment quota acceptance remain open. See [53-redis-events-workers.md](53-redis-events-workers.md).

### Broader abuse rate limiting — 2026-10-09

Scope #13 now covers ingress, public forms and both agent lookup aliases, authenticated
reads/writes, uploads/OCR, reports/exports, test email and live connections. Atomic shared
Redis counters fall back to bounded PostgreSQL protection; no shared backend yields a
safe 503. HMAC keys, expiration, trusted proxy allowlists, positive Retry-After responses
and browser backoff are implemented locally. Production gateway verification and
load/quota acceptance remain open. See [54-abuse-rate-limits.md](54-abuse-rate-limits.md).
Local evidence: 23 focused abuse checks, 152 business regressions, 14 Redis regressions,
63 API unit checks and 63 web checks passed. Typechecks, API build, schema drift, browser
wait-message behavior and all four seeded demo sessions passed. Details and the final
download annotation verification boundary are recorded in the runbook.

### Authentication and MFA — 2026-10-09

Scope #10 now uses the approved Better Auth/Prisma direction. Migration preserves
account IDs, roles, client links and existing password hashes while ending legacy
sessions/reset links. The `/security` screen, authenticator codes, recovery codes,
required production staff enrollment, database session revocation, password recovery,
audited writes and retention cleanup are implemented locally. Demo roles remain
available; enabled MFA cannot be bypassed by demo sign-in. Production services,
gateway, lost-both-factor workflow and named UAT remain open. See
[52-authentication-mfa.md](52-authentication-mfa.md).

### Retention and deletion — 2026-10-09

Scope item #9 now has an Owner-only `/system/retention` workspace and guarded NestJS
workflow: inactive versioned policy drafts/approval, paged expiry previews, legal holds,
content-fingerprinted deletion requests, reasoned decisions, typed execution, audit/copy
cleanup and durable private file removal with retry/lease recovery. Customer monetary
amounts and schedules remain intact; immutable Finance/HR evidence blocks profile
erasure where its disposition is unresolved. Backup/provider follow up confirmation
and private deletion-ledger export accompany application erasure. No policies or
periods are seeded and no deletion is automatically scheduled. Business approval,
named UAT and restore/provider rehearsal remain open; see
[51-retention-deletion.md](51-retention-deletion.md).

### Foundation modules

The parallel `apps/api-ts` service now provides the first migration slice:

- NestJS API startup, configuration validation, PostgreSQL health check, and Prisma migrations.
- Better Auth database sessions in secure HTTP-only cookies, password reset, MFA/recovery codes,
  account deactivation, and shared database-backed login throttling.
- Server-enforced role permissions for accounts, batches, clients, and audit reads.
- Batch and client CRUD with strict shared Zod contracts, optimistic concurrency, transactionally
  written audit entries, and customer record isolation.
- Role-filtered server-sent events distributed through Redis Streams from a committed
  PostgreSQL outbox, with reconnect snapshots and shared readers across API replicas.
- External payment claims, Finance-only decisions, verified-only derived balances, duplicate
  reference warnings, immutable reviewed records, operational statements/confirmations, and
  customer-isolated verified history.
- Assistive receipt OCR for GCash, Maya, bank-transfer and cash templates. Images are processed
  transiently, extracted fields remain editable, and OCR never records or verifies money.
- Optional receipt proofs use randomized private keys outside the web tree. Upload and read are
  permission-scoped, customer access requires a verified own payment, and attachment is audited.
- Permission-gated reporting provides date/batch-filtered verified and pending dashboard totals
  plus a privacy-trimmed payment CSV that omits customer identity and payment references.

The records increment now adds decimal batch terms, atomic enrollment/schedule generation,
locked issued terms, idempotent legacy schedule issuance, and search/pagination. An opt-in
TypeScript API mode connects the existing login, Records, Clients, Owner user management,
dashboard and customer membership/schedule screens, with cookie refresh and live invalidation.

Earlier foundation verification: 13 API unit tests, 16 PostgreSQL integration tests and 4 web client tests.
Next.js/NestJS typechecks and the production workspace build pass. Browser checks cover
the Owner account directory and creation dialog in light/dark/mobile layouts, plus enrollment,
schedule totals, live draft preservation, customer membership and mobile width.
The payments increment adds stale-response-safe client/receipt search, explicit unknown-date
review, and server-side payment search/date/status pagination plus privacy-trimmed filtered CSV.
The integration suite exercises both client search and payment pagination with 1,000 rows.
Owner user management adds server-side name/email search, role/status filters, bounded pagination,
audited role and activation changes, session revocation, and self-lockout protection.
See [19-records-typescript-preview.md](19-records-typescript-preview.md) for setup, evidence,
the fixed-day cadence policy, and remaining Gate 2 work. NestJS is the sole backend.

The 2026-09-25 TypeScript customer increment adds a responsive portal with release status,
customer document submission and Records review, support case tracking, and in-app notifications.
It uses audited database writes and private local files; customer-to-Records and cross-customer
authorization flows pass PostgreSQL integration tests. The document policy is in
[22-customer-portal-policy.md](22-customer-portal-policy.md). Customer email delivery,
Owner-managed templates, reminders and a private S3-compatible storage adapter are now
implemented and locally tested. Client-owned production services, privacy/retention decisions,
and named UAT remain open; see [23-customer-launch-uat.md](23-customer-launch-uat.md).

## Module status

The 2026-10-06 TypeScript records increment adds permission-gated client/batch editors and
record-specific change history. Editors retain captured versions and unsaved drafts, expose
issued-schedule locks, and require explicit discard before replacing a draft. History projects
approved fields from audited writes and supports bounded pagination. See [25-record-edit-history.md](25-record-edit-history.md).

The subsequent assignment increment adds versioned handler/agent batch assignment, assignment
filters, a minimal TypeScript agent directory and masked public verification. Handlers have
read-only access to assigned records only, including schedule reads, counts and SSE; reassignment
revokes access and refreshes the old handler without revealing removed record IDs. History shows
previous/new assignment names. The additive migration leaves existing batches unassigned. Local
verification passed 24 API unit tests, 29 PostgreSQL integration tests, 14 web tests, typechecks,
production builds and browser checks with synthetic responses. Combined unit/status/date filters
are now covered in [34-records-client-filters.md](34-records-client-filters.md). Legacy data import, production setup and named UAT remain open; see [26-batch-assignments.md](26-batch-assignments.md).

The Finance notification bell now shows current pending payments for Owner/Finance accounts,
with individual unread state, pagination, unread filtering and mark-all-as-read. Corrections
and proofs make alerts unread again; reviewed payments leave the queue. Read receipts do not
change money records, balances or customer notifications. Cross-instance invalidations are
private to each reviewer; payment links support same-page navigation and live payment refresh
preserves review drafts. See [27-finance-pending-alerts.md](27-finance-pending-alerts.md).
Finance alert verification passed 25 API unit tests, 33 PostgreSQL integration tests and
14 web tests (72 total), workspace typechecks and production builds, with no Prisma schema
drift. The additive read-state migration is applied locally; production and named UAT remain open.

The staff bell now also includes assignee-only task assignments and deadline reminders.
Assigned, due within 24 hours and overdue are one current reminder per active task; each
stage has independent read state and submission/completion removes the reminder. Tasks and
Finance filters share the total badge and selected-type mark-all. Exact task links open
authorized details even outside list filters/pages, and live changes preserve captured
report/review drafts. See [28-staff-task-alerts.md](28-staff-task-alerts.md).
Task alert verification passed 27 API unit tests, 38 PostgreSQL integration tests and
14 web tests (79 total), workspace typechecks and production builds. The fresh test database
has no Prisma schema drift, and the additive task read-state migration is applied locally.
Production browser checks with synthetic responses passed, including mobile/dark theme,
timer-driven reminder transitions, task drafts, revoked access and retry behavior.

Finance verification results now notify active Records employees and the eligible recorder,
with one immutable snapshot per recipient/payment decision. The Results filter and exact
payment/result links show saved notes alongside the current payment status; corrections
retain earlier decisions. Delivery is atomic with Finance verification and read state
remains private to each recipient. See [29-finance-result-alerts.md](29-finance-result-alerts.md).
Finance result verification passed 29 API unit tests, 43 PostgreSQL integration tests and 14 web
tests (86 total), workspace typechecks and production builds. Production browser checks
with synthetic responses passed, including filter changes during reads, historical notes,
exact links, recipient isolation, retry behavior and mobile/dark theme. The additive result
migration is applied locally; a fresh test database has no Prisma schema drift.

Staff email delivery now covers all seven task/Finance events with transactionally queued
recipients, scheduled deadline checks, current role/address/source validation and private
Finance links. Owner templates, enabled flags and timing are audited and versioned; delivery
history supports filters, 20-row pagination and bounded manual retries. Worker leases fence
stale completion, while captured provider payloads and idempotency keys prevent duplicate
sends within the delivery window. See [30-staff-email-delivery.md](30-staff-email-delivery.md).
Verification passed 32 API unit tests, 52 PostgreSQL integration tests and 14 web tests
(98 total), workspace typechecks and production builds. Browser checks with synthetic
responses passed filters, paging, pause/timing saves, draft/conflict preservation, delayed
retry/filter races, revoked access and mobile/dark layouts. The additive staff email
migration is applied to the local preview; the fresh test database has no Prisma schema drift.
No real provider email was sent during verification; inbox smoke tests and named UAT remain open.

Customer Service staff alerts now cover new cases, assignments and customer replies in the
shared bell's Support filter and three additional staff email templates. Unassigned cases
route to active CS heads, with active Owners as the fallback when no head is active;
assigned cases route to their current authorized assignee. Reassignment, staff responses
and resolution retire handled events. Case links update the already-open Support page,
preserve per-case reply/resolution drafts and reject stale resolution saves. See
[31-support-staff-alerts.md](31-support-staff-alerts.md).
Verification passed 33 API unit tests, 59 PostgreSQL integration tests and 14 web tests
(106 total), workspace typechecks and production builds. The additive Support migration
is applied to the local preview, and the fresh test database has no Prisma schema drift.
Browser checks with synthetic responses passed Support bell paging/read filters, exact links
while already on the page, status/page escape, delayed response races, retained drafts and
stale-version blocking, explicit replies, error recovery, revoked access and mobile/dark
layouts. Owner checks passed all ten email templates, Support pause and delivery filters,
retry/conflict preservation and permission changes. Real provider smoke tests remain open.

Owner account alerts now cover staff creation, actual role changes and sign-in activation or
deactivation in the Accounts bell filter and four additional staff email templates. Active
Owner recipients and immutable event snapshots are captured atomically with the account write,
audit and session revocation. Combined role/access changes create two events; unchanged updates
and customer account changes create none. Account links open current access outside directory
filters, preserve per-account drafts and block stale saves. See
[32-account-access-alerts.md](32-account-access-alerts.md).
Verification passed 34 API unit tests, 66 PostgreSQL integration tests and 14 web tests
(114 total), workspace typechecks and production builds. All twenty migrations apply to a
fresh test database without Prisma schema drift; the account migration is applied locally.
Browser checks with synthetic responses passed account paging/scoped reads, exact same-page
links, draft retention/conflicts, frozen writes, delayed responses, access-loss clearing,
late save responses, error recovery and mobile/dark/keyboard controls. Owner email checks
passed all fourteen templates, account pause/filtering, retries and retained drafts. Production
sender provisioning, real-inbox smoke tests, approved wording and named UAT remain open.

Staff email launch preparation now adds `staff-email:check`, which inspects email
configuration without provider requests or application writes. Explicit send mode sends one
synthetic message to a named test inbox, keeps private provider evidence and freezes the
payload/run ID for bounded retries. It does not drain application queues or record inbox
delivery/UAT as accepted. Eleven new mocked-provider/CLI checks pass; the API unit suite now
has 45 passing tests, and API typecheck/build pass. Sender provisioning instructions and the
fourteen-event Owner walkthrough are in [33-staff-email-launch.md](33-staff-email-launch.md).
The local check reports the missing Resend key, example sender and local web origin; the
Owner has confirmed the production service details are not available yet. Real provider
delivery and named Owner sign-off remain pending.
Production email setup and real-inbox testing are deferred at the Owner's request;
local setup tools and the prepared review checklist remain available.

Records and Clients now support combined unit/model, status, date and assignment filters
with PostgreSQL filtering, matching totals and 20-row pagination. Date ranges include both
endpoints and use batch start/client joined dates; client units fall back to the batch model
only when blank. Exact client links escape directory filters, while sequenced reads and
captured versions preserve drafts and reject stale release updates. See
[34-records-client-filters.md](34-records-client-filters.md). Verification passed 47 API unit
checks, 71 PostgreSQL integration tests and 17 web tests (135 total), workspace typechecks
and production builds. No new migration is needed; all twenty existing migrations apply to
the fresh test database without Prisma schema drift. Production-build browser checks with
synthetic responses pass filters/date validation, paging, same-page client/batch/document
links, draft retention, delayed reads, stale release blocking, failures/recovery, revoked
permissions, frozen explicit writes and mobile/dark/keyboard controls. Production deployment
and named UAT remain open.

The upstream operations/recruitment/landing commits `fd3ff14` and `05e2615` are
merged into the local feature branch while preserving all pre-merge local files.
Configured requirement revisions, public careers/private applications, internal
recruitment, task/Support aggregates, CSV/XLSX and report snapshots are integrated
with the existing Records, Finance, portal, tasks, Support and staff alerts. The
overlapping incoming migrations are preserved as reference SQL; one forward
reconciliation brings the active history to 21 migrations without replacing
existing tables. See [35-upstream-merge.md](35-upstream-merge.md).
Verification passes 47 API unit, 75 PostgreSQL integration and 19 web tests (141),
workspace typechecks, production builds and synthetic browser checks. A fresh
install and an existing-data upgrade have no Prisma drift; the backed-up local
preview upgrade preserves every row and field in all 29 existing application
tables. The incoming commit supplies reporting APIs; the subsequent Reports
follow-up adds the dedicated page described below. Business policies, named UAT,
production email and handover remain open.

The `feature/reports-page` follow-up adds `/system/reports` with permission-gated
navigation, inclusive date/batch/status filtering, payment summaries, Tasks/KPI
and Support aggregates, CSV/XLSX and captured period history. Analytics uses a
report-only batch picker without gaining Records access. Saved payment periods
retain filters and captured batch codes; later record changes leave their figures
intact. Every report endpoint enforces the existing report grants and omits private
fields. Both export formats are also available on Payments. See
[37-reports-page.md](37-reports-page.md). Verification passes 152 shared tests
(46 API unit, 80 PostgreSQL integration and 26 web), typechecks, a clean production
build and synthetic browser checks. Additional report families, business field
approval and named UAT remain open.

The subsequent Batch & Collections increment adds per-batch clients, issued
agreements, verified/pending totals, per-client-derived outstanding balances and
overpaid/unapplied figures. Date filters apply only to period collections and
pending payments; overall totals use current records and client membership.
Batch paging retains full-scope totals, CSV/XLSX and immutable audited snapshots.
Missing schedules are flagged for Records review. Verification passes **157 shared
tests** (46 API unit, 83 PostgreSQL integration and 28 web), workspace typechecks,
production builds and 11 browser check groups. See
[38-batch-collection-reports.md](38-batch-collection-reports.md). Reconciliation
reports, final field/format approval and named UAT remain open. This increment is
packaged on `feature/reports-page` for review; deployment remains a release task.

Internal reconciliation is now delivered with recorded claim/status/method totals,
matching verification-audit amounts, evidence gaps and duplicate/schedule/batch
review flags. Aggregates require `REPORT_VIEW`; individual exception rows and
exact Finance links also require `PAYMENT_READ`. CSV/XLSX and saved history retain
every scoped aggregate group. Reports do not change payments or match external
bank statements. The new audit lookup index brings the preview and fresh test
databases to **22 active migrations**, with no local Prisma drift. Verification
passes **164 shared tests** (46 API unit, 88 PostgreSQL integration and 30 web),
workspace typechecks, a clean production build and 16 browser check groups. See
[39-reconciliation-reports.md](39-reconciliation-reports.md). The adjustment increment
below completes local amount correction implementation. Field/format approval,
external statement matching and named UAT remain open. This follow-up is packaged
on `feature/reports-page` for review.

Finance can now explicitly correct verified credit, reverse it to zero and restore it
through immutable signed `PaymentAdjustment` entries. Original payment amounts,
verification and versions stay unchanged. Current Finance grants, captured revisions,
unique retry IDs, the cross-instance transaction lock and database credit-chain constraints
guard writes. Reasons, audit evidence, live events and customer notices commit together.
Derived balances, installment allocation, reminders, summaries, portal history, statements,
confirmations, PDFs and reports consistently use adjusted credit. Report periods use the
original payment date; saved snapshots remain immutable. Reconciliation separately flags
missing/malformed adjustment audit evidence. Staff reasons/actors are omitted from new
customer adjustment history. The forward migration brings the local preview and fresh test
databases to **23 migrations**, with no local schema drift. See
[40-payment-adjustments.md](40-payment-adjustments.md). Verification passes **178 shared
tests** (48 API unit, 97 PostgreSQL integration and 33 web), workspace typechecks, a clean
production build and 25 browser check groups, including downloaded customer PDFs.
Named Finance/Owner UAT and the
remaining reporting/service acceptance work are still open; the changes are packaged
on `feature/reports-page` for review.

The 2026-10-07 recruitment increment replaces first-page filtering in the TypeScript
workspace with complete job/applicant search, status/role facets, 20-row paging and
unfiltered backlog counts. Applicant-specific drafts retain their captured versions
across selection, paging, filtering and refresh; competing reviews require explicit
comparison and a human choice before saving. Private attachments and existing agent
management retain their grants. The role/anonymous matrix, tied-timestamp paging,
concurrent reviews, audited writes and revoked actors pass PostgreSQL checks.
Verification passes **194 shared tests** (50 API unit, 104 PostgreSQL integration and
40 web), workspace typechecks, a clean production build and six production-browser
check groups covering drafts/conflicts, retries, mobile/keyboard and revocation. There is no new schema
migration. Named recruitment UAT, privacy/retention and import remain open; the
confidential grants are addressed below. See [41-recruitment-directory.md](41-recruitment-directory.md).
Changes are packaged on `feature/reports-page` for review.

The 2026-10-08 confidential HR increment implements the user-confirmed policy: Owner
access is automatic, while HR/Payroll and COO need a per-person Owner grant. `/system/team`
provides a reasoned grant/revoke decision and private paged history. Changes reject stale
versions, revoke sessions, and clear grants on role changes or deactivation. The default-off
additive migration and database eligibility constraint prevent inherited access. Both task
API families redact private KPI reviews; applicant directories, exact details, notes/files
and applicant live events require the grant. Ordinary tasks, job publication, aggregate
reports, Finance and handler isolation retain their existing permissions. Verification
passes 210 shared tests (53 API unit, 115 PostgreSQL integration and 42 web), clean-workspace
typechecks, the production workspace build and seven browser groups. All 24 migrations
apply with no local schema drift. Consequential HR approvals and named UAT remain
separate; see [42-confidential-hr-access.md](42-confidential-hr-access.md).

The public catalog increment adds `/system/catalog` for Owner, COO, General Manager and
Records to maintain listings, decimal daily rates, availability, publication and photos.
Public cards now read published records with search and pagination; six existing offers
are preserved with unconfirmed availability. Writes are audited and versioned, competing
edits retain drafts, and public photos are isolated from private customer files. Local
verification passes **220 tests** (57 API unit, 121 PostgreSQL integration and 42 web,
including existing local demo-auth checks), workspace typechecks, production builds and
desktop/mobile browser checks against an isolated API. All **25 migrations** apply with
no schema drift in fresh and local preview databases. Content approval, named UAT and
production release remain open; installment breakdowns are covered by the subsequent increment below.
See [43-public-catalog.md](43-public-catalog.md).

The subsequent public payment breakdown increment lets catalog staff enter each offer's
total payable, installment count and fixed 7/15/30-day interval. Published offers expose
an illustrative schedule, optional sample dates, exact regular/final amounts and complete
paging. Draft/version/audit controls cover terms as part of the listing. Existing daily
rates do not infer full terms; all six carried-over offers start without a sample plan.
The additive migration brings fresh and local preview databases to **26 migrations**,
with no Prisma schema drift. Existing customer agreements and balances stay unchanged.
Verification passes **227 local tests** (59 API unit, 123 PostgreSQL integration and
45 web, including existing local demo-auth checks), workspace typechecks and production builds.
Five browser check groups pass against an isolated API, including desktop/mobile, dark
editing, keyboard focus, date/paging behavior and clearing removed plans.
See [44-catalog-installment-breakdown.md](44-catalog-installment-breakdown.md).

The public FAQ now supports four topic filters plus combined question/answer/topic search,
result counts, empty/reset states and a keyboard-accessible accordion. Existing public
questions remain available, and the payment answer follows the saved per-offer terms.
Filtering works locally in the browser without an API or migration. See
[45-faq-topic-search.md](45-faq-topic-search.md). Business content approval remains open.
Verification passes **48 web tests**, the Next.js production build with TypeScript checks,
and four browser check groups covering combined filters, keyboard/reset behavior, offline
search and desktop/390px/320px layouts. No API or database change is included.

The public support increment adds `/support`, website/FAQ/footer links, existing contact
channels and direct customer request/history entry. Signed-out visitors return to the
selected support section after login; session expiry and exact case links retain that
intent. Known-destination validation and role-based landing behavior prevent arbitrary
redirects or new access grants. The existing private support workflow handles cases and
replies. No API or migration is added. **52 web tests**, a production build and four
PostgreSQL-backed browser groups pass, including mobile, customer/staff and private
access flows. See [46-public-support-entry.md](46-public-support-entry.md).

The consequential HR increment adds `/system/hr-actions` and a separate request and
Owner decision record tied to a human KPI recommendation. Only individually approved
HR/COO accounts submit; only the Owner approves or rejects. Rejected proposals can
be revised as new requests while earlier decisions remain immutable and audited.
No payroll amount, task fact or employee status is changed by approval. The additive
`20261008040000_hr_action_approvals` migration brings fresh test and local preview
databases to **27 migrations**. Local verification passes 59 API unit, 126 broad PostgreSQL
integration and 52 web tests, the final four-case HR integration check, production
builds and three browser groups. See [47-consequential-hr-action-approvals.md](47-consequential-hr-action-approvals.md).

| Module                             | Status                                                                | Key endpoints                                                                                                                                                                                                      | UI                                                                                                                                     |
| ---------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| **M2 Auth / Users & Roles**        | ✅ Built                                                              | `/api/auth/*`, `/api/accounts` (list/create/detail/update, ACCOUNT_MANAGE)                                                                                                                                         | `/login`, Owner-only `/system/team`                                                                                                    |
| **M3 Paluwagan Records & Clients** | ✅ Built                                                              | `/api/batches/`, `/api/clients/` (+ auto-schedule), `/api/clients/{id}/schedule`                                                                                                                                   | `/system/records`, `/system/clients`                                                                                                   |
| **M4 Payments & Finance**          | ✅ Built                                                              | `/api/payments/` (record/list/verify), `/api/payments/{id}/adjustments`, `/api/clients/{id}/balance                                                                                                                | statement`, `/api/payments/{id}/proof                                                                                                  | confirmation` | `/system/payments` with audited credit corrections |
| **M5 Customer Portal**             | ✅ Built                                                              | `/api/clients/:id`, schedules, balances, payments, `/api/portal/support`, `/api/accounts`                                                                                                                          | `/portal`                                                                                                                              |
| **M6 Employee Tasks & KPI**        | ✅ Built                                                              | `/api/work/tasks` (+ submit → late flag), `/api/work/kpi/queue`, `/api/work/kpi/reviews`                                                                                                                           | `/system/tasks`                                                                                                                        |
| **M7 Reporting & Analytics**       | 🟡 Partial                                                            | `/api/reports/` dashboard, payments, collections, reconciliation, authorized reconciliation exceptions, tasks, support, export, snapshots and batches; business field/format acceptance and external matching open | dashboard cards and `/system/reports`                                                                                                  |
| **M8 Customer Service**            | ✅ Built                                                              | `/api/support/cases/`, `/api/portal/support/`                                                                                                                                                                      | `/system/support`, portal                                                                                                              |
| **M9 Recruitment & Agents**        | 🟡 Partial — implemented, acceptance open                             | public `/api/careers`, `/api/careers/apply`, `/api/agents/verify`; guarded recruitment search/paging/summary/detail/review and `/api/agents/`                                                                      | `/careers`, `/verify`, `/system/recruitment` with retained review drafts; privacy/retention/import and named UAT open                  |
| **M10 Notifications**              | 🟡 Partial                                                            | Customer delivery/read/templates; staff alert and task/Finance/Support/account email queues/settings                                                                                                               | Portal notifications; shared Tasks/Finance/Results/Support/Accounts bell; fourteen Owner staff templates, timing and delivery controls |
| **M1 Public Website**              | 🟡 Partial                                                            | maintained published catalog, photos and per-offer sample payments; guarded catalog management; Careers + Verify                                                                                                   | `/`, `/system/catalog`, `/careers`, `/verify`; remaining public-service scope and content acceptance open                              |
| **M11 AI Assistant**               | Deferred — paid AI API funding unavailable (user request, 2026-10-08) | —                                                                                                                                                                                                                  | —                                                                                                                                      |

## Active implementation

NestJS domain services in `apps/api-ts/src/` implement identity, records, Finance, reports,
work/KPI, support, recruitment and notifications. Shared contracts and committed Prisma
migrations define the current interface and database structure. Team members should review
their owned domains against the accepted business requirements.

## Cross-cutting implementation

- **Authorization:** shared permission keys and NestJS guards enforce role and record scope.
- **Role-aware UI:** sidebar and page guards use `/api/auth/me` through `lib/useMe`.
- **Audit:** sensitive financial, account and record changes retain actor and decision evidence.
- **Private files:** authorized API reads use local development storage or configured private S3.
- **Identity:** Better Auth owns HTTP-only sessions, recovery and MFA.
- **Events/email:** durable outboxes, configured Redis/BullMQ workers and Resend delivery.

## Known follow-ups

- Customer, employee and applicant privacy notices plus portal terms have linked review-draft
  screens. Published-version acknowledgement, role gating and applicant evidence are
  implemented and tested locally, but no text is approved or active. Exact business identity,
  privacy contact, purposes/bases, recipients, retention and account rules are still needed;
  see [50-privacy-notices-terms.md](50-privacy-notices-terms.md).
- M11 AI assistant is deferred from current implementation priorities until paid AI
  API funding is available and the user requests resumption (2026-10-08 decision;
  see docs/05 M11).
- M1 maintained catalog and per-offer installment breakdowns are implemented locally;
  see [43-public-catalog.md](43-public-catalog.md) and [44-catalog-installment-breakdown.md](44-catalog-installment-breakdown.md).
  FAQ topic search is implemented; see [45-faq-topic-search.md](45-faq-topic-search.md).
  Public support entry is implemented; see [46-public-support-entry.md](46-public-support-entry.md).
  Business approval of content, terms and contact details remains open.
- Consequential HR request/Owner decision history is implemented locally; see
  [47-consequential-hr-action-approvals.md](47-consequential-hr-action-approvals.md).
  Named UAT, written policy and retention approval remain open.
- Support concern source tracking is implemented locally: customer portal origin is assigned
  by the server, staff log external contacts with an explicit source, historical cases are
  `unrecorded`, and staff lists/reports can group or filter by source. See
  [48-support-concern-source-tracking.md](48-support-concern-source-tracking.md). Channel
  labels, named UAT and retention approval remain open.
- Submitted report analysis is implemented locally: report viewers can include a human
  interpretation when saving a period or add it to a numeric-only snapshot later.
  One immutable submission per snapshot retains author and time; see
  [49-submitted-report-analysis.md](49-submitted-report-analysis.md). Named report UAT,
  approved role-specific fields and additional approved formats remain open.
- M10 approved wording/timing, production sender provisioning, inbox smoke tests and named UAT.
  TypeScript task reminders, Finance pending/results, staff email templates/timing/history/retries
  plus Support/account events and customer delivery/templates/read UI exist. Setup checks and
  the named Owner walkthrough are ready in [33-staff-email-launch.md](33-staff-email-launch.md).
- Task proof/attachments are implemented in the TypeScript staff task workflow and covered
  by private-evidence integration checks. Remaining report field-matrix approval and any
  subsequent field trimming are tracked with Reporting acceptance; RLS hardening is optional
  (docs/15).
- Production provisioning (Neon/Railway/VPS/Cloudflare/Resend plus selected private storage and event/job infrastructure) — client-owned accounts (§20).

## Test & run

`pnpm test:api-ts` runs the API unit suite; PostgreSQL integration checks use `pnpm test:api-ts:integration`.
Run web checks with `pnpm --filter @fresh/web test` and static checks with `pnpm typecheck`.
Run instructions: see [../AGENTS.md](../AGENTS.md). Dev accounts: [DEV_ACCOUNTS.md](DEV_ACCOUNTS.md).

## HR training submission and personnel enrollment — 2026-11-19

The user confirmed HR submits completed training evidence and COO creates the account.
The API, additive migration and typed web client now support private training submissions,
server-filtered onboarding records/history, COO enrollment/rejection, role/supervisor
checks, Agent-profile linking, atomic account/audit linkage and retry/concurrency controls.
HR/COO screen integration and named acceptance remain open. Nami's required vault context
is unavailable (`/mnt/storage`: No such device), so visual changes are deferred.
See [the implementation and remaining work](159-hr-personnel-onboarding.md).
