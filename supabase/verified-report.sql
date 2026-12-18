-- Lencana UMKM terverifikasi + laporan pengguna.

alter table public.sj_profiles add column if not exists verified boolean not null default false;
alter table public.sj_profiles add column if not exists verified_at timestamptz;

-- Hanya admin yang bisa mengubah (kolom ini tidak ada di hak UPDATE pengguna).
create or replace function public.sj_admin_set_verified(p_user uuid, p_val boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.sj_is_admin() then raise exception 'tidak berhak'; end if;
  update public.sj_profiles set verified = p_val, verified_at = case when p_val then now() else null end where id = p_user;
  if p_val then perform public.sj_notify(p_user, 'sistem', 'Akun UMKM-mu terverifikasi', 'Lencana terverifikasi kini tampil di profil dan sisa-mu.', '/app/profil'); end if;
end $$;
revoke all on function public.sj_admin_set_verified(uuid, boolean) from public, anon;
grant execute on function public.sj_admin_set_verified(uuid, boolean) to authenticated;

-- Daftar id penjual terverifikasi (untuk lencana di kartu sisa).
create or replace function public.sj_verified_ids() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(id), '[]'::json) from public.sj_profiles where verified
$$;
revoke all on function public.sj_verified_ids() from public, anon;
grant execute on function public.sj_verified_ids() to authenticated;

-- Rating penjual + status terverifikasi.
create or replace function public.sj_seller_rating(p_seller uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('avg',coalesce(round(avg(rating),1),0),'count',count(*),
   'premium',coalesce((select premium_until>now() from public.sj_profiles where id=p_seller),false),
   'verified',coalesce((select verified from public.sj_profiles where id=p_seller),false),
   'reviews',coalesce((select json_agg(x) from (select rating,comment,reviewer_name,created_at from public.sj_reviews where seller_id=p_seller order by created_at desc limit 20) x),'[]'::json))
  from public.sj_reviews where seller_id=p_seller $$;

-- Direktori UMKM + status terverifikasi.
create or replace function public.sj_umkm_directory(p_q text default '') returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(x order by x.aktif desc, x.name), '[]'::json) from (
    select p.id, coalesce(nullif(p.business_name,''), nullif(p.full_name,''), 'UMKM') as name, nullif(p.business_type,'') as business_type, coalesce(nullif(p.city,''), (select l.city from public.sj_listings l where l.owner_id=p.id and l.city is not null order by l.created_at desc limit 1)) as city,
      (select count(*) from public.sj_listings l where l.owner_id=p.id and l.status='aktif') as aktif,
      (select round(avg(r.rating)::numeric,1) from public.sj_reviews r where r.seller_id=p.id) as rating,
      p.verified
    from public.sj_profiles p
    where (select auth.uid()) is not null and p.id <> (select auth.uid()) and p.role <> 'admin'
      and (nullif(p.business_name,'') is not null or exists(select 1 from public.sj_listings l where l.owner_id=p.id))
      and (coalesce(p_q,'')='' or coalesce(nullif(p.business_name,''), p.full_name,'') ilike '%'||p_q||'%' or coalesce(p.city,'') ilike '%'||p_q||'%')
  ) x $$;

-- Laporan
create table if not exists public.sj_reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null references public.sj_profiles(id) on delete cascade,
  listing_id bigint references public.sj_listings(id) on delete set null,
  target_user_id uuid references public.sj_profiles(id) on delete set null,
  reason text not null check (reason in ('spam','menipu','tidak_sesuai','terlarang','lainnya')),
  detail text check (char_length(detail) <= 500),
  status text not null default 'baru' check (status in ('baru','diproses','selesai','ditolak')),
  admin_note text check (char_length(admin_note) <= 500),
  created_at timestamptz not null default now(),
  check (listing_id is not null or target_user_id is not null)
);
create index if not exists sj_reports_status_idx on public.sj_reports(status, created_at desc);
create index if not exists sj_reports_reporter_idx on public.sj_reports(reporter_id, created_at desc);
create index if not exists sj_reports_listing_idx on public.sj_reports(listing_id);
create index if not exists sj_reports_target_idx on public.sj_reports(target_user_id);
alter table public.sj_reports enable row level security;
revoke all on public.sj_reports from anon, authenticated;
grant select on public.sj_reports to authenticated;
grant update (status, admin_note) on public.sj_reports to authenticated;
create policy "lihat laporan sendiri atau admin" on public.sj_reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.sj_is_admin()));
create policy "admin ubah laporan" on public.sj_reports for update to authenticated
  using ((select public.sj_is_admin())) with check ((select public.sj_is_admin()));

-- Kirim laporan: hanya lewat fungsi ini (ada batas dan pencegahan duplikat).
create or replace function public.sj_report(p_listing bigint, p_user uuid, p_reason text, p_detail text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); tgt uuid := p_user; n int;
begin
  if me is null then raise exception 'masuk dulu'; end if;
  if p_reason not in ('spam','menipu','tidak_sesuai','terlarang','lainnya') then raise exception 'alasan tidak valid'; end if;
  if p_listing is null and p_user is null then raise exception 'target kosong'; end if;
  if p_listing is not null then
    select owner_id into tgt from public.sj_listings where id = p_listing;
    if not found then raise exception 'sisa tidak ditemukan'; end if;
  end if;
  if tgt = me then raise exception 'tidak bisa melaporkan diri sendiri'; end if;
  select count(*) into n from public.sj_reports where reporter_id = me and created_at > now() - interval '24 hours';
  if n >= 5 then raise exception 'batas laporan harian tercapai, coba lagi besok'; end if;
  if exists (select 1 from public.sj_reports where reporter_id = me and status in ('baru','diproses')
             and listing_id is not distinct from p_listing and target_user_id is not distinct from tgt) then
    raise exception 'kamu sudah melaporkan ini, tim kami sedang memeriksa';
  end if;
  insert into public.sj_reports(reporter_id, listing_id, target_user_id, reason, detail)
  values (me, p_listing, tgt, p_reason, nullif(left(trim(coalesce(p_detail,'')), 500), ''));
  insert into public.sj_notifications(user_id, kind, title, body, link)
  select id, 'sistem', 'Laporan baru', 'Ada laporan pengguna yang perlu diperiksa.', '/sisajadiadmin' from public.sj_profiles where role = 'admin';
end $$;
revoke all on function public.sj_report(bigint, uuid, text, text) from public, anon;
grant execute on function public.sj_report(bigint, uuid, text, text) to authenticated;
