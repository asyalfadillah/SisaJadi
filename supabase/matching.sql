-- Pencocokan kebutuhan pembeli <-> sisa penyedia (skor berbobot, tanpa LLM).
create extension if not exists pg_trgm with schema extensions;

create table if not exists public.sj_wants (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.sj_profiles(id) on delete cascade,
  item text not null check (char_length(btrim(item)) between 2 and 80),
  category text,
  qty numeric check (qty is null or qty > 0),
  unit text,
  max_price integer check (max_price is null or max_price >= 0),
  mode text check (mode is null or mode in ('Jual','Barter','Donasi')),
  city text,
  lat double precision, lng double precision,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists sj_wants_user_idx on public.sj_wants(user_id) where active;
alter table public.sj_wants enable row level security;
drop policy if exists "pemilik kelola kebutuhan" on public.sj_wants;
create policy "pemilik kelola kebutuhan" on public.sj_wants for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Catatan pasangan yang sudah diberi notifikasi (cegah spam). Tanpa policy = hanya fungsi definer.
create table if not exists public.sj_match_seen (
  want_id bigint not null references public.sj_wants(id) on delete cascade,
  listing_id bigint not null references public.sj_listings(id) on delete cascade,
  primary key (want_id, listing_id)
);
alter table public.sj_match_seen enable row level security;

-- Maksimal 5 kebutuhan aktif per pengguna.
create or replace function public.sj_wants_limit() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.active and (select count(*) from public.sj_wants where user_id = new.user_id and active and id is distinct from new.id) >= 5 then
    raise exception 'Maksimal 5 kebutuhan aktif. Hapus atau nonaktifkan salah satu dulu.';
  end if;
  return new;
end $$;
drop trigger if exists sj_wants_limit on public.sj_wants;
create trigger sj_wants_limit before insert or update on public.sj_wants for each row execute function public.sj_wants_limit();

-- Skor 0-100 dan alasannya. Bobot: nama/kata 40, kategori 25, jarak 15, jumlah 12, harga 8.
create or replace function public.sj_match_pair(w public.sj_wants, l public.sj_listings)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  hay text := lower(coalesce(l.title,'') || ' ' || coalesce(l.description,'') || ' ' || coalesce(l.need,'') || ' ' || coalesce(l.category,''));
  toks text[]; tok text; hit int := 0; n int := 0;
  t numeric; cat numeric := 0; d numeric; q numeric; p numeric; km numeric; score int; r text[] := '{}';
begin
  if l.status <> 'aktif' or l.owner_id = w.user_id or not w.active then return null; end if;
  if w.mode is not null and w.mode <> l.mode then return null; end if;
  select coalesce(array_agg(x), '{}') into toks from regexp_split_to_table(lower(w.item), '[^a-z0-9]+') x where char_length(x) >= 3;
  foreach tok in array toks loop n := n + 1; if hay like '%' || tok || '%' then hit := hit + 1; end if; end loop;
  t := greatest(case when n = 0 then 0 else hit::numeric / n end,
                least(1, extensions.word_similarity(lower(w.item), lower(coalesce(l.title,'') || ' ' || coalesce(l.description,'')))));
  if w.category is not null and w.category = l.category then cat := 1; end if;
  if not (t >= 0.34 or (cat = 1 and t >= 0.15)) then return null; end if;
  if t >= 0.6 then r := array_append(r, ('Nama barang cocok')::text); elsif t >= 0.34 then r := array_append(r, ('Mirip dengan yang dicari')::text); end if;
  if cat = 1 then r := array_append(r, ('Kategori sama')::text); end if;
  km := public.sj_km(w.lat, w.lng, l.lat, l.lng);
  if km is not null then
    d := greatest(0, least(1, (100 - km) / 90.0));
    if km <= 25 then r := array_append(r, (('Dekat (' || replace(round(km, 1)::text, '.', ',') || ' km)'))::text); end if;
  elsif w.city is not null and l.city is not null and lower(w.city) = lower(l.city) then d := 0.7; r := array_append(r, ('Satu kota')::text);
  else d := 0.3; end if;
  q := case when w.qty is null then 1 else least(1, coalesce(l.quantity, 0) / w.qty) end;
  if w.qty is not null and q >= 1 then r := array_append(r, ('Jumlah mencukupi')::text); end if;
  p := case when l.mode <> 'Jual' or w.max_price is null then 1 when l.price <= w.max_price then 1 else 0 end;
  if l.mode <> 'Jual' then r := array_append(r, (l.mode)::text); elsif w.max_price is not null and p = 1 then r := array_append(r, ('Harga sesuai')::text); end if;
  score := round(40 * t + 25 * cat + 15 * d + 12 * q + 8 * p);
  if score < 45 then return null; end if;
  return jsonb_build_object('score', score, 'reasons', to_jsonb(r));
end $$;
revoke all on function public.sj_match_pair(public.sj_wants, public.sj_listings) from public, anon, authenticated;

-- Pembeli: kebutuhanku + 5 sisa paling cocok untuk tiap kebutuhan.
create or replace function public.sj_my_matches() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('want', to_jsonb(w), 'matches', coalesce((
    select jsonb_agg(m.j order by (m.j->>'score')::int desc) from (
      select to_jsonb(l) - 'description' - 'need' - 'address' || jsonb_build_object('score', x->'score', 'reasons', x->'reasons') j
      from public.sj_listings l, lateral public.sj_match_pair(w, l) x
      where x is not null order by (x->>'score')::int desc, l.created_at desc limit 5) m), '[]'::jsonb)
  ) order by w.created_at desc), '[]'::jsonb)
  from public.sj_wants w where w.user_id = (select auth.uid()) and w.active;
$$;

-- Penyedia: pembeli yang kebutuhannya cocok dengan satu sisa milikku.
create or replace function public.sj_listing_leads(p_listing bigint) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare l public.sj_listings; res jsonb;
begin
  select * into l from public.sj_listings where id = p_listing and owner_id = (select auth.uid());
  if not found then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(jsonb_build_object('want_id', w.id, 'user_id', w.user_id, 'name', coalesce(nullif(p.business_name,''), p.full_name, 'Pembeli'),
      'city', coalesce(w.city, p.city), 'item', w.item, 'qty', w.qty, 'unit', w.unit, 'max_price', w.max_price, 'mode', w.mode,
      'score', (x->>'score')::int, 'reasons', x->'reasons') order by (x->>'score')::int desc), '[]'::jsonb) into res
  from public.sj_wants w join public.sj_profiles p on p.id = w.user_id, lateral public.sj_match_pair(w, l) x
  where x is not null and p.role <> 'admin';
  return res;
end $$;

-- Penyedia: jumlah pembeli cocok untuk tiap sisa aktifku.
create or replace function public.sj_lead_counts() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(l.id::text, c.n), '{}'::jsonb) from public.sj_listings l,
  lateral (select count(*) n from public.sj_wants w where public.sj_match_pair(w, l) is not null) c
  where l.owner_id = (select auth.uid()) and l.status = 'aktif' and c.n > 0;
$$;

-- Notifikasi dua arah (skor >= 60, sekali per pasangan).
create or replace function public.sj_match_on_listing() returns trigger language plpgsql security definer set search_path = '' as $$
declare w public.sj_wants; x jsonb;
begin
  if new.status <> 'aktif' then return new; end if;
  for w in select * from public.sj_wants where active and user_id <> new.owner_id order by created_at desc limit 200 loop
    x := public.sj_match_pair(w, new);
    if x is not null and (x->>'score')::int >= 60 then
      insert into public.sj_match_seen(want_id, listing_id) values (w.id, new.id) on conflict do nothing;
      if found then perform public.sj_notify(w.user_id, 'sistem', 'Ada sisa yang cocok dengan kebutuhanmu', new.title || ' · ' || (x->>'score') || '% cocok', '/app/sisa/' || new.id); end if;
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists sj_match_on_listing on public.sj_listings;
create trigger sj_match_on_listing after insert on public.sj_listings for each row execute function public.sj_match_on_listing();

create or replace function public.sj_match_on_want() returns trigger language plpgsql security definer set search_path = '' as $$
declare l public.sj_listings; x jsonb; sent int := 0;
begin
  if not new.active then return new; end if;
  for l in select * from public.sj_listings where status = 'aktif' and owner_id <> new.user_id order by created_at desc limit 200 loop
    exit when sent >= 3;
    x := public.sj_match_pair(new, l);
    if x is not null and (x->>'score')::int >= 60 then
      insert into public.sj_match_seen(want_id, listing_id) values (new.id, l.id) on conflict do nothing;
      if found then sent := sent + 1; perform public.sj_notify(l.owner_id, 'sistem', 'Ada pembeli yang mencari sisa seperti milikmu', l.title || ' · dicari: ' || new.item, '/app/pembeli-cocok'); end if;
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists sj_match_on_want on public.sj_wants;
create trigger sj_match_on_want after insert on public.sj_wants for each row execute function public.sj_match_on_want();

revoke all on function public.sj_match_on_listing(), public.sj_match_on_want(), public.sj_wants_limit() from public, anon, authenticated;
revoke all on function public.sj_my_matches(), public.sj_listing_leads(bigint), public.sj_lead_counts() from public, anon;
grant execute on function public.sj_my_matches(), public.sj_listing_leads(bigint), public.sj_lead_counts() to authenticated;
