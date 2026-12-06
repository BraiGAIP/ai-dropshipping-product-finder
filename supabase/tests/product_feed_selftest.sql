-- Self-check for get_feed / unlock_product. Rolls back by raising at the end.
-- Expected: RESULT: 4,true,Locked product,,true,true,false,Gadget A,23.49,true,true,false,1,1,Kid C
do $$
declare u uuid := gen_random_uuid(); a uuid; b uuid; c uuid; d uuid; r text := ''; f record;
begin
  insert into auth.users (id, email) values (u, 'feedtest@example.invalid');
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  insert into public.scanned_products (source, source_url, title, niche, landed_cost, suggested_price, growth_7d, true_score_total, fulfillment, images)
    values ('t','u1','Gadget A','smart_gadgets',11.50,34.99,340,92,'usa',array['i1','i2']) returning id into a;
  insert into public.scanned_products (source, source_url, title, niche, landed_cost, suggested_price, growth_7d, true_score_total, fulfillment)
    values ('t','u2','Pet B','pets',5,9,20,60,'china') returning id into b;
  insert into public.scanned_products (source, source_url, title, niche, landed_cost, suggested_price, growth_7d, true_score_total, fulfillment)
    values ('t','u3','Kid C','kids',4,20,500,75,'eu') returning id into c;
  insert into public.scanned_products (source, source_url, title, niche, landed_cost, suggested_price, growth_7d, true_score_total, fulfillment)
    values ('t','u4','Beauty D','health_beauty',3,15,50,70,'usa') returning id into d;

  r := r || (select count(*) from public.get_feed()) || ',';
  select * into f from public.get_feed() limit 1;                        -- top score = Gadget A, locked
  r := r || f.locked || ',' || f.title || ',' || coalesce(f.profit::text, '') || ',' || (array_length(f.images, 1) = 1) || ',';
  r := r || public.unlock_product(a) || ',';                             -- scan 1
  select * into f from public.get_feed() limit 1;
  r := r || f.locked || ',' || f.title || ',' || f.profit || ',';
  r := r || public.unlock_product(b) || ',' || public.unlock_product(c) || ',';  -- scans 2, 3
  r := r || public.unlock_product(d) || ',';                             -- 4th: weekly limit -> false
  r := r || (select count(*) from public.get_feed(p_min_score => 80)) || ',';
  r := r || (select count(*) from public.get_feed(p_fulfillment => array['eu'])) || ',';
  r := r || (select title from public.get_feed(p_sort => 'growth') limit 1);
  raise exception 'RESULT: %', r;
end $$;
