'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Row, R, fd, uid, calc, commercial, blankQuote, migrate, minutes, fmtMin, DEF_CFG, PAY, SERVICE } from './finance'

const OPTS: Record<string, string[]> = { 'Cerimônia': ['Só a cerimônia', 'Cerimônia + recepção'], 'Pocket': ['1 hora', '2 horas', '3 horas'], 'Corporativo': ['1 hora', '2 horas', '3 horas'] }
const ETYPES = ['Casamento', 'Cerimônia', 'Corporativo', 'Aniversário', 'Restaurante', 'Formatura', 'Confraternização', 'Outro']
const QS = ['Rascunho', 'Enviado', 'Fechado', 'Cancelado']
const SEC: React.CSSProperties = { background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 20, padding: '14px 20px', marginBottom: 12 }
const SUM: React.CSSProperties = { cursor: 'pointer', fontWeight: 600, fontSize: '1.02rem' }

async function pdf(q: Row) {
  const { jsPDF } = await import('jspdf'); const d = new jsPDF(); const c = commercial(q); let y = 58
  d.setFillColor(0, 0, 0); d.rect(0, 0, 210, 40, 'F'); d.setTextColor(169, 187, 112); d.setFontSize(26); d.setFont('helvetica', 'bold'); d.text('NEW JAZZ', 20, 26)
  d.setFontSize(10); d.setFont('helvetica', 'normal'); d.text('Proposta comercial', 190, 26, { align: 'right' }); d.setTextColor(30, 30, 30)
  const w = (t: string, x = 20, wd = 170, s = 10) => { d.setFontSize(s); for (const l of d.splitTextToSize(t, wd) as string[]) { if (y > 278) { d.addPage(); y = 20 } d.text(l, x, y); y += 5.2 } }
  const h = (t: string) => { if (y > 262) { d.addPage(); y = 20 } d.setFont('helvetica', 'bold'); d.setFontSize(11); d.text(t, 20, y); y += 6; d.setFont('helvetica', 'normal') }
  d.setFont('helvetica', 'bold'); d.setFontSize(11); d.text('Orçamento:', 20, y); d.setFont('helvetica', 'normal'); d.text(c.number, 62, y); y += 9
  for (const [a, b] of c.details) { d.setFont('helvetica', 'bold'); d.setFontSize(11); d.text(a + ':', 20, y); d.setFont('helvetica', 'normal'); const before = y; y = Math.max(before + 9, (() => { const s = y; w(String(b), 62, 128, 11); const e = y; y = s; return e + 3.8 })()) }
  if (c.service) { y += 4; h('O serviço'); w(c.service); y += 2 }
  y += 6; d.setFont('helvetica', 'bold'); d.setFontSize(13); d.text('Investimento total', 20, y); d.setFontSize(22); d.text(R(c.final), 20, y + 11); y += 24
  if (c.early > 0) { d.setFontSize(12); d.text(`Pagamento antecipado: ${R(c.early)}`, 20, y); y += 7; d.setFont('helvetica', 'normal'); w(`Pagando o valor total antes da data do show, você tem ${c.earlyPct}% de desconto.`); y += 3 }
  y += 4; h('Condições de pagamento'); w(c.pay); y += 3
  for (const l of c.lines) w(l)
  if (c.notes) { y += 3; h('Informações adicionais'); w(c.notes) }
  d.save(`Proposta-NewJazz-${(q.name || 'cliente').trim().replace(/\s+/g, '-').replace(/[^\w-]/g, '')}.pdf`)
}

export default function Calc({ pre }: { pre: Row | null }) {
  const [cfg, setCfg] = useState<Row>(DEF_CFG), [cfgMsg, setCfgMsg] = useState(''), [cfgOk, setCfgOk] = useState(true)
  const [q, setQ] = useState<Row>(() => blankQuote(DEF_CFG, pre)), [id, setId] = useState<string | null>(null)
  const [qs, setQs] = useState<Row[]>([]), [msg, setMsg] = useState('')
  const touched = useRef(false)

  const loadQs = useCallback(async () => { const { data } = await supabase.from('quotes').select('*').order('created_at', { ascending: false }); setQs(data || []) }, [])
  useEffect(() => {
    loadQs()
    supabase.from('app_config').select('data').eq('id', 1).maybeSingle().then(({ data, error }) => {
      if (error) { setCfgOk(false); return }
      const c = { ...DEF_CFG, ...(data?.data || {}) }; setCfg(c)
      if (!touched.current) setQ(blankQuote(c, pre))
    })
  }, [loadQs]) // eslint-disable-line react-hooks/exhaustive-deps

  const up = (path: (string | number)[], v: any) => {
    touched.current = true
    setQ((p) => { const n = structuredClone(p); let o: any = n; for (const k of path.slice(0, -1)) o = o[k]; o[path[path.length - 1]] = v; return n })
  }
  const val = (path: (string | number)[]) => path.reduce((o: any, k) => o?.[k], q) ?? ''
  const F = (label: string, path: (string | number)[], type = 'text', ph = '') => (
    <div><label>{label}</label><input type={type} {...(type === 'number' ? { min: 0, step: 'any', inputMode: 'decimal' as const } : {})} value={val(path)} placeholder={type === 'number' && !ph ? '0' : ph} onChange={(e) => up(path, e.target.value)} /></div>
  )
  const k = calc(q)
  const dm = minutes(q.start, q.end), stay = dm ? dm + (parseFloat(q.setup) || 0) : 0

  async function save() {
    const row = { client_name: q.name || 'Sem nome', event_date: q.date || null, total: k.final, data: q }
    if (id) {
      const { error } = await supabase.from('quotes').update({ ...row, updated_at: new Date().toISOString() }).eq('id', id)
      if (error) return setMsg('Erro ao salvar: ' + error.message)
    } else {
      const { data, error } = await supabase.from('quotes').insert(row).select('id').single()
      if (error) return setMsg('Erro ao salvar: ' + error.message)
      setId(data.id)
    }
    setMsg('Orçamento salvo.'); loadQs()
  }
  const open = (r: Row) => { touched.current = true; setQ(migrate(r.data, cfg)); setId(r.id); setMsg(`Aberto: ${r.client_name}`); window.scrollTo(0, 0) }
  const fresh = () => { touched.current = false; setQ(blankQuote(cfg)); setId(null); setMsg('') }
  async function status(qid: string, v: string) { await supabase.from('quotes').update({ status: v }).eq('id', qid); loadQs() }
  async function del(qid: string) { if (!confirm('Excluir este orçamento?')) return; await supabase.from('quotes').delete().eq('id', qid); if (qid === id) fresh(); loadQs() }
  function wa() {
    const z = String(q.zap).replace(/\D/g, ''); if (z.length < 10) return alert('Informe o WhatsApp do cliente.')
    const c = commercial(q)
    window.open(`https://api.whatsapp.com/send/?phone=55${z.replace(/^55/, '')}&text=${encodeURIComponent(`Olá, ${q.name}! Segue a proposta da New Jazz${q.fmt ? ' para ' + q.fmt : ''}${q.date ? ' em ' + fd(q.date) : ''}. Valor total: ${R(c.final)}.${c.early ? ` Pagando antes da data do show: ${R(c.early)}.` : ''} Qualquer dúvida, estou à disposição.`)}`, '_blank')
  }
  async function saveCfg() {
    const { error } = await supabase.from('app_config').upsert({ id: 1, data: cfg })
    setCfgMsg(error ? 'Erro ao salvar: ' + error.message : 'Valores padrão salvos. Valem para os próximos orçamentos.')
  }
  const cf = (key: string, label: string, ph = '0') => <div><label>{label}</label><input type="number" min={0} step="any" inputMode="decimal" value={cfg[key] ?? ''} placeholder={ph} onChange={(e) => setCfg({ ...cfg, [key]: e.target.value })} /></div>

  // DRE
  const two = !!k.e, sc = [k.n, k.e]
  const line = (label: string, a: number, b?: number, o: { bold?: boolean; tone?: boolean; pct?: boolean } = {}) => {
    const fm = (x: number) => (o.pct ? (x * 100).toFixed(1).replace('.', ',') + '%' : R(x))
    const cls = (x: number) => (o.tone ? (x < -0.005 ? 'bad' : 'ok') : '')
    return (
      <tr key={label} style={o.bold ? { fontWeight: 700 } : undefined}>
        <td>{label}</td><td style={{ textAlign: 'right' }} className={cls(a)}>{fm(a)}</td>{two && <td style={{ textAlign: 'right' }} className={cls(b ?? a)}>{fm(b ?? a)}</td>}
      </tr>
    )
  }
  const head = (t: string) => <tr key={'h' + t}><td colSpan={two ? 3 : 2} style={{ paddingTop: 14, fontSize: '.72rem', letterSpacing: '.08em', color: 'var(--g2)', fontWeight: 700 }}>{t}</td></tr>
  const both = (f: (s: any) => number) => [f(k.n), k.e ? f(k.e) : undefined] as const

  return (
    <>
      <h1>Calculadora de precificação</h1>
      <p className="note" style={{ marginBottom: 14 }}>{id ? 'Editando um orçamento salvo.' : 'Novo orçamento.'} Os valores padrão vêm das configurações (no fim da página) e podem ser alterados em cada orçamento.</p>
      <div className="cols2">
        <div>
          <details style={SEC} open><summary style={SUM}>Cliente e evento</summary>
            <div className="fgr" style={{ marginTop: 12 }}>{F('Nome do cliente', ['name'])}{F('WhatsApp', ['zap'])}{F('Data do evento', ['date'], 'date')}{F('Cidade', ['city'])}</div>
            <div className="fgr">{F('Endereço completo do evento', ['addr'])}
              <div><label>Tipo de evento</label><input list="etypes" value={q.etype} onChange={(e) => up(['etype'], e.target.value)} /><datalist id="etypes">{ETYPES.map((t) => <option key={t} value={t} />)}</datalist></div></div>
            <div className="fgr">{F('Início da apresentação', ['start'], 'time')}{F('Término da apresentação', ['end'], 'time')}{F('Montagem e passagem de som (min)', ['setup'], 'number')}</div>
            <p className="note" style={{ margin: '0 0 12px' }}>Apresentação: <b>{fmtMin(dm)}</b> · Permanência da equipe no local: <b>{fmtMin(stay)}</b> (apresentação + montagem e passagem de som)</p>
            <label>Formato de show</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>{Object.keys(OPTS).map((f) => <button key={f} className={'btn s' + (q.fmt === f ? '' : ' g')} onClick={() => { up(['fmt'], f); up(['opt'], '') }}>{f}</button>)}</div>
            {q.fmt && OPTS[q.fmt] && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{OPTS[q.fmt].map((o) => <button key={o} className={'btn s' + (q.opt === o ? '' : ' g')} onClick={() => up(['opt'], o)}>{o}</button>)}</div>}
          </details>

          <details style={SEC} open><summary style={SUM}>Equipe e cachês</summary>
            <div className="tw" style={{ marginTop: 10 }}><table>
              <thead><tr><th>Integrante</th><th>Cachê (R$)</th><th></th></tr></thead>
              <tbody>{q.team.map((m: Row, i: number) => (
                <tr key={m.id}>
                  <td><input value={m.name} placeholder="Ex.: Baixo" onChange={(e) => up(['team', i, 'name'], e.target.value)} /></td>
                  <td style={{ width: 150 }}><input type="number" min={0} step="any" inputMode="decimal" placeholder="0" value={m.fee} onChange={(e) => up(['team', i, 'fee'], e.target.value)} /></td>
                  <td><button className="btn g s" onClick={() => up(['team'], q.team.filter((x: Row) => x.id !== m.id))} aria-label="Remover integrante">Remover</button></td>
                </tr>))}</tbody>
            </table></div>
            <p style={{ margin: '10px 0' }}><button className="btn g s" onClick={() => up(['team'], [...q.team, { id: uid(), name: '', fee: '' }])}>+ Adicionar integrante</button></p>
            <div className="row"><span>Músicos</span><b>{k.nMus}</b></div>
            <div className="row"><span>Total destinado aos músicos</span><b>{R(k.cach)}</b></div>
          </details>

          <details style={SEC}><summary style={SUM}>Transporte e logística</summary>
            <div className="fgr" style={{ marginTop: 12 }}>{F('Distância de ida (km)', ['tr', 'km'], 'number')}{F('Veículos', ['tr', 'veh'], 'number')}{F('Consumo médio (km/L)', ['tr', 'kml'], 'number')}{F('Combustível (R$/L)', ['tr', 'fuel'], 'number')}</div>
            <div className="fgr">{F('Pedágio de ida (R$)', ['tr', 'tollGo'], 'number')}{F('Pedágio de volta (R$)', ['tr', 'tollBack'], 'number')}{F('Estacionamento (R$)', ['tr', 'park'], 'number')}{F('Outros custos de transporte (R$)', ['tr', 'other'], 'number')}</div>
            <div className="row"><span>Distância total (ida e volta)</span><b>{k.totalKm.toLocaleString('pt-BR')} km</b></div>
            <div className="row"><span>Combustível estimado</span><b>{k.liters.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} L · {R(k.fuel)}</b></div>
            <div className="row"><span>Pedágios</span><b>{R(k.toll)}</b></div>
            <div className="row"><span>Total de transporte</span><b>{R(k.transport)}</b></div>
          </details>

          <details style={SEC}><summary style={SUM}>Equipamentos e estrutura</summary>
            <div className="fgr" style={{ marginTop: 12 }}>{F('Reserva para depreciação (R$)', ['eq', 'dep'], 'number')}{F('Locação de equipamentos (R$)', ['eq', 'rent'], 'number')}{F('Manutenção extraordinária (R$)', ['eq', 'maint'], 'number')}{F('Sonorização terceirizada (R$)', ['eq', 'sound'], 'number')}{F('Iluminação terceirizada (R$)', ['eq', 'light'], 'number')}{F('Estrutura adicional (R$)', ['eq', 'struct'], 'number')}</div>
            <p className="note">Valores independentes da quantidade de músicos. A depreciação é um custo operacional da banda, mesmo sem pagamento a terceiros.</p>
          </details>

          <details style={SEC}><summary style={SUM}>Alimentação e hospedagem</summary>
            <div className="fgr" style={{ marginTop: 12 }}>{F('Alimentação (R$)', ['fd', 'food'], 'number')}{F('Água (R$)', ['fd', 'water'], 'number')}{F('Hospedagem (R$)', ['fd', 'lodging'], 'number')}{F('Outras despesas operacionais (R$)', ['fd', 'otherOps'], 'number')}</div>
          </details>

          <details style={SEC}><summary style={SUM}>Administração, caixa e taxas</summary>
            <div className="fgr" style={{ marginTop: 12 }}>{F('Administração/produção (R$)', ['adm'], 'number')}{F('Comissões (% da receita)', ['comm'], 'number')}</div>
            <label>Caixa da banda</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <button className={'btn s' + (k.mode === 'pct' ? '' : ' g')} onClick={() => up(['cash', 'mode'], 'pct')}>Percentual</button>
              <button className={'btn s' + (k.mode === 'fixed' ? '' : ' g')} onClick={() => up(['cash', 'mode'], 'fixed')}>Valor fixo</button>
            </div>
            <div className="fgr">{k.mode === 'pct' ? F('Caixa (% do preço final)', ['cash', 'pct'], 'number') : F('Caixa (R$)', ['cash', 'fixed'], 'number')}</div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--ink)', fontSize: '.95rem' }}><input type="checkbox" style={{ width: 'auto' }} checked={!!q.cardOn} onChange={(e) => up(['cardOn'], e.target.checked)} /> Há cobrança de taxa de cartão neste orçamento</label>
            {q.cardOn && <div className="fgr" style={{ marginTop: 10 }}>{F('Taxa de cartão (%)', ['card'], 'number')}</div>}
            <p className="note">Sem impostos nem taxas de antecipação: a ferramenta reflete a operação atual.</p>
          </details>

          <details style={SEC} open><summary style={SUM}>Preço, margem e descontos</summary>
            <div className="fgr" style={{ marginTop: 12 }}>{F('Margem de lucro desejada (%)', ['pr', 'margin'], 'number')}{F('Preço negociado (R$)', ['pr', 'ng'], 'number', 'vazio = preço sugerido')}{F('Desconto comercial (%)', ['pr', 'dc'], 'number')}</div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--ink)', fontSize: '.95rem' }}><input type="checkbox" style={{ width: 'auto' }} checked={!!q.pr.early} onChange={(e) => up(['pr', 'early'], e.target.checked)} /> Oferecer desconto por pagamento antecipado neste orçamento</label>
            {q.pr.early && <div className="fgr" style={{ marginTop: 10 }}>{F('Desconto antecipado (%)', ['pr', 'da'], 'number')}</div>}
            <p className="note">O preço negociado é o valor de tabela, antes dos descontos. O desconto antecipado vale para quem pagar o total antes da data do show e só aparece no PDF quando ligado.</p>
          </details>

          <details style={SEC}><summary style={SUM}>Textos do PDF</summary>
            <label style={{ marginTop: 12 }}>Descrição do serviço</label><textarea rows={3} value={q.txt.service} onChange={(e) => up(['txt', 'service'], e.target.value)} />
            <label style={{ marginTop: 10 }}>Condições de pagamento</label><textarea rows={3} value={q.txt.pay} onChange={(e) => up(['txt', 'pay'], e.target.value)} />
            <label style={{ marginTop: 10 }}>Informações adicionais (opcional)</label><textarea rows={2} value={q.txt.notes} onChange={(e) => up(['txt', 'notes'], e.target.value)} />
            <p style={{ marginTop: 8 }}><button className="btn g s" onClick={() => { up(['txt', 'service'], SERVICE); up(['txt', 'pay'], PAY) }}>Restaurar textos padrão</button></p>
          </details>
        </div>

        <div style={{ position: 'sticky', top: 12, alignSelf: 'start' }}>
          <div className="kp" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: 12 }}>
            <div>Preço mínimo sustentável<b>{k.pmin != null ? R(k.pmin) : '—'}</b>{k.pmin != null && (k.dc > 0 || k.earlyOn) && k.listMin != null && <small className="note">Tabela mínima: {R(k.listMin)}</small>}</div>
            <div>Lucro estimado<b className={k.n.res < -0.005 ? 'bad' : ''}>{R(k.n.res)}</b>{k.e && <small className="note">Antecipado: {R(k.e.res)}</small>}</div>
            <div>Margem líquida<b className={k.n.res < -0.005 ? 'bad' : ''}>{(k.n.margin * 100).toFixed(1).replace('.', ',')}%</b>{k.e && <small className="note">Antecipado: {(k.e.margin * 100).toFixed(1).replace('.', ',')}%</small>}</div>
            <div>Custo por músico<b>{R(k.perMus)}</b><small className="note">Indicador gerencial, não é o cachê</small></div>
          </div>
          <div className="panel">
            <div className="row"><span>Preço sugerido</span><b>{k.psug != null ? R(k.psug) : '—'}</b></div>
            <div className="row"><span>Preço negociado (tabela)</span><b>{R(k.base)}</b></div>
            <div className="row"><span>Desconto concedido</span><b>{R(k.discValue)}</b></div>
            <div className="row"><span>Preço final para o cliente (PDF)</span><b className="big">{R(k.final)}</b></div>
            {k.e && <div className="row"><span>Com pagamento antecipado (PDF)</span><b>{R(k.earlyPrice)}</b></div>}
            <div className="row"><span>Situação</span><b className={k.st[1]}>{k.st[0]}</b></div>
            {k.alerts.map((a) => <p key={a} className={'note ' + (k.st[1] === 'bad' ? 'bad' : 'warn')} style={{ margin: '8px 0 0' }}>{a}</p>)}
          </div>
          <div className="panel">
            <h2>DRE interna <span className="note">(não vai no PDF)</span></h2>
            <div className="tw"><table>
              <thead><tr><th></th><th style={{ textAlign: 'right' }}>{two ? 'Preço cheio' : 'Valor'}</th>{two && <th style={{ textAlign: 'right' }}>Antecipado</th>}</tr></thead>
              <tbody>
                {head('RECEITA')}
                {line('Receita bruta', k.base)}
                {line('(−) Descontos comerciais', k.discValue)}
                {two && line('(−) Desconto antecipado', 0, k.earlyValue)}
                {line('(=) Receita após descontos', ...both((s) => s.rev), { bold: true })}
                {head('CUSTOS OPERACIONAIS')}
                {line('Cachês dos músicos', k.cach)}
                {k.items.map(([l, v]) => line(l, v))}
                {k.comm > 0 && line('Comissões', ...both((s) => s.comm))}
                {k.card > 0 && line('Taxa de cartão', ...both((s) => s.card))}
                {line('(=) Total de custos operacionais', ...both((s) => s.op), { bold: true })}
                {head('DESTINAÇÕES FINANCEIRAS')}
                {line(k.mode === 'pct' ? `Caixa da banda (${(k.p * 100).toFixed(1).replace('.', ',')}%)` : 'Caixa da banda (valor fixo)', ...both((s) => s.cash))}
                {head('RESULTADO')}
                {line('Total de custos operacionais', ...both((s) => s.op))}
                {line('Total destinado ao caixa', ...both((s) => s.cash))}
                {line('(=) Resultado estimado', ...both((s) => s.res), { bold: true, tone: true })}
                {line('Margem líquida', ...both((s) => s.margin), { pct: true })}
              </tbody>
            </table></div>
          </div>
          <div className="panel" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn" onClick={save}>Salvar orçamento</button>
            <button className="btn g" onClick={() => pdf(q)}>Baixar PDF</button>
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
              <td style={{ whiteSpace: 'nowrap' }}><button className="btn g s" onClick={() => open(r)}>Abrir</button> <button className="btn g s" onClick={() => pdf(migrate(r.data, cfg))}>PDF</button> <button className="btn g s" onClick={() => del(r.id)}>Excluir</button></td>
            </tr>))}</tbody>
        </table>
        {!qs.length && <p className="note">Nenhum orçamento salvo ainda.</p>}
      </div>

      <details style={SEC}><summary style={SUM}>Valores padrão dos orçamentos</summary>
        <p className="note" style={{ marginTop: 10 }}>Preenchem automaticamente cada novo orçamento. Alterar aqui não muda orçamentos já criados nem o que você editar dentro de um orçamento.</p>
        {!cfgOk && <p className="bad note">Para salvar os valores padrão, rode o SQL da atualização 3 no Supabase.</p>}
        <div className="fgr" style={{ marginTop: 10 }}>
          {cf('fuelPrice', 'Preço do combustível (R$/L)')}{cf('kml', 'Consumo médio (km/L)')}{cf('vehicles', 'Veículos (padrão)')}{cf('depreciation', 'Reserva de depreciação (R$)')}
          {cf('adminFee', 'Administração padrão (R$)')}{cf('margin', 'Margem desejada (%)')}{cf('earlyPct', 'Desconto antecipado (%)')}{cf('extraHour', 'Hora adicional (R$)')}
        </div>
        <label>Caixa da banda (padrão)</label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
          <button className={'btn s' + (cfg.cashMode !== 'fixed' ? '' : ' g')} onClick={() => setCfg({ ...cfg, cashMode: 'pct' })}>Percentual</button>
          <button className={'btn s' + (cfg.cashMode === 'fixed' ? '' : ' g')} onClick={() => setCfg({ ...cfg, cashMode: 'fixed' })}>Valor fixo</button>
        </div>
        <div className="fgr">{cfg.cashMode === 'fixed' ? cf('cashFixed', 'Caixa (R$)') : cf('cashPct', 'Caixa (%)')}</div>
        <label>Integrantes e cachês habituais</label>
        <div className="tw"><table><tbody>{(cfg.team || []).map((m: Row, i: number) => (
          <tr key={i}>
            <td><input value={m.name} placeholder="Integrante" onChange={(e) => setCfg({ ...cfg, team: cfg.team.map((x: Row, j: number) => (j === i ? { ...x, name: e.target.value } : x)) })} /></td>
            <td style={{ width: 150 }}><input type="number" min={0} step="any" inputMode="decimal" placeholder="0" value={m.fee} onChange={(e) => setCfg({ ...cfg, team: cfg.team.map((x: Row, j: number) => (j === i ? { ...x, fee: e.target.value } : x)) })} /></td>
            <td><button className="btn g s" onClick={() => setCfg({ ...cfg, team: cfg.team.filter((_: Row, j: number) => j !== i) })}>Remover</button></td>
          </tr>))}</tbody></table></div>
        <p style={{ margin: '10px 0' }}><button className="btn g s" onClick={() => setCfg({ ...cfg, team: [...(cfg.team || []), { name: '', fee: '' }] })}>+ Adicionar integrante</button></p>
        <button className="btn" onClick={saveCfg}>Salvar valores padrão</button> <span className="note">{cfgMsg}</span>
      </details>
    </>
  )
}
