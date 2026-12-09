window.BR = window.BR || {};
BR.servicos = (() => {
  const U = BR.util, S = BR.store, ui = BR.ui, el = ui.el;
  let raiz = null;
  const $d = (...n) => { ui.$('detConteudo').replaceChildren(...n); ui.abrir('sheetDet'); };
  const num = t => { const s = String(t || '').trim(); return s === '' ? null : U.parseMoeda(s); };

  function formulario(s) {
    const novo = !s; s = s || { ativo: true, duracao: 60 };
    const f = (id, rot, v, extra) => el('label', {}, rot, el('input', Object.assign({ id, value: v == null ? '' : v }, extra || {})));
    const erro = el('div', { class: 'erro', role: 'alert' }), ativo = el('input', { type: 'checkbox', id: 'sAtivo' }); ativo.checked = s.ativo !== false;
    const form = el('form', { class: 'sub', novalidate: true }, f('sNome', 'Nome do serviço', s.nome), f('sDesc', 'Descrição', s.descricao), f('sCat', 'Categoria', s.categoria),
      f('sPreco', 'Preço (R$)', s.preco != null ? String(s.preco).replace('.', ',') : '', { inputmode: 'decimal' }), f('sDur', 'Duração (minutos)', s.duracao, { inputmode: 'numeric' }),
      f('sCusto', 'Custo estimado de materiais (R$)', s.custo != null ? String(s.custo).replace('.', ',') : '', { inputmode: 'decimal' }), f('sObs', 'Observações', s.obs),
      el('label', { class: 'check' }, ativo, 'Serviço ativo (aparece em novos agendamentos)'), erro,
      el('button', { type: 'submit' }, novo ? 'Cadastrar serviço' : 'Salvar alterações'), ui.botao('Fechar', () => ui.fechar('sheetDet'), 'ghost'));
    form.addEventListener('submit', e => {
      e.preventDefault(); const v = id => form.querySelector('#' + id).value.trim(), preco = num(v('sPreco')), custo = num(v('sCusto')), dur = parseInt(v('sDur'), 10);
      if (!v('sNome')) return void (erro.textContent = 'Informe o nome do serviço.');
      const igual = S.servicos.listar().find(x => x.nome.toLowerCase() === v('sNome').toLowerCase() && x.id !== s.id);
      if (igual) return void (erro.textContent = 'Já existe um serviço com este nome.');
      if (v('sPreco') === '' || preco === null) return void (erro.textContent = 'Informe um preço válido, como 120,00.');
      if (v('sCusto') !== '' && custo === null) return void (erro.textContent = 'Custo inválido.');
      if (!(dur >= 5 && dur <= 720)) return void (erro.textContent = 'A duração deve ficar entre 5 e 720 minutos.');
      const d = { nome: v('sNome'), descricao: v('sDesc'), categoria: v('sCat'), preco, duracao: dur, custo, obs: v('sObs'), ativo: ativo.checked };
      novo ? S.servicos.adicionar(d) : S.servicos.atualizar(s.id, d);
      ui.fechar('sheetDet'); ui.toast(novo ? 'Serviço cadastrado' : 'Alterações salvas');
    });
    $d(el('h3', {}, novo ? 'Novo serviço' : 'Editar serviço'), form);
  }
  const hm = m => (m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min');
  function refresh() {
    if (!raiz) return;
    const lista = [...S.servicos.listar()].sort((a, b) => (b.ativo - a.ativo) || a.nome.localeCompare(b.nome));
    raiz.replaceChildren(el('div', { class: 'bar' }, el('h1', { class: 'tit' }, 'Serviços'), ui.botao('Novo serviço', () => formulario(), 'ghost')),
      lista.length ? el('div', {}, lista.map(s => {
        const feitos = S.listar().filter(a => a.servicoId === s.id && a.status === 'concluido');
        return el('button', { type: 'button', class: 'item', onclick: () => formulario(s) },
          el('div', { class: 'top' }, el('span', { class: 'who l' }, s.nome), el('span', { class: 'hour' }, s.preco != null ? U.moeda(s.preco) : 'sem preço')),
          el('div', { class: 'meta' }, [s.categoria, hm(s.duracao), feitos.length + ' realizado(s) · ' + U.moeda(U.soma(feitos, a => a.valor)) + ' faturado'].filter(Boolean).join(' · ')),
          el('div', { class: 'tags' }, ui.pill(s.ativo ? 'Ativo' : 'Inativo', s.ativo ? 'ok' : 'warn')));
      })) : el('div', { class: 'vazio' }, 'Nenhum serviço cadastrado. Cadastre os serviços com preço e duração para poder agendar.'));
  }
  return { render(c) { raiz = c; refresh(); }, refresh };
})();
