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
