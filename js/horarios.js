window.BR = window.BR || {};
BR.horarios = (() => {
  const U = BR.util, S = BR.store, ui = BR.ui, el = ui.el;
  const DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
  let raiz = null;
  function salvar(form, erro) {
    const h = {};
    for (let i = 0; i < 7; i++) {
      const v = k => form.querySelector('#h' + i + k).value;
      h[i] = { aberto: form.querySelector('#h' + i + 'a').checked, ini: v('ini'), fim: v('fim'), pausaIni: v('pausaIni'), pausaFim: v('pausaFim') };
      if (!h[i].aberto) continue;
      if (!h[i].ini || !h[i].fim || BR.calc.min(h[i].ini) >= BR.calc.min(h[i].fim)) return void (erro.textContent = DIAS[i] + ': a abertura deve ser antes do encerramento.');
      if (!!h[i].pausaIni !== !!h[i].pausaFim || (h[i].pausaIni && (BR.calc.min(h[i].pausaIni) >= BR.calc.min(h[i].pausaFim) || BR.calc.min(h[i].pausaIni) < BR.calc.min(h[i].ini) || BR.calc.min(h[i].pausaFim) > BR.calc.min(h[i].fim))))
        return void (erro.textContent = DIAS[i] + ': o intervalo precisa ter início e fim, dentro do expediente.');
    }
    erro.textContent = ''; S.salvarConfig({ horarios: h }); ui.toast('Horários salvos');
  }
  function formBloqueio() {
    const dt = el('input', { type: 'date', id: 'bData', min: U.hoje() }), tudo = el('input', { type: 'checkbox', id: 'bTodo' }), ini = el('input', { type: 'time', id: 'bIni' }), fim = el('input', { type: 'time', id: 'bFim' }), mot = el('input', { id: 'bMot', placeholder: 'ex.: feriado, consulta, folga' }), erro = el('div', { class: 'erro', role: 'alert', id: 'bErro' });
    tudo.checked = true;
    const f = el('form', { class: 'sub', novalidate: true }, el('label', {}, 'Data', dt), el('label', { class: 'check' }, tudo, 'Dia inteiro'), el('div', { class: 'row' }, el('label', {}, 'Das', ini), el('label', {}, 'Até', fim)), el('label', {}, 'Motivo', mot), erro, el('button', { type: 'submit' }, 'Bloquear'));
    f.addEventListener('submit', e => {
      e.preventDefault();
      if (!dt.value) return void (erro.textContent = 'Escolha a data.');
      if (!tudo.checked && (!ini.value || !fim.value || BR.calc.min(ini.value) >= BR.calc.min(fim.value))) return void (erro.textContent = 'Informe o intervalo: início antes do fim.');
      S.bloqueios.adicionar({ data: dt.value, diaInteiro: tudo.checked, ini: tudo.checked ? '' : ini.value, fim: tudo.checked ? '' : fim.value, motivo: mot.value.trim() });
      ui.toast('Bloqueio criado'); refresh();
    });
    return f;
  }
  function refresh() {
    if (!raiz) return;
    const cfg = S.config(), erro = el('div', { class: 'erro', role: 'alert', id: 'hErro' }), form = el('form', { class: 'sub', novalidate: true });
    DIAS.forEach((nome, i) => {
      const h = cfg.horarios[i], ab = el('input', { type: 'checkbox', id: 'h' + i + 'a' }); ab.checked = !!h.aberto;
      const t = (k, rot) => el('label', {}, rot, el('input', { type: 'time', id: 'h' + i + k, value: h[k] || '' }));
      form.append(el('div', { class: 'dia-h' }, el('label', { class: 'check' }, ab, nome), el('div', { class: 'row4' }, t('ini', 'Abre'), t('fim', 'Fecha'), t('pausaIni', 'Pausa de'), t('pausaFim', 'Pausa até'))));
    });
    form.append(erro, el('button', { type: 'submit' }, 'Salvar horários'));
    form.addEventListener('submit', e => { e.preventDefault(); salvar(form, erro); });
    const bl = [...S.bloqueios.listar()].filter(b => b.data >= U.hoje()).sort((a, b) => a.data.localeCompare(b.data));
    raiz.replaceChildren(el('h1', { class: 'tit' }, 'Horário de funcionamento'), el('p', { class: 'meta' }, 'Os agendamentos respeitam estes horários, o intervalo e os bloqueios. Deixe o intervalo em branco se não houver pausa.'), form,
      el('h2', {}, 'Bloqueios, folgas e feriados'), formBloqueio(),
      bl.length ? el('div', {}, bl.map(b => el('div', { class: 'item' }, el('div', { class: 'top' }, el('span', { class: 'who l' }, U.fmtDia(b.data)), ui.botao('Remover', () => { S.bloqueios.remover(b.id); refresh(); }, 'ghost')),
        el('div', { class: 'meta' }, (b.diaInteiro ? 'Dia inteiro' : b.ini + ' às ' + b.fim) + (b.motivo ? ' · ' + b.motivo : ''))))) : el('div', { class: 'vazio' }, 'Nenhum bloqueio futuro.'));
  }
  return { render(c) { raiz = c; refresh(); }, refresh() {} };
})();
