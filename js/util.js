window.BR = window.BR || {};
BR.util = (() => {
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const hoje = () => iso(new Date());
  const plus = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  const dataDe = s => new Date(s + 'T12:00:00');
  const fmtDia = s => dataDe(s).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });
  const agoraChave = () => { const d = new Date(); return iso(d) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const saudacao = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
  const moeda = n => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const parseMoeda = t => {
    const s = String(t == null ? '' : t).replace(/[^\d,.]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
    const n = parseFloat(s);
    return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
  };
  const soma = (lista, f) => Math.round(lista.reduce((t, x) => t + (f(x) || 0), 0) * 100) / 100;
  const normFone = v => { let d = String(v || '').replace(/\D/g, '').replace(/^0+/, ''); if (d.length >= 12 && d.startsWith('55')) d = d.slice(2); return d; };
  const foneValido = d => d.length === 10 || d.length === 11;
  const fmtFone = f => { const d = normFone(f); return d.length === 11 ? `(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0,2)}) ${d.slice(2,6)}-${d.slice(6)}` : String(f || ''); };
  const foneWa = f => '55' + normFone(f);
  const prim = n => String(n || '').trim().split(' ')[0];
  const porDataHora = (x, y) => (x.data + x.hora).localeCompare(y.data + y.hora);
  return { pad, iso, hoje, plus, dataDe, fmtDia, agoraChave, saudacao, moeda, parseMoeda, soma, normFone, foneValido, fmtFone, foneWa, prim, porDataHora };
})();
