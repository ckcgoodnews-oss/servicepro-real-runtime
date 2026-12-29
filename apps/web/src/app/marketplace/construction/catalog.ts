export const catalog = [
  ['carpentry','Interior & Exterior Carpentry','Woodwork','Decks, built-ins, trim and structural framing.','Tell us what needs to be built or repaired, whether it is exposed to weather, and the approximate dimensions.','Deck framing|Custom cabinetry|Doors and trim'],
  ['painting','Professional Painting','Finishes','Interior rooms, exterior walls and commercial spaces.','List the rooms or exterior surfaces, their current condition and any color changes you have in mind.','Surface preparation|Interior finishes|Exterior coatings'],
  ['remodeling','Complete Remodeling','Building','Kitchens, bathrooms, additions and whole-home updates.','Describe what is changing in the layout, what you want to keep and how you use the space today.','Kitchen layouts|Bathroom renovations|Room additions'],
  ['flooring','Flooring & Epoxy','Finishes','Floor replacement and durable coatings for homes and businesses.','Include the approximate square footage, existing flooring and how much traffic the area receives.','Floor installation|Garage epoxy|Commercial coatings'],
  ['roofing','Roofing & Siding','Exterior','Roof coverings, siding and weather protection.','Share the age of your roof or siding and any damage you have noticed from ground level.','Roof replacement|Siding installation|Exterior repairs'],
  ['insulation','Insulation','Exterior','Comfort improvements for attics, walls and basements.','Note any drafts, rooms that are hard to heat or cool, and whether the area is accessible.','Attics|Wall cavities|Basements'],
  ['gutters','Gutter Installation','Exterior','Gutter replacement, repairs and cleaning.','Describe where water pools or spills over and how many stories the building has.','Downspouts|Gutter replacement|Cleaning and repair'],
  ['construction','New Construction','Building','Ground-up residential and commercial projects.','Tell us about your site, planned square footage and whether you already have drawings.','Site planning|Structural work|Finish coordination']
].map(([slug,name,group,summary,guide,scope])=>({slug,name,group,summary,guide,scope:scope.split('|')}));
export const stages = [
  ['Consultation','Discuss the property, goals, budget and timing with the team.'],
  ['Planning','Review drawings, materials, permits and the proposed scope before work starts.'],
  ['Construction','Coordinate trades and review progress against the agreed plan.'],
  ['Quality review','Walk through the work and flag items that need attention.'],
  ['Handover','Review the finished space, care instructions and outstanding paperwork.']
];
export const base = '/marketplace/construction/';
export type Offering = {id:string;projects?:string[];name:string;trade:number|null;description:string;pageHeadline?:string;pageBody?:string;benefits?:string;imageUrl?:string;startingPrice?:string};
export type Site = {workspaceTools?:boolean;whiteLabel?:boolean;design?:'greenwood';headline?:string;description?:string;primary?:string;accent?:string;companyName:string;area?:string;services:Offering[]};
