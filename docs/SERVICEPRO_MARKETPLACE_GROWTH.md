# ServicePro marketplace growth: pilot rollout

## Public discovery

Proposed public paths on the existing ServicePro web deployment:

- `/apps/`: browse the published catalog, filter by trade and type, and find 49 industry packs plus four supporting offerings.
- `/apps/<code>/`: static, indexable descriptions with a campaign-tagged trial link. Installation is still managed inside the authenticated workspace.
- `/find-services/`: customers can search participating businesses by service, service-area text or approved ZIP code, then open the existing storefront and request service.
- `/sitemap.xml` and `/robots.txt`: make public discovery pages easier to index. Robots rules are not authorization.

## Consent-based directory pilot

The API returns an empty directory unless the platform operator configures `PUBLIC_MARKETPLACE_LISTINGS` on the backend. Do not add a business until its owner explicitly agrees to public directory display, is confirmed to own the storefront, and has published at least one active service. Verify the service area and ZIP codes with the owner. The directory requires exact storefront slug ownership and rechecks publication, trial eligibility, and selected active services on each request. It returns only public display fields. The pilot is capped at 25 listings.

Example configuration **format only** (not a real business or valid tenant identifier):

```json
[{"slug":"approved-example","tenantId":"<approved-tenant-id>","postalCodes":["46201"]}]
```

Never store real tenant IDs or the environment value in source control. Use the backend's authorized configuration process; changes become active according to the service's environment reload procedure. Remove an entry when consent is withdrawn. Unpublishing the storefront also removes its eligibility.

## Business acquisition plan

1. Pilot in Indianapolis (or a market selected by the operator), starting with three trades such as HVAC, plumbing and cleaning. Aim to recruit 10–20 opted-in providers and confirm their live storefront contact workflow. Do not invent listings.
2. Invite existing ServicePro companies to publish storefronts and share their actual storefront and directory links with customers, local business associations and property managers.
3. Verify the live site, mobile signup, account verification email, request delivery, provider follow-up, and error states before promoting it.
4. Once deployed, submit and inspect the sitemap in the site's verified search console account. Write original trade-focused resources directing people into relevant catalog pages.
5. Use permission-based outreach and partner referrals; consider a small separately approved paid search budget only after conversion and email delivery are verified.

## Measurement

Trial links carry source=marketplace, campaign=<catalog code or enrollment campaign>, and a trade where relevant. Existing registration submits these values. Confirm their persistence and reporting in the deployed environment. Storefront links carry campaign parameters but this release does NOT add inquiry attribution persistence or a consumer conversion dashboard. Measure requests received, response time, booked jobs, trial signups, activation and paying companies in a follow-up iteration. No campaign or ad spend is initiated here.

## Checks before merge/deploy

- Run `node tests/servicepro-public-marketplace.test.js` and `node tests/servicepro-marketing-funnel.test.js`.
- Run the full repository CI, Next production/static-export builds and backend integration suite. Validate actual database row-level policies with approved synthetic test tenants, and confirm no private data is exposed.
- Verify real devices, each generated route, filtered catalog, empty directory, an approved listing, removal/unpublishing, trial email, and the inquiry submission flow.
- Keep the public catalog JSON in sync with published canonical items; regenerate after any catalog change. The regression test verifies exact public projection.

Regenerate from the repository root:

```sh
node -e "const fs=require('fs');const {defaultMarketplaceItems}=require('./apps/api/src/data/serviceMarketplaceCatalog');const rows=defaultMarketplaceItems('snapshot').filter(i=>i.status==='published').map(({code,name,itemType,category,description,provider,industries,features,accentColor})=>({code,name,itemType,category,description,provider,industries,features,accentColor}));fs.writeFileSync('apps/web/src/data/publicMarketplaceCatalog.json',JSON.stringify(rows,null,2)+'\\n')"
```
