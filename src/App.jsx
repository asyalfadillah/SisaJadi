import { lazy, Suspense } from 'react'
import { Route, Routes, Navigate, useLocation } from 'react-router-dom'
import Verifikasi from './pages/Verifikasi'
import { isHuman } from './human'
import Landing from './pages/Landing'
import Auth from './pages/Auth'
import PwaLaunch from './components/PwaLaunch'
import AppLayout from './pages/AppLayout'

// Halaman dimuat saat dibutuhkan agar unduhan awal kecil.
const L = (load, name) => lazy(() => load().then((m) => ({ default: name ? m[name] : m.default })))
const Umkm = L(() => import('./pages/Umkm'))
const SisaPublik = L(() => import('./pages/Publik'), 'SisaPublik')
const TokoPublik = L(() => import('./pages/Publik'), 'TokoPublik')
const AkunTerverifikasi = lazy(() => import('./pages/AkunTerverifikasi'))
const TentangPublik = lazy(() => import('./pages/Tentang'))
const PrivasiPublik = L(() => import('./pages/PrivasiPublik'))
const Home = L(() => import('./pages/Home'))
const Explore = L(() => import('./pages/Explore'))
const Categories = L(() => import('./pages/Categories'), 'Categories')
const CategoryItems = L(() => import('./pages/Categories'), 'CategoryItems')
const MapPage = L(() => import('./pages/MapPage'))
const Detail = L(() => import('./pages/Detail'))
const RequestSisa = L(() => import('./pages/RequestFlow'), 'RequestSisa')
const KonfirmasiRequest = L(() => import('./pages/RequestFlow'), 'KonfirmasiRequest')
const PenawaranBarter = L(() => import('./pages/RequestFlow'), 'PenawaranBarter')
const RequestBerhasil = L(() => import('./pages/RequestFlow'), 'RequestBerhasil')
const Sell = L(() => import('./pages/Listings'), 'Sell')
const ListingPublished = L(() => import('./pages/Listings'), 'ListingPublished')
const ListingView = L(() => import('./pages/Listings'), 'ListingView')
const Requests = L(() => import('./pages/Requests'))
const ChatList = L(() => import('./pages/Chat'), 'ChatList')
const ChatRoom = L(() => import('./pages/Chat'), 'ChatRoom')
const Notifikasi = L(() => import('./pages/Chat'), 'Notifikasi')
const JadwalPickup = L(() => import('./pages/Pickup'), 'JadwalPickup')
const KonfirmasiPickup = L(() => import('./pages/Pickup'), 'KonfirmasiPickup')
const DetailPickup = L(() => import('./pages/Pickup'), 'DetailPickup')
const Misi = L(() => import('./pages/Missions'), 'Misi')
const DetailMisi = L(() => import('./pages/Missions'), 'DetailMisi')
const RiwayatMisi = L(() => import('./pages/Missions'), 'RiwayatMisi')
const PengaturanMisi = L(() => import('./pages/Missions'), 'PengaturanMisi')
const Streak = L(() => import('./pages/Missions'), 'Streak')
const Pantau = lazy(() => import('./pages/Pantau'))
const Favorites = L(() => import('./pages/Social'), 'Favorites')
const Peringkat = L(() => import('./pages/Social'), 'Peringkat')
const Komunitas = L(() => import('./pages/Social'), 'Komunitas')
const PapanKomunitas = L(() => import('./pages/Social'), 'PapanKomunitas')
const DetailKomunitas = L(() => import('./pages/Social'), 'DetailKomunitas')
const EcoPoint = L(() => import('./pages/EcoPoint'))
const Reward = L(() => import('./pages/EcoPoint'), 'Reward')
const DetailReward = L(() => import('./pages/EcoPoint'), 'DetailReward')
const Voucher = L(() => import('./pages/EcoPoint'), 'Voucher')
const Lencana = L(() => import('./pages/EcoPoint'), 'Lencana')
const Dampak = L(() => import('./pages/EcoPoint'), 'Dampak')
const RingkasanDampak = L(() => import('./pages/EcoPoint'), 'RingkasanDampak')
const RiwayatDampak = L(() => import('./pages/EcoPoint'), 'RiwayatDampak')
const RincianDampak = L(() => import('./pages/EcoPoint'), 'RincianDampak')
const Sertifikat = L(() => import('./pages/EcoPoint'), 'Sertifikat')
const Ide = L(() => import('./pages/More'), 'Ide')
const HasilIde = L(() => import('./pages/More'), 'HasilIde')
const Bantuan = L(() => import('./pages/More'), 'Bantuan')
const DetailBantuan = L(() => import('./pages/More'), 'DetailBantuan')
const ChatAdmin = lazy(() => import('./pages/SupportChat'))
const Hubungi = L(() => import('./pages/More'), 'Hubungi')
const Profile = L(() => import('./pages/More'), 'Profile')
const EditProfil = L(() => import('./pages/More'), 'EditProfil')
const Pengaturan = L(() => import('./pages/More'), 'Pengaturan')
const PengNotif = L(() => import('./pages/More'), 'PengNotif')
const Privasi = L(() => import('./pages/More'), 'Privasi')
const Tentang = L(() => import('./pages/More'), 'Tentang')
const Onboarding = L(() => import('./pages/More'), 'Onboarding')
const AdminKeuangan = L(() => import('./pages/AdminKeuangan'))
const AturSandi = L(() => import('./pages/Sandi'), 'AturSandi')
const GantiSandi = L(() => import('./pages/Sandi'), 'GantiSandi')
const Admin = L(() => import('./pages/Admin'))
const Penyedia = L(() => import('./pages/Penyedia'))
const UbahPesanan = lazy(() => import('./pages/UbahPesanan'))
const Checkout = L(() => import('./pages/Pembayaran'), 'Checkout')
const DaftarPembayaran = L(() => import('./pages/Pembayaran'), 'DaftarPembayaran')
const DetailPembayaran = L(() => import('./pages/Pembayaran'), 'DetailPembayaran')
const Dompet = L(() => import('./pages/Pembayaran'), 'Dompet')
const Premium = L(() => import('./pages/Premium'))

// Pengunjung biasa harus lolos verifikasi dulu, mulai dari halaman pertama. Kecuali /akun-terverifikasi
// (tujuan link email). Mesin pencari tidak bisa mengisi Turnstile, jadi untuk halaman informasi saja
// (bukan login/aplikasi) crawler resmi dibiarkan membaca langsung.
const BEBAS = ['/akun-terverifikasi']
const INFO = ['/', '/tentang', '/privasi']
const CRAWLER = /googlebot|google-inspectiontool|bingbot|bingpreview|msnbot|slurp|duckduckbot|applebot|yandexbot|baiduspider|facebookexternalhit|twitterbot|linkedinbot|whatsapp|telegrambot/i
const isCrawler = () => { try { return CRAWLER.test(navigator.userAgent) } catch { return false } }

function AppRoutes() {
  const loc = useLocation()
  // Gerbang verifikasi: semua halaman butuh verifikasi sekali per tab (lihat BEBAS / INFO di atas).
  if (loc.pathname !== '/verifikasi' && !BEBAS.includes(loc.pathname) && !((INFO.includes(loc.pathname) || /^\/(sisa|umkm)\/[\w-]+$/.test(loc.pathname)) && isCrawler()) && !isHuman()) return <Navigate to={'/verifikasi?next=' + encodeURIComponent(loc.pathname + loc.search)} replace />
  return (
    <Suspense fallback={<div style={{ minHeight: '60vh' }} aria-busy="true" />}>
    <Routes>
      <Route path="/verifikasi" element={<Verifikasi />} />
      <Route path="/" element={<Landing />} />
      <Route path="/masuk" element={<Auth />} />
      <Route path="/sisa/:id" element={<SisaPublik />} />
      <Route path="/umkm/:id" element={<TokoPublik />} />
      <Route path="/atur-sandi" element={<AturSandi />} />
      <Route path="/sisajadiadmin" element={<AdminKeuangan />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/app" element={<AppLayout />}>
        <Route index element={<Home />} />
        <Route path="jelajahi" element={<Explore />} />
        <Route path="kategori" element={<Categories />} />
        <Route path="kategori/:name" element={<CategoryItems />} />
        <Route path="peta" element={<MapPage />} />
        <Route path="sisa/:id" element={<Detail />} />
        <Route path="sisa/:id/request" element={<RequestSisa />} />
        <Route path="sisa/:id/konfirmasi" element={<KonfirmasiRequest />} />
        <Route path="sisa/:id/barter" element={<PenawaranBarter />} />
        <Route path="request-berhasil/:id" element={<RequestBerhasil />} />
        <Route path="jual" element={<Sell />} />
        <Route path="listing/:id" element={<ListingView />} />
        <Route path="listing/:id/edit" element={<Sell />} />
        <Route path="listing-terbit/:id" element={<ListingPublished />} />
        <Route path="favorit" element={<Favorites />} />
        <Route path="pantau" element={<Pantau />} />
        <Route path="permintaan" element={<Requests />} />
        <Route path="chat" element={<ChatList />} />
        <Route path="umkm" element={<Umkm />} />
        <Route path="chat/:id" element={<ChatRoom />} />
        <Route path="notifikasi" element={<Notifikasi />} />
        <Route path="pickup/jadwal/:requestId" element={<JadwalPickup />} />
        <Route path="pickup/konfirmasi/:requestId" element={<KonfirmasiPickup />} />
        <Route path="pickup/:id" element={<DetailPickup />} />
        <Route path="misi" element={<Misi />} />
        <Route path="misi/streak" element={<Streak />} />
        <Route path="misi/riwayat" element={<RiwayatMisi />} />
        <Route path="misi/pengaturan" element={<PengaturanMisi />} />
        <Route path="misi/:id" element={<DetailMisi />} />
        <Route path="peringkat" element={<Peringkat />} />
        <Route path="komunitas" element={<Komunitas />} />
        <Route path="komunitas/papan" element={<PapanKomunitas />} />
        <Route path="komunitas/:id" element={<DetailKomunitas />} />
        <Route path="eco-point" element={<EcoPoint />} />
        <Route path="reward" element={<Reward />} />
        <Route path="reward/:id" element={<DetailReward />} />
        <Route path="voucher" element={<Voucher />} />
        <Route path="lencana" element={<Lencana />} />
        <Route path="dampak" element={<Dampak />} />
        <Route path="dampak/ringkasan" element={<RingkasanDampak />} />
        <Route path="dampak/riwayat" element={<RiwayatDampak />} />
        <Route path="dampak/rincian" element={<RincianDampak />} />
        <Route path="dampak/sertifikat" element={<Sertifikat />} />
        <Route path="ide" element={<Ide />} />
        <Route path="ide/hasil" element={<HasilIde />} />
        <Route path="bantuan" element={<Bantuan />} />
        <Route path="bantuan/hubungi" element={<Hubungi />} />
        <Route path="bantuan/chat" element={<ChatAdmin />} />
        <Route path="bantuan/:id" element={<DetailBantuan />} />
        <Route path="profil" element={<Profile />} />
        <Route path="profil/edit" element={<EditProfil />} />
        <Route path="pengaturan" element={<Pengaturan />} />
        <Route path="pengaturan/notifikasi" element={<PengNotif />} />
        <Route path="pengaturan/sandi" element={<GantiSandi />} />
        <Route path="pengaturan/privasi" element={<Privasi />} />
        <Route path="pengaturan/tentang" element={<Tentang />} />
        <Route path="premium" element={<Premium />} />
        <Route path="penyedia" element={<Penyedia />} />
        <Route path="bayar/:requestId" element={<Checkout />} />
        <Route path="ubah-pesanan/:id" element={<UbahPesanan />} />
        <Route path="pembayaran" element={<DaftarPembayaran />} />
        <Route path="pembayaran/:id" element={<DetailPembayaran />} />
        <Route path="dompet" element={<Dompet />} />
        <Route path="admin" element={<Navigate to="/" replace />} />
      </Route>
      <Route path="privasi" element={<PrivasiPublik />} />
      <Route path="tentang" element={<TentangPublik />} />
      <Route path="akun-terverifikasi" element={<AkunTerverifikasi />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  )
}

export default function App() {
  return (
    <>
      <PwaLaunch />
      <AppRoutes />
    </>
  )
}
