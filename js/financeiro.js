window.BR = window.BR || {};
BR.financeiro = (() => {
  const U = BR.util, S = BR.store, C = BR.calc, ui = BR.ui, el = ui.el, $ = ui.$;
  let raiz = null, per = 'mes', aba = 'resumo';
  const iso = U.iso, fd = s => new Date(s + 'T12:00:00').toLocaleDateString('pt-BR'), $d = (...n) => { $('detConteudo').replaceChildren(...n); ui.abrir('sheetDet'); };
  const opt = (v, n, sel) => el('option', Object.assign({ value: v }, sel ? { selected: true } : {}), n);
  const intervalo = () => {
    const h = new Date();
    if (per === 'hoje') return [U.hoje(), U.hoje()];
    if (per === 'semana') { const a = new Date(h); a.setDate(a.getDate() - a.getDay()); const b = new Date(a); b.setDate(b.getDate() + 6); return [iso(a), iso(b)]; }
    if (per === 'ano') return [h.getFullYear() + '-01-01', h.getFullYear() + '-12-31'];
    return [iso(new Date(h.getFullYear(), h.getMonth(), 1)), iso(new Date(h.getFullYear(), h.getMonth() + 1, 0))];
  };
  const stat = (r, v) => el('div', { class: 'stat' }, el('div', { class: 'statV' }, v), el('div', { class: 'statR' }, r));
  function barras(obj, tit) {
    const ks = Object.keys(obj).filter(k => obj[k] !== 0).sort((a, b) => obj[b] - obj[a]), max = Math.max(1, ...ks.map(k => Math.abs(obj[k])));
    return [el('h3', {}, tit), ks.length ? el('div', {}, ks.map(k => el('div', { class: 'barra' }, el('div', { class: 'barraT' }, el('span', {}, k), el('span', {}, U.moeda(obj[k]))), el('div', { class: 'barraF' }, el('i', { style: 'width:' + Math.round(Math.abs(obj[k]) / max * 100) + '%' }))))) : el('div', { class: 'vazio' }, 'Sem movimento no período.')];
  }

  function abrirPagamento(agId, tipo) {
    const a = S.obter(agId), f = C.fin(a), erro = el('div', { class: 'erro', role: 'alert' });
    const sug = t => String(t === 'reembolso' ? f.pago : f.saldo).replace('.', ',');
    const tp = el('select', { id: 'pTipo' }, [['sinal', 'Sinal'], ['pagamento', 'Pagamento'], ['reembolso', 'Reembolso']].map(([k, n]) => opt(k, n, k === tipo)));
    const vl = el('input', { id: 'pValor', inputmode: 'decimal', value: sug(tipo) }), fm = el('select', { id: 'pForma' }, S.config().formasPagamento.map(x => opt(x, x)));
    const dt = el('input', { id: 'pData', type: 'date', value: U.hoje() }), ob = el('input', { id: 'pObs' });
    tp.onchange = () => { vl.value = sug(tp.value); };
    $d(el('h3', {}, 'Registrar lançamento'), el('div', { class: 'meta' }, a.nome + ' · total ' + U.moeda(f.total) + ' · pago ' + U.moeda(f.pago) + ' · saldo ' + U.moeda(f.saldo)),
      el('form', { class: 'sub', novalidate: true, onsubmit: e => {
        e.preventDefault(); const v = U.parseMoeda(vl.value); if (v === null) return void (erro.textContent = 'Valor inválido. Use números, como 50,00.');
        const m = C.registrar(agId, { valor: v, data: dt.value, forma: fm.value, tipo: tp.value, obs: ob.value.trim() }); if (m) return void (erro.textContent = m);
        ui.toast('Lançamento registrado'); ui.abrirDetalhe(agId); } },
        el('label', {}, 'Tipo', tp), el('label', {}, 'Valor (R$)', vl), el('label', {}, 'Forma de pagamento', fm), el('label', {}, 'Data', dt), el('label', {}, 'Observação', ob), erro,
        el('button', { type: 'submit' }, 'Salvar lançamento'), ui.botao('Voltar', () => ui.abrirDetalhe(agId), 'ghost')));
  }

  function formDespesa(d) {
    const novo = !d, cfg = S.config(); d = d || { data: U.hoje(), forma: cfg.formasPagamento[0], categoria: cfg.categoriasDespesa[0] };
    const ds = el('input', { id: 'dDesc', value: d.desc || '' }), ct = el('select', { id: 'dCat' }, [...cfg.categoriasDespesa.map(c => opt(c, c, c === d.categoria)), opt('__nova', '+ Nova categoria')]);
    const nc = el('input', { id: 'dNovaCat', placeholder: 'Nome da nova categoria', hidden: true }), vl = el('input', { id: 'dValor', inputmode: 'decimal', value: d.valor ? String(d.valor).replace('.', ',') : '' });
    const dt = el('input', { id: 'dData', type: 'date', value: d.data }), fm = el('select', { id: 'dForma' }, cfg.formasPagamento.map(x => opt(x, x, x === d.forma))), ob = el('input', { id: 'dObs', value: d.obs || '' }), erro = el('div', { class: 'erro', role: 'alert' });
    ct.onchange = () => { nc.hidden = ct.value !== '__nova'; };
    $d(el('h3', {}, novo ? 'Nova despesa' : 'Editar despesa'), el('form', { class: 'sub', novalidate: true, onsubmit: e => {
      e.preventDefault(); const desc = ds.value.trim(), v = U.parseMoeda(vl.value); let cat = ct.value;
      if (!desc) return void (erro.textContent = 'Informe a descrição da despesa.');
      if (!(v > 0)) return void (erro.textContent = 'Informe um valor maior que zero, como 80,00.');
      if (!dt.value) return void (erro.textContent = 'Informe a data.');
      if (cat === '__nova') { cat = nc.value.trim(); if (!cat) return void (erro.textContent = 'Informe o nome da nova categoria.'); if (cfg.categoriasDespesa.some(c => c.toLowerCase() === cat.toLowerCase())) return void (erro.textContent = 'Esta categoria já existe.'); }
      if (S.despesas.listar().some(x => x.id !== d.id && x.desc.toLowerCase() === desc.toLowerCase() && x.valor === v && x.data === dt.value && x.forma === fm.value)) return void (erro.textContent = 'Já existe uma despesa igual a esta.');
      if (!cfg.categoriasDespesa.includes(cat)) S.salvarConfig({ categoriasDespesa: [...cfg.categoriasDespesa, cat] });
      const dados = { desc, categoria: cat, valor: v, data: dt.value, forma: fm.value, obs: ob.value.trim() };
      novo ? S.despesas.adicionar(dados) : S.despesas.atualizar(d.id, dados); ui.fechar('sheetDet'); ui.toast(novo ? 'Despesa cadastrada' : 'Alterações salvas'); } },
      el('label', {}, 'Descrição', ds), el('label', {}, 'Categoria', ct), nc, el('label', {}, 'Valor (R$)', vl), el('label', {}, 'Data', dt), el('label', {}, 'Forma de pagamento', fm), el('label', {}, 'Observações', ob), erro,
      el('button', { type: 'submit' }, novo ? 'Cadastrar despesa' : 'Salvar alterações'), novo ? null : ui.botao('Excluir despesa', () => excluirDespesa(d), 'ghost danger'), ui.botao('Fechar', () => ui.fechar('sheetDet'), 'ghost')));
  }
  function excluirDespesa(d) {
    $d(el('h3', {}, 'Excluir despesa?'), el('p', { class: 'meta' }, d.desc + ' · ' + U.moeda(d.valor) + '. Esta ação não poderá ser desfeita.'),
      el('div', { class: 'acoesDet' }, ui.botao('Sim, excluir', () => { S.despesas.remover(d.id); ui.fechar('sheetDet'); ui.toast('Despesa excluída'); }, 'danger'), ui.botao('Voltar', () => formDespesa(d), 'ghost')));
  }

  function refresh() {
    if (!raiz) return;
    const [i, f] = intervalo(), p = C.periodo(i, f), m = U.moeda;
    const grupo = (lista, atual, set) => el('div', { class: 'chips' }, lista.map(([k, n]) => ui.botao(n, () => { set(k); refresh(); }, 'chip' + (k === atual ? ' on' : ''))));
    let corpo;
    if (aba === 'resumo') corpo = [el('div', { class: 'stats' }, stat('Faturamento realizado', m(p.realizado)), stat('Previsto', m(p.previsto)), stat('Recebido', m(p.recebido)), stat('A receber', m(p.pendente)), stat('Despesas', m(p.despesas)), stat('Resultado', m(p.resultado))),
      el('div', { class: 'stats' }, stat('Ticket médio', m(p.ticket)), stat('Atendimentos concluídos', String(p.n))),
      el('p', { class: 'dica' }, 'Faturamento = atendimentos concluídos. Recebido = pagamentos registrados no período. Previsto = agendados ainda não concluídos. Resultado = recebido menos despesas (não é o lucro líquido).'),
      ...barras(p.porServico, 'Faturamento por serviço'), ...barras(p.porForma, 'Recebimentos por forma de pagamento'), ...barras(p.porCat, 'Despesas por categoria')];
    else if (aba === 'receb') corpo = [p.pagamentos.length ? el('div', {}, [...p.pagamentos].sort((x, y) => y.data.localeCompare(x.data)).map(g => { const a = S.obter(g.agId), neg = g.tipo === 'reembolso';
      return el('button', { type: 'button', class: 'item', onclick: () => a && ui.abrirDetalhe(a.id) }, el('div', { class: 'top' }, el('span', { class: 'who l' }, a ? a.nome : 'Atendimento removido'), el('span', { class: 'hour' + (neg ? ' neg' : '') }, (neg ? '− ' : '') + m(g.valor))),
        el('div', { class: 'meta' }, fd(g.data) + ' · ' + g.forma + ' · ' + { sinal: 'sinal', pagamento: 'pagamento', reembolso: 'reembolso' }[g.tipo])); })) : el('div', { class: 'vazio' }, 'Nenhum recebimento no período.')];
    else corpo = [ui.botao('Nova despesa', () => formDespesa(), 'wide'), p.despesasLista.length ? el('div', {}, [...p.despesasLista].sort((x, y) => y.data.localeCompare(x.data)).map(d => el('button', { type: 'button', class: 'item', onclick: () => formDespesa(d) },
      el('div', { class: 'top' }, el('span', { class: 'who l' }, d.desc), el('span', { class: 'hour neg' }, m(d.valor))), el('div', { class: 'meta' }, d.categoria + ' · ' + fd(d.data) + (d.forma ? ' · ' + d.forma : ''))))) : el('div', { class: 'vazio' }, 'Nenhuma despesa no período.')];
    raiz.replaceChildren(el('h1', { class: 'tit' }, 'Financeiro'), grupo([['hoje', 'Hoje'], ['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano']], per, k => { per = k; }),
      el('div', { class: 'meta' }, fd(i) + ' a ' + fd(f)), grupo([['resumo', 'Resumo'], ['receb', 'Recebimentos'], ['desp', 'Despesas']], aba, k => { aba = k; }), ...corpo);
  }
  return { render(c) { raiz = c; refresh(); }, refresh, abrirPagamento, barras };
})();
