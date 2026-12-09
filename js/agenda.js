window.BR = window.BR || {};
BR.agenda = (() => {
  const U = BR.util, S = BR.store, ui = BR.ui, el = ui.el, $ = ui.$;
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const primeiroDia = d => { const x = new Date(d); x.setDate(1); return x; };
  let sel = U.hoje(), mes = primeiroDia(new Date()), r = {};

  function construirForm() {
    const f = el('form', { id: 'form', hidden: true, novalidate: true });
    f.innerHTML = `
      <label>Cliente<select id="fCliente"></select></label>
      <div id="fNova" class="sub"><label>Nome da cliente<input id="fNome" autocomplete="off"></label>
      <label>WhatsApp (com DDD)<input id="fFone" type="tel" inputmode="tel" placeholder="(11) 91234-5678"></label></div>
      <label>Serviço<select id="fServ"></select></label>
      <div class="row"><label>Data<input type="date" id="fData"></label><label>Horário<input type="time" id="fHora"></label></div>
      <div class="meta">Horários livres (toque para escolher):</div><div class="chips" id="fLivres"></div>
      <div class="row"><label>Duração (min)<input id="fDur" inputmode="numeric"></label><label>Valor (R$)<input id="fValor" inputmode="decimal" placeholder="ex.: 120,00"></label></div>
      <div class="row"><label>Sinal / pagamento antecipado (R$)<input id="fSinal" inputmode="decimal" placeholder="opcional"></label><label>Forma<select id="fForma"></select></label></div>
      <div class="erro" id="fErro" role="alert"></div>
      <button type="submit">Agendar horário</button>
      <button type="button" class="ghost" id="fFechar">Fechar</button>`;
    f.querySelector('#fFechar').onclick = fecharForm;
    f.querySelector('#fCliente').onchange = ajustaCliente;
    f.querySelector('#fServ').onchange = ajustaServico;
    ['#fData', '#fDur'].forEach(q => f.querySelector(q).addEventListener('change', atualizaLivres));
    f.addEventListener('submit', enviar);
    return f;
  }
  function popular(clienteId) {
    const cs = S.clientes.listar().filter(c => c.ativa).sort((x, y) => x.nome.localeCompare(y.nome)), ss = S.servicos.listar().filter(x => x.ativo);
    $('fCliente').replaceChildren(new Option('Selecione a cliente', ''), new Option('+ Nova cliente', '__nova'), ...cs.map(c => new Option(c.nome + ' · ' + U.fmtFone(c.fone), c.id)));
    $('fCliente').value = clienteId || (cs.length ? '' : '__nova');
    $('fServ').replaceChildren(...(ss.length ? [new Option('Selecione o serviço', ''), ...ss.map(x => new Option(x.nome + (x.preco != null ? ' · ' + U.moeda(x.preco) : ''), x.id))] : [new Option('Cadastre um serviço em Mais › Serviços', '')]));
    $('fForma').replaceChildren(...S.config().formasPagamento.map(f => new Option(f, f)));
    ajustaCliente(); ajustaServico();
  }
  function atualizaLivres() {
    const dur = parseInt($('fDur').value, 10), d = $('fData').value, l = d && dur >= 5 ? BR.calc.livres(d, dur) : [];
    $('fLivres').replaceChildren(...(l.length ? l.slice(0, 14).map(x => ui.botao(x, () => { $('fHora').value = x; }, 'chip')) : [el('span', { class: 'meta' }, d && dur >= 5 ? 'Sem horários livres neste dia.' : 'Escolha a data e o serviço.')]));
  }
  function ajustaCliente() { $('fNova').hidden = $('fCliente').value !== '__nova'; }
  function ajustaServico() {
    const x = S.servicos.obter($('fServ').value);
    $('fDur').value = x ? x.duracao : ''; atualizaLivres(); $('fValor').value = x && x.preco != null ? String(x.preco).replace('.', ',') : '';
  }
  function erro(t) { $('fErro').textContent = t || ''; }
  function enviar(e) {
    e.preventDefault(); erro('');
    const cid = $('fCliente').value, srv = S.servicos.obter($('fServ').value), data = $('fData').value, hora = $('fHora').value;
    const dur = parseInt($('fDur').value, 10), vTxt = $('fValor').value.trim(), valor = vTxt ? U.parseMoeda(vTxt) : null;
    let nome = '', fone = '';
    if (!cid) return erro('Selecione a cliente ou escolha "+ Nova cliente".');
    if (cid === '__nova') {
      nome = $('fNome').value.trim(); fone = U.normFone($('fFone').value);
      if (!nome) return erro('Informe o nome da cliente.');
      if (!U.foneValido(fone)) return erro('Informe o WhatsApp com DDD, por exemplo (11) 91234-5678.');
      const ja = S.clientes.porFone(fone); if (ja) return erro('Já existe uma cliente com este telefone: ' + ja.nome + '. Selecione-a na lista.');
    }
    if (!srv) return erro('Escolha o serviço. Cadastre-os em Mais › Serviços.');
    if (!data) return erro('Escolha a data.');
    if (data < U.hoje()) return erro('Não é possível agendar em uma data que já passou.');
    if (!hora) return erro('Escolha o horário.');
    if (!(dur >= 5 && dur <= 720)) return erro('Informe a duração em minutos (de 5 a 720).');
    if (vTxt && valor === null) return erro('Valor inválido. Use números, como 120,00.');
    const sTxt = $('fSinal').value.trim(), sinal = sTxt ? U.parseMoeda(sTxt) : null;
    if (sTxt && !(sinal > 0)) return erro('Sinal inválido. Use números, como 50,00.');
    if (sinal && !(valor > 0)) return erro('Informe o valor do atendimento para registrar o sinal.');
    if (sinal && sinal > valor) return erro('O sinal não pode ser maior que o valor do atendimento.');
    const conf = BR.calc.conflito(data, hora, dur); if (conf) return erro(conf);
    const cli = cid === '__nova' ? S.clientes.adicionar({ nome, fone, primeiroAtendimento: data }) : S.clientes.obter(cid);
    const a = S.adicionar({ clienteId: cli.id, servicoId: srv.id, nome: cli.nome, fone: cli.fone, servico: srv.nome, data, hora, duracao: dur, valor });
    if (sinal) BR.calc.registrar(a.id, { valor: sinal, data: U.hoje(), forma: $('fForma').value, tipo: sinal >= valor ? 'pagamento' : 'sinal' });
    sel = data; mes = primeiroDia(U.dataDe(data));
    r.form.reset(); fecharForm(); ui.abrirMensagem(a, 1);
  }
  function abrirForm(clienteId) {
    popular(clienteId); $('fData').min = U.hoje(); $('fData').value = sel < U.hoje() ? U.hoje() : sel;
    atualizaLivres(); erro(''); r.form.hidden = false; r.novo.hidden = true;
    r.form.scrollIntoView({ behavior: 'smooth', block: 'center' }); (clienteId ? $('fServ') : $('fCliente')).focus();
  }
  function fecharForm() { r.form.hidden = true; refresh(); }

  function renderCal() {
    const total = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate(), ini = mes.getDay();
    const grade = el('div', { class: 'grade' });
    for (let i = 0; i < ini; i++) grade.append(el('span'));
    for (let d = 1; d <= total; d++) {
      const dt = U.iso(new Date(mes.getFullYear(), mes.getMonth(), d));
      const n = S.listar().filter(a => a.data === dt && BR.calc.ocupa(a)).length;
      grade.append(el('button', { type: 'button', class: 'dia' + (dt === sel ? ' sel' : '') + (dt === U.hoje() ? ' hoje' : '') + (dt < U.hoje() ? ' passou' : ''),
        'aria-label': U.fmtDia(dt) + (n ? ', ' + n + (n === 1 ? ' cliente' : ' clientes') : ', livre'),
        onclick: () => { sel = dt; r.form.hidden = true; refresh(); } }, el('span', {}, String(d)), n ? el('i', {}, String(n)) : null));
    }
    r.cal.replaceChildren(
      el('div', { class: 'calTop' },
        el('button', { type: 'button', class: 'ghost', id: 'mesAnt', 'aria-label': 'Mês anterior', onclick: () => { mes.setMonth(mes.getMonth() - 1); refresh(); } }, '‹'),
        el('strong', { id: 'mesNome' }, MESES[mes.getMonth()] + ' ' + mes.getFullYear()),
        el('button', { type: 'button', class: 'ghost', id: 'mesProx', 'aria-label': 'Próximo mês', onclick: () => { mes.setMonth(mes.getMonth() + 1); refresh(); } }, '›')),
      el('div', { class: 'grade sem' }, ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(x => el('span', {}, x))), grade);
  }
  let visao = 'mes', semIni = (() => { const x = new Date(); x.setDate(x.getDate() - x.getDay()); x.setHours(12); return x; })(), fBusca = '', fStatus = '', fServ = '';
  const curto = s => U.dataDe(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  function renderSemana() {
    const dias = [...Array(7)].map((_, i) => { const d = new Date(semIni); d.setDate(d.getDate() + i); return U.iso(d); });
    r.extra.replaceChildren(
      el('div', { class: 'calTop' }, el('button', { type: 'button', class: 'ghost', id: 'semAnt', 'aria-label': 'Semana anterior', onclick: () => { semIni.setDate(semIni.getDate() - 7); refresh(); } }, '‹'),
        el('strong', { id: 'semNome' }, curto(dias[0]) + ' a ' + curto(dias[6])),
        el('button', { type: 'button', class: 'ghost', id: 'semProx', 'aria-label': 'Próxima semana', onclick: () => { semIni.setDate(semIni.getDate() + 7); refresh(); } }, '›')),
      ...dias.map(dt => { const l = S.listar().filter(a => a.data === dt).sort(U.porDataHora);
        return el('div', { class: 'diaSem' }, el('div', { class: 'day' + (dt === U.hoje() ? ' hojeT' : '') }, (dt === U.hoje() ? 'Hoje · ' : '') + U.fmtDia(dt) + (l.length ? ' · ' + l.filter(BR.calc.ocupa).length + ' cliente(s)' : '')),
          l.length ? el('div', {}, l.map(a => ui.cartao(a))) : el('div', { class: 'meta livre' }, 'Livre')); }));
  }
  function renderLista() {
    const res = el('div', { id: 'resLista' }), caixa = el('input', { type: 'search', id: 'lBusca', placeholder: 'Buscar por nome da cliente', value: fBusca, 'aria-label': 'Buscar agendamento' });
    const stSel = el('select', { id: 'lStatus', 'aria-label': 'Filtrar por status' }, el('option', { value: '' }, 'Todos os status'), Object.keys(ui.ROT).map(k => el('option', Object.assign({ value: k }, k === fStatus ? { selected: true } : {}), ui.ROT[k])));
    const svSel = el('select', { id: 'lServ', 'aria-label': 'Filtrar por serviço' }, el('option', { value: '' }, 'Todos os serviços'), S.servicos.listar().map(x => el('option', Object.assign({ value: x.id }, x.id === fServ ? { selected: true } : {}), x.nome)));
    const filtra = () => {
      const l = S.listar().filter(a => a.data >= U.hoje() && (!fBusca || a.nome.toLowerCase().includes(fBusca.toLowerCase())) && (!fStatus || a.status === fStatus) && (!fServ || a.servicoId === fServ)).sort(U.porDataHora);
      res.replaceChildren(...(l.length ? l.map(a => ui.cartao(a, fmtD(a.data))) : [el('div', { class: 'vazio' }, 'Nenhum agendamento encontrado.')]));
    };
    caixa.addEventListener('input', () => { fBusca = caixa.value; filtra(); });
    stSel.onchange = () => { fStatus = stSel.value; filtra(); }; svSel.onchange = () => { fServ = svSel.value; filtra(); };
    r.extra.replaceChildren(caixa, el('div', { class: 'row' }, stSel, svSel), el('h2', {}, 'Próximos agendamentos'), res); filtra();
  }
  const fmtD = s => U.fmtDia(s);
  function refresh() {
    if (!r.cal) return;
    r.abas.replaceChildren(...[['mes', 'Mês'], ['semana', 'Semana'], ['lista', 'Lista']].map(([k, n]) => ui.botao(n, () => { visao = k; refresh(); }, 'chip' + (k === visao ? ' on' : ''))));
    const mensal = visao === 'mes';
    r.cal.hidden = r.titulo.hidden = r.lista.hidden = !mensal; r.extra.hidden = mensal;
    if (!mensal) { r.novo.hidden = true; return visao === 'semana' ? renderSemana() : renderLista(); }
    renderCal();
    r.titulo.textContent = (sel === U.hoje() ? 'Hoje · ' : sel === U.plus(1) ? 'Amanhã · ' : '') + U.fmtDia(sel);
    const lista = S.listar().filter(a => a.data === sel).sort(U.porDataHora);
    r.lista.replaceChildren(...(lista.length ? lista.map(a => ui.cartao(a)) : [el('div', { class: 'vazio' }, 'Nenhuma cliente neste dia. Horário livre!')]));
    r.novo.hidden = sel < U.hoje() || !r.form.hidden;
  }
  function render(container, opts) {
    r = { abas: el('div', { class: 'chips' }), extra: el('div'), cal: el('div', { class: 'cal' }), titulo: el('h2', { id: 'diaTitulo' }), lista: el('div'), form: construirForm() };
    r.novo = ui.botao('Agendar neste dia', () => abrirForm(), 'wide'); r.novo.id = 'novoDia';
    container.replaceChildren(el('h1', { class: 'tit' }, 'Agenda'), r.abas, r.cal, r.titulo, r.lista, r.extra, r.novo, r.form);
    refresh();
    if (opts && opts.novo) abrirForm(opts.clienteId);
  }
  return { render, refresh };
})();
