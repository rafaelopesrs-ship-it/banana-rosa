(() => {
  const views = { inicio: BR.dashboard, agenda: BR.agenda, clientes: BR.clientes, servicos: BR.servicos, horarios: BR.horarios, financeiro: BR.financeiro, whatsapp: BR.whatsapp, fidelidade: BR.fidelidade, relatorios: BR.relatorios, configuracoes: BR.configuracoes, mais: BR.mais };
  const app = document.getElementById('app');
  let atual = null;
  function marcarNav() {
    document.querySelectorAll('[data-tab]').forEach(b => { const on = b.dataset.tab === atual || (['servicos', 'horarios', 'whatsapp', 'fidelidade', 'relatorios', 'configuracoes'].includes(atual) && b.dataset.tab === 'mais'); b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
  }
  function ir(nome, opts) { atual = nome; app.replaceChildren(); views[nome].render(app, opts || {}); marcarNav(); window.scrollTo(0, 0); }
  BR.nav = { ir };
  document.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => ir(b.dataset.tab); });
  document.getElementById('novoBtn').onclick = () => ir('agenda', { novo: true });
  BR.store.onChange(() => { const v = views[atual]; if (v && v.refresh) v.refresh(); });
  if (BR.store.erro) BR.ui.toast('Não foi possível ler os dados salvos. Uma cópia do original foi guardada.');
  ir('inicio');
})();
