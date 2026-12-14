'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'

export default function ReviewForm() {
  const [name, setName] = useState(''), [rating, setRating] = useState(0), [body, setBody] = useState('')
  const [ok, setOk] = useState(false), [hp, setHp] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(false)

  async function send() {
    if (!rating) return setErr('Escolha de 1 a 5 estrelas.')
    if (!name.trim()) return setErr('Digite seu nome.')
    if (body.trim().length < 10) return setErr('Conte um pouco mais sobre a sua experiência (mínimo de 10 caracteres).')
    if (!ok) return setErr('Marque a autorização para publicarmos sua avaliação.')
    setErr(''); setBusy(true)
    if (!hp) { // campo oculto preenchido = robô: finge sucesso e não grava
      const { error } = await supabase.from('reviews').insert({ name: name.trim(), rating, body: body.trim(), consent: true })
      if (error) { setBusy(false); return setErr('Não foi possível enviar agora. Tente novamente em instantes.') }
    }
    setBusy(false); setDone(true)
  }

  if (done) return (
    <div className="fb" style={{ textAlign: 'center' }}>
      <h2 style={{ fontSize: '2rem' }}>Muito obrigado!</h2>
      <p className="sub">Sua avaliação foi enviada. É um prazer fazer parte do seu momento.</p>
    </div>
  )
  return (
    <div className="fb">
      <fieldset>
        <legend>Como foi a sua experiência?</legend>
        <div role="radiogroup" aria-label="Nota de 1 a 5 estrelas" style={{ display: 'flex', gap: 4 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} ${n === 1 ? 'estrela' : 'estrelas'}`} onClick={() => setRating(n)}
              style={{ background: 'none', border: 0, padding: '2px 4px', fontSize: '2.4rem', lineHeight: 1, cursor: 'pointer', color: n <= rating ? 'var(--g2)' : 'rgba(255,255,255,.25)' }}>★</button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Sua avaliação</legend>
        <div className="f">
          <div style={{ marginBottom: 14 }}><label className="t" htmlFor="rn">Seu nome</label><input id="rn" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><label className="t" htmlFor="rb">O que você achou da New Jazz?</label><textarea id="rb" rows={5} maxLength={800} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Conte como foi a apresentação, a música, o atendimento..." /></div>
          <input aria-hidden="true" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} style={{ position: 'absolute', left: '-9999px', height: 0, width: 0, opacity: 0 }} />
        </div>
      </fieldset>
      <label className="check"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /><span>Autorizo a New Jazz a publicar minha avaliação no site, com meu primeiro nome e a inicial do sobrenome.</span></label>
      <button className="btn wa" type="button" onClick={send} disabled={busy}>{busy ? 'Enviando...' : 'Enviar avaliação'}</button>
      <div className="err" role="alert">{err}</div>
    </div>
  )
}
