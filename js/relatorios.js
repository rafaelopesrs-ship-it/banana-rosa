window.BR = window.BR || {};
BR.relatorios = (() => {
  const U = BR.util, S = BR.store, C = BR.calc, ui = BR.ui, el = ui.el, m = U.moeda;
  let raiz = null, per = 'mes', ci = '', cf = '';
  const PER = [['7', '7 dias'], ['30', '30 dias'], ['mes', 'Mês atual'], ['ant', 'Mês anterior'], ['90', '90 dias'], ['ano', 'Ano atual'], ['custom', 'Personalizado']];
  function intervalo() {
    const h = new Date(), y = h.getFullYear(), mo = h.getMonth();
    return { '7': [U.plus(-6), U.hoje()], '30': [U.plus(-29), U.hoje()], '90': [U.plus(-89), U.hoje()], mes: [U.iso(new Date(y, mo, 1)), U.iso(new Date(y, mo + 1, 0))], ant: [U.iso(new Date(y, mo - 1, 1)), U.iso(new Date(y, mo, 0))], ano: [y + '-01-01', y + '-12-31'], custom: [ci, cf] }[per];
  }
  const stat = (r, v) => el('div', { class: 'stat' }, el('div', { class: 'statV' }, v), el('div', { class: 'statR' }, r));
  const dest = (rot, x, fmt) => el('div', { class: 'item' }, el('div', { class: 'meta' }, rot), x ? el('div', { class: 'top' }, el('span', { class: 'who l' }, x.nome), el('span', { class: 'hour' }, fmt(x.valor))) : el('div', { class: 'meta' }, 'Sem dados no período.'));
  function refresh() {
    if (!raiz) return;
    const [i, f] = intervalo(), ok = i && f && i <= f, x = ok ? C.indicadores(i, f) : null;
    const ini = el('input', { type: 'date', id: 'rIni', value: ci }), fim = el('input', { type: 'date', id: 'rFim', value: cf });
    const aplicar = () => { ci = ini.value; cf = fim.value; refresh(); };
    ini.onchange = aplicar; fim.onchange = aplicar;
    raiz.replaceChildren(el('h1', { class: 'tit' }, 'Relatórios'), el('div', { class: 'chips' }, PER.map(([k, n]) => ui.botao(n, () => { per = k; refresh(); }, 'chip' + (k === per ? ' on' : '')))),
      per === 'custom' ? el('div', { class: 'row' }, el('label', {}, 'De', ini), el('label', {}, 'Até', fim)) : null,
      !ok ? el('div', { class: 'vazio', id: 'rAviso' }, per === 'custom' && (!ci || !cf) ? 'Escolha a data inicial e a final.' : 'A data inicial precisa ser anterior à final.') : [
        el('div', { class: 'stats' }, stat('Atendimentos concluídos', String(x.n)), stat('Faturamento', m(x.faturamento)), stat('Ticket médio', m(x.ticket)), stat('Novas clientes', String(x.novasClientes)), stat('Cancelamentos', x.cancelamento + '%'), stat('Não compareceu', x.naoCompareceu + '%')),
        el('p', { class: 'dica' }, 'As taxas consideram todos os agendamentos do período. Clientes ativas no total: ' + x.clientesAtivas + '.'),
        el('h2', {}, 'Serviços'), dest('Mais vendido', x.maisVendido, v => v + ' atend.'), dest('Menos procurado', x.menosProcurado, v => v + ' atend.'),
        el('h2', {}, 'Clientes'), dest('Mais frequente', x.clienteFrequente, v => v + ' atend.'), dest('Maior valor acumulado', x.clienteValor, m),
        ...BR.financeiro.barras(x.porDiaSemana, 'Dias com mais movimento (agendamentos)').map(n => n), ...BR.financeiro.barras(x.porHorario, 'Horários mais procurados'), ...BR.financeiro.barras(x.evolucao, 'Evolução do faturamento por mês')]);
  }
  return { render(c) { raiz = c; refresh(); }, refresh() {} };
})();
