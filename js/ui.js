window.BR = window.BR || {};
// Segurança de exibição: replaceChildren transforma null/false/listas em texto ("null", "[object ...]").
// Aqui eles são descartados ou achatados, para que nenhuma tela mostre lixo por engano.
(() => {
  const original = Element.prototype.replaceChildren;
  Element.prototype.replaceChildren = function (...itens) { return original.apply(this, itens.flat(Infinity).filter(x => x != null && x !== false)); };
})();
BR.ui = (() => {
  const U = BR.util, S = BR.store;
  const $ = id => document.getElementById(id);
  function el(tag, attrs, ...filhos) {
    const e = document.createElement(tag);
    for (const k in (attrs || {})) {
      const v = attrs[k];
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    filhos.flat().forEach(f => { if (f != null && f !== false) e.append(f.nodeType ? f : document.createTextNode(String(f))); });
    return e;
  }
  const botao = (txt, fn, cls) => el('button', { type: 'button', class: cls || '', onclick: fn }, txt);
  const pill = (txt, tipo) => el('span', { class: 'pill' + (tipo ? ' ' + tipo : '') }, txt);

  let tToast = null;
  function toast(txt, desfazer, rotulo, ms) {
    const t = $('toast'); $('toastTxt').textContent = txt;
    const b = $('toastBtn'); b.hidden = !desfazer; b.textContent = rotulo || 'Desfazer';
    b.onclick = () => { if (desfazer) desfazer(); t.hidden = true; clearTimeout(tToast); };
    t.hidden = false; clearTimeout(tToast); tToast = setTimeout(() => { t.hidden = true; }, ms || 6000);
  }
  const fechar = id => { $(id).hidden = true; };
  const abrir = id => { $(id).hidden = false; };
  document.addEventListener('click', e => { if (e.target.classList && e.target.classList.contains('sheet')) e.target.hidden = true; });

  const ROT = { agendado: 'Agendado', confirmado: 'Confirmado', em_atendimento: 'Em atendimento', concluido: 'Concluído', cancelado: 'Cancelado', nao_compareceu: 'Não compareceu' };
  function pillsAg(a) {
    const off = a.status === 'cancelado' || a.status === 'nao_compareceu', f = BR.calc.fin(a);
    return [pill(ROT[a.status] || 'Agendado', a.status === 'concluido' ? 'ok' : off ? 'warn' : ''), pill(BR.calc.ROT_FIN[f.status], f.status === 'pago' ? 'ok' : f.status === 'nao_pago' ? 'warn' : '')];
  }
  function cartao(a, extra) {
    const off = a.status === 'cancelado' || a.status === 'nao_compareceu';
    return el('button', { type: 'button', class: 'item' + (a.pago ? ' paid' : '') + (a.status === 'concluido' ? ' done' : '') + (off ? ' off' : ''), onclick: () => abrirDetalhe(a.id) },
      el('div', { class: 'top' }, el('span', { class: 'hour' }, a.hora), el('span', { class: 'who' }, a.nome)),
      el('div', { class: 'meta' }, [extra, 'até ' + BR.calc.fim(a), a.servico, a.valor != null ? U.moeda(a.valor) : null].filter(Boolean).join(' · ')),
      el('div', { class: 'tags' }, pillsAg(a)));
  }

  /* ---- mensagem do WhatsApp ---- */
  let msgAtual = null;
  function abrirMensagem(a, aba) {
    msgAtual = a; aba = aba || 1; $('t1').parentNode.hidden = false;
    const txt = aba === 1 ? BR.msgs.confirmacao(a) : BR.msgs.lembrete(a);
    $('sPara').textContent = 'Para ' + a.nome + ' · ' + U.fmtFone(a.fone);
    $('t1').className = aba === 1 ? 'on' : ''; $('t2').className = aba === 2 ? 'on' : '';
    $('txt').textContent = txt;
    $('hr').textContent = aba === 1 ? 'confirmação do agendamento' : 'lembrete do dia';
    const w = $('wa');
    w.href = 'https://wa.me/' + U.foneWa(a.fone) + '?text=' + encodeURIComponent(txt);
    w.textContent = aba === 1 ? 'Enviar confirmação no WhatsApp' : 'Enviar lembrete no WhatsApp';
    w.onclick = () => { S.atualizar(a.id, aba === 1 ? { avisada: true } : { lembrou: true }); setTimeout(() => fechar('sheetMsg'), 400); };
    abrir('sheetMsg');
  }
  function abrirEnvio(para, fone, txt, rotulo, aoEnviar) {   // mensagem avulsa (sem as abas de confirmação/lembrete)
    $('sPara').textContent = 'Para ' + para + ' · ' + U.fmtFone(fone); $('t1').parentNode.hidden = true; $('txt').textContent = txt; $('hr').textContent = rotulo;
    const w = $('wa'); w.href = 'https://wa.me/' + U.foneWa(fone) + '?text=' + encodeURIComponent(txt); w.textContent = 'Enviar no WhatsApp';
    w.onclick = () => { if (aoEnviar) aoEnviar(); setTimeout(() => fechar('sheetMsg'), 400); }; abrir('sheetMsg');
  }
  $('t1').onclick = () => msgAtual && abrirMensagem(S.obter(msgAtual.id) || msgAtual, 1);
  $('t2').onclick = () => msgAtual && abrirMensagem(S.obter(msgAtual.id) || msgAtual, 2);
  $('fecharMsg').onclick = () => fechar('sheetMsg');

  /* ---- detalhe do agendamento ---- */
  function mudar(id, patch, acao) { const a = S.obter(id); S.atualizar(id, Object.assign({ historico: [...a.historico, { em: new Date().toISOString(), acao }] }, patch)); }
  function abrirDetalhe(id) {
    const a = S.obter(id); if (!a) return fechar('sheetDet');
    const inValor = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'ex.: 120,00', value: a.valor != null ? String(a.valor).replace('.', ',') : '', 'aria-label': 'Valor do atendimento em reais' });
    const salvarValor = () => {
      const txt = inValor.value.trim(), v = txt === '' ? null : U.parseMoeda(txt);
      if (txt !== '' && v === null) return toast('Valor inválido. Use números, como 120,00.');
      S.atualizar(id, { valor: v }); BR.calc.sincroniza(id); toast('Valor salvo'); abrirDetalhe(id);
    };
    const fn = BR.calc.fin(a), st = el('select', { 'aria-label': 'Status do atendimento' }, Object.keys(ROT).map(k => el('option', Object.assign({ value: k }, k === a.status ? { selected: true } : {}), ROT[k])));
    st.onchange = () => { if (st.value === 'cancelado') return abrirCancelamento(id); mudar(id, { status: st.value }, 'Status: ' + ROT[st.value]); abrirDetalhe(id); };
    $('detConteudo').replaceChildren(
      el('h3', {}, a.nome), el('div', { class: 'meta' }, U.fmtDia(a.data) + ' · ' + a.hora + ' às ' + BR.calc.fim(a) + ' (' + a.duracao + ' min)'),
      el('div', { class: 'meta' }, a.servico + ' · ' + U.fmtFone(a.fone)), a.motivo ? el('div', { class: 'meta' }, 'Motivo do cancelamento: ' + a.motivo) : null,
      el('div', { class: 'tags' }, [...pillsAg(a), pill(a.avisada ? 'Cliente avisada' : 'Não avisada', a.avisada ? 'ok' : 'warn')]),
      el('label', { class: 'valorBox' }, 'Status do atendimento', st),
      el('label', { class: 'valorBox' }, 'Valor do atendimento (R$)', el('div', { class: 'linha' }, inValor, botao('Salvar valor', salvarValor, 'ghost'))),
      el('div', { class: 'finBox' }, el('div', { class: 'meta' }, 'Total ' + U.moeda(fn.total) + ' · Pago ' + U.moeda(fn.pago) + ' · Saldo ' + U.moeda(fn.saldo)),
        fn.pagamentos.map(p => el('div', { class: 'linhaPg' }, el('span', {}, new Date(p.data + 'T12:00:00').toLocaleDateString('pt-BR') + ' · ' + (p.tipo === 'reembolso' ? 'Reembolso ' : p.tipo === 'sinal' ? 'Sinal ' : 'Pagamento ') + U.moeda(p.valor) + ' (' + p.forma + ')'), botao('Remover', () => { BR.calc.removerPagto(p.id); abrirDetalhe(id); }, 'ghost'))),
        el('div', { class: 'tags' }, botao('Registrar pagamento', () => BR.financeiro.abrirPagamento(id, 'pagamento'), 'ghost'), fn.pago > 0 ? botao('Reembolsar', () => BR.financeiro.abrirPagamento(id, 'reembolso'), 'ghost') : null)),
      el('div', { class: 'acoesDet' },
        botao(a.status === 'concluido' ? 'Reabrir atendimento' : 'Marcar como concluído', () => { mudar(id, { status: a.status === 'concluido' ? 'agendado' : 'concluido' }, a.status === 'concluido' ? 'Atendimento reaberto' : 'Status: Concluído'); abrirDetalhe(id); }),
        botao('Remarcar', () => abrirRemarcar(id), 'ghost'),
        a.clienteId ? botao('Ver ficha da cliente', () => BR.clientes.abrirFicha(a.clienteId), 'ghost') : null,
        botao(a.avisada ? 'Reenviar confirmação' : 'Enviar confirmação', () => { fechar('sheetDet'); abrirMensagem(S.obter(id), 1); }, 'ghost'),
        a.data === U.hoje() ? botao('Enviar lembrete de hoje', () => { fechar('sheetDet'); abrirMensagem(S.obter(id), 2); }, 'ghost') : null,
        botao('Cancelar horário', () => abrirCancelamento(id), 'ghost danger'),
        botao('Excluir definitivamente', () => abrirExclusao(id), 'ghost danger'),
        botao('Fechar', () => fechar('sheetDet'), 'ghost')),
      el('h3', {}, 'Histórico'),
      el('div', { class: 'meta' }, a.historico.length ? [...a.historico].reverse().map(h => el('div', {}, new Date(h.em).toLocaleDateString('pt-BR') + ' · ' + h.acao)) : 'Sem alterações registradas.'));
    abrir('sheetDet');
  }
  function abrirCancelamento(id) {
    const a = S.obter(id), motivo = el('input', { placeholder: 'Motivo (opcional)', 'aria-label': 'Motivo do cancelamento' });
    $('detConteudo').replaceChildren(el('h3', {}, 'Cancelar horário de ' + a.nome), el('p', { class: 'meta' }, 'O horário fica livre e o atendimento continua no histórico.'), motivo,
      el('div', { class: 'acoesDet' }, botao('Confirmar cancelamento', () => { const m = motivo.value.trim(); mudar(id, { status: 'cancelado', motivo: m }, 'Cancelado' + (m ? ': ' + m : '')); fechar('sheetDet'); toast('Horário cancelado'); }), botao('Voltar', () => abrirDetalhe(id), 'ghost')));
    abrir('sheetDet');
  }
  function abrirExclusao(id) {
    const a = S.obter(id);
    $('detConteudo').replaceChildren(el('h3', {}, 'Excluir definitivamente?'), el('p', { class: 'meta' }, 'O atendimento de ' + a.nome + ' será apagado do histórico e não poderá ser recuperado. Para apenas liberar o horário, use "Cancelar horário".'),
      el('div', { class: 'acoesDet' }, botao('Sim, excluir', () => { S.remover(id); fechar('sheetDet'); toast('Atendimento excluído'); }, 'danger'), botao('Voltar', () => abrirDetalhe(id), 'ghost')));
    abrir('sheetDet');
  }
  function abrirRemarcar(id) {
    const a = S.obter(id), d = el('input', { type: 'date', value: a.data, min: U.hoje() }), h = el('input', { type: 'time', value: a.hora }), erro = el('div', { class: 'erro', role: 'alert' }), livres = el('div', { class: 'chips' });
    const atual = () => livres.replaceChildren(...BR.calc.livres(d.value, a.duracao, id).slice(0, 14).map(x => botao(x, () => { h.value = x; }, 'chip')));
    d.onchange = atual; atual();
    $('detConteudo').replaceChildren(el('h3', {}, 'Remarcar ' + a.nome), el('div', { class: 'row' }, el('label', {}, 'Data', d), el('label', {}, 'Horário', h)), el('div', { class: 'meta' }, 'Horários livres (toque para escolher):'), livres, erro,
      el('div', { class: 'acoesDet' }, botao('Confirmar remarcação', () => {
        if (!d.value || !h.value) return void (erro.textContent = 'Escolha a data e o horário.');
        if (d.value < U.hoje()) return void (erro.textContent = 'Essa data já passou.');
        const c = BR.calc.conflito(d.value, h.value, a.duracao, id); if (c) return void (erro.textContent = c);
        mudar(id, { data: d.value, hora: h.value, avisada: false, lembrou: false }, 'Remarcado de ' + U.fmtDia(a.data) + ' ' + a.hora + ' para ' + U.fmtDia(d.value) + ' ' + h.value);
        toast('Horário remarcado'); abrirDetalhe(id);
      }), botao('Voltar', () => abrirDetalhe(id), 'ghost')));
    abrir('sheetDet');
  }
  return { abrirEnvio, ROT, $, el, botao, pill, toast, cartao, abrirMensagem, abrirDetalhe, fechar, abrir };
})();
