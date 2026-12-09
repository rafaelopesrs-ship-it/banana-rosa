window.BR = window.BR || {};
BR.clientes = (() => {
  const U = BR.util, S = BR.store, ui = BR.ui, el = ui.el;
  let raiz = null, busca = '', filtro = 'todas';
  const FILTROS = [['todas', 'Todas'], ['ativas', 'Ativas'], ['inativas', 'Inativas'], ['s30', 'Sem retorno 30 dias'], ['s60', '60 dias'], ['s90', '90 dias']];
  const dias = (a, b) => Math.round((U.dataDe(b) - U.dataDe(a)) / 86400000);
  const fmtData = s => s ? U.dataDe(s).toLocaleDateString('pt-BR') : '—';

  function resumo(c) {
    const todos = S.listar().filter(a => a.clienteId === c.id), cc = todos.filter(a => a.status === 'concluido').sort(U.porDataHora);
    const gasto = U.soma(cc, a => a.valor), ult = cc.length ? cc[cc.length - 1].data : null;
    return { todos, n: cc.length, gasto, ult, ticket: cc.length ? Math.round(gasto / cc.length * 100) / 100 : 0,
      prox: todos.filter(a => BR.calc.ocupa(a) && a.status !== 'concluido' && a.data + ' ' + a.hora >= U.agoraChave()).sort(U.porDataHora)[0] || null,
      freq: cc.length > 1 ? Math.round(dias(cc[0].data, ult) / (cc.length - 1)) : null };
  }
  const semRetorno = (c, n) => { const r = resumo(c); return !!r.ult && dias(r.ult, U.hoje()) >= n; };
  function passa(c) {
    if (busca) { const b = busca.toLowerCase(), f = busca.replace(/\D/g, ''); if (!c.nome.toLowerCase().includes(b) && !(f && c.fone.includes(f))) return false; }
    return { todas: true, ativas: c.ativa, inativas: !c.ativa, s30: c.ativa && semRetorno(c, 30), s60: c.ativa && semRetorno(c, 60), s90: c.ativa && semRetorno(c, 90) }[filtro];
  }

  function formulario(c) {
    const novo = !c; c = c || { ativa: true, tecnico: {} }; const t = c.tecnico || {};
    const f = (id, rot, v, tipo) => el('label', {}, rot, el('input', { id, type: tipo || 'text', value: v || '' }));
    const erro = el('div', { class: 'erro', role: 'alert' });
    const ativa = el('input', { type: 'checkbox', id: 'cAtiva' }); ativa.checked = c.ativa !== false;
    const form = el('form', { class: 'sub', novalidate: true },
      f('cNome', 'Nome completo', c.nome), f('cFone', 'WhatsApp (com DDD)', c.fone ? U.fmtFone(c.fone) : '', 'tel'), f('cNasc', 'Data de nascimento', c.nasc, 'date'),
      f('cPref', 'Preferências da cliente', c.preferencias), f('cObs', 'Observações gerais', c.obs),
      el('h3', {}, 'Histórico técnico'), f('tFormato', 'Formato de unha preferido', t.formato), f('tComp', 'Comprimento preferido', t.comprimento),
      f('tTec', 'Técnicas utilizadas', t.tecnicas), f('tCores', 'Cores preferidas', t.cores), f('tDeco', 'Decorações', t.decoracoes), f('tObs', 'Observações sobre procedimentos', t.obs),
      el('label', { class: 'check' }, ativa, 'Cliente ativa'), erro,
      el('button', { type: 'submit' }, novo ? 'Cadastrar cliente' : 'Salvar alterações'), ui.botao('Fechar', () => ui.fechar('sheetDet'), 'ghost'));
    form.addEventListener('submit', e => {
      e.preventDefault(); const v = id => form.querySelector('#' + id).value.trim(), fone = U.normFone(v('cFone'));
      if (!v('cNome')) return void (erro.textContent = 'Informe o nome da cliente.');
      if (!U.foneValido(fone)) return void (erro.textContent = 'Informe o WhatsApp com DDD, por exemplo (11) 91234-5678.');
      const outra = S.clientes.porFone(fone);
      if (outra && outra.id !== c.id) return void (erro.textContent = 'Já existe uma cliente com este telefone: ' + outra.nome + '.');
      const dados = { nome: v('cNome'), fone, nasc: v('cNasc'), preferencias: v('cPref'), obs: v('cObs'), ativa: ativa.checked,
        tecnico: { formato: v('tFormato'), comprimento: v('tComp'), tecnicas: v('tTec'), cores: v('tCores'), decoracoes: v('tDeco'), obs: v('tObs') } };
      const salva = novo ? S.clientes.adicionar(dados) : S.clientes.atualizar(c.id, dados);
      ui.toast(novo ? 'Cliente cadastrada' : 'Alterações salvas'); abrirFicha(salva.id);
    });
    $d(el('h3', {}, novo ? 'Nova cliente' : 'Editar cliente'), form);
  }
  const $d = (...n) => { ui.$('detConteudo').replaceChildren(...n); ui.abrir('sheetDet'); };

  function abrirFicha(id) {
    const c = S.clientes.obter(id); if (!c) return ui.fechar('sheetDet');
    const r = resumo(c), t = c.tecnico, linhaT = (rot, v) => v ? el('div', { class: 'meta' }, rot + ': ' + v) : null;
    $d(el('h3', {}, c.nome), el('div', { class: 'meta' }, U.fmtFone(c.fone) + (c.nasc ? ' · nascimento ' + fmtData(c.nasc) : '') + ' · cliente desde ' + fmtData(c.primeiroAtendimento || c.criadoEm.slice(0, 10))),
      el('div', { class: 'tags' }, ui.pill(c.ativa ? 'Ativa' : 'Inativa', c.ativa ? 'ok' : 'warn')),
      el('div', { class: 'stats' }, ...[['Atendimentos', String(r.n)], ['Total gasto', U.moeda(r.gasto)], ['Ticket médio', U.moeda(r.ticket)],
        ['Último atendimento', fmtData(r.ult)], ['Próximo', r.prox ? fmtData(r.prox.data) + ' ' + r.prox.hora : '—'], ['Frequência', r.freq ? 'a cada ' + r.freq + ' dias' : '—'], ...(S.config().fidelidade.ativa ? [['Pontos', String(BR.calc.saldoPontos(c.id))]] : [])].map(([a, b]) => el('div', { class: 'stat' }, el('div', { class: 'statV' }, b), el('div', { class: 'statR' }, a)))),
      el('h3', {}, 'Preferências e técnica'), linhaT('Preferências', c.preferencias), linhaT('Formato', t.formato), linhaT('Comprimento', t.comprimento), linhaT('Técnicas', t.tecnicas), linhaT('Cores', t.cores), linhaT('Decorações', t.decoracoes), linhaT('Procedimentos', t.obs), linhaT('Observações', c.obs),
      el('h3', {}, 'Histórico'), r.todos.length ? el('div', {}, [...r.todos].sort(U.porDataHora).reverse().map(a => ui.cartao(a, fmtData(a.data)))) : el('div', { class: 'vazio' }, 'Nenhum agendamento ainda.'),
      el('div', { class: 'acoesDet' }, S.config().fidelidade.ativa && BR.calc.saldoPontos(c.id) >= S.config().fidelidade.meta ? ui.botao('Resgatar benefício de fidelidade', () => { BR.fidelidade.resgatar(c.id); ui.toast('Benefício resgatado'); abrirFicha(c.id); }) : null, ui.botao('Novo agendamento', () => { ui.fechar('sheetDet'); BR.nav.ir('agenda', { novo: true, clienteId: c.id }); }),
        el('a', { class: 'btn ghost', href: 'https://wa.me/' + U.foneWa(c.fone), target: '_blank', rel: 'noopener' }, 'Abrir conversa no WhatsApp'),
        ui.botao('Editar cadastro', () => formulario(c), 'ghost'), ui.botao(c.ativa ? 'Inativar cliente' : 'Reativar cliente', () => { S.clientes.atualizar(c.id, { ativa: !c.ativa }); abrirFicha(c.id); }, 'ghost'),
        ui.botao('Fechar', () => ui.fechar('sheetDet'), 'ghost')));
  }

  function refresh() {
    if (!raiz) return;
    const lista = S.clientes.listar().filter(passa).sort((a, b) => { const x = resumo(a).ult || '', y = resumo(b).ult || ''; return y.localeCompare(x) || a.nome.localeCompare(b.nome); });
    const caixa = el('input', { type: 'search', id: 'cBusca', placeholder: 'Buscar por nome ou telefone', value: busca, 'aria-label': 'Buscar cliente' });
    caixa.addEventListener('input', () => { busca = caixa.value; refresh(); document.getElementById('cBusca').focus(); });
    raiz.replaceChildren(el('div', { class: 'bar' }, el('h1', { class: 'tit' }, 'Clientes'), ui.botao('Nova cliente', () => formulario(), 'ghost')), caixa,
      el('div', { class: 'chips' }, FILTROS.map(([k, n]) => ui.botao(n, () => { filtro = k; refresh(); }, 'chip' + (k === filtro ? ' on' : '')))),
      lista.length ? el('div', {}, lista.map(c => { const r = resumo(c); return el('button', { type: 'button', class: 'item', onclick: () => abrirFicha(c.id) },
        el('div', { class: 'top' }, el('span', { class: 'who l' }, c.nome), c.ativa ? null : ui.pill('Inativa', 'warn')),
        el('div', { class: 'meta' }, U.fmtFone(c.fone) + ' · ' + r.n + ' atendimento(s) · último: ' + fmtData(r.ult))); }))
        : el('div', { class: 'vazio' }, S.clientes.listar().length ? 'Nenhuma cliente encontrada.' : 'Nenhuma cliente cadastrada. Toque em "Nova cliente" ou faça um agendamento.'));
  }
  return { render(c) { raiz = c; refresh(); }, refresh, abrirFicha };
})();
