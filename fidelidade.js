window.BR = window.BR || {};
BR.fidelidade = (() => {
  const U = BR.util, S = BR.store, C = BR.calc, ui = BR.ui, el = ui.el;
  let raiz = null;
  const $d = (...n) => { ui.$('detConteudo').replaceChildren(...n); ui.abrir('sheetDet'); };
  const cfg = () => S.config().fidelidade;
  function resgatar(cid) {   // devolve o texto do erro, ou null
    const c = cfg(), cl = S.clientes.obter(cid);
    if (!c.ativa) return 'O programa de fidelidade está desligado.'; if (!(c.meta > 0)) return 'Defina a meta de pontos.';
    if (C.saldoPontos(cid) < c.meta) return 'Pontos insuficientes: faltam ' + (c.meta - C.saldoPontos(cid)) + '.';
    S.fidelidade.adicionar({ clienteId: cid, tipo: 'uso', pontos: -c.meta, data: U.hoje(), motivo: 'Resgate' + (c.recompensa ? ': ' + c.recompensa : '') });
    return null;
  }
  function historico(cid) {
    const c = S.clientes.obter(cid), h = [...S.fidelidade.listar().filter(x => x.clienteId === cid)].sort((a, b) => b.data.localeCompare(a.data) || b.criadoEm.localeCompare(a.criadoEm));
    const erro = el('div', { class: 'erro', role: 'alert' });
    $d(el('h3', {}, c.nome), el('div', { class: 'meta' }, 'Saldo: ' + C.saldoPontos(cid) + ' ponto(s) · meta ' + cfg().meta + (cfg().recompensa ? ' · ' + cfg().recompensa : '')),
      h.length ? el('div', {}, h.map(x => el('div', { class: 'linhaPg' }, el('span', {}, new Date(x.data + 'T12:00:00').toLocaleDateString('pt-BR') + ' · ' + x.motivo), el('b', { class: x.pontos < 0 ? 'neg' : '' }, (x.pontos > 0 ? '+' : '') + x.pontos)))) : el('div', { class: 'vazio' }, 'Nenhuma movimentação de pontos.'),
      erro, el('div', { class: 'acoesDet' }, C.saldoPontos(cid) >= cfg().meta && cfg().ativa ? ui.botao('Resgatar benefício', () => { const m = resgatar(cid); if (m) return void (erro.textContent = m); ui.toast('Benefício resgatado'); historico(cid); }) : null, ui.botao('Fechar', () => ui.fechar('sheetDet'), 'ghost')));
  }
  function refresh() {
    if (!raiz) return; const c = cfg(), erro = el('div', { class: 'erro', role: 'alert', id: 'fErro2' });
    const ativa = el('input', { type: 'checkbox', id: 'fidAtiva' }); ativa.checked = !!c.ativa;
    const f = (id, rot, v) => el('label', {}, rot, el('input', { id, value: v, inputmode: id === 'fidRec' ? 'text' : 'numeric' }));
    const form = el('form', { class: 'sub', novalidate: true, onsubmit: e => {
      e.preventDefault(); const v = id => form.querySelector('#' + id).value.trim(), pts = parseInt(v('fidPts'), 10), meta = parseInt(v('fidMeta'), 10), val = v('fidVal') === '' ? 0 : parseInt(v('fidVal'), 10);
      if (!(pts >= 1 && pts <= 100)) return void (erro.textContent = 'Pontos por atendimento: de 1 a 100.');
      if (!(meta >= 1 && meta <= 1000)) return void (erro.textContent = 'A meta deve ser de 1 a 1000 pontos.');
      if (!(val >= 0 && val <= 3650)) return void (erro.textContent = 'Validade: de 0 (sem validade) a 3650 dias.');
      erro.textContent = ''; S.salvarConfig({ fidelidade: { ativa: ativa.checked, pontosPorAtendimento: pts, meta, recompensa: v('fidRec'), validadeDias: val, desde: ativa.checked ? (c.ativa && c.desde ? c.desde : U.hoje()) : c.desde } });
      ui.toast(ativa.checked ? 'Programa de fidelidade salvo' : 'Programa desligado'); refresh(); } },
      el('label', { class: 'check' }, ativa, 'Programa de fidelidade ativo'), f('fidPts', 'Pontos por atendimento concluído', c.pontosPorAtendimento), f('fidMeta', 'Pontos necessários para o benefício', c.meta),
      f('fidRec', 'Benefício (ex.: 20% de desconto)', c.recompensa), f('fidVal', 'Validade dos pontos, em dias (0 = não vence)', c.validadeDias), erro, el('button', { type: 'submit' }, 'Salvar'));
    const lista = S.clientes.listar().filter(x => x.ativa).map(x => [x, C.saldoPontos(x.id)]).filter(([x, p]) => p > 0 || S.fidelidade.listar().some(y => y.clienteId === x.id)).sort((a, b) => b[1] - a[1]);
    raiz.replaceChildren(el('h1', { class: 'tit' }, 'Fidelidade'), el('p', { class: 'meta' }, 'Cada atendimento concluído gera pontos. Cancelados e "não compareceu" não pontuam, e reabrir um atendimento estorna o ponto. Vale a partir da data em que o programa foi ativado.'), form,
      el('h2', {}, 'Pontos das clientes'), lista.length ? el('div', {}, lista.map(([x, p]) => el('button', { type: 'button', class: 'item', onclick: () => historico(x.id) }, el('div', { class: 'top' }, el('span', { class: 'who l' }, x.nome), el('span', { class: 'hour' }, p + ' pt')), el('div', { class: 'meta' }, p >= c.meta && c.ativa ? 'Pode resgatar o benefício' : 'Faltam ' + Math.max(0, c.meta - p) + ' para o benefício')))) : el('div', { class: 'vazio' }, c.ativa ? 'Ainda não há pontos. Conclua atendimentos para pontuar.' : 'Ative o programa para começar a pontuar.'));
  }
  return { render(c) { raiz = c; refresh(); }, refresh: () => { if (raiz && ui.$('sheetDet').hidden) refresh(); }, resgatar, historico };
})();
