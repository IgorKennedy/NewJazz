'use client'
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

type Row = Record<string, any>
const R = (n: number) => 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fd = (d?: string | null) => (d ? d.split('-').reverse().join('/') : '')
const OPTS: Record<string, string[]> = { 'Cerimônia': ['Só a cerimônia', 'Cerimônia + recepção'], 'Pocket': ['1 hora', '2 horas', '3 horas'], 'Corporativo': ['1 hora', '2 horas', '3 horas'] }
const PAY = 'Pagamento de 50% para reservar a data e 50% no dia do evento, antes da apresentação.'
const QS = ['Rascunho', 'Enviado', 'Fechado', 'Cancelado']

const blank = (pre?: Row | null): Row => ({
  name: pre?.name || '', zap: pre?.whatsapp || '', fmt: pre?.format && OPTS[pre.format] ? pre.format : '', opt: pre?.option || '',
  date: pre?.event_date || '', city: pre?.city || '', nm: '4', ca: '', ga: '100', al: '50', en: '4', ev: '100', ad: '300', so: '0', ou: '0', hx: '0', ng: '',
  disc: false, dp: '10', pay: PAY,
})

function calc(c: Row) {
  const g = (k: string) => +c[k] || 0
  const nm = g('nm')
  const costs: [string, number][] = [['Cachês dos músicos', nm * g('ca')], ['Gasolina', nm * g('ga')], ['Alimentação e água', nm * g('al')], ['Equipamentos', g('en') * g('ev')], ['Administração', g('ad')], ['Sonorização (terceiro)', g('so')], ['Pedágio e outros', g('ou')]]
  const C = costs.reduce((a, [, v]) => a + v, 0)
  const pm = C / 0.9, base = g('ng') || pm, hx = g('hx') * 1000
  const dp = c.disc ? Math.min(100, Math.max(0, g('dp'))) : 0
  const sc = (disc: number) => { const rev = base - disc + hx; const cx = rev * 0.1; return { disc, rev, cx, res: rev - cx - C } }
  const full = sc(0), dsc = c.disc ? sc((base * dp) / 100) : null
  const chk = (d: number) => (base - d) * 0.9 - C // viabilidade do pacote, sem horas extras
  const worst = Math.min(chk(0), dsc ? chk(dsc.disc) : Infinity)
  const st: [string, string] = !g('ca') ? ['Defina o cachê', 'warn'] : worst < -0.005 ? ['Prejuízo', 'bad'] : worst < C * 0.05 ? ['No limite', 'warn'] : ['Viável', 'ok']
  const need = dp < 100 ? C / 0.9 / (1 - dp / 100) : Infinity
  return { costs, C, pm, base, hx, dp, full, dsc, st, falta: Math.max(0, need - base), tot: base + hx, totDisc: dsc ? base - dsc.disc + hx : 0 }
}

async function pdf(c: Row) {
  const { jsPDF } = await import('jspdf'); const d = new jsPDF(); const k = calc(c); let y = 58
  d.setFillColor(0, 0, 0); d.rect(0, 0, 210, 40, 'F'); d.setTextColor(169, 187, 112); d.setFontSize(26); d.setFont('helvetica', 'bold'); d.text('NEW JAZZ', 20, 26)
  d.setFontSize(10); d.setFont('helvetica', 'normal'); d.text('Proposta comercial', 190, 26, { align: 'right' }); d.setTextColor(30, 30, 30)
  const w = (t: string, s = 10) => { d.setFontSize(s); for (const l of d.splitTextToSize(t, 170) as string[]) { if (y > 278) { d.addPage(); y = 20 } d.text(l, 20, y); y += 5.2 } }
  const rows = [['Orçamento', 'NJ-' + new Date().toISOString().slice(0, 10).replace(/-/g, '')], ['Cliente', c.name || 'Cliente'], ['Formato', [c.fmt, c.opt && `(${c.opt})`].filter(Boolean).join(' ') || 'Show'], ['Data do evento', fd(c.date) || 'a definir'], ['Local', c.city || 'a definir']]
  rows.forEach(([a, b]) => { d.setFont('helvetica', 'bold'); d.setFontSize(11); d.text(a + ':', 20, y); d.setFont('helvetica', 'normal'); d.text(String(b), 65, y); y += 9 })
  y += 8; d.setFont('helvetica', 'bold'); d.setFontSize(13); d.text('Investimento total', 20, y); d.setFontSize(22); d.text(R(k.tot), 20, y + 11); y += 24
  if (k.dsc) { d.setFontSize(12); d.text(`Pagamento antecipado: ${R(k.totDisc)}`, 20, y); y += 7; d.setFont('helvetica', 'normal'); w(`Pagando o valor total antes da data do show, você tem ${k.dp}% de desconto.`); y += 3 }
  y += 4; d.setFont('helvetica', 'bold'); d.setFontSize(11); d.text('Condições de pagamento', 20, y); y += 6; d.setFont('helvetica', 'normal'); w(c.pay || ''); y += 3
  w('Hora adicional: R$ 1.000,00 por hora, sujeita à disponibilidade da banda.'); w('Mudanças de estrutura ou localização estão sujeitas a novo orçamento.'); w('Esta proposta é válida por 7 dias.')
  d.save(`Proposta-NewJazz-${(c.name || 'cliente').trim().replace(/\s+/g, '-').replace(/[^\w-]/g, '')}.pdf`)
}

export default function Calc({ pre }: { pre: Row | null }) {
  const [c, setC] = useState<Row>(blank(pre)), [id, setId] = useState<string | null>(null)
  const [qs, setQs] = useState<Row[]>([]), [msg, setMsg] = useState('')
  const load = useCallback(async () => { const { data } = await supabase.from('quotes').select('*').order('created_at', { ascending: false }); setQs(data || []) }, [])
  useEffect(() => { load() }, [load])
  const s = (k: string) => (e: any) => setC({ ...c, [k]: e.target.value })
  const k = calc(c)

  async function save() {
    const row = { client_name: c.name || 'Sem nome', event_date: c.date || null, total: k.tot, data: c }
    if (id) {
      const { error } = await supabase.from('quotes').update({ ...row, updated_at: new Date().toISOString() }).eq('id', id)
      if (error) return setMsg('Erro ao salvar: ' + error.message)
    } else {
      const { data, error } = await supabase.from('quotes').insert(row).select('id').single()
      if (error) return setMsg('Erro ao salvar: ' + error.message)
      setId(data.id)
    }
    setMsg('Orçamento salvo.'); load()
  }
  const open = (r: Row) => { setC({ ...blank(), ...r.data }); setId(r.id); setMsg(`Aberto: ${r.client_name}`); window.scrollTo(0, 0) }
  const fresh = () => { setC(blank()); setId(null); setMsg('') }
  async function status(qid: string, v: string) { await supabase.from('quotes').update({ status: v }).eq('id', qid); load() }
  async function del(qid: string) { if (!confirm('Excluir este orçamento?')) return; await supabase.from('quotes').delete().eq('id', qid); if (qid === id) fresh(); load() }
  function wa() {
    const z = String(c.zap).replace(/\D/g, ''); if (z.length < 10) return alert('Informe o WhatsApp do cliente.')
    window.open(`https://api.whatsapp.com/send/?phone=55${z.replace(/^55/, '')}&text=${encodeURIComponent(`Olá, ${c.name}! Segue a proposta da New Jazz${c.fmt ? ' para ' + c.fmt : ''}${c.date ? ' em ' + fd(c.date) : ''}. Valor total: ${R(k.tot)}.${k.dsc ? ` Pagando antes da data do show: ${R(k.totDisc)}.` : ''} Qualquer dúvida, estou à disposição.`)}`, '_blank')
  }
  const F = (key: string, label: string, t = 'text', ph = '') => <div><label>{label}</label><input type={t} value={c[key]} onChange={s(key)} placeholder={ph} /></div>
  const line = (label: string, a: number, b?: number, bold = false, tone = false) => (
    <tr key={label} style={bold ? { fontWeight: 700 } : undefined}>
      <td>{label}</td>
      <td style={{ textAlign: 'right' }} className={tone ? (a < -0.005 ? 'bad' : 'ok') : ''}>{R(a)}</td>
      {k.dsc && <td style={{ textAlign: 'right' }} className={tone ? ((b ?? a) < -0.005 ? 'bad' : 'ok') : ''}>{R(b ?? a)}</td>}
    </tr>
  )

  return (
    <>
      <h1>Calculadora de precificação</h1>
      <p className="note" style={{ marginBottom: 14 }}>Preço mínimo = custos ÷ 0,90, pois 10% do valor total vai para o caixa da banda. {id ? 'Editando um orçamento salvo.' : 'Novo orçamento.'}</p>
      <div className="cols2">
        <div>
          <div className="panel"><h2>Cliente e evento</h2>
            <div className="fgr">{F('name', 'Nome')}{F('zap', 'WhatsApp')}{F('date', 'Data do evento', 'date')}{F('city', 'Cidade')}</div>
            <label>Formato de show</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              {Object.keys(OPTS).map((f) => <button key={f} className={'btn s' + (c.fmt === f ? '' : ' g')} onClick={() => setC({ ...c, fmt: f, opt: '' })}>{f}</button>)}
            </div>
            {c.fmt && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{OPTS[c.fmt].map((o) => <button key={o} className={'btn s' + (c.opt === o ? '' : ' g')} onClick={() => setC({ ...c, opt: o })}>{o}</button>)}</div>}
          </div>
          <div className="panel"><h2>Custos</h2>
            <div className="fgr">{F('nm', 'Músicos', 'number')}{F('ca', 'Cachê por músico (R$)', 'number', 'defina')}{F('ga', 'Gasolina por músico', 'number')}{F('al', 'Alimentação e água', 'number')}{F('en', 'Músicos com equipamento', 'number')}{F('ev', 'Equipamento por músico', 'number')}{F('ad', 'Administração', 'number')}{F('so', 'Sonorização (terceiro)', 'number')}{F('ou', 'Pedágio e outros', 'number')}{F('hx', 'Horas extras (R$ 1.000 cada)', 'number')}{F('ng', 'Preço negociado (R$)', 'number', 'vazio = preço mínimo')}</div>
            <p className="note">Os cachês de 1h e 2h ainda precisam ser definidos por você; por isso o campo começa vazio.</p>
          </div>
          <div className="panel"><h2>Desconto por pagamento antecipado</h2>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '.95rem', color: 'var(--ink)' }}>
              <input type="checkbox" style={{ width: 'auto' }} checked={!!c.disc} onChange={(e) => setC({ ...c, disc: e.target.checked })} /> Oferecer neste orçamento
            </label>
            {c.disc && <div className="fgr" style={{ marginTop: 12 }}>{F('dp', 'Desconto (%)', 'number')}</div>}
            <p className="note">Quando ligado, o PDF mostra o valor com desconto para quem pagar o total antes da data do show. Deixe desligado para os clientes que não terão esse benefício.</p>
          </div>
          <div className="panel"><h2>Condições de pagamento (aparece no PDF)</h2>
            <textarea rows={3} value={c.pay} onChange={s('pay')} />
            <p style={{ marginTop: 8 }}><button className="btn g s" onClick={() => setC({ ...c, pay: PAY })}>Restaurar texto padrão</button></p>
          </div>
        </div>
        <div style={{ alignSelf: 'start' }}>
          <div className="panel">
            <h2>DRE do orçamento <span className="note">(uso interno, não vai no PDF)</span></h2>
            <div className="tw"><table>
              <thead><tr><th></th><th style={{ textAlign: 'right' }}>Preço cheio</th>{k.dsc && <th style={{ textAlign: 'right' }}>Com desconto</th>}</tr></thead>
              <tbody>
                {line('Receita bruta (pacote)', k.base)}
                {k.hx > 0 && line('(+) Horas extras', k.hx)}
                {k.dsc && line(`(−) Desconto antecipado (${k.dp}%)`, 0, k.dsc.disc)}
                {line('(=) Receita líquida', k.full.rev, k.dsc?.rev, true)}
                {line('(−) Caixa da banda (10%)', k.full.cx, k.dsc?.cx)}
                {k.costs.map(([l, v]) => line('(−) ' + l, v))}
                {line('(=) Resultado', k.full.res, k.dsc?.res, true, true)}
              </tbody>
            </table></div>
            <div className="row"><span>Preço mínimo sustentável</span><b>{R(k.pm)}</b></div>
            <div className="row"><span>Total ao cliente (PDF)</span><b className="big">{R(k.tot)}</b></div>
            {k.dsc && <div className="row"><span>Com pagamento antecipado (PDF)</span><b>{R(k.totDisc)}</b></div>}
            <div className="row"><span>Situação</span><b className={k.st[1]}>{k.st[0]}</b></div>
            {k.st[1] === 'bad' && <p className="bad note">Faltam {R(k.falta)} no preço cheio para o orçamento ficar viável{k.dsc ? ' mesmo com o desconto' : ''}.</p>}
            <p className="note" style={{ marginTop: 8 }}>A situação considera o pior cenário (com desconto, se ligado) e não conta as horas extras.</p>
          </div>
          <div className="panel" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn" onClick={save}>Salvar orçamento</button>
            <button className="btn g" onClick={() => pdf(c)}>Baixar PDF</button>
            <button className="btn g" onClick={wa}>Enviar no WhatsApp</button>
            <button className="btn g" onClick={fresh}>Novo orçamento</button>
            {msg && <span className="note" style={{ alignSelf: 'center' }}>{msg}</span>}
          </div>
        </div>
      </div>
      <div className="panel tw"><h2>Orçamentos salvos</h2>
        <table>
          <thead><tr><th>Criado em</th><th>Cliente</th><th>Formato</th><th>Evento</th><th>Total</th><th>Status</th><th></th></tr></thead>
          <tbody>{qs.map((r) => (
            <tr key={r.id}>
              <td>{new Date(r.created_at).toLocaleDateString('pt-BR')}</td><td>{r.client_name}</td>
              <td>{[r.data?.fmt, r.data?.opt && `(${r.data.opt})`].filter(Boolean).join(' ')}</td><td>{fd(r.event_date)}</td><td>{R(+r.total || 0)}</td>
              <td><select value={r.status} onChange={(e) => status(r.id, e.target.value)} style={{ width: 130 }}>{QS.map((x) => <option key={x}>{x}</option>)}</select></td>
              <td style={{ whiteSpace: 'nowrap' }}><button className="btn g s" onClick={() => open(r)}>Abrir</button> <button className="btn g s" onClick={() => pdf({ ...blank(), ...r.data })}>PDF</button> <button className="btn g s" onClick={() => del(r.id)}>Excluir</button></td>
            </tr>
          ))}</tbody>
        </table>
        {!qs.length && <p className="note">Nenhum orçamento salvo ainda.</p>}
      </div>
    </>
  )
}
