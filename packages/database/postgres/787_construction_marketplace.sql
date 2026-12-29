INSERT INTO service_marketplace_items(code,name,item_type,category,description,industries,features,accent_color)
VALUES ('pack-construction','Construction Marketplace','service_pack','industry','Install a customizable construction website with eight trades, project gallery, planning steps and quote requests.','["construction"]','["Interior & Exterior Carpentry","Professional Painting","Complete Remodeling","Flooring & Epoxy","Roofing & Siding","Insulation","Gutter Installation","New Construction"]','#984619')
ON CONFLICT (code) DO NOTHING;
