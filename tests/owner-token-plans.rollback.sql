BEGIN;
DO $$
DECLARE k text:='tenant_check_'||gen_random_uuid(); t uuid; u uuid; tier text; used int; cap int; cust uuid:=gen_random_uuid(); est uuid; out_id uuid;
BEGIN
INSERT INTO tenants(tenant_key,name) VALUES(k,'Synthetic rate test') RETURNING id INTO t;
PERFORM set_config('app.current_tenant',k,true);
INSERT INTO runtime_users(tenant_id,email,name,password_hash,roles) VALUES(k,k||'@example.invalid','Test','disabled','["owner"]') RETURNING id INTO u;
INSERT INTO trials(tenant_id,email,plan,status,email_verified_at,provisioned_at) VALUES(k,k||'@example.invalid','professional','active',now(),now());
FOREACH tier IN ARRAY ARRAY['starter','professional','enterprise'] LOOP
 UPDATE runtime_owner_access_entitlements SET status='revoked' WHERE tenant_id=k;
 INSERT INTO runtime_owner_access_entitlements(tenant_id,user_id,token_hash,token_last_four,expires_at,plan_code,extra_seats)
 VALUES(k,u,gen_random_uuid()::text,'test',now()+interval '1 day',tier,CASE WHEN tier='enterprise' THEN 0 ELSE 1 END);
 UPDATE runtime_owner_access_entitlements SET status='active',activated_at=now() WHERE tenant_id=k AND status='pending';
 IF NOT EXISTS(SELECT 1 FROM trials WHERE tenant_id=k AND status='converted' AND plan=tier) THEN RAISE EXCEPTION 'conversion'; END IF;
 cap:=CASE tier WHEN 'starter' THEN 4 WHEN 'professional' THEN 13 ELSE 14 END;
 SELECT count(*) INTO used FROM runtime_users WHERE tenant_id=k;
 INSERT INTO runtime_users(tenant_id,email,password_hash,roles) SELECT k,k||i||'@example.invalid','disabled','["technician"]'::jsonb FROM generate_series(used+1,cap) i;
 IF tier<>'enterprise' THEN BEGIN
 INSERT INTO runtime_users(tenant_id,email,password_hash,roles) VALUES(k,k||'outside@example.invalid','disabled','["technician"]');
 RAISE EXCEPTION 'user limit'; EXCEPTION WHEN check_violation THEN IF SQLERRM <> 'Workspace plan limit reached' THEN RAISE; END IF; END; END IF;
 cap:=CASE tier WHEN 'starter' THEN 100 WHEN 'professional' THEN 500 ELSE 501 END;
 SELECT count(*) INTO used FROM jobs WHERE tenant_id=t;
 INSERT INTO jobs(tenant_id,title) SELECT t,'Test '||i FROM generate_series(used+1,cap) i;
 IF tier<>'enterprise' THEN BEGIN
 INSERT INTO jobs(tenant_id,title) VALUES(t,'outside');
 RAISE EXCEPTION 'job limit'; EXCEPTION WHEN check_violation THEN IF SQLERRM <> 'Workspace plan limit reached' THEN RAISE; END IF; END; END IF;
END LOOP;
UPDATE jobs SET status='completed' WHERE tenant_id=t AND title='Test 1';
IF (SELECT count(*) FROM workspace_tools WHERE tenant_id=k AND kind='followup')<>1 THEN RAISE EXCEPTION 'task'; END IF;
INSERT INTO workspace_tools(tenant_id,kind,actor,payload) VALUES(k,'staffAnswer','test','{"detail":"private","key":"hours"}'),(k,'publicAnswer','test','{"detail":"public","key":"hours"}');
IF (SELECT payload->>'detail' FROM workspace_tools WHERE tenant_id=k AND kind=ANY(ARRAY['publicAnswer']) AND payload->>'key'='hours')<>'public' THEN RAISE EXCEPTION 'answer'; END IF;
INSERT INTO customers(id,tenant_id,first_name,last_name) VALUES(cust,t,'Test','Synthetic');
INSERT INTO estimates(tenant_id,customer_id,total,status) VALUES(k,cust,320,'sent') RETURNING id INTO est;
UPDATE estimates SET status='approved',updated_at=now() WHERE id=est AND tenant_id=k AND customer_id=cust AND status='sent' AND date_trunc('milliseconds',updated_at)=date_trunc('milliseconds',now()) AND total=320 RETURNING id INTO out_id;
IF out_id IS DISTINCT FROM est THEN RAISE EXCEPTION 'approval'; END IF;
UPDATE runtime_owner_access_entitlements SET status='revoked' WHERE tenant_id=k;
IF EXISTS(SELECT 1 FROM runtime_owner_access_entitlements WHERE tenant_id=k AND status='active') THEN RAISE EXCEPTION 'revoke'; END IF;
END $$;
SELECT 'passed' result;
ROLLBACK;