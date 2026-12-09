window.BR = window.BR || {};
BR.whatsapp = (() => {
  const U = BR.util, S = BR.store, C = BR.calc, M = BR.msgs, ui = BR.ui, el = ui.el;
  let raiz = null, aba = 'lembretes', dias = 30, modeloSel = 'confirmacao';
  const ABAS = [['lembretes', 'Lembretes'], ['pagamentos', 'Pagamentos'], ['agradecer', 'Agradecer'], ['aniversarios', 'Aniversários'], ['retorno', 'Sem retorno'], ['manutencao', 'Manutenção'], ['modelos', 'Modelos']];
  const linha = (titulo, meta, rotulo, fn) => el('div', { class: 'item' }, el('div', { class: 'top' }, el('span', { class: 'who l' }, titulo)), el('div', { class: 'meta' }, meta), el('div', { class: 'tags' }, ui.botao(rotulo, fn)));
  const vazio = t => el('div', { class: 'vazio' }, t);
  const cli = id => S.clientes.obter(id);
  const diasDesde = d => Math.round((U.dataDe(U.hoje()) - U.dataDe(d)) / 86400000);
  const chave = d => U.iso(d) + ' ' + U.pad(d.getHours()) + ':' + U.pad(d.getMinutes());
  const envia = (c, txt, rot, fim) => ui.abrirEnvio(c.nome, c.fone, txt, rot, fim);

  function lembretes() {
    const cfg = S.config().lembrete || { modo: '24h', horas: 48 }, agora = new Date(), lim = new Date(agora.getTime() + (cfg.modo === 'custom' ? cfg.horas : 24) * 3600000);
    const l = S.listar().filter(a => C.ocupa(a) && a.status !== 'concluido' && !a.lembrou && (cfg.modo === 'dia' ? a.data === U.hoje() : a.data + ' ' + a.hora >= chave(agora) && a.data + ' ' + a.hora <= chave(lim))).sort(U.porDataHora);
    return l.length ? l.map(a => linha(a.nome, U.fmtDia(a.data) + ' · ' + a.hora + ' · ' + a.servico, 'Enviar lembrete', () => ui.abrirMensagem(a, 2))) : [vazio('Nenhum lembrete pendente para este período.')];
  }
  function pagamentos() {
    const l = S.listar().filter(a => a.status === 'concluido' && C.fin(a).saldo > 0).sort(U.porDataHora);
    return l.length ? l.map(a => { const s = U.moeda(C.fin(a).saldo); return linha(a.nome, U.fmtDia(a.data) + ' · ' + a.servico + ' · em aberto ' + s, 'Cobrar saldo', () => envia(a, M.gerar('pagamento', a, a, { saldo: s }), 'lembrete de pagamento')); }) : [vazio('Nenhum pagamento pendente.')];
  }
  function agradecer() {
    const l = S.listar().filter(a => a.status === 'concluido' && !a.agradeceu && a.data >= U.plus(-2)).sort(U.porDataHora);
    return l.length ? l.map(a => linha(a.nome, U.fmtDia(a.data) + ' · ' + a.servico, 'Agradecer', () => envia(a, M.gerar('agradecimento', a, a), 'agradecimento', () => S.atualizar(a.id, { agradeceu: true })))) : [vazio('Nenhum atendimento concluído recentemente para agradecer.')];
  }
  function aniversarios() {
    const m = U.hoje().slice(5, 7), l = S.clientes.listar().filter(c => c.ativa && c.nasc && c.nasc.slice(5, 7) === m).sort((a, b) => a.nasc.slice(8).localeCompare(b.nasc.slice(8)));
    return l.length ? l.map(c => linha(c.nome, 'Aniversário dia ' + c.nasc.slice(8) + '/' + m, 'Dar parabéns', () => envia(c, M.gerar('aniversario', c), 'aniversário'))) : [vazio('Nenhuma aniversariante neste mês.')];
  }
  function retorno() {
    const l = S.clientes.listar().filter(c => c.ativa && C.ultimo(c.id) && diasDesde(C.ultimo(c.id)) >= dias);
    return [el('div', { class: 'chips' }, [30, 45, 60, 90].map(n => ui.botao(n + ' dias', () => { dias = n; refresh(); }, 'chip' + (n === dias ? ' on' : '')))),
      ...(l.length ? l.map(c => linha(c.nome, 'Último atendimento há ' + diasDesde(C.ultimo(c.id)) + ' dias', 'Chamar de volta', () => envia(c, M.gerar('inativa', c), 'sem retorno'))) : [vazio('Nenhuma cliente sem retorno há ' + dias + ' dias ou mais.')])];
  }
  function manutencao() {
    const l = S.clientes.listar().filter(c => c.ativa && C.ultimo(c.id) && diasDesde(C.ultimo(c.id)) >= 21 && !S.listar().some(a => a.clienteId === c.id && C.ocupa(a) && a.status !== 'concluido' && a.data >= U.hoje()));
    return [el('p', { class: 'meta' }, 'Clientes cujo último atendimento foi há 21 dias ou mais e que não têm horário marcado.'), ...(l.length ? l.map(c => linha(c.nome, 'Último atendimento há ' + diasDesde(C.ultimo(c.id)) + ' dias', 'Convidar', () => envia(c, M.gerar('manutencao', c), 'convite de manutenção'))) : [vazio('Nenhuma cliente precisando de manutenção agora.')])];
  }
  function modelos() {
    const cfg = S.config(), erro = el('div', { class: 'erro', role: 'alert' });
    const sel = el('select', { id: 'mSel' }, Object.keys(M.ROTULOS).map(k => el('option', Object.assign({ value: k }, k === modeloSel ? { selected: true } : {}), M.ROTULOS[k])));
    const ta = el('textarea', { id: 'mTexto', rows: '10' }); ta.value = M.modelo(modeloSel);
    const prev = el('div', { class: 'bubble' }), atual = () => { prev.textContent = M.render(ta.value, Object.assign(M.vars({ nome: 'Ana Lima' }, { data: U.plus(1), hora: '14:30', servico: 'Manutenção', valor: 150 }), { saldo: 'R$ 50,00' })); };
    sel.onchange = () => { modeloSel = sel.value; refresh(); }; ta.addEventListener('input', atual); atual();
    const modo = el('select', { id: 'lModo' }, [['24h', '24 horas antes'], ['dia', 'No dia do atendimento'], ['custom', 'Personalizado (horas antes)']].map(([k, n]) => el('option', Object.assign({ value: k }, k === (cfg.lembrete || {}).modo ? { selected: true } : {}), n)));
    const horas = el('input', { id: 'lHoras', inputmode: 'numeric', value: String((cfg.lembrete || {}).horas || 48) });
    return [el('h3', {}, 'Quando lembrar'), el('label', {}, 'Lembretes aparecem', modo), el('label', {}, 'Horas antes (modo personalizado)', horas),
      ui.botao('Salvar lembretes', () => { const h = parseInt(horas.value, 10); if (modo.value === 'custom' && !(h >= 1 && h <= 720)) return ui.toast('Informe de 1 a 720 horas.'); S.salvarConfig({ lembrete: { modo: modo.value, horas: h >= 1 ? h : 48 } }); ui.toast('Configuração salva'); }, 'ghost'),
      el('h3', {}, 'Modelos de mensagem'), el('p', { class: 'meta' }, 'Variáveis: {nome} {data} {horario} {servico} {valor} {icone} {saldo}. Use *texto* para negrito no WhatsApp.'), el('label', {}, 'Modelo', sel), ta, el('div', { class: 'chat' }, prev), erro,
      el('div', { class: 'tags' }, ui.botao('Salvar modelo', () => { if (!ta.value.trim()) return void (erro.textContent = 'O modelo não pode ficar vazio.'); erro.textContent = ''; S.salvarConfig({ modelos: Object.assign({}, cfg.modelos, { [modeloSel]: ta.value }) }); ui.toast('Modelo salvo'); }),
        ui.botao('Restaurar padrão', () => { const m = Object.assign({}, cfg.modelos); delete m[modeloSel]; S.salvarConfig({ modelos: m }); refresh(); ui.toast('Modelo padrão restaurado'); }, 'ghost'))];
  }
  function refresh() {
    if (!raiz) return;
    const corpo = { lembretes, pagamentos, agradecer, aniversarios, retorno, manutencao, modelos }[aba]();
    raiz.replaceChildren(el('h1', { class: 'tit' }, 'WhatsApp'), el('p', { class: 'meta' }, 'O envio é manual: o app abre o WhatsApp com a mensagem pronta e você toca em enviar.'),
      el('div', { class: 'chips' }, ABAS.map(([k, n]) => ui.botao(n, () => { aba = k; refresh(); }, 'chip' + (k === aba ? ' on' : '')))), ...corpo);
  }
  return { render(c) { raiz = c; refresh(); }, refresh: () => { if (raiz && aba !== 'modelos') refresh(); } };
})();
