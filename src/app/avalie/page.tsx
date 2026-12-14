import type { Metadata } from 'next'
import ReviewForm from '@/components/ReviewForm'

// Página oculta: sem link no site, fora do sitemap e com noindex (o Google não lista)
export const metadata: Metadata = { title: 'Avalie a New Jazz', robots: { index: false, follow: false } }

export default function Avalie() {
  return (
    <main className="w" style={{ padding: '56px 22px 80px', maxWidth: 760 }}>
      <p style={{ textAlign: 'center' }}><img src="/img/logo.png" alt="New Jazz" style={{ height: 64 }} /></p>
      <h1 style={{ textAlign: 'center', fontSize: 'clamp(2rem,7vw,3rem)', margin: '24px 0 10px' }}>Conte como foi.</h1>
      <p className="sub" style={{ marginTop: 0 }}>Sua opinião ajuda outras pessoas a escolherem a música do evento delas. Leva menos de um minuto.</p>
      <ReviewForm />
    </main>
  )
}
