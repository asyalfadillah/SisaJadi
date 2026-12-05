import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { useLive } from './live'

// Jumlah pesan & notifikasi belum dibaca, diperbarui realtime.
export function useUnread() {
  const [c, setC] = useState({ messages: 0, notifications: 0 })
  const tick = useLive(['sj_messages', 'sj_notifications', 'sj_threads'])
  useEffect(() => {
    let off = false
    supabase.rpc('sj_unread_counts').then(({ data }) => { if (!off && data) setC({ messages: Number(data.messages) || 0, notifications: Number(data.notifications) || 0 }) })
    return () => { off = true }
  }, [tick])
  return c
}

// Balasan admin yang belum dibaca pengguna, diperbarui realtime.
export function useSupportUnread() {
  const [n, setN] = useState(0)
  const tick = useLive(['sj_support_chat'])
  useEffect(() => {
    let off = false
    supabase.from('sj_support_chat').select('id', { count: 'exact', head: true }).eq('from_admin', true).is('read_at', null)
      .then(({ count }) => { if (!off) setN(count || 0) })
    return () => { off = true }
  }, [tick])
  return n
}
