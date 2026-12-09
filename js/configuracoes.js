window.BR = window.BR || {};
BR.configuracoes = (() => {
  const U = BR.util, S = BR.store, ui = BR.ui, el = ui.el;
  function render(raiz) {
    const e = S.config().estudio || {}, erro = el('div', { class: 'erro', role: 'alert', id: 'cErro' });
    const f = (id, rot, v, extra) => el('label', {}, rot, el('input', Object.assign({ id, value: v == null ? '' : v }, extra || {})));
    const form = el('form', { class: 'sub', novalidate: true, onsubmit: ev => {
      ev.preventDefault(); const v = id => form.querySelector('#' + id).value.trim(), meta = v('cMeta') === '' ? 0 : U.parseMoeda(v('cMeta'));
      if (!v('cNome')) return void (erro.textContent = 'Informe o nome comercial.');
      for (const [id, rot] of [['cTel', 'Telefone'], ['cWhats', 'WhatsApp']]) if (v(id) && !U.foneValido(U.normFone(v(id)))) return void (erro.textContent = rot + ' inválido. Use DDD, por exemplo (11) 91234-5678.');
      if (meta === null) return void (erro.textContent = 'Meta inválida. Use números, como 5000,00.');
      erro.textContent = ''; S.salvarConfig({ estudio: { nome: v('cNome'), profissional: v('cProf'), telefone: U.normFone(v('cTel')), whatsapp: U.normFone(v('cWhats')), endereco: v('cEnd'), instagram: v('cInsta') }, metaMensal: meta });
      ui.toast('Configurações salvas'); } },
      el('h2', {}, 'Dados do estúdio'), f('cNome', 'Nome comercial', e.nome || 'Banana Rosa'), f('cProf', 'Nome da profissional', e.profissional), f('cTel', 'Telefone', e.telefone ? U.fmtFone(e.telefone) : '', { type: 'tel' }),
      f('cWhats', 'WhatsApp', e.whatsapp ? U.fmtFone(e.whatsapp) : '', { type: 'tel' }), f('cEnd', 'Endereço', e.endereco), f('cInsta', 'Instagram', e.instagram),
      el('h2', {}, 'Meta de faturamento'), f('cMeta', 'Meta mensal (R$)', S.config().metaMensal ? String(S.config().metaMensal).replace('.', ',') : '', { inputmode: 'decimal', placeholder: 'ex.: 5000,00' }),
      el('p', { class: 'meta' }, 'Formato fixo: moeda em reais (R$), data dd/mm/aaaa e horário de 24 horas. Os horários de funcionamento ficam em Mais › Horário de funcionamento.'), erro, el('button', { type: 'submit' }, 'Salvar configurações'));
    raiz.replaceChildren(el('h1', { class: 'tit' }, 'Configurações'), form);
  }
  return { render, refresh() {} };
})();
