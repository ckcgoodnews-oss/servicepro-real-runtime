# Workspace access and rollout

The activated owner key is the authority for paid v2 workspaces. A signup preference or upgrade request cannot grant access. Legacy workspaces retain the existing owner access check and pricing. No legacy plan migration or external billing changes are required.

1. Apply the Supabase migrations owner-token-plans.sql and owner-token-followup.sql once after servicepro-rate-card-v2.sql.
2. In Platform admin, enable the purchased modules for the owner. Operations powers history and visits, knowledge powers Q&A, administration powers publication and requests, communications powers follow-ups, analytics powers reporting, billing powers costs and exports, and CRM powers locations. Grant employees only the necessary roles and modules.
3. Select the approved plan and extra seats. Issue a time-limited key. Issuance replaces previous workspace keys for v2. Use a private channel. The named owner signs in and redeems once at /activate-access/. A verified trial converts upon redemption. Suspending or revoking the key blocks access. Issue a replacement after revocation.
4. Open /plan-tools/ from Settings. Match technician emails to accounts. Publish only approved public answers and photos. Internal answers stay in the staff lookup. The gallery shows up to twelve recent photos attached to selected services. The approval page /approve-estimates/ uses company ID and customer portal credentials. Set a production portal signing secret. Approvals apply to sent estimates for that customer and amount.
5. Platform admin handles requests for onboarding, account managers, priority support, domains, integrations and extensions. Assign staff and post replies. To enable a verified domain, attach the hostname to the Worker and configure SERVICEPRO_DOMAIN_MAP as a JSON object mapping each verified hostname to its published business slug. The root forwards to ServicePro. No DNS or mapping has been enabled by this release.

## Scope

The 26 comparison rows describe the delivered scope in planComparison.json. Financial exchange is by CSV. Generative AI stays disabled. The route planner orders coordinates by nearest stop and does not calculate road travel. Fleet management is a register. Follow-ups are internal tasks on job completion. Repeat appointments use fixed UTC intervals. Reports and costs show recent records only. White labeling hides the storefront footer. No live payment, staffing, external provider or customer-domain provisioning is automated.

## Checks

Run node --test tests/owner-token-plans.test.js tests/owner-access-entitlements.test.js tests/plan-comparison.test.js tests/servicepro-pricing.test.js and a web build. The synthetic SQL test tests/owner-token-plans.rollback.sql is transactional and must finish with ROLLBACK.
