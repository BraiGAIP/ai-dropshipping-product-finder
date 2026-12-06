-- Self-check for apply_revenuecat_event. Rolls back everything by raising at the end.
-- Expected: RESULT: applied,duplicate,active,applied,true,applied,cancelled,true,applied,expired,false,applied,5,ignored,no_user
do $$
declare u uuid := gen_random_uuid(); r text := ''; s public.user_subscriptions; p public.profiles;
  fut bigint := (extract(epoch from now() + interval '30 days')*1000)::bigint;
  past bigint := (extract(epoch from now() - interval '1 day')*1000)::bigint;
  ent jsonb := jsonb_build_array('pro_access');
begin
  insert into auth.users (id, email) values (u, 'selftest@example.invalid');
  r := r || public.apply_revenuecat_event(jsonb_build_object('id','e1','type','INITIAL_PURCHASE','app_user_id',u,'entitlement_ids',ent,'product_id','pro_monthly','expiration_at_ms',fut)) || ',';
  r := r || public.apply_revenuecat_event(jsonb_build_object('id','e1','type','INITIAL_PURCHASE','app_user_id',u,'entitlement_ids',ent,'expiration_at_ms',fut)) || ',';
  select * into s from public.user_subscriptions where user_id = u; r := r || s.status || ',';
  -- stale renewal via alias must not shorten access
  r := r || public.apply_revenuecat_event(jsonb_build_object('id','e2','type','RENEWAL','app_user_id','$RCAnonymousID:x','aliases',jsonb_build_array(u::text),'entitlement_ids',ent,'expiration_at_ms',past)) || ',';
  r := r || public.has_pro(u)::text || ',';
  -- cancel = keeps access until period end
  r := r || public.apply_revenuecat_event(jsonb_build_object('id','e3','type','CANCELLATION','app_user_id',u,'entitlement_ids',ent,'expiration_at_ms',fut)) || ',';
  select * into s from public.user_subscriptions where user_id = u; r := r || s.status || ',' || public.has_pro(u)::text || ',';
  r := r || public.apply_revenuecat_event(jsonb_build_object('id','e4','type','EXPIRATION','app_user_id',u,'entitlement_ids',ent,'expiration_at_ms',past)) || ',';
  select * into s from public.user_subscriptions where user_id = u; r := r || s.status || ',' || public.has_pro(u)::text || ',';
  r := r || public.apply_revenuecat_event(jsonb_build_object('id','e5','type','NON_RENEWING_PURCHASE','app_user_id',u,'product_id','credits_5_pack')) || ',';
  select * into p from public.profiles where id = u; r := r || p.credits || ',';
  r := r || public.apply_revenuecat_event(jsonb_build_object('id','e6','type','NON_RENEWING_PURCHASE','app_user_id',u,'product_id','other')) || ',';
  r := r || public.apply_revenuecat_event(jsonb_build_object('id','e7','type','TEST','app_user_id','nobody'));
  raise exception 'RESULT: %', r;
end $$;
