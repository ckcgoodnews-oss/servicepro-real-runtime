# Review Management Center

Open /review-center/ after selecting the company. The administration module and tenant settings write permission are required. Public pages use /reviews/?business=SLUG and /write-review/?business=SLUG for published storefronts. L & G keeps its existing construction routes. No plan, billing, or tenant migration is required.

## Import and moderation

Choose UTF-8 CSV or the first sheet of an XLSX workbook, up to 100 rows and 1.5 MB per file. Headers are name, stars, text, date and source. Use YYYY-MM-DD and integer stars from 1 through 5. Confirm publication rights. Keep original author attribution and dates. Duplicate text ignores case and whitespace within one company. Use the Google connection for Google reviews. Imported and visitor reviews start pending. Approve keeps the review private, Publish makes it visible, Feature promotes a published review, Hide removes it. Website pages show ten entries at once.

## Social links

Enter official HTTPS links for each company. Use Facebook's recommendations tab, Instagram's profile and Yelp's listing. Configure separate read and write URLs for Google, Angi, Houzz and Trustpilot where available. L & G starts with the Greenwood profiles. Saving overrides these defaults. Only add destinations after matching the business. Google posting eligibility is controlled by Google.

## Google Business Profile

Each participating company must have its own approved Google Business Profile API project and sign in to authorize the verified business location with the business.manage scope. Use an authorized offline OAuth grant. A platform operator must set SERVICEPRO_REVIEW_GOOGLE in the API service secret settings to a JSON object keyed by canonical tenant key. Each value contains clientId, clientSecret, refreshToken and location (accounts/NUMBER/locations/NUMBER). Verify ownership and the location before adding this mapping. This release has no self-service OAuth enrollment. Never put credentials in the browser, repository, chat or review import. Remove the entry and revoke the grant to disconnect.

Load Google reviews requests live pages of ten reviews, limited to twenty upstream requests per tenant per minute per API process. Google content is separate from locally managed reviews and is not persisted. Test the connection in the center and verify the public page. A provider outage leaves local submissions available.

https://developers.google.com/my-business/reference/rest/v4/accounts.locations.reviews/list
https://developers.google.com/my-business/content/policies
