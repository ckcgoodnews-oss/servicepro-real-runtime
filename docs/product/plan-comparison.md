# ServicePro plan comparison

The public checklist applies to new customers. The server checks the activated key independently. The pricing API selects the active workspace's protected or current rate card. The calculator uses the current offer. Prices include billable users beyond 3 or 12 and discount the entire annual subtotal by 15%. Enterprise quotes start at the listed base. The comparison suggests the least expensive possible match. Access for v2 workspaces requires an activated plan key or a verified limited trial. See owner-token-plans.md.

## Evidence and limits

- The production subscription_plans records for v2 list 3, 12 and unlimited included users, 5, 25 and 999 services, storefront builder and business packs on all three, CRM on Professional and Enterprise, and priority support on Enterprise. The 100 and 500 job allowances are published terms. Hard enforcement was not verified.
- Paid plan_entitlements rows were empty at review. Module access is workspace and role based. The moduleAccessGuard tests exercise representative enabled and disabled configurations. These tests do not provision paid accounts. Setup identifies existing capabilities that need permissions or configuration. Ask identifies terms requiring confirmation before purchase. A dash excludes the feature from this offer.
- The API router includes customer, invoice, payment, inventory, appointment, estimate, job, knowledge, dashboard, dispatch, workflow, report and customer portal operations. Public storefront features depend on the installed template and publication. Platform administrators install packs. The standard trial previews selected Professional features with separate trial limits.
- The comparison does not enable AI, connect external services or send sales inquiries. The sales link opens an email draft containing only the requested team size, period and feature names. Existing workspaces can sign in for their own rates.
