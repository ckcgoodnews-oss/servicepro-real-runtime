-- One transaction. Existing rows receive legacy, future inserts receive v2.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
    AND table_name='tenants' AND column_name='servicepro_rate_card') THEN
    ALTER TABLE public.tenants ADD COLUMN servicepro_rate_card text NOT NULL DEFAULT 'legacy'
      CHECK (servicepro_rate_card IN ('legacy','v2'));
    ALTER TABLE public.tenants ALTER COLUMN servicepro_rate_card SET DEFAULT 'v2';
  END IF;
END $$;

INSERT INTO public.subscription_plans
(plan_key,code,name,monthly_price,annual_price,base_price_cents,billing_interval,features,metadata,trial_days,sort_order)
SELECT 'v2_'||v.slug,'V2-'||upper(v.slug),v.label,v.price,v.price*12*0.85,v.price*100,'monthly',p.features,
  jsonb_build_object('rateCard','v2','includedUsers',v.seats,'extraUserMonthlyCents',v.extra,
    'annualDiscountPercent',15,'startingAt',v.slug='enterprise'),14,v.n
FROM (VALUES ('starter','Starter',49,3,1500,11),('professional','Professional',149,12,1500,12),
             ('enterprise','Enterprise',299,NULL,0,13)) AS v(slug,label,price,seats,extra,n)
JOIN public.subscription_plans p ON p.plan_key=CASE v.slug WHEN 'professional' THEN 'pro' WHEN 'enterprise' THEN 'premium' ELSE 'starter' END
ON CONFLICT (plan_key) DO NOTHING;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.subscription_plans WHERE plan_key IN ('v2_starter','v2_professional','v2_enterprise'))<>3
    THEN RAISE EXCEPTION 'Missing rate card'; END IF;
END $$;