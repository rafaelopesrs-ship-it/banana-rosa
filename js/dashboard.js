window.BR = window.BR || {};
BR.dashboard = (() => {
  const U = BR.util, S = BR.store, ui = BR.ui, el = ui.el;
  let raiz = null;

  function indicadores() {
    const ags = S.listar().filter(BR.calc.ocupa), h = U.hoje(), mesAtual = h.slice(0, 7);
    const doDia = ags.filter(a => a.data === h).sort(U.porDataHora);
    const concluidosDia = doDia.filter(a => a.status === 'concluido');
    const previsto = U.soma(doDia, a => a.valor);
    const recebido = U.soma(S.pagamentos.listar().filter(p => p.data === h), p => p.tipo === 'reembolso' ? -p.valor : p.valor);
    const doMes = ags.filter(a => a.data.startsWith(mesAtual) && a.status === 'concluido');
    return {
      hoje: doDia.length, concluidos: concluidosDia.length, aAtender: doDia.length - concluidosDia.length,
      previsto, recebido, aReceber: U.soma(doDia, a => BR.calc.fin(a).saldo),
      semValor: doDia.filter(a => a.valor == null).length,
      clientesMes: new Set(doMes.map(a => a.fone || a.nome.toLowerCase())).size,
      faturamentoMes: U.soma(doMes, a => a.valor), semValorMes: doMes.filter(a => a.valor == null).length,
      meta: S.config().metaMensal || 0, fatAnt: U.soma(S.listar().filter(a => a.status === 'concluido' && a.data.startsWith(U.iso(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1)).slice(0, 7))), a => a.valor),
      futuros: ags.filter(a => a.status !== 'concluido' && (a.data + ' ' + a.hora) >= U.agoraChave()).sort(U.porDataHora),
      amanha: ags.filter(a => a.data === U.plus(1)).sort(U.porDataHora)
    };
  }
  function metaCard(d) {
    if (!(d.meta > 0)) return null;
    const pct = Math.round(d.faturamentoMes / d.meta * 100), var_ = d.fatAnt > 0 ? Math.round((d.faturamentoMes - d.fatAnt) / d.fatAnt * 100) : null;
    return el('div', { class: 'metaBox' }, el('div', { class: 'barraT' }, el('span', {}, 'Meta do mês: ' + U.moeda(d.meta)), el('span', { id: 'metaPct' }, pct + '%')),
      el('div', { class: 'barraF' }, el('i', { style: 'width:' + Math.min(100, pct) + '%' })),
      el('div', { class: 'meta' }, (d.faturamentoMes >= d.meta ? 'Meta batida!' : 'Faltam ' + U.moeda(d.meta - d.faturamentoMes)) + (var_ === null ? '' : ' · ' + (var_ >= 0 ? '+' : '') + var_ + '% em relação ao mês anterior')));
  }
  const quando = a => a.data === U.hoje() ? 'Hoje' : a.data === U.plus(1) ? 'Amanhã' : U.fmtDia(a.data);
  const stat = (rotulo, valor) => el('div', { class: 'stat' }, el('div', { class: 'statV' }, valor), el('div', { class: 'statR' }, rotulo));
  const dicaValor = (n, onde) => n ? el('p', { class: 'dica' }, n + (n === 1 ? ' atendimento ' : ' atendimentos ') + onde + (n === 1 ? ' está' : ' estão') + ' sem valor informado. Toque no atendimento para informar e completar os totais.') : null;

  function proxima(a) {
    if (!a) return el('div', { class: 'vazio' }, 'Nenhuma cliente à vista. Marque o próximo horário e ele aparece aqui.');
    return el('button', { type: 'button', class: 'hero', onclick: () => ui.abrirDetalhe(a.id) },
      el('div', { class: 'heroR' }, 'Próxima cliente'),
      el('div', { class: 'heroL' }, el('span', { class: 'heroH' }, a.hora), el('span', { class: 'heroN' }, a.nome)),
      el('div', { class: 'heroS' }, quando(a) + ' · ' + a.servico + (a.valor != null ? ' · ' + U.moeda(a.valor) : '')));
  }
  function amanha(lista) {
    return el('div', { class: 'amanha' },
      el('div', { class: 'amTitulo' }, lista.length ? 'Amanhã: ' + lista.length + (lista.length === 1 ? ' cliente agendada' : ' clientes agendadas') : 'Amanhã: nenhuma cliente agendada'),
      lista.map(a => el('div', { class: 'amLinha' }, a.hora + ' · ' + a.nome + ' · ' + a.servico)));
  }

  function refresh() {
    if (!raiz) return;
    const d = indicadores();
    raiz.replaceChildren(
      el('header', { class: 'topo' },
        el('img', { class: 'logoMini', src: BR.config.LOGO, alt: 'Banana Rosa' }),
        el('div', {}, el('div', { class: 'saud' }, U.saudacao() + '!'), el('div', { class: 'data' }, new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })))),
      proxima(d.futuros[0]),
      amanha(d.amanha),
      el('h2', {}, 'Hoje'),
      el('div', { class: 'stats' }, stat('Agendamentos', String(d.hoje)), stat('Concluídos', String(d.concluidos)), stat('A atender', String(d.aAtender)),
        stat('Previsto', U.moeda(d.previsto)), stat('Recebido', U.moeda(d.recebido)), stat('A receber', U.moeda(d.aReceber))),
      dicaValor(d.semValor, 'de hoje'),
      el('h2', {}, 'Este mês'),
      el('div', { class: 'stats' }, stat('Clientes atendidas', String(d.clientesMes)), stat('Faturamento (concluídos)', U.moeda(d.faturamentoMes))),
      dicaValor(d.semValorMes, 'concluídos neste mês'),
      metaCard(d),
      el('h2', {}, 'Próximos atendimentos'),
      d.futuros.length ? el('div', {}, d.futuros.slice(0, 5).map(a => ui.cartao(a, quando(a)))) : el('div', { class: 'vazio' }, 'Nenhum atendimento futuro.'),
      el('div', { class: 'atalhos' },
        ui.botao('Novo agendamento', () => BR.nav.ir('agenda', { novo: true })),
        ui.botao('Abrir agenda', () => BR.nav.ir('agenda'), 'ghost')));
  }
  function render(container) { raiz = container; refresh(); }
  return { render, refresh };
})();
