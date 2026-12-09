window.BR = window.BR || {};
BR.msgs = (() => {
  const U = BR.util;
  const cursiva = t => Array.from(t).map(c => {
    if (c >= 'A' && c <= 'Z') return String.fromCodePoint(0x1D4D0 + c.charCodeAt(0) - 65);
    if (c >= 'a' && c <= 'z') return String.fromCodePoint(0x1D4EA + c.charCodeAt(0) - 97);
    return c;
  }).join('');
  const ICONES = { 'Esmaltação em gel': '💅', 'Alongamento em fibra': '💎', 'Alongamento em gel': '💎', 'Manutenção': '🛠️', 'Banho de gel': '💧', 'Remoção': '🧴', 'Pé e mão': '🤲' };
  const icone = s => ICONES[s] || '💅';
  const T = '┈┈┈┈ ✿ ┈┈┈┈\n' + cursiva('Banana Rosa') + ' ' + cursiva('Studio') + '\n┈┈┈┈ ✿ ┈┈┈┈\n\n', R = '\n\n♡ ' + cursiva('Banana Rosa') + ' ♡';
  const ROTULOS = { confirmacao: 'Confirmação de agendamento', lembrete: 'Lembrete de atendimento', pagamento: 'Lembrete de pagamento', agradecimento: 'Agradecimento após atendimento', aniversario: 'Mensagem de aniversário', manutencao: 'Convite para manutenção', inativa: 'Cliente inativa (sentimos sua falta)' };
  const PADRAO = {
    confirmacao: T + 'Olá, *{nome}*! 🌸\nSeu horário está confirmado ♡\n\n🌷 *Dia:* {data}\n⏰ *Horário:* {horario}\n{icone} *Serviço:* {servico}\n\n✨ Te esperamos para deixar suas unhas lindas!\n_Se precisar remarcar, é só responder esta mensagem._' + R,
    lembrete: T + 'Oi, *{nome}*! 💖\nHoje é dia de cuidar das unhas!\n\n⏰ *Hoje às* {horario}\n{icone} *Serviço:* {servico}\n\n✨ Te esperamos! Se tiver algum imprevisto, é só avisar por aqui.' + R,
    pagamento: T + 'Olá, *{nome}*! 🌸\nPassando para lembrar do saldo do seu atendimento ({servico}, {data}):\n💰 *Valor em aberto:* {saldo}\n\nSe já pagou, é só me avisar por aqui. Obrigada! ♡' + R,
    agradecimento: T + 'Obrigada pela visita, *{nome}*! 💖\nFoi um prazer cuidar das suas unhas ({servico}). Me conte o que achou do resultado! ✨' + R,
    aniversario: T + 'Feliz aniversário, *{nome}*! 🎂💖\nQue o seu dia seja lindo e cheio de alegria. Me chame para agendar o seu horário! ✨' + R,
    manutencao: T + 'Oi, *{nome}*! 💅\nSuas unhas já estão pedindo uma manutenção. Vamos marcar um horário? ✨' + R,
    inativa: T + 'Oi, *{nome}*! 🌸\nSentimos a sua falta por aqui. Que tal agendar um horário e renovar as unhas? Será um prazer te atender! 💖' + R
  };
  const modelo = k => { const m = BR.store.config().modelos; return (m && m[k]) || PADRAO[k]; };
  const vars = (c, a) => ({ nome: U.prim(c.nome), data: a ? U.fmtDia(a.data) : '', horario: a ? a.hora : '', servico: a ? a.servico : '', valor: a && a.valor != null ? U.moeda(a.valor) : '', icone: a ? icone(a.servico) : '💅', saldo: '' });
  const render = (t, v) => t.replace(/\{(\w+)\}/g, (m, k) => k in v ? v[k] : m);
  const gerar = (k, c, a, extra) => render(modelo(k), Object.assign(vars(c, a), extra || {}));
  return { cursiva, icone, ROTULOS, PADRAO, modelo, vars, render, gerar, confirmacao: a => gerar('confirmacao', a, a), lembrete: a => gerar('lembrete', a, a) };
})();
