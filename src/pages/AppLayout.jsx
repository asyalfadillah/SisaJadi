import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Home, Compass, PlusCircle, Heart, Award, Inbox, User, ShieldCheck, Lightbulb, LogOut, MessageCircle, Target, Map, Users, Leaf, Wallet, CreditCard, Store, ShoppingBag, Crown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { supabase, toast } from '../supabase'
import { Splash } from './More'
import { useMode, setMode } from '../mode'
import { AnimatePresence, motion } from 'framer-motion'
import { Bg, Logo, Spinner, Toaster } from '../components/ui'
import { useAuth } from '../auth'
import { useIdleLogout } from '../idle'
import { useLive } from '../live'
import { useUnread } from '../unread'

export default function AppLayout() {
  const { user, profile, loading, isAdmin, signOut, refreshProfile } = useAuth()
  const un = useUnread()
  const liveTick = useLive(['sj_profiles'])
  useEffect(() => { if (liveTick > 0) refreshProfile() }, [liveTick]) // eslint-disable-line
  useIdleLogout(!!user, async () => { try { sessionStorage.setItem('sj-idle', '1') } catch { /* abaikan */ } await signOut() })
  const loc = useLocation()
  const mode = useMode()
  // akun admin hanya boleh masuk lewat halaman admin khusus
  useEffect(() => { if (isAdmin) { try { sessionStorage.setItem('sj-admin-block', '1') } catch { /* abaikan */ } signOut() } }, [isAdmin]) // eslint-disable-line
  const uid = user?.id
  useEffect(() => {
    if (!uid) return
    const ch = supabase.channel('notif-' + uid).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'sj_notifications', filter: 'user_id=eq.' + uid }, (p) => {
      toast(p.new.title)
      try { if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(p.new.title, { body: p.new.body, icon: '/apple-touch-icon.png' }) } catch { /* abaikan */ }
    }).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [uid])
  const go = useNavigate()
  const [splash, setSplash] = useState(() => { try { return !sessionStorage.getItem('sj-splash') } catch { return false } })
  if (loading) return <><Bg /><Spinner /></>
  if (!user) return <Navigate to="/masuk" replace state={{ from: loc.pathname }} />
  if (profile && profile.onboarded === false) return <Navigate to="/onboarding" replace />
  const buyer = [
    ['/app', 'Beranda', Home, true], ['/app/jelajahi', 'Jelajahi', Compass], ['/app/peta', 'Peta', Map], ['/app/favorit', 'Favorit', Heart],
    ['/app/permintaan', 'Request Saya', Inbox], ['/app/pembayaran', 'Pembayaran', CreditCard], ['/app/chat', 'Pesan', MessageCircle],
    ['/app/misi', 'Misi', Target], ['/app/komunitas', 'Komunitas', Users], ['/app/eco-point', 'Eco Point', Award], ['/app/dampak', 'Dampak', Leaf], ['/app/ide', 'Ide Sisa', Lightbulb], ['/app/profil', 'Profil', User],
  ]
  const provider = [
    ['/app/penyedia', 'Beranda Penyedia', Store, true], ['/app/jual', 'Jual Sisa', PlusCircle], ['/app/permintaan', 'Request Masuk', Inbox], ['/app/dompet', 'Dompet', Wallet], ['/app/premium', 'Premium', Crown],
    ['/app/chat', 'Pesan', MessageCircle], ['/app/misi', 'Misi', Target], ['/app/dampak', 'Dampak', Leaf], ['/app/profil', 'Profil', User],
  ]
  const items = mode === 'provider' ? provider : buyer
  const name = profile?.business_name || profile?.full_name || user.email
  return (
    <>
      <Bg />
      <Toaster />
      {splash && <Splash onDone={() => { try { sessionStorage.setItem('sj-splash', '1') } catch { /* abaikan */ } setSplash(false) }} />}
      <div className="app">
        <aside className="side">
          <div className="logo" style={{ padding: '0 10px 18px' }}><Logo size={20} /></div>
          <div className="mode">
            <button className={mode === 'buyer' ? 'on' : ''} onClick={() => { setMode('buyer'); go('/app') }}><ShoppingBag size={15} />Pembeli</button>
            <button className={mode === 'provider' ? 'on' : ''} onClick={() => { setMode('provider'); go('/app/penyedia') }}><Store size={15} />Penyedia</button>
          </div>
          <div className="nav-list">
            {items.map(([to, t, I, end]) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => 'it' + (isActive ? ' active' : '')}><I size={19} />{t}{to === '/app/chat' && un.messages + un.notifications > 0 && <i className="nbadge">{un.messages + un.notifications > 99 ? '99+' : un.messages + un.notifications}</i>}</NavLink>
            ))}
          </div>
          <div className="card me">
            <div className="avatar">{(name || '?')[0].toUpperCase()}</div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div>
              <div className="muted" style={{ fontSize: 13 }}>{profile?.eco_points ?? 0} Eco Point</div>
            </div>
            <button onClick={signOut} aria-label="Keluar" title="Keluar" style={{ background: 'none', border: 0, cursor: 'pointer', color: 'var(--muted)' }}><LogOut size={18} /></button>
          </div>
        </aside>
        <main className="main">
          <AnimatePresence mode="wait">
            <motion.div key={loc.pathname} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
        <nav className="bnav">
          <NavLink to={mode === 'provider' ? '/app/penyedia' : '/app'} end className={({ isActive }) => (isActive ? 'active' : '')}><Home size={20} />Beranda</NavLink>
          {mode === 'provider' ? <NavLink to="/app/dompet" className={({ isActive }) => (isActive ? 'active' : '')}><Wallet size={20} />Dompet</NavLink> : <NavLink to="/app/jelajahi" className={({ isActive }) => (isActive ? 'active' : '')}><Compass size={20} />Jelajahi</NavLink>}
          <NavLink to="/app/jual" className="plus" aria-label="Jual Sisa"><PlusCircle size={26} /></NavLink>
          <NavLink to="/app/permintaan" className={({ isActive }) => (isActive ? 'active' : '')}><Inbox size={20} />Request</NavLink>
          <NavLink to="/app/profil" className={({ isActive }) => (isActive ? 'active' : '')}><User size={20} />Profil</NavLink>
        </nav>
      </div>
    </>
  )
}
