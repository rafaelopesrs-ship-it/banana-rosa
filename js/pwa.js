// Instalação e atualização automática. O navegador confere se há versão nova ao abrir o app e a cada hora.
(() => {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  const jaTinha = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg => {
    const verifica = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) verifica(); });
    setInterval(verifica, 60 * 60 * 1000);
  }).catch(() => {});
  let avisou = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!jaTinha || avisou) return; avisou = true;
    BR.ui.toast('Nova versão do app instalada.', () => location.reload(), 'Recarregar', 60000);
  });
})();
