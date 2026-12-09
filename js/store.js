// Camada de dados (formato v3). Hoje usa o armazenamento do navegador; na fase do banco de dados só este arquivo muda.
window.BR = window.BR || {};
BR.store = (() => {
  const KEY = 'agenda-nail-v1', KEY_ANTES = 'agenda-nail-v1-antes-da-v3', VERSAO = 3;
  const STATUS = ['agendado', 'confirmado', 'em_atendimento', 'concluido', 'cancelado', 'nao_compareceu'];
  const padrao = () => { const h = {}; for (let i = 0; i < 7; i++) h[i] = { aberto: i !== 0, ini: '09:00', fim: '18:00', pausaIni: '12:00', pausaFim: '13:00' }; return { horarios: h, categoriasDespesa: ['Materiais', 'Produtos', 'Aluguel', 'Energia', 'Água', 'Internet', 'Equipamentos', 'Manutenção', 'Marketing', 'Outros'], formasPagamento: ['Pix', 'Dinheiro', 'Cartão de crédito', 'Cartão de débito', 'Outros'], estudio: { nome: 'Banana Rosa', profissional: '', telefone: '', whatsapp: '', endereco: '', instagram: '' }, metaMensal: 0, modelos: {}, lembrete: { modo: '24h', horas: 48 }, fidelidade: { ativa: false, pontosPorAtendimento: 1, meta: 5, recompensa: '', validadeDias: 0, desde: '' } }; };
  let db = { versao: VERSAO, agendamentos: [], clientes: [], servicos: [], bloqueios: [], pagamentos: [], despesas: [], fidelidade: [], config: padrao() };
  const ouvintes = [], api = { erro: false, falhaGravar: false };
  const novoId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const nz = s => String(s || '').trim().toLowerCase();

  const normAg = a => ({
    id: a.id ? String(a.id) : novoId('a'), clienteId: a.clienteId || null, servicoId: a.servicoId || null,
    nome: String(a.nome || '').trim(), fone: BR.util.normFone(a.fone), servico: String(a.servico || ''),
    data: String(a.data || ''), hora: String(a.hora || '').slice(0, 5), duracao: Number(a.duracao) > 0 ? Math.round(a.duracao) : 60,
    valor: typeof a.valor === 'number' && a.valor >= 0 ? a.valor : null, pago: !!a.pago,
    status: STATUS.includes(a.status) ? a.status : 'agendado', historico: Array.isArray(a.historico) ? a.historico : [], motivo: a.motivo || '', avisada: !!a.avisada, lembrou: !!a.lembrou, agradeceu: !!a.agradeceu,
    criadoEm: a.criadoEm || new Date().toISOString() });
  const normCli = c => ({ id: c.id ? String(c.id) : novoId('c'), nome: String(c.nome || '').trim(), fone: BR.util.normFone(c.fone), nasc: c.nasc || '',
    obs: c.obs || '', preferencias: c.preferencias || '', ativa: c.ativa !== false,
    tecnico: Object.assign({ formato: '', comprimento: '', tecnicas: '', cores: '', decoracoes: '', obs: '' }, c.tecnico || {}),
    primeiroAtendimento: c.primeiroAtendimento || '', criadoEm: c.criadoEm || new Date().toISOString() });
  const normSrv = s => ({ id: s.id ? String(s.id) : novoId('s'), nome: String(s.nome || '').trim(), descricao: s.descricao || '', categoria: s.categoria || '',
    preco: typeof s.preco === 'number' && s.preco >= 0 ? s.preco : null, duracao: Number(s.duracao) > 0 ? Math.round(s.duracao) : 60,
    custo: typeof s.custo === 'number' && s.custo >= 0 ? s.custo : null, ativo: s.ativo !== false, obs: s.obs || '', criadoEm: s.criadoEm || new Date().toISOString() });
  const normBlq = b => ({ id: b.id ? String(b.id) : novoId('b'), data: String(b.data || ''), diaInteiro: b.diaInteiro !== false && !b.ini, ini: b.ini || '', fim: b.fim || '', motivo: b.motivo || '' });
  const TIPOS = ['sinal', 'pagamento', 'reembolso'], r2 = n => Math.round((Number(n) || 0) * 100) / 100;
  const normPag = p => ({ id: p.id ? String(p.id) : novoId('p'), agId: String(p.agId || ''), data: p.data || '', valor: r2(p.valor), forma: p.forma || 'Outros', tipo: TIPOS.includes(p.tipo) ? p.tipo : 'pagamento', obs: p.obs || '', criadoEm: p.criadoEm || new Date().toISOString() });
  const normDesp = d => ({ id: d.id ? String(d.id) : novoId('d'), desc: String(d.desc || '').trim(), categoria: d.categoria || 'Outros', valor: r2(d.valor), data: d.data || '', forma: d.forma || '', obs: d.obs || '', criadoEm: d.criadoEm || new Date().toISOString() });
  const normFid = f => ({ id: f.id ? String(f.id) : novoId('f'), clienteId: String(f.clienteId || ''), agId: String(f.agId || ''), tipo: ['ganho', 'uso', 'estorno', 'ajuste'].includes(f.tipo) ? f.tipo : 'ajuste', pontos: Number(f.pontos) || 0, data: f.data || '', motivo: f.motivo || '', criadoEm: f.criadoEm || new Date().toISOString() });
  // atendimentos marcados como pagos na versão anterior viram um pagamento (uma única vez)
  function migrarPagamentos() { db.agendamentos.forEach(a => { if (a.pago && a.valor > 0 && !db.pagamentos.some(p => p.agId === a.id)) db.pagamentos.push(normPag({ agId: a.id, data: a.data, valor: a.valor, forma: 'Outros', tipo: 'pagamento', obs: 'Migrado da versão anterior' })); }); }
  const validoAg = a => a && a.id && a.nome && /^\d{4}-\d{2}-\d{2}$/.test(a.data) && /^\d{2}:\d{2}/.test(a.hora);

  // cria o cadastro de clientes e serviços a partir dos agendamentos antigos (sem duplicar por telefone / nome)
  function vincular() {
    db.agendamentos.forEach(a => {
      if (!a.clienteId) {
        let c = db.clientes.find(x => (a.fone && x.fone === a.fone) || (!a.fone && nz(x.nome) === nz(a.nome)));
        if (!c) { c = normCli({ nome: a.nome, fone: a.fone, primeiroAtendimento: a.data }); db.clientes.push(c); }
        a.clienteId = c.id;
      }
      if (!a.servicoId && a.servico) {
        let s = db.servicos.find(x => nz(x.nome) === nz(a.servico));
        if (!s) { s = normSrv({ nome: a.servico, preco: a.valor, duracao: a.duracao }); db.servicos.push(s); }
        a.servicoId = s.id;
      }
    });
  }
  function migrar(j) {
    const lista = Array.isArray(j) ? j : (j && Array.isArray(j.agendamentos) ? j.agendamentos : null);
    if (!lista) throw new Error('formato desconhecido');
    db = { versao: VERSAO, agendamentos: lista.filter(validoAg).map(normAg),
           clientes: ((j && j.clientes) || []).map(normCli), servicos: ((j && j.servicos) || []).map(normSrv),
           bloqueios: ((j && j.bloqueios) || []).map(normBlq), pagamentos: ((j && j.pagamentos) || []).map(normPag), despesas: ((j && j.despesas) || []).map(normDesp), fidelidade: ((j && j.fidelidade) || []).map(normFid), config: Object.assign(padrao(), (j && j.config) || {}) };
    vincular(); migrarPagamentos();
  }
  function gravar() { try { localStorage.setItem(KEY, JSON.stringify(db)); api.falhaGravar = false; return true; } catch (e) { api.falhaGravar = true; return false; } }
  const emitir = () => ouvintes.forEach(f => { try { f(); } catch (e) {} });

  function carregar() {
    let raw = null; try { raw = localStorage.getItem(KEY); } catch (e) {}
    if (!raw) return;
    try {
      const j = JSON.parse(raw), antiga = Array.isArray(j) || !j || j.versao !== VERSAO;
      if (antiga) { try { localStorage.setItem(KEY_ANTES, raw); } catch (e) {} }   // cópia exata antes de converter
      migrar(j); if (antiga) gravar();
    } catch (e) { api.erro = true; try { localStorage.setItem(KEY + '-ilegivel', raw); } catch (_) {} }  // não sobrescreve o original
  }
  function colecao(nome, norm) {
    return { listar: () => db[nome], obter: id => db[nome].find(x => x.id === id) || null,
      adicionar(d) { const x = norm(d); db[nome].push(x); gravar(); emitir(); return x; },
      atualizar(id, p) { const x = db[nome].find(y => y.id === id); if (!x) return null; Object.assign(x, p); gravar(); emitir(); return x; },
      remover(id) { const i = db[nome].findIndex(y => y.id === id); if (i < 0) return null; const [x] = db[nome].splice(i, 1); gravar(); emitir(); return x; },
      recolocar(x) { if (!db[nome].some(y => y.id === x.id)) db[nome].push(x); gravar(); emitir(); } };
  }
  const ags = colecao('agendamentos', normAg), blq = colecao('bloqueios', normBlq), pag = colecao('pagamentos', normPag), dsp = colecao('despesas', normDesp), fid = colecao('fidelidade', normFid), cli = colecao('clientes', normCli), srv = colecao('servicos', normSrv);
  Object.assign(api, {
    bloqueios: blq, pagamentos: pag, despesas: dsp, fidelidade: fid, config: () => db.config, salvarConfig(p) { Object.assign(db.config, p); gravar(); emitir(); },
    listar: ags.listar, obter: ags.obter, adicionar: ags.adicionar, atualizar: ags.atualizar, remover: ags.remover, recolocar: ags.recolocar,
    clientes: Object.assign(cli, { porFone: f => { const n = BR.util.normFone(f); return n ? db.clientes.find(c => c.fone === n) || null : null; },
      atualizar(id, p) {   // mantém o nome/telefone dos agendamentos em dia
        const c = db.clientes.find(x => x.id === id); if (!c) return null; Object.assign(c, p);
        db.agendamentos.forEach(a => { if (a.clienteId === id) { a.nome = c.nome; a.fone = c.fone; } }); gravar(); emitir(); return c; } }),
    servicos: Object.assign(srv, { atualizar(id, p) {
        const s = db.servicos.find(x => x.id === id); if (!s) return null; Object.assign(s, p);
        db.agendamentos.forEach(a => { if (a.servicoId === id) a.servico = s.nome; }); gravar(); emitir(); return s; } }),
    exportar: () => ({ app: 'banana-rosa-agenda', versao: VERSAO, salvoEm: new Date().toISOString(), agendamentos: db.agendamentos, clientes: db.clientes, servicos: db.servicos, bloqueios: db.bloqueios, pagamentos: db.pagamentos, despesas: db.despesas, fidelidade: db.fidelidade, config: db.config }),
    importar(c) {   // junta sem apagar; valida cada registro; ignora inválidos e repetidos
      const lista = Array.isArray(c) ? c : (c && c.agendamentos); if (!Array.isArray(lista)) throw new Error('formato');
      let n = 0;
      ((c && c.clientes) || []).forEach(x => { if (x && x.id && x.nome && !cli.obter(String(x.id))) { db.clientes.push(normCli(x)); n++; } });
      ((c && c.servicos) || []).forEach(x => { if (x && x.id && x.nome && !srv.obter(String(x.id))) { db.servicos.push(normSrv(x)); n++; } });
      ((c && c.bloqueios) || []).forEach(x => { if (x && x.id && /^\d{4}-\d{2}-\d{2}$/.test(x.data) && !blq.obter(String(x.id))) { db.bloqueios.push(normBlq(x)); n++; } });
      ((c && c.pagamentos) || []).forEach(x => { if (x && x.id && x.agId && /^\d{4}-\d{2}-\d{2}$/.test(x.data) && Number(x.valor) > 0 && !pag.obter(String(x.id))) { db.pagamentos.push(normPag(x)); n++; } });
      ((c && c.despesas) || []).forEach(x => { if (x && x.id && x.desc && /^\d{4}-\d{2}-\d{2}$/.test(x.data) && Number(x.valor) > 0 && !dsp.obter(String(x.id))) { db.despesas.push(normDesp(x)); n++; } });
      ((c && c.fidelidade) || []).forEach(x => { if (x && x.id && x.clienteId && /^\d{4}-\d{2}-\d{2}$/.test(x.data) && Number(x.pontos) && !fid.obter(String(x.id))) { db.fidelidade.push(normFid(x)); n++; } });
      lista.forEach(x => { if (validoAg(x) && !ags.obter(String(x.id))) { db.agendamentos.push(normAg(x)); n++; } });
      vincular(); migrarPagamentos(); if (n) { gravar(); emitir(); } return n;
    },
    onChange: f => ouvintes.push(f)
  });
  carregar();
  return api;
})();
