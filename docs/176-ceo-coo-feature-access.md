# CEO operational access — December 7, 2026

The client requested the CEO have the same feature access as the COO. This supersedes the earlier report-only CEO policy. CEO and legacy Owner retain their identity, existing dashboard, messages and Cloud assistant, and receive the COO's operational permissions and page access.

The shared permission definition drives both API authorization and navigation. Operational record scopes, assignment controls, submission checklists, application reassignment, monitoring, support, notifications, replay protection and request budgets recognize the CEO's authority. New pages belong to the CEO design directory; they do not import the COO's view components.

Confidential HR still requires an explicit recorded grant, as it does for COO. Finance alone verifies payments and records refunds. Technical administration and retention controls are not added to the ordinary CEO role. Existing assistant delegation remains separate and confirmation-bound. Reporting hierarchy and historical actor identities are preserved.

Migration `20261207070000_ceo_coo_feature_access` expands confidential-HR eligibility and operations-monitor database policies. Apply it before starting the updated API. It changes no balances, payments, account roles or existing HR grants. Existing grants remain unchanged; granting CEO confidential access uses the established account-management workflow.

Verification is recorded in `.local/ceo-coo-access/`. Production deployment and named client acceptance remain separate.
