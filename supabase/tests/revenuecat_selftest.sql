-- Self-check for apply_revenuecat_event. Rolls back everything by raising at the end.
-- Expected: RESULT: applied,duplicate,pro,applied,true,applied,free,applied,5,no_user
do $$
declare u uuid := gen_random_uuid(); r text := ''; p public.profiles; future bigint := (extract(epoch from now() + interval '30 days')*1000)::bigint; past bigint := (extract(epoch from now() - interval '1 day')*1000)::bigint;
begin
  insert into auth.users (id, email) values (u, 'selftest@example.invalid');
  r := r || public.apply_revenuecat_event(jsonb_build_object('id','e1','type','INITIAL_PURCHASE','app_user_id',u,'entitlement_ids',jsonb_build_array('pro'),'expiration_at_ms',future)) || ',';
  r := r || public.apply_revenuecat_event(jsonb_build_object('id','e1','type','INITIAL_PURCHASE','app_user_id',u,'entitlement_ids',jsonb_build_array('pro'),'expiration_at_ms',future)) || ',';
  select * into p from public.profiles where id = u; r := r || p.plan || ',';
  r := r || public.apply_revenuecat_event(jsonb_build_object('id','e2','type','RENEWAL','app_user_id','$RCAnonymousID:x','aliases',jsonb_build_array(u::text),'entitlement_ids',jsonb_build_array('pro'),'expiration_at_ms',past)) || ',';
  select * into p from public.profiles where id = u; r := r || (p.pro_expires_at > now())::text || ',';
  r := r || public.apply_revenuecat_event(jsonb_build_object('id','e3','type','EXPIRATION','app_user_id',u,'entitlement_ids',jsonb_build_array('pro'),'expiration_at_ms',past)) || ',';
  select * into p from public.profiles where id = u; r := r || p.plan || ',';
  r := r || public.apply_revenuecat_event(jsonb_build_object('id','e4','type','NON_RENEWING_PURCHASE','app_user_id',u,'product_id','audit_credits_5')) || ',';
  select * into p from public.profiles where id = u; r := r || p.credits || ',';
  r := r || public.apply_revenuecat_event(jsonb_build_object('id','e5','type','TEST','app_user_id','nobody'));
  raise exception 'RESULT: %', r;
end $$;
