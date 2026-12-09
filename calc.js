// Regras da agenda: horário final, funcionamento, intervalos, bloqueios e conflitos.
window.BR = window.BR || {};
BR.calc = (() => {
  const S = BR.store, U = BR.util;
  const OCUPA = ['agendado', 'confirmado', 'em_atendimento', 'concluido'];   // cancelado e "não compareceu" liberam o horário
  const min = h => { const [a, b] = String(h).split(':').map(Number); return a * 60 + b; };
  const hhmm = m => U.pad(Math.floor(m / 60)) + ':' + U.pad(m % 60);
  const ocupa = a => OCUPA.includes(a.status);
  const fim = a => hhmm(min(a.hora) + (a.duracao || 60));
  const diaConf = data => S.config().horarios[U.dataDe(data).getDay()];
  function conflito(data, hora, dur, ignorarId) {
    const h = diaConf(data); if (!h || !h.aberto) return 'O estúdio não funciona neste dia da semana. Ajuste em Mais › Horário de funcionamento.';
    const i = min(hora), f = i + dur;
    if (i < min(h.ini) || f > min(h.fim)) return 'Fora do horário de funcionamento (' + h.ini + ' às ' + h.fim + ').';
    if (h.pausaIni && h.pausaFim && i < min(h.pausaFim) && f > min(h.pausaIni)) return 'Conflita com o intervalo (' + h.pausaIni + ' às ' + h.pausaFim + ').';
    for (const b of S.bloqueios.listar()) if (b.data === data) {
      if (b.diaInteiro) return 'Dia bloqueado' + (b.motivo ? ': ' + b.motivo : '') + '.';
      if (i < min(b.fim) && f > min(b.ini)) return 'Horário bloqueado (' + b.ini + ' às ' + b.fim + ')' + (b.motivo ? ': ' + b.motivo : '') + '.';
    }
    const o = S.listar().find(a => a.id !== ignorarId && a.data === data && ocupa(a) && i < min(a.hora) + a.duracao && f > min(a.hora));
    return o ? 'Conflita com ' + o.nome + ' (' + o.hora + ' às ' + fim(o) + ').' : null;
  }
  function livres(data, dur, ignorarId) {
    const h = diaConf(data), r = []; if (!h || !h.aberto) return r;
    for (let m = min(h.ini); m + dur <= min(h.fim); m += 30) if (!conflito(data, hhmm(m), dur, ignorarId)) r.push(hhmm(m));
    return r;
  }
  const ROT_FIN = { nao_pago: 'Não pago', sinal: 'Sinal pago', parcial: 'Parcialmente pago', pago: 'Pago', reembolsado: 'Reembolsado' };
  const r2 = n => Math.round(n * 100) / 100;
  function fin(a) {
    const ps = S.pagamentos.listar().filter(p => p.agId === a.id), total = a.valor || 0;
    const entrou = U.soma(ps.filter(p => p.tipo !== 'reembolso'), p => p.valor), voltou = U.soma(ps.filter(p => p.tipo === 'reembolso'), p => p.valor);
    const pago = r2(entrou - voltou), saldo = Math.max(0, r2(total - pago));
    let status = 'nao_pago';
    if (voltou > 0 && pago <= 0) status = 'reembolsado'; else if (pago > 0 && pago >= total) status = 'pago'; else if (pago > 0) status = ps.some(p => p.tipo === 'pagamento') ? 'parcial' : 'sinal';
    return { total, pago, saldo, status, pagamentos: [...ps].sort((x, y) => x.data.localeCompare(y.data)) };
  }
  function sincroniza(id, acao) {
    const a = S.obter(id); if (!a) return;
    S.atualizar(id, Object.assign({ pago: fin(a).status === 'pago' }, acao ? { historico: [...a.historico, { em: new Date().toISOString(), acao }] } : {}));
  }
  function registrar(agId, d) {   // devolve o texto do erro, ou null quando deu certo
    const a = S.obter(agId); if (!a) return 'Atendimento não encontrado.';
    const valor = r2(Number(d.valor)), f = fin(a);
    if (!(a.valor > 0)) return 'Informe o valor do atendimento antes de registrar pagamentos.';
    if (!(valor > 0)) return 'Informe um valor maior que zero.';
    if (!d.data) return 'Informe a data.';
    if (f.pagamentos.some(p => p.valor === valor && p.data === d.data && p.forma === d.forma && p.tipo === d.tipo)) return 'Já existe um lançamento igual. Se for outro pagamento, mude a data, a forma ou o valor.';
    if (d.tipo === 'reembolso') { if (valor > f.pago + 1e-9) return 'O reembolso não pode ser maior que o valor pago (' + U.moeda(f.pago) + ').'; }
    else if (valor > f.saldo + 1e-9) return 'O valor passa do saldo a receber (' + U.moeda(f.saldo) + ').';
    S.pagamentos.adicionar({ agId, data: d.data, valor, forma: d.forma, tipo: d.tipo, obs: d.obs || '' });
    sincroniza(agId, (d.tipo === 'reembolso' ? 'Reembolso de ' : d.tipo === 'sinal' ? 'Sinal de ' : 'Pagamento de ') + U.moeda(valor) + ' (' + d.forma + ')');
    return null;
  }
  function removerPagto(id) { const p = S.pagamentos.listar().find(x => x.id === id); if (!p) return; S.pagamentos.remover(id); sincroniza(p.agId, 'Lançamento removido: ' + U.moeda(p.valor)); }
  function periodo(ini, fimD) {
    const dentro = d => d >= ini && d <= fimD, ags = S.listar().filter(a => dentro(a.data) && ocupa(a)), concl = ags.filter(a => a.status === 'concluido');
    const pg = S.pagamentos.listar().filter(p => dentro(p.data)), dp = S.despesas.listar().filter(d => dentro(d.data)), liq = p => p.tipo === 'reembolso' ? -p.valor : p.valor;
    const porServico = {}, porForma = {}, porCat = {};
    concl.forEach(a => { const k = a.servico || '—'; porServico[k] = r2((porServico[k] || 0) + (a.valor || 0)); });
    pg.forEach(p => { porForma[p.forma] = r2((porForma[p.forma] || 0) + liq(p)); });
    dp.forEach(d => { porCat[d.categoria] = r2((porCat[d.categoria] || 0) + d.valor); });
    const realizado = U.soma(concl, a => a.valor), recebido = U.soma(pg, liq), despesas = U.soma(dp, d => d.valor);
    return { realizado, previsto: U.soma(ags.filter(a => a.status !== 'concluido'), a => a.valor), recebido, pendente: U.soma(concl, a => fin(a).saldo), despesas, resultado: r2(recebido - despesas),
      n: concl.length, ticket: concl.length ? r2(realizado / concl.length) : 0, porServico, porForma, porCat, pagamentos: pg, despesasLista: dp };
  }
  function ultimo(cid) { const l = S.listar().filter(a => a.clienteId === cid && a.status === 'concluido').map(a => a.data).sort(); return l.length ? l[l.length - 1] : null; }
  function saldoPontos(cid) {
    const cfg = S.config().fidelidade, corte = cfg.validadeDias > 0 ? U.plus(-cfg.validadeDias) : '';
    return Math.max(0, U.soma(S.fidelidade.listar().filter(x => x.clienteId === cid && (x.tipo === 'uso' || x.tipo === 'ajuste' || !corte || x.data >= corte)), x => x.pontos));
  }
  let sinc = false;   // pontos: 1 por atendimento concluído (estornado se for reaberto ou cancelado); nada antes da data de ativação
  function sincronizaFidelidade() {
    const cfg = S.config().fidelidade; if (sinc || !cfg.ativa) return; sinc = true;
    try {
      S.listar().forEach(a => {
        const g = S.fidelidade.listar().filter(x => x.agId === a.id), ganhos = g.filter(x => x.tipo === 'ganho'), ganhou = ganhos.length - g.filter(x => x.tipo === 'estorno').length;
        if (a.status === 'concluido' && ganhou < 1 && a.clienteId && cfg.pontosPorAtendimento > 0 && (!cfg.desde || a.data >= cfg.desde)) S.fidelidade.adicionar({ clienteId: a.clienteId, agId: a.id, tipo: 'ganho', pontos: cfg.pontosPorAtendimento, data: a.data, motivo: 'Atendimento concluído: ' + a.servico });
        else if (a.status !== 'concluido' && ganhou > 0) { const u = ganhos[ganhos.length - 1]; S.fidelidade.adicionar({ clienteId: u.clienteId, agId: a.id, tipo: 'estorno', pontos: -u.pontos, data: u.data, motivo: 'Atendimento reaberto ou cancelado' }); }
      });
    } finally { sinc = false; }
  }
  S.onChange(sincronizaFidelidade);
  const DIAS_SEM = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
  function indicadores(ini, fimD) {
    const dentro = d => d >= ini && d <= fimD, todos = S.listar().filter(a => dentro(a.data)), ativos = todos.filter(ocupa), concl = todos.filter(a => a.status === 'concluido');
    const cont = (l, f) => { const m = {}; l.forEach(x => { const k = f(x); m[k] = (m[k] || 0) + 1; }); return m; };
    const porServ = cont(concl, a => a.servico || '—'), contServ = Object.assign({}, ...S.servicos.listar().filter(s => s.ativo).map(s => ({ [s.nome]: 0 })), porServ);
    const ord = (m, dir) => Object.keys(m).sort((a, b) => dir * (m[b] - m[a]) || a.localeCompare(b));
    const porCli = {}, valCli = {}, mes = {};
    concl.forEach(a => { const k = a.clienteId || a.nome; porCli[k] = (porCli[k] || 0) + 1; valCli[k] = r2((valCli[k] || 0) + (a.valor || 0)); const m = a.data.slice(0, 7); mes[m] = r2((mes[m] || 0) + (a.valor || 0)); });
    const nome = k => (S.clientes.obter(k) || { nome: k }).nome, topo = m => { const k = ord(m, 1)[0]; return k ? { nome: nome(k), valor: m[k] } : null; };
    const dow = {}, hr = cont(ativos, a => a.hora.slice(0, 2) + ':00'); Object.entries(cont(ativos, a => U.dataDe(a.data).getDay())).forEach(([k, v]) => { dow[DIAS_SEM[k]] = v; });
    const pct = n => todos.length ? Math.round(n / todos.length * 1000) / 10 : 0;
    const mais = ord(porServ, 1)[0], menos = ord(contServ, -1)[0];
    return { total: todos.length, n: concl.length, faturamento: U.soma(concl, a => a.valor), ticket: concl.length ? r2(U.soma(concl, a => a.valor) / concl.length) : 0,
      maisVendido: mais ? { nome: mais, valor: porServ[mais] } : null, menosProcurado: menos !== undefined ? { nome: menos, valor: contServ[menos] } : null,
      clienteFrequente: topo(porCli), clienteValor: topo(valCli), porDiaSemana: dow, porHorario: hr, evolucao: mes,
      cancelamento: pct(todos.filter(a => a.status === 'cancelado').length), naoCompareceu: pct(todos.filter(a => a.status === 'nao_compareceu').length),
      novasClientes: S.clientes.listar().filter(c => dentro(c.primeiroAtendimento || c.criadoEm.slice(0, 10))).length, clientesAtivas: S.clientes.listar().filter(c => c.ativa).length };
  }
  return { indicadores, ultimo, saldoPontos, sincronizaFidelidade, ROT_FIN, fin, sincroniza, registrar, removerPagto, periodo, OCUPA, min, hhmm, ocupa, fim, conflito, livres };
})();
