-- Asisten bantuan otomatis: menjawab dari artikel sj_help (bisa diubah admin). Jawaban dibuat di server, tidak bisa dipalsukan klien.
alter table public.sj_help add column if not exists keywords text not null default '';
alter table public.sj_support_chat add column if not exists from_bot boolean not null default false;
alter table public.sj_support_chat add column if not exists bot_article bigint references public.sj_help(id) on delete set null;

create or replace function public.sj_support_bot_reply(p_kind text, p_article bigint default null)
returns public.sj_support_chat language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); h public.sj_help; b text; r public.sj_support_chat;
begin
  if me is null then raise exception 'Silakan masuk dulu'; end if;
  if p_kind not in ('jawab','mungkin','teruskan') then raise exception 'Jenis tidak dikenal'; end if;
  if (select count(*) from public.sj_support_chat where user_id = me and from_bot and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Terlalu banyak balasan otomatis. Tunggu admin membalas ya.';
  end if;
  if p_kind = 'teruskan' then
    b := 'Pesanmu sudah diteruskan ke admin. Admin akan membalas di sini.';
  else
    select * into h from public.sj_help where id = p_article and active;
    if not found then raise exception 'Artikel tidak ditemukan'; end if;
    b := case when p_kind = 'mungkin' then 'Mungkin ini yang kamu maksud: ' else '' end || h.title || E'\n' ||
      (select string_agg(n || '. ' || s, E'\n' order by n) from (select row_number() over () n, s from regexp_split_to_table(h.steps, E'\n') s where btrim(s) <> '') x) ||
      E'\n\nPesanmu tetap diteruskan ke admin kalau kamu masih butuh bantuan.';
  end if;
  insert into public.sj_support_chat(user_id, sender_id, from_admin, from_bot, bot_article, body, read_at)
    values (me, me, false, true, case when p_kind = 'teruskan' then null else h.id end, b, now()) returning * into r;
  return r;
end $$;
revoke all on function public.sj_support_bot_reply(text, bigint) from public, anon;
grant execute on function public.sj_support_bot_reply(text, bigint) to authenticated;

insert into public.sj_help(category, title, steps, active, keywords)
select * from (values
 ('Transaksi','Cara barter sisa', E'Buka detail sisa yang bertipe Barter.\nTekan tombol ajukan, lalu tulis barang yang kamu tawarkan.\nTunggu penyedia menerima atau menolak. Kamu dapat notifikasi.', true, 'tukar menukar tukar barang barter'),
 ('Transaksi','Cara mendapatkan sisa donasi', E'Buka detail sisa yang bertipe Donasi.\nTekan Ajukan Request dan jelaskan kebutuhanmu.\nTunggu penyedia menyetujui.', true, 'gratis sumbangan donasi cuma-cuma'),
 ('Akun','Lupa kata sandi', E'Di halaman Masuk, tekan Lupa kata sandi.\nIsi email akunmu lalu kirim.\nBuka email, klik tautannya, lalu buat kata sandi baru.', true, 'lupa password reset sandi ganti sandi password'),
 ('Akun','Email verifikasi belum masuk', E'Cek folder Spam atau Promosi di email kamu.\nDi layar Verifikasi emailmu dulu, tekan kirim ulang (ada jeda 60 detik).\nPastikan alamat email benar. Kalau salah, daftar ulang dengan email yang benar.', true, 'verifikasi email konfirmasi tidak ada email email tidak masuk tautan link'),
 ('Penyedia','Cara menarik saldo', E'Pilih mode Penyedia lalu buka Dompet.\nTekan Tarik saldo dan isi jumlah yang ingin ditarik.\nPastikan data rekening di profil sudah benar.', true, 'tarik cairkan penarikan saldo rekening withdraw uang'),
 ('Penyedia','Apa itu Premium', E'Premium menurunkan fee layanan dan menampilkan lencana Premium di sisa-mu.\nBuka menu Premium di mode Penyedia lalu pilih durasi.', true, 'premium langganan lencana fee biaya layanan'),
 ('Transaksi','Cara mencari bahan yang dibutuhkan', E'Buka Kebutuhan Saya.\nTulis barang yang kamu cari, jumlah, dan batas harga.\nLihat sisa yang cocok. Kamu juga dapat notifikasi kalau ada sisa baru yang cocok.', true, 'cari kebutuhan mencari bahan rekomendasi cocok matching'),
 ('Transaksi','Cara menghubungi penjual', E'Buka detail sisa atau menu UMKM.\nTekan Chat.\nBalasan penjual muncul di menu Pesan.', true, 'chat penjual tanya hubungi umkm pesan'),
 ('Penyedia','Cara melihat pembeli yang cocok', E'Pilih mode Penyedia lalu buka Pembeli Cocok.\nBuka salah satu sisa untuk melihat pembeli yang kebutuhannya sesuai.\nTekan Chat untuk menghubungi pembeli.', true, 'pembeli cocok calon pembeli leads cari pembeli'),
 ('Akun','Cara menghapus akun', E'Buka Profil.\nCari menu Hapus Akun.\nIkuti konfirmasinya. Data akun akan dihapus permanen.', true, 'hapus akun tutup akun delete')
) v(category,title,steps,active,keywords)
where not exists (select 1 from public.sj_help h where h.title = v.title);

update public.sj_help set keywords = case id
 when 1 then 'profil usaha edit profil ubah data akun nama usaha'
 when 2 then 'request ajukan minta beli membeli pesan order'
 when 3 then 'bayar pembayaran pickup kurir ambil antar jemput terima pesanan'
 when 4 then 'eco point poin dapat poin misi check-in'
 when 5 then 'reward voucher tukar poin hadiah'
 when 6 then 'jual sisa unggah upload posting jual produksi'
 end where id between 1 and 6 and keywords = '';

-- Konfirmasi ke admin: pesan yang dijawab asisten ditahan (to_admin=false) sampai pengguna memilih "Hubungi admin langsung".
-- Lihat migrasi asisten_konfirmasi_admin: kolom to_admin, bot_kind, fungsi sj_support_escalate() dan sj_support_done().
