// Lógica financeira única: calculadora, DRE, indicadores e PDF usam este arquivo.
export type Row = Record<string, any>
export const uid = () => Math.random().toString(36).slice(2, 9)
export const num = (v: any) => { const x = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(x) && x > 0 ? x : 0 }
export const pc = (v: any) => Math.min(100, num(v))
const r2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100
export const R = (n: number) => 'R$ ' + (n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const fd = (d?: string | null) => (d ? d.split('-').reverse().join('/') : '')
export const minutes = (a?: string, b?: string) => {
  if (!a || !b) return 0
  const [h1, m1] = a.split(':').map(Number), [h2, m2] = b.split(':').map(Number)
  if ([h1, m1, h2, m2].some((x) => isNaN(x))) return 0
  let d = h2 * 60 + m2 - (h1 * 60 + m1); if (d <= 0) d += 1440
  return d
}
export const fmtMin = (m: number) => { if (!m) return '—'; const h = Math.floor(m / 60), mm = m % 60; return h ? (mm ? `${h}h${String(mm).padStart(2, '0')}` : `${h}h`) : `${mm}min` }

export const PAY = 'Pagamento de 50% para reservar a data e 50% no dia do evento, antes da apresentação.'
export const SERVICE = 'Apresentação ao vivo de banda instrumental, com repertório de jazz, MPB e clássicos internacionais em arranjos contemporâneos, adequado ao ambiente e ao perfil do evento.'

// valores padrão (editáveis na tela de configurações). Campos sem regra definida começam vazios.
export const DEF_CFG: Row = {
  fuelPrice: '', kml: '', vehicles: '1', depreciation: '', adminFee: '300', cashMode: 'pct', cashPct: '10', cashFixed: '', margin: '', earlyPct: '10', extraHour: '1000',
  team: [{ name: 'Baixo', fee: '' }, { name: 'Bateria', fee: '' }, { name: 'Guitarra', fee: '' }, { name: 'Trompete', fee: '' }],
}

export function blankQuote(cfg: Row = DEF_CFG, pre?: Row | null): Row {
  const c = { ...DEF_CFG, ...cfg }
  return {
    v: 2, name: pre?.name || '', zap: pre?.whatsapp || '', fmt: pre?.format || '', opt: pre?.option || '', date: pre?.event_date || '', city: pre?.city || '',
    addr: '', etype: '', start: '', end: '', setup: '',
    team: (c.team || []).map((m: Row) => ({ id: uid(), name: m.name || '', fee: m.fee ?? '' })),
    tr: { km: '', veh: c.vehicles, kml: c.kml, fuel: c.fuelPrice, tollGo: '', tollBack: '', park: '', other: '' },
    eq: { dep: c.depreciation, rent: '', maint: '', sound: '', light: '', struct: '' },
    fd: { food: '', water: '', lodging: '', otherOps: '' },
    adm: c.adminFee, cash: { mode: c.cashMode, pct: c.cashPct, fixed: c.cashFixed }, comm: '', cardOn: false, card: '',
    pr: { ng: '', margin: c.margin, dc: '', early: false, da: c.earlyPct },
    extraHour: c.extraHour, txt: { pay: PAY, service: SERVICE, notes: '' },
  }
}

// abre orçamentos salvos (inclusive os da calculadora antiga) preservando o valor total
export function migrate(data: Row, cfg: Row = DEF_CFG): Row {
  const b = blankQuote(cfg)
  if (data?.v === 2) {
    const o: Row = { ...b, ...data }
    for (const k of ['tr', 'eq', 'fd', 'cash', 'pr', 'txt']) o[k] = { ...b[k], ...(data[k] || {}) }
    return o
  }
  const d = data || {}, nm = Math.round(num(d.nm))
  const oldC = nm * (num(d.ca) + num(d.ga) + num(d.al)) + num(d.en) * num(d.ev) + num(d.ad) + num(d.so) + num(d.ou)
  const base = num(d.ng) > 0 ? num(d.ng) : oldC / 0.9
  const o = blankQuote({ ...DEF_CFG, adminFee: d.ad ?? '', depreciation: '', cashMode: 'pct', cashPct: '10', margin: '', earlyPct: d.dp || '10', team: [] })
  Object.assign(o, { name: d.name || '', zap: d.zap || '', fmt: d.fmt || '', opt: d.opt || '', date: d.date || '', city: d.city || '' })
  o.team = Array.from({ length: nm }, (_, i) => ({ id: uid(), name: `Músico ${i + 1}`, fee: d.ca ?? '' }))
  o.tr = { ...o.tr, other: String(r2(nm * num(d.ga))) }
  o.fd = { ...o.fd, food: String(r2(nm * num(d.al))), otherOps: d.ou ?? '' }
  o.eq = { ...o.eq, dep: String(r2(num(d.en) * num(d.ev))), sound: d.so ?? '' }
  o.pr = { ...o.pr, ng: String(r2(base + num(d.hx) * 1000)), early: !!d.disc, da: d.dp || '10' }
  o.txt = { ...o.txt, pay: d.pay || PAY }
  return o
}

export function calc(q: Row) {
  const team: Row[] = q.team || [], tr = q.tr || {}, eq = q.eq || {}, fo = q.fd || {}, pr = q.pr || {}, cash = q.cash || {}
  const cach = team.reduce((a, m) => a + num(m.fee), 0), nMus = team.length
  // transporte
  const totalKm = num(tr.km) * 2, veh = num(tr.veh), kml = num(tr.kml), fuelP = num(tr.fuel)
  const liters = kml > 0 ? (totalKm * veh) / kml : 0
  const fuel = liters * fuelP
  const toll = num(tr.tollGo) + num(tr.tollBack), park = num(tr.park), trOther = num(tr.other)
  const transport = fuel + toll + park + trOther
  // custos fixos (em R$)
  const fixed: [string, number][] = [
    ['Combustível', fuel], ['Pedágios', toll], ['Estacionamento', park], ['Outros custos de transporte', trOther],
    ['Alimentação e água', num(fo.food) + num(fo.water)], ['Hospedagem', num(fo.lodging)],
    ['Depreciação dos equipamentos', num(eq.dep)], ['Locação de equipamentos', num(eq.rent)], ['Manutenção extraordinária', num(eq.maint)],
    ['Sonorização terceirizada', num(eq.sound)], ['Iluminação terceirizada', num(eq.light)], ['Estrutura adicional', num(eq.struct)],
    ['Administração/produção', num(q.adm)], ['Outras despesas', num(fo.otherOps)],
  ]
  const items = fixed.filter(([, v]) => v > 0)
  const C = cach + fixed.reduce((a, [, v]) => a + v, 0) // custo total = custos operacionais + administração
  // percentuais sobre a receita e caixa
  const comm = pc(q.comm) / 100, card = q.cardOn ? pc(q.card) / 100 : 0
  const mode = cash.mode === 'fixed' ? 'fixed' : 'pct'
  const p = mode === 'pct' ? pc(cash.pct) / 100 : 0, F = mode === 'fixed' ? num(cash.fixed) : 0
  const m = pc(pr.margin) / 100
  const den = (x: number) => 1 - comm - card - p - x
  const price = (x: number) => (den(x) > 1e-9 ? (C + F) / den(x) : null)
  const pmin = price(0), psug = price(m)
  // descontos
  const dc = pc(pr.dc) / 100, da = pc(pr.da) / 100, earlyOn = !!pr.early
  const dcF = 1 - dc, eaF = earlyOn ? 1 - da : 1
  const listOf = (x: number | null) => (x != null && dcF * eaF > 1e-9 ? x / (dcF * eaF) : null)
  const listMin = listOf(pmin), listSug = listOf(psug)
  const ngv = num(pr.ng)
  const base = ngv > 0 ? ngv : listSug != null ? Math.ceil(listSug - 1e-9) : 0
  const final = r2(base * dcF), earlyPrice = earlyOn ? r2(final * (1 - da)) : 0
  const scen = (rev: number) => {
    const cm = rev * comm, cd = rev * card, op = C + cm + cd, cx = F + p * rev, res = rev - op - cx
    return { rev, comm: cm, card: cd, op, cash: cx, res, margin: rev > 0 ? res / rev : 0 }
  }
  const n = scen(final), e = earlyOn ? scen(earlyPrice) : null
  const worst = e || n
  const alerts: string[] = []
  let st: [string, string]
  if (!cach) st = ['Defina os cachês', 'warn']
  else if (pmin == null) { st = ['Percentuais inválidos', 'bad']; alerts.push('Caixa, comissão e taxa de cartão somam 100% ou mais: não há preço possível.') }
  else if (worst.rev < pmin - 0.005) { st = ['Abaixo do mínimo', 'bad']; alerts.push(`Preço final${e ? ' com pagamento antecipado' : ''} (${R(worst.rev)}) está ${R(pmin - worst.rev)} abaixo do mínimo sustentável (${R(pmin)}).`) }
  else if (m > 0 && psug != null && worst.rev < psug - 0.005) st = ['Abaixo da margem desejada', 'warn']
  else st = ['Viável', 'ok']
  if (m > 0 && psug == null && pmin != null) alerts.push('A margem desejada é impossível com esse caixa e essas taxas (a soma chega a 100% ou mais).')
  if (totalKm > 0 && (kml <= 0 || fuelP <= 0)) alerts.push('Informe o consumo e o preço do combustível para calcular o gasto com combustível.')
  return {
    cach, nMus, team, totalKm, veh, liters, fuel, toll, park, trOther, transport, items, C,
    mode, p, F, comm, card, m, pmin, psug, listMin, listSug, dc, da, earlyOn, base, final, earlyPrice,
    discValue: r2(base - final), earlyValue: earlyOn ? r2(final - earlyPrice) : 0, n, e, st, alerts, perMus: nMus > 0 ? n.op / nMus : 0,
  }
}

// conteúdo comercial do PDF: nunca contém custos, caixa, margem ou cachês
export function commercial(q: Row) {
  const k = calc(q), t = q.txt || {}, dm = minutes(q.start, q.end), xh = num(q.extraHour)
  const details = [
    ['Cliente', q.name || 'Cliente'], ['Evento', q.etype], ['Formato', [q.fmt, q.opt && `(${q.opt})`].filter(Boolean).join(' ')],
    ['Data do evento', fd(q.date) || 'a definir'], ['Horário da apresentação', q.start && q.end ? `${q.start} às ${q.end} (${fmtMin(dm)})` : ''],
    ['Local', [q.addr, q.city].filter(Boolean).join(' - ')],
  ].filter((r) => r[1])
  return {
    number: 'NJ-' + new Date().toISOString().slice(0, 10).replace(/-/g, ''), details, service: t.service || '', final: k.final,
    early: k.earlyOn ? k.earlyPrice : 0, earlyPct: k.earlyOn ? Math.round(k.da * 1000) / 10 : 0, pay: t.pay || '',
    lines: [xh ? `Hora adicional: ${R(xh)} por hora, sujeita à disponibilidade da banda.` : '', 'Mudanças de estrutura ou localização estão sujeitas a novo orçamento.', 'Esta proposta é válida por 7 dias.'].filter(Boolean),
    notes: t.notes || '',
  }
}
