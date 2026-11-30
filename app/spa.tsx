'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { BrowserRouter } from 'react-router-dom'
import App from '@/src/App'
import SmoothScroll from '@/src/components/layout/SmoothScroll'
import { Toaster } from '@/src/components/ui'
import '@/src/index.css'
import 'lenis/dist/lenis.css'

export default function Spa() {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30_000 },
        },
      }),
  )

  return (
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <SmoothScroll>
          <App />
          <Toaster />
        </SmoothScroll>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
