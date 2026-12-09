window.BR = window.BR || {};
BR.mais = (() => {
  const U = BR.util, S = BR.store, ui = BR.ui, el = ui.el;
  const BK = 'agenda-nail-v1-copia';
  let info = null;

  function textoInfo() {
    let u = null; try { u = localStorage.getItem(BK); } catch (e) {}
    return u ? 'Última cópia salva em ' + new Date(u).toLocaleDateString('pt-BR') + '.' : 'Nenhuma cópia salva ainda.';
  }
  async function salvarCopia() {
    const dados = JSON.stringify(S.exportar(), null, 1), nome = 'agenda-banana-rosa-' + U.hoje() + '.json';
    let feito = false;
    try {
      const f = new File([dados], nome, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'Agenda Banana Rosa' }); feito = true; }
      else if (navigator.share) { await navigator.share({ title: 'Agenda Banana Rosa', text: dados }); feito = true; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    if (!feito) {
      try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([dados], { type: 'application/json' })); a.download = nome; document.body.appendChild(a); a.click(); a.remove(); feito = true; } catch (e) {}
    }
    if (feito) { try { localStorage.setItem(BK, new Date().toISOString()); } catch (e) {} if (info) info.textContent = textoInfo(); ui.toast('Cópia da agenda salva'); }
    else ui.toast('Não foi possível salvar a cópia neste aparelho.');
  }
  async function restaurar(e) {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const novos = S.importar(JSON.parse(await f.text()));
      ui.toast(novos ? novos + (novos === 1 ? ' horário restaurado' : ' horários restaurados') : 'Nenhum horário novo na cópia');
    } catch (err) { ui.toast('Arquivo inválido. Escolha uma cópia salva por este app.'); }
  }
  function render(container) {
    info = el('p', { class: 'meta', id: 'bkInfo' }, textoInfo());
    const arq = el('input', { type: 'file', id: 'bkArq', accept: '.json,application/json', hidden: true, onchange: restaurar });
    container.replaceChildren(
      el('h1', { class: 'tit' }, 'Mais'),
      el('h2', {}, 'Cadastros'),
      el('div', { class: 'tags' }, ui.botao('Serviços e preços', () => BR.nav.ir('servicos'), 'ghost'), ui.botao('Horário de funcionamento', () => BR.nav.ir('horarios'), 'ghost'), ui.botao('WhatsApp e mensagens', () => BR.nav.ir('whatsapp'), 'ghost'), ui.botao('Fidelidade', () => BR.nav.ir('fidelidade'), 'ghost'), ui.botao('Relatórios', () => BR.nav.ir('relatorios'), 'ghost'), ui.botao('Configurações do estúdio', () => BR.nav.ir('configuracoes'), 'ghost')),
      el('h2', {}, 'Cópia de segurança'),
      el('p', { class: 'meta' }, 'Guarde uma cópia da agenda no WhatsApp ou no e-mail. Se trocar de celular, é só restaurar. Restaurar junta os horários da cópia, sem apagar os que já existem.'),
      el('div', { class: 'tags' }, ui.botao('Salvar cópia', salvarCopia, 'ghost'), ui.botao('Restaurar cópia', () => arq.click(), 'ghost')), arq, info,
      el('h2', {}, 'Sobre'),
      el('p', { class: 'meta' }, BR.config.VERSAO), 
      el('p', { class: 'meta' }, 'Os dados ficam guardados neste aparelho. ' + S.listar().length + ' agendamento(s) cadastrado(s).'));
  }
  return { render, refresh() {} };
})();
