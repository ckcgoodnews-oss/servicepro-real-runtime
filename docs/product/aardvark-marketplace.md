# Aardvark Enterprises product site

## 1. UX audit and decisions

The former homepage described dispatch without showing how to configure a business. The former marketplace opened behind the workspace login and flat text cards gave visitors little context. The new front page lets visitors choose a trade before registration. Published templates can be browsed without a session. The server still checks the active workspace and administrator permissions for changes. The preview contains fictional jobs. It never requests tenant records.

## 2. Design tokens

The .ae scope defines ink #151632, iris #5044DF, muted text #505670, soft background #F4F5FC and divider #DFE1EF. Manrope headings scale from 48 to 76 pixels on the homepage and 32 to 46 for section headings. Body text uses DM Sans at 16 pixels. Cards use 24 pixels of padding, 17 pixel corners and a restrained hover shadow. The maximum content width is 1210 pixels. At 1050, 880 and 640 pixels the menu, hero, filters and cards adapt. Tailwind utilities use an ae- prefix and omit global resets. Reduced motion disables transitions.

## 3. Sitemap and components

- / renders Landing, Header, industry selector, Demo, steps, Art, capability grid, pricing, FAQs and Footer.
- /marketplace/ renders MarketplaceWorkspace, public catalog, filters, Art cards, a modal drawer and Demo. Share a search with /marketplace/?industry=hvac&module=dispatch. Share a preview with /marketplace/?preview=pack-construction.
- /start-free/ keeps the selected service pack for registration. /verify-email/ activates the workspace on explicit confirmation. Sign in after activation.
- /?business=... and /marketplace/construction/ retain the existing tenant rendering and publication rules.

## 4. Copy and actions

“Build a CRM for your trade” leads to Start building or Browse marketplace. “From template to first job” walks through choosing an industry, customization and launch. “Start with familiar work” links to specific previews. “Field operations, finally in sync” explains company boundaries and workflows. “Choose a plan for your team” compares current USD plans. New workspaces receive 15% off twelve monthly payments when billed annually, including extra seats. Existing workspaces retain their previous terms. Enterprise prices are minimum quotes. “Ready to build your CRM?” opens trial registration.

“Find your industry CRM” supports task and industry searches. Live preview opens the drawer. Use template preselects an industry for new trials. Authorized administrators deploy to the named workspace. A blank workspace is offered for searches without results.

## 5. Implementation and operation

Pages are under apps/web/src/app and components under apps/web/src/components. Public cards use the published catalog at /api/public/blueprints. Sort order uses aggregate installation rank or creation date. The static initial catalog in apps/web/src/data/blueprints.json and its ItemList must be refreshed if the published lineup changes. The trial API uses the existing RESEND_API_KEY and EMAIL_FROM server settings. No mail credentials belong in the website build. Verify activation in an approved test inbox before running paid acquisition. Track signups, successful activations and support cost before changing prices.
