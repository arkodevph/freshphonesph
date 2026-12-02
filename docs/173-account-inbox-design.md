# Account and inbox refinement — 2026-11-26

User rejects generic profile/alerts screenshots and requests proper personal settings,
real references, and black rather than blue-grey surfaces. Applies to shared staff
header utilities and the new personal settings screen; retain semantic status colors.

Primary: https://linear.app/docs/inbox (live inspected with OpenCLI, 2026-11-26).
Supporting: https://linear.app/docs/profile (live inspected same date).
Retained captures: /tmp/fresh-linear-inbox.png, /tmp/fresh-linear-profile.png.
Product screenshots embedded in those pages are product evidence; publication/version
unknown. They are not proof of current authenticated Linear behavior.

Observed grammar: one restrained surface, compact utility controls, left-aligned
content, subdued secondary lines and clearly separated personal/workspace concerns.
Inbox uses category/context icons and a strong title followed by quieter context.
Estimated adaptation: 384px bell panel, 16px outer inset, 44px controls, 14px titles,
12px metadata; 320px profile menu, 40px identity avatar. Settings uses a narrow section
navigation and 640px content column. These are chosen implementation dimensions,
not measurements of Linear. Preserve existing interruptible spring infrastructure.

Palette: neutral white/black relationships with equal RGB channels; black menu
canvas #0b0b0b, raised controls #181818, edges #2b2b2b, text #f2f2f2 and #aaa.
No translucent blue-tinted material. Light theme uses white and neutral gray.
Semantic errors retain red with labels.

Negative example: user's screenshots: long name ellipsis hides identity; role boxed
as if actionable; browser-native blue option selection dominates a small inbox;
stacked filter/checkbox rows displace records; little hierarchy between metadata and
message. Replace with wrapped identity, passive role, compact custom category picker,
one toolbar, contextual row glyphs and quieter timestamp hierarchy.

Acceptance: menu routes to real personal settings; account name saves through an
authenticated own-account endpoint with validation/audit; email/access remain managed;
appearance persists and header stays synchronized; actual password/MFA/sessions remain
reachable; no fabricated notification toggles. Verify dark/light, 390/320px, long
identity, keyboard filter, Escape/focus return, rapid menu reversal, reduced motion,
errors/value retention and real saved state. Verify the rebuilt running preview.

Brain resume/profile and ICM contract reads were attempted but the mounted vault
returned EIO. DESIGNAGENT.md and local retained flow guidance were readable.

## Verified result

- Active optimized preview: http://localhost:3000/system/settings, build
  `qMkGykxfULwj8aGgcM6A_` (`.next-preview-b`). Production compilation and its
  TypeScript pass succeeded; separate frontend and backend type checks passed.
- All 11 auth/MFA/profile integration tests pass against a dedicated migrated
  `freshphones_profile_20261126_test`. Tests cover strict name validation,
  own-account identity, unchanged access/email, audit writes, anonymous/CSRF
  denial, enforced MFA and customer denial. No schema change required.
- Client credential scan: 1,884 source files, zero findings. Diff whitespace and
  targeted Prettier checks pass. Existing unrelated workspace changes retained.
- Real browser save returned HTTP 200, updated the header, and confirmed success.
  Demo identity restored through the same form; reload confirms persisted state.
  Rejected save on isolated dev origin preserved the draft and showed inline error.
- Inspected black account menu and notification panel, light theme, 1280px desktop,
  390px panel and 320px settings. Compared against Linear: compact neutral surface,
  aligned title/context, category glyphs and grouped personal settings retained.
  Intentional adaptations: operational evidence messages require two context lines;
  staff email/role remain managed, and existing security controls live at /security.
- Category picker exercised with End/Enter (Results selected, picker closed).
  Profile Escape from a focused menu link returns focus to the account trigger.
  Interrupted spring: opacity .974541 before closing, .514194 during closing,
  then 1 after reopening. No unmount/reset during reversal.
- OS-level reduced-motion emulation was unavailable; existing reduced-motion
  branches remain in shared spring components and CSS. User acceptance is pending.
- Final evidence lives under `.local/account-settings-20261126/`; raw captures
  also remain in `/tmp/fresh-*-final-*.png`.
- Brain save/resume attempted for Baker and Qwen-KB/freshphones. Vault reads
  returned EIO and the index reports `database disk image is malformed`.
  Session JSON retained locally; brain persistence is not confirmed. No repair
  of the vault/index was attempted in this design task.
