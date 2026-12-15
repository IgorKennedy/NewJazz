import { supabase } from '@/lib/supabase'
import { SPRITE, HEADER, FEAT, FORMATOS, SOBRE, COMO, GAL, FAQ_SEC, FOOTER, FAQ } from '@/lib/content'
import Hero from '@/components/Hero'
import LeadForm from '@/components/LeadForm'
import Extras from '@/components/Extras'

export const revalidate = 60 // agenda, vídeos e textos atualizam em até 60 segundos

const DEF = { hero_title: 'Jazz ao vivo. Para momentos que ficam.', hero_sub: 'Quarteto instrumental para casamentos, empresas e restaurantes.', whatsapp: '5511973260429', instagram: 'newjazz.oficial', hero_images: [] as string[], pdf_url: null as string | null, pixel_id: null as string | null, ga_id: null as string | null }
const H = (html: string) => ({ __html: html })
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const short = (n: string) => { const p = n.trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[p.length - 1][0].toUpperCase()}.` : p[0] }
const AV = ['#5f7233', '#3b5b8a', '#8a5a2b', '#7a3b6a', '#2f7a6a', '#8a3b3b']
const hash = (t: string) => { let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h }
const initials = (n: string) => { const p = n.trim().split(/\s+/).filter(Boolean); return ((p[0]?.[0] || '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() }
const when = (d: string) => new Date(d).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' })
const agRow = (x: any, past: boolean, next: boolean) => {
  const [y, m, d] = x.show_date.split('-')
  const strike = past ? { textDecoration: 'line-through' } : undefined
  const tag = past ? 'Realizado' : next ? 'Próximo show' : ''
  return (
    <div className="ag" key={x.id} style={past ? { opacity: 0.7 } : undefined}>
      <div className="dt" style={next ? { borderColor: 'var(--g2)' } : undefined}><b style={strike}>{d}</b><span style={strike}>{MES[+m - 1]} {y}</span></div>
      <div>
        <p><b>{x.title}</b></p>
        <small>{x.city}{x.city && tag ? ' · ' : ''}{tag && <span style={next ? { color: 'var(--g2)', fontWeight: 600 } : undefined}>{tag}</span>}</small>
      </div>
    </div>
  )
}
const ytId = (u: string) => u.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/)?.[1]

export default async function Home() {
  const today = new Date().toISOString().slice(0, 10)
  const [s, sh, v, rv] = await Promise.all([
    supabase.from('settings').select('*').eq('id', 1).single(),
    supabase.from('shows').select('*').eq('is_public', true).order('show_date'),
    supabase.from('videos').select('*').order('created_at', { ascending: false }),
    supabase.from('reviews').select('*').eq('status', 'approved').order('created_at', { ascending: false }).limit(6),
  ])
  const set = { ...DEF, ...(s.data || {}) }
  const hero = set.hero_images?.length ? set.hero_images : ['/img/band-1.jpg', '/img/band-2.jpg', '/img/band-3.jpg']
  const shows = sh.data || [], vids = v.data || [], reviews = rv.data || []
  const yAgo = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10)
  const upcoming = shows.filter((x: any) => x.show_date >= today)
  const pastAll = shows.filter((x: any) => x.show_date < today).sort((a: any, b: any) => (a.show_date < b.show_date ? 1 : -1))
  const past = pastAll.slice(0, 12), recent = pastAll.filter((x: any) => x.show_date >= yAgo).length
  const timeline = [...pastAll.slice(0, 12)].reverse().concat(upcoming)
  const nextId = upcoming[0]?.id

  const ld = [
    { '@context': 'https://schema.org', '@type': 'MusicGroup', name: 'New Jazz', url: 'https://www.newjazzoficial.com.br/', description: 'Quarteto instrumental de jazz, MPB e clássicos internacionais para casamentos, eventos corporativos e restaurantes.', genre: ['Jazz', 'MPB'], telephone: '+55 11 97326-0429', areaServed: ['Atibaia', 'Piracaia', 'Bom Jesus dos Perdões'], sameAs: [`https://www.instagram.com/${set.instagram}`] },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ]

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={H(JSON.stringify(ld).replace(/</g, '\\u003c'))} />
      <div dangerouslySetInnerHTML={H(SPRITE)} />
      <div dangerouslySetInnerHTML={H(HEADER)} />
      <main id="topo">
        <Hero images={hero} title={set.hero_title} sub={set.hero_sub} />
        <div dangerouslySetInnerHTML={H(FEAT + FORMATOS + SOBRE + COMO)} />

        <section id="agenda" style={{ background: 'var(--card)' }}>
          <div className="w">
            <h2 className="rv">Onde a New Jazz vai tocar.</h2>
            <p className="sub rv">{timeline.length ? 'Do mais antigo ao mais recente. Os shows já realizados aparecem riscados.' : 'Novas datas em breve. Siga a banda no Instagram.'}</p>
            {recent >= 3 && <p className="sub rv" style={{ marginTop: 8, fontSize: '1rem' }}>{recent} shows nos últimos 12 meses</p>}
            {timeline.length > 0 && <div className="agl rv">{timeline.map((x: any) => agRow(x, x.show_date < today, x.id === nextId))}</div>}
            {timeline.length > 0 && !upcoming.length && <p className="sub rv" style={{ marginTop: 24, fontSize: '1rem' }}>Novas datas em breve.</p>}
          </div>
        </section>

        <section id="video">
          <div className="w">
            <h2 className="rv">Veja e ouça a New Jazz.</h2>
            {vids.length > 0 && (
              <div className="vgrid rv">
                {vids.map((x: any) => {
                  const id = x.kind === 'youtube' ? ytId(x.url) : null
                  return id
                    ? <iframe key={x.id} className="vid" loading="lazy" title={x.title || 'Vídeo da New Jazz'} src={`https://www.youtube-nocookie.com/embed/${id}`} allow="encrypted-media; picture-in-picture" allowFullScreen />
                    : <video key={x.id} className="vid" controls preload="none" src={x.url} title={x.title || ''} />
                })}
              </div>
            )}
            <div dangerouslySetInnerHTML={H(GAL)} />
          </div>
        </section>

        {set.instagram && (
          <section id="instagram" style={{ background: 'var(--card)', textAlign: 'center' }}>
            <div className="w rv">
              <h2>Acompanhe no Instagram.</h2>
              <p className="sub">Bastidores, vídeos e novidades em @{set.instagram}.</p>
              <p style={{ marginTop: 28 }}><a className="btn" href={`https://www.instagram.com/${set.instagram}`} target="_blank" rel="noopener">Seguir no Instagram</a></p>
            </div>
          </section>
        )}

        {set.pdf_url && (
          <section id="repertorio" style={{ textAlign: 'center' }}>
            <div className="w rv">
              <svg className="ic" style={{ width: 40, height: 40, color: 'var(--g2)' }}><use href="#music" /></svg>
              <h2 style={{ marginTop: 14 }}>Repertório.</h2>
              <p className="sub">Jazz, MPB e clássicos internacionais. Veja a lista completa e escolha o que combina com o seu evento.</p>
              <p style={{ marginTop: 28 }}><a className="btn" href={set.pdf_url} target="_blank" rel="noopener">Ver repertório completo (PDF)</a></p>
            </div>
          </section>
        )}

        {reviews.length > 0 && (
          <section id="depoimentos">
            <div className="w">
              <h2 className="rv">Quem contratou, recomenda.</h2>
              <div className="grid3">
                {reviews.map((r: any) => (
                  <figure key={r.id} className="rv" style={{ margin: 0, background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 24, padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div aria-hidden="true" style={{ width: 46, height: 46, borderRadius: '50%', background: AV[hash(r.name) % AV.length], color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, flex: 'none' }}>{initials(r.name)}</div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          {short(r.name)}
                          {r.verified && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '.75rem', fontWeight: 500, color: 'var(--g2)' }}>
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 11.1V12a10 10 0 1 1-5.9-9.1" /><path d="M22 4 12 14l-3-3" /></svg>Cliente verificado
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '.85rem' }}>
                          <span role="img" aria-label={`${r.rating} de 5 estrelas`} style={{ color: 'var(--g2)', letterSpacing: '.1em' }}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span>
                          <span style={{ color: 'var(--mute)' }}>{when(r.created_at)}</span>
                        </div>
                      </div>
                    </div>
                    <blockquote style={{ margin: 0, lineHeight: 1.55 }}>{r.body}</blockquote>
                  </figure>
                ))}
              </div>
            </div>
          </section>
        )}
        <div dangerouslySetInnerHTML={H(FAQ_SEC)} />
        <LeadForm whatsapp={set.whatsapp} />
      </main>
      <div dangerouslySetInnerHTML={H(FOOTER)} />
      <Extras whatsapp={set.whatsapp} pixel={set.pixel_id} ga={set.ga_id} />
    </>
  )
}
