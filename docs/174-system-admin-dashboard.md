# System Admin home — December 1, 2026

The System Admin home now starts with account access and maintenance. It replaces
the generic operational hero, payment totals, payment instructions and unconditional
connection claim. This is a homepage increment, not acceptance of every admin module.

## Behavior and boundaries

- Account totals use the existing `/accounts` collection and its ACTIVE/INACTIVE
  filters. Counts cover the whole filtered directory, not just the displayed page.
  These are separate reads, not an atomic cross-query snapshot.
- The first six accounts follow the API's creation-date/ID descending order.
  Names, email, role, access state and Manila creation dates remain readable.
  Each row opens the existing `/system/team?account=ID` management dialog.
- Maintenance links open the existing account directory, notification settings,
  retention, operations monitor and tasks. Links use the shared route policy.
- The retention panel shows the latest four recorded requests and their actual
  states. The full request total includes every state; it is not a pending count.
  An empty list is shown only after a successful empty response.
- Accounts and retention fail and retry independently. Refresh retains loaded
  records and reserves feedback space. Old responses cannot replace a newer
  read. A 401/403 clears the affected private data; losing account access or the
  admin role unmounts the workspace. Identity changes remount its resources.
- Server permissions, financial verification, account mutation safeguards,
  retention execution, schema and dependencies are unchanged. No writes occur
  from the home screen. The existing account dialogs own edits.

## Baker reference brief

Audience: an authorized internal administrator opening account access or maintenance.
Actual work frequency, physical devices and business usability gains are unknown.
Flow: inspect current account state → open an exact account or maintenance destination
→ use that destination's existing confirmation/recovery flow → return and refresh.

The controlling reference is the established project Finance/COO composition,
reopened from `/home/nami/.agent-reach/design-references/freshphones-finance-2026-11-22/reference-light-1440.png`.
This is a historical November 22 project capture, not a newly inspected external
product. It fits the user's existing Freshphones direction. Preserve its existing
244px desktop shell, grouped counts, asymmetric content/support arrangement,
16px panel radii and 24px spacing. Those layout dimensions are implementation
choices checked locally; they are not measurements of a third-party product.
Adapt the financial chart area to actual account records. Retain System Admin's
existing green action/accent tokens, white/neutral light surfaces and true-black
canvas with lifted neutral dark panels. Do not copy financial data or chart artwork.
14px row text, 12–13px metadata and 16px section headings keep the directory primary.
At narrow sizes the support column follows the account list; names and email wrap.

Negative example: the inspected original System Admin home gave its promotional
phone/hero and hardcoded connection state priority over account work, and directed
the administrator toward Finance verification. Replace that treatment with real
account reads and working maintenance links. No decorative hero or fake health panel.

OpenCLI browser reference attempts at Linear `/docs/managing-members` and
`/docs/members` returned Not found on December 1. Neither controls this design.
The retained project reference remains authoritative; no current Linear fidelity
is claimed. Captures/results are retained in the local evidence directory.

Behavioral guidance: React's official `useEffect` reference, inspected through
OpenCLI on December 1, demonstrates ignoring obsolete read results during cleanup:
https://react.dev/reference/react/useEffect#fetching-data-with-effects.
The code follows the existing project sequence-counter pattern for repeated reads.
OpenCLI inspection of React v19.2.4 `packages/react/src/ReactHooks.js` confirms the
effect callback/cleanup contract and dispatcher entry point; this matches installed
React 19.2.4. The inspected file's latest file commit is
`0a7cf20b220a9f719e06fd8a12dfde3ab029c651`:
https://github.com/react/react/blob/0a7cf20b220a9f719e06fd8a12dfde3ab029c651/packages/react/src/ReactHooks.js.
The official documentation supplies the asynchronous example; the dispatcher
source alone does not prove local race correctness. No upstream source was copied.

Evidence ledger: W3C SC4.1.3 Status Messages, inspected in full through OpenCLI
on December 1 (https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html),
is strong normative guidance for exposing waiting/error changes without taking
focus. The dashboard reuses the existing status indicator and local alert roles.
This supports feedback semantics, not a measured task-speed gain or a screen-reader
conformance claim. A missing announcement in assistive-technology testing would
falsify the intended benefit. Grouping account reads beside exact-account links
is a task-based design hypothesis; real administrator usability remains unmeasured.

Observable checks: both themes at 1440/1280/390/320, long identities, full totals
versus visible subsets, empty/unknown/error/retry, independent partial failure,
refresh geometry, exact-account dialog, maintenance destinations, keyboard/focus,
rapid dialog reversal and reduced motion. Confirm no business mutations and no
runtime errors. Inspect the optimized result before calling this increment complete.

## Verification

Optimized build `WXNr_gE2GUyI1WOwbc5Cy` in `.next-preview-a` serves
http://localhost:3000/system. Compilation, complete Next TypeScript checking,
73 generated pages and build traces pass. The existing 278 web tests pass;
six role isolation/access checks were also rerun after the loading-state change.
Scoped Prettier and whitespace checks pass. The repository formatter changed only
four newly added source files. No unrelated source cleanup was included.

All 27 browser check groups pass on this optimized build: eight width/theme
combinations; exact-account dialog open/Escape; five real maintenance destinations;
long synthetic names and complete totals; stable refresh geometry; independent
accounts/retention failures and retries; 403 clearing; late obsolete responses;
empty versus initial-failure states; reduced motion; keyboard order/visible focus;
and a deuteranopia capture with readable text statuses. No page runtime errors or
business writes were recorded. Browser fixtures were removed and the actual
23-account/zero-retention preview was restored.

Rendered comparison: the established 244px shell, asymmetric main/support layout,
grouped counts, neutral rows and existing brand tokens remain. Account records
replace the reference's financial chart and payments; maintenance/retention replace
its refund/task rail. These are deliberate task adaptations. The promotional phone,
financial hero and unverified health claim are absent. Narrow identity text wraps;
maintenance is reachable below the list. Light/dark desktop and phone captures,
including lower-page content, long names and simulated color vision, were inspected.

Two initial scope-attached builds exited with SIGTERM during TypeScript without a
compiler error. The final isolated build service completed successfully. Its
runtime memory cap was raised from 3GiB to 4GiB while checking types (the repository's
alternate preview wrapper also uses 4GiB). No repository build configuration changed.
The exact cause of the earlier interruptions remains unknown. Browser harness
adjustments addressed development navigation waits, nested main selectors and
actual reduced-motion/keyboard modality; final results above use the optimized build.

This completes the homepage increment. User/business acceptance, physical-device
and non-Chromium testing, human screen-reader acceptance, real account edits and
retention execution remain unverified. Other admin modules retain their existing
implementations; this is not a whole-role completion claim. Publication status is recorded in Git and the project handoff.
Evidence: `.local/system-admin-20261201/`; scripts and command logs are also under
`/tmp/freshphones-admin-*`. Browser fixtures are temporary, labeled synthetic,
intercept requests in the browser and never create business records.
