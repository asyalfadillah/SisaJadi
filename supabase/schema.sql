-- Skema SisaJadi (tabel berawalan sj_). Sudah diterapkan lewat migrasi "sisajadi_schema".
-- Ringkas: sj_profiles, sj_listings, sj_favorites, sj_requests, sj_rewards, sj_redemptions,
-- sj_points_log, sj_admin_emails + RPC sj_ensure_profile, sj_respond_request, sj_redeem,
-- sj_admin_set_role, sj_stats. RLS aktif di semua tabel.
-- Admin: tambahkan email ke tabel sj_admin_emails, lalu akun itu login (otomatis jadi admin).
--   insert into public.sj_admin_emails values ('email@anda.com');

-- ===== Index foreign key & batas sj_log_event (2026-12-02) =====
create index if not exists sj_communities_created_by_idx on public.sj_communities(created_by);
create index if not exists sj_community_members_user_id_idx on public.sj_community_members(user_id);
create index if not exists sj_fav_sellers_seller_id_idx on public.sj_fav_sellers(seller_id);
create index if not exists sj_favorites_listing_id_idx on public.sj_favorites(listing_id);
create index if not exists sj_messages_sender_id_idx on public.sj_messages(sender_id);
create index if not exists sj_mission_claims_mission_id_idx on public.sj_mission_claims(mission_id);
create index if not exists sj_pickups_requester_id_idx on public.sj_pickups(requester_id);
create index if not exists sj_pickups_seller_id_idx on public.sj_pickups(seller_id);
create index if not exists sj_posts_parent_id_idx on public.sj_posts(parent_id);
create index if not exists sj_posts_user_id_idx on public.sj_posts(user_id);
create index if not exists sj_purchases_user_id_idx on public.sj_purchases(user_id);
create index if not exists sj_redemptions_reward_id_idx on public.sj_redemptions(reward_id);
create index if not exists sj_reviews_reviewer_id_idx on public.sj_reviews(reviewer_id);
create index if not exists sj_support_messages_user_id_idx on public.sj_support_messages(user_id);
create index if not exists sj_events_user_kind_time_idx on public.sj_events(user_id, kind, created_at desc);

create or replace function public.sj_log_event(p_kind text)
returns void language plpgsql security definer set search_path to '' as $function$
declare uid uuid := (select auth.uid());
begin
  if p_kind not in ('share') then raise exception 'event tidak valid'; end if;
  if uid is null then return; end if;
  if (select count(*) from public.sj_events where user_id = uid and kind = p_kind and created_at > now() - interval '1 hour') >= 30 then return; end if;
  insert into public.sj_events(user_id, kind) values (uid, p_kind);
end
$function$;
