'use client'

import { useEffect, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { ReactLenis, useLenis } from 'lenis/react'

// Selalu kembali ke atas saat pindah halaman (React Router tidak reset scroll sendiri).
function ResetScrollOnRouteChange() {
  const { pathname } = useLocation()
  const lenis = useLenis()

  useEffect(() => {
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
    else window.scrollTo(0, 0)
  }, [pathname, lenis])

  return null
}

export default function SmoothScroll({ children }: { children: ReactNode }) {
  return (
    <ReactLenis root options={{ lerp: 0.09, smoothWheel: true }}>
      <ResetScrollOnRouteChange />
      {children}
    </ReactLenis>
  )
}
