import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PlusCircle, Inbox, Package, Wallet, MessageCircle, Crown, Target, Leaf, Award, Gift, Users, Trophy, Lightbulb, LifeBuoy, Compass, User } from 'lucide-react'
import Pintasan from '../components/Pintasan'
import ShareButton from '../components/ShareButton'
import { supabase, rupiah } from '../supabase'
import { useAuth } from '../auth'
import Topbar from '../components/Topbar'
import { useLive } from '../live'

export default function Penyedia() {
  const { user } = useAuth()
  const [s, setS] = useState({ aktif: 0, masuk: 0, held: 0, avail: 0 })
  const tick = useLive(['sj_listings', 'sj_requests', 'sj_payments'])
  useEffect(() => {
    (async () => {
      const [a, b, c] = await Promise.all([
        supabase.from('sj_listings').select('id', { count: 'exact', head: true }).eq('owner_id', user.id).eq('status', 'aktif'),
        supabase.from('sj_requests').select('id, sj_listings!inner(owner_id)', { count: 'exact', head: true }).eq('sj_listings.owner_id', user.id).eq('status', 'menunggu'),
        supabase.from('sj_payments').select('item_total,platform_fee,status').eq('payee_id', user.id),
      ])
      const net = (p) => p.item_total - p.platform_fee, P = c.data || []
      setS({ aktif: a.count || 0, masuk: b.count || 0, held: P.filter((p) => p.status === 'dibayar').reduce((x, p) => x + net(p), 0), avail: P.filter((p) => p.status === 'dicairkan').reduce((x, p) => x + net(p), 0) })
    })()
  }, [user.id, tick])
  const money = (n) => (n ? rupiah(n) : 'Rp 0')
  const G = ['#E3F1E6', '#2E7D4F'], B = ['#DCEFF7', '#1D6B8A'], O = ['#FBE3D6', '#A24A24'], Y = ['#F7E7A6', '#7A5700']
  const menu = [
    [PlusCircle, ...G, 'Jual Sisa', '/app/jual'], [Package, ...G, 'Sisa Saya', '/app/permintaan?tab=listing'],
    [Inbox, ...O, 'Request', '/app/permintaan'], [Wallet, ...O, 'Dompet', '/app/dompet'],
    [MessageCircle, ...B, 'Pesan', '/app/chat'], [Crown, ...Y, 'Premium', '/app/premium'],
    [Target, ...Y, 'Misi', '/app/misi'], [Leaf, ...G, 'Dampak', '/app/dampak'],
    [Award, ...Y, 'Eco Point', '/app/eco-point'], [Gift, ...Y, 'Reward', '/app/reward'],
    [Compass, ...B, 'Jelajahi', '/app/jelajahi'], [Users, ...B, 'Komunitas', '/app/komunitas'],
    [Trophy, ...Y, 'Peringkat', '/app/peringkat'], [Lightbulb, ...G, 'Ide Sisa', '/app/ide'],
    [LifeBuoy, ...B, 'Bantuan', '/app/bantuan'], [User, ...G, 'Profil', '/app/profil'],
  ]
  return (
    <>
      <Topbar title="Beranda Penyedia" sub="Kelola sisa produksi yang kamu jual" back={false} />
      <div className="grid g4">
        <div className="card stat"><b>{s.aktif}</b><span>Sisa aktif</span></div><div className="card stat"><b>{s.masuk}</b><span>Request menunggu</span></div>
        <div className="card stat"><b style={{ fontSize: 22 }}>{money(s.held)}</b><span>Dana ditahan</span></div><div className="card stat"><b style={{ fontSize: 22 }}>{money(s.avail)}</b><span>Saldo tersedia</span></div>
      </div>
      <div className="card" style={{ marginTop: 18, padding: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 200 }}>
          <b>Halaman tokomu</b>
          <div className="muted" style={{ fontSize: 13.5 }}>Tautan publik berisi semua sisa aktifmu. Taruh di bio Instagram atau kirim lewat WhatsApp.</div>
        </div>
        <Link to={'/umkm/' + user.id} className="btn sm sec">Lihat</Link>
        <ShareButton inline url={window.location.origin + '/umkm/' + user.id} title="Toko SisaJadi-ku" text="Lihat sisa produksi dari tokoku di SisaJadi" label="Bagikan" />
      </div>
      <Pintasan items={menu} awal={8} style={{ marginTop: 18 }} />
    </>
  )
}
