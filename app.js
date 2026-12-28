/* =====================================================================
   CLÍNICA · aplicativo
   Telas: Início · Pacientes · Lançar (+) · Lançamentos · Resumo · Ajustes
   Tudo fica guardado só neste aparelho (IndexedDB). Backup criptografado em Ajustes.
   ===================================================================== */
import * as db from './db.js';
import {
  CATEGORIAS, CATEGORIA, PROCEDIMENTOS_PADRAO, AREAS, PAGAMENTOS, FIXOS_PADRAO, MENSAGEM_PADRAO,
  INSUMOS_PADRAO, REFERENCIAS, TARIFAS_PADRAO, DIVISAO_PADRAO, nomePagamento, taxaCredito, calcularTaxa, taxaDe,
  saldoEstoque, custoUnidade, precoRepassado, horaClinica, precificar, dividirLucro, sugerirCursos,
  brl, brlCurto, pct, numeroDe, hoje, somaDias, somaMeses, diasEntre, mesDe, nomeMes, nomeMesCurto, somaMesYM,
  dataCurta, dataLonga, quando, textoPrazo, semAcento, primeiroNome, telefoneWhats, telefoneBonito, contasDoMes, dataDe
} from './dados.js';
import { interpretar } from './interpretador.js';

/* ---------- estado ---------- */
const E = { pacientes: [], atendimentos: [], despesas: [], fixos: [], anexos: [], insumos: [], movimentos: [], aj: {} };
const UI = { mesLanc: mesDe(hoje()), mesResumo: mesDe(hoje()), filtroLanc: 'tudo', buscaPac: '', filtroPac: 'todos' };
const AJ_PADRAO = {
  procedimentos: PROCEDIMENTOS_PADRAO,
  tarifas: TARIFAS_PADRAO,
  preco: { horasMes: 120, impostoPct: 0, margemPct: 30 },
  divisao: { ...DIVISAO_PADRAO, proLabore: { modo: 'R$', valor: 0 } },
  mensagem: MENSAGEM_PADRAO,
  iaLigada: false, chaveIA: '', senhaBackup: '', ultimoBackup: null, pinHash: null,
  instalarDispensado: false, fixosIniciados: false, insumosIniciados: false
};
const ativos = lista => lista.filter(x => !x.excluido);
const procs = () => E.aj.procedimentos.filter(p => !p.oculto);
const proc = id => E.aj.procedimentos.find(p => p.id === id) || { id, nome: id || 'Atendimento', area: 'odonto', retornoDias: 180 };
const paciente = id => E.pacientes.find(p => p.id === id) || { nome: 'Paciente', telefone: '' };
const anexosDe = donoId => E.anexos.filter(a => a.donoId === donoId && !a.excluido);
/* estoque */
const insumos = () => ativos(E.insumos).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
const insumo = id => E.insumos.find(i => i.id === id);
const saldo = i => saldoEstoque(i, E);
const custoDe = i => custoUnidade(i, E.despesas);
const custoInsumo = id => { const i = insumo(id); return i && !i.excluido ? custoDe(i).valor : 0; };
const fmtQtd = n => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const textoSaldo = i => {
  const s = saldo(i);
  const emb = i.porEmbalagem > 1 ? ` · ${fmtQtd(s / i.porEmbalagem)} ${i.embalagem}${Math.abs(s / i.porEmbalagem) === 1 ? '' : 's'}` : '';
  return `${fmtQtd(s)} ${i.unidade}${emb}`;
};
/* só avisa de itens que ela já começou a controlar (contou, comprou ou usou) */
const acabando = () => insumos().filter(i => temMovimento(i) && saldo(i) <= (i.minimo || 0));
const temMovimento = i => E.despesas.some(d => !d.excluido && d.insumoId === i.id) || E.movimentos.some(m => !m.excluido && m.insumoId === i.id) || E.atendimentos.some(a => !a.excluido && (a.insumos || []).some(u => u.id === i.id));
/* insumo pelo texto ("3 frascos de botox" → toxina) */
function acharInsumo(texto) {
  const t = semAcento(texto);
  let melhor = null, tam = 0;
  for (const i of insumos()) for (const k of [...(i.chaves || []), semAcento(i.nome)]) if (k && k.length > tam && t.includes(semAcento(k))) { melhor = i; tam = k.length; }
  return melhor;
}
/* precificação */
function fixosDoMes() {
  const lista = ativos(E.fixos).reduce((s, f) => s + (Number(f.valor) || 0), 0);
  /* o maior entre a lista de fixos, o que já foi lançado este mês e o mês passado */
  const este = contasDoMes(mesDe(hoje()), E.atendimentos, E.despesas).fixas;
  const ant = contasDoMes(somaMesYM(mesDe(hoje()), -1), E.atendimentos, E.despesas).fixas;
  const maior = Math.max(lista, este, ant);
  return { valor: maior, origem: !maior ? 'sem' : maior === lista ? 'lista' : maior === este ? 'este' : 'mes' };
}
const proLaboreMeta = () => E.aj.divisao.proLabore?.modo === 'R$' ? Number(E.aj.divisao.proLabore.valor) || 0 : 0;
function horaAtual() { return horaClinica({ fixos: fixosDoMes().valor, proLabore: proLaboreMeta(), horasMes: E.aj.preco.horasMes }); }
/* tempo de cada caso: avaliação + procedimento + retorno de acompanhamento */
const temposDe = p => p.tempos || { avaliacao: p.area === 'estetica' ? 30 : 0, procedimento: p.tempoMin || 45, retorno: p.area === 'estetica' ? 30 : 0 };
const totalMin = tp => (Number(tp.avaliacao) || 0) + (Number(tp.procedimento) || 0) + (Number(tp.retorno) || 0);
const textoMin = m => m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`;
const margemDe = p => p.margemPct ?? E.aj.preco.margemPct;
const pctTexto = v => String(v).replace('.', ',') + '%';
function precoDe(p) {
  const h = horaAtual();
  return precificar({ ...p, tempoMin: totalMin(temposDe(p)) }, { custoInsumo, hora: h.comProLabore, impostoPct: E.aj.preco.impostoPct, margemPct: margemDe(p), tarifas: E.aj.tarifas });
}
const custoMaterialDe = a => (a.insumos || []).reduce((s, u) => s + (Number(u.qtd) || 0) * custoInsumo(u.id), 0);

async function carregar() {
  for (const t of ['pacientes', 'atendimentos', 'despesas', 'fixos', 'anexos', 'insumos', 'movimentos']) E[t] = await db.todos(t);
  const ajustes = await db.todos('ajustes');
  E.aj = { ...AJ_PADRAO };
  for (const a of ajustes) E.aj[a.id] = a.valor;
  E.aj.tarifas = { ...TARIFAS_PADRAO, ...E.aj.tarifas };
  E.aj.preco = { ...AJ_PADRAO.preco, ...E.aj.preco };
  E.aj.divisao = { ...AJ_PADRAO.divisao, ...E.aj.divisao };
  /* procedimentos novos que vierem em versões futuras entram sem apagar os editados;
     campos novos (tempo, ficha de material) completam os já salvos */
  const padrao = new Map(PROCEDIMENTOS_PADRAO.map(p => [p.id, p]));
  E.aj.procedimentos = E.aj.procedimentos.map(p => ({ tempoMin: padrao.get(p.id)?.tempoMin ?? 45, ficha: padrao.get(p.id)?.ficha ?? [], ...p }));
  const ids = new Set(E.aj.procedimentos.map(p => p.id));
  for (const p of PROCEDIMENTOS_PADRAO) if (!ids.has(p.id)) E.aj.procedimentos.push(p);
}
async function ajustar(chave, valor) { E.aj[chave] = valor; await db.gravarAjuste(chave, valor); }

/* ---------- utilidades de tela ---------- */
const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tela = $('#tela');
const ICONE_AREA = { estetica: '✨', odonto: '🦷' };
const SVG_WHATS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.1-4.7-4.1-4.9-4.3-.1-.2-1.2-1.5-1.2-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.6 2.1 1.1 1 2 1.3 2.3 1.4.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l2 .9c.3.1.5.2.5.3.1.2.1.7-.1 1.3Z"/></svg>';
const SVG_MAIS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></svg>';
const SVG_CLIPE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.3 3.3 0 0 1 4.7 4.7L10.2 17a1.7 1.7 0 0 1-2.4-2.4L15.5 7"/></svg>';
const SVG_ESQ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>';
const SVG_DIR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
const SVG_MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
const SVG_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const SVG_BUSCA = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';

let tempoAviso;
function aviso(msg, { rotulo, acao, tempo = 4200 } = {}) {
  const el = $('#aviso');
  el.innerHTML = `<p>${esc(msg)}</p>${rotulo ? `<button type="button">${esc(rotulo)}</button>` : ''}`;
  el.hidden = false;
  if (rotulo) $('button', el).onclick = () => { el.hidden = true; acao?.(); };
  clearTimeout(tempoAviso);
  tempoAviso = setTimeout(() => { el.hidden = true; }, rotulo ? Math.max(tempo, 8000) : tempo);
}

/* folha que sobe de baixo; o botão "voltar" do celular fecha a folha */
let folhaAberta = false;
/* dentro de um quadro (prévia), o histórico é o da página de fora: não mexe nele */
const usaHistorico = (() => { try { return window.self === window.top; } catch { return false; } })();
function abrirFolha(html, montar) {
  const folha = $('#folha');
  folha.innerHTML = `<div class="folha-alca"></div>${html}`;
  folha.hidden = false; $('#fundo').hidden = false;
  document.body.style.overflow = 'hidden';
  if (!folhaAberta) { if (usaHistorico) history.pushState({ folha: true }, ''); folhaAberta = true; }
  folha.scrollTop = 0;
  montar?.(folha);
  return folha;
}
function fecharFolha({ doHistorico = false } = {}) {
  if (!folhaAberta) return;
  folhaAberta = false;
  $('#folha').hidden = true; $('#fundo').hidden = true; $('#folha').innerHTML = '';
  document.body.style.overflow = '';
  if (usaHistorico && !doHistorico && history.state?.folha) history.back();
}
window.addEventListener('popstate', () => { if (folhaAberta) fecharFolha({ doHistorico: true }); });
$('#fundo').addEventListener('click', () => fecharFolha());

const topoFolha = (titulo, passo = '') => `<div class="folha-topo"><div><h2>${titulo}</h2>${passo ? `<span class="passo">${passo}</span>` : ''}</div><button class="icone-btn" data-acao="fechar" aria-label="Fechar">${SVG_X}</button></div>`;

function confirmar(pergunta, { sim = 'Sim', perigo = false } = {}) {
  return new Promise(ok => {
    abrirFolha(`${topoFolha(esc(pergunta))}
      <div class="botoes"><button class="btn secundario" data-r="0">Cancelar</button><button class="btn ${perigo ? 'perigo' : 'primario'}" data-r="1">${esc(sim)}</button></div>`,
    f => $$('[data-r]', f).forEach(b => b.onclick = () => { const r = b.dataset.r === '1'; fecharFolha(); ok(r); }));
  });
}

/* ---------- navegação ---------- */
const TELAS = { inicio: telaInicio, pacientes: telaPacientes, lancamentos: telaLancamentos, resumo: telaResumo, estoque: telaEstoque, precos: telaPrecos, ajustes: telaAjustes };
/* Resumo e Lançamentos ficam juntos na aba Finanças */
const ABA_DE = { resumo: 'financas', lancamentos: 'financas' };
function render() {
  const aba = TELAS[location.hash.slice(1)] ? location.hash.slice(1) : 'inicio';
  const fn = TELAS[aba];
  const marcada = ABA_DE[aba] || aba;
  $$('.abas a').forEach(a => { if (a.dataset.aba === marcada) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  tela.innerHTML = fn();
  montarTela(aba);
  atualizarSelo();
}
window.addEventListener('hashchange', () => { if (folhaAberta) fecharFolha({ doHistorico: true }); render(); window.scrollTo(0, 0); });
$('#btn-ajustes').onclick = () => { location.hash = 'ajustes'; };
$('#btn-lancar').onclick = () => folhaLancar();

/* cliques com data-acao, em qualquer lugar */
const ACOES = {};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-acao]');
  if (!el) return;
  const fn = ACOES[el.dataset.acao];
  if (fn) fn(el.dataset, el, e);
});
ACOES.fechar = () => fecharFolha();
ACOES.ir = d => { location.hash = d.para; };

/* ---------- retornos ---------- */
function retornosPendentes() {
  return ativos(E.atendimentos).filter(a => a.retorno && !a.retornoFeito && !paciente(a.pacienteId).excluido)
    .sort((a, b) => a.retorno.localeCompare(b.retorno));
}
function mensagemPara(a) {
  const p = paciente(a.pacienteId);
  return (E.aj.mensagem || MENSAGEM_PADRAO).replaceAll('{nome}', primeiroNome(p.nome)).replaceAll('{procedimento}', proc(a.procedimento).nome.toLowerCase());
}
function linkWhats(a) {
  const tel = telefoneWhats(paciente(a.pacienteId).telefone);
  return tel ? `https://wa.me/${tel}?text=${encodeURIComponent(mensagemPara(a))}` : '';
}
function htmlRetorno(a) {
  const p = paciente(a.pacienteId), pr = proc(a.procedimento);
  const d = diasEntre(hoje(), a.retorno);
  const tag = a.whatsEm ? `<span class="pilula bom">mensagem enviada ${a.whatsEm === hoje() ? 'hoje' : dataCurta(a.whatsEm)}</span>`
    : d < 0 ? `<span class="pilula critico">atrasado ${-d} ${-d === 1 ? 'dia' : 'dias'}</span>`
    : d === 0 ? '<span class="pilula alerta">hoje</span>' : `<span class="pilula neutra">${quando(a.retorno)}</span>`;
  const link = linkWhats(a);
  const principal = a.whatsEm
    ? `<button class="btn pequeno secundario" data-acao="retorno-feito" data-id="${a.id}">✓ Feito</button>`
    : link ? `<a class="btn-whats" href="${esc(link)}" target="_blank" rel="noopener" data-acao="whats" data-id="${a.id}" aria-label="Mandar WhatsApp">${SVG_WHATS}<span>WhatsApp</span></a>`
    : `<button class="btn pequeno secundario" data-acao="paciente" data-id="${a.pacienteId}">Pôr telefone</button>`;
  return `<div class="retorno">
    <div class="item-icone">${ICONE_AREA[pr.area] || '🦷'}</div>
    <div class="item-meio" data-acao="paciente" data-id="${a.pacienteId}">
      <div class="item-titulo">${esc(p.nome)}</div>
      <div class="item-sub">${esc(pr.nome)} · em ${dataCurta(a.data)}</div>
      <div style="margin-top:4px">${tag}</div>
    </div>
    <div class="acoes">${principal}<button class="btn-redondo" data-acao="retorno-opcoes" data-id="${a.id}" aria-label="Mais opções">${SVG_MAIS}</button></div>
  </div>`;
}
ACOES.whats = async d => {
  const a = E.atendimentos.find(x => x.id === d.id);
  /* deixa o link abrir o WhatsApp e marca que a mensagem foi enviada */
  setTimeout(async () => { await salvarEm('atendimentos', { ...a, whatsEm: hoje() }); render(); }, 400);
};
ACOES['retorno-feito'] = async d => {
  const a = E.atendimentos.find(x => x.id === d.id);
  await salvarEm('atendimentos', { ...a, retornoFeito: true, retornoFeitoEm: hoje() });
  render();
  aviso('Retorno marcado como feito.', { rotulo: 'Desfazer', acao: async () => { await salvarEm('atendimentos', { ...a }); render(); } });
};
ACOES['retorno-opcoes'] = d => {
  const a = E.atendimentos.find(x => x.id === d.id);
  const p = paciente(a.pacienteId);
  abrirFolha(`${topoFolha(esc(p.nome), `Retorno ${quando(a.retorno)} · ${dataLonga(a.retorno)}`)}
    <div class="cartao"><ul class="lista">
      <li><button class="item" data-acao="retorno-feito" data-id="${a.id}"><div class="item-icone">✓</div><div class="item-meio"><div class="item-titulo">Já falei com o paciente</div><div class="item-sub">Sai da lista de retornos</div></div></button></li>
      <li><button class="item" data-acao="retorno-adiar" data-id="${a.id}"><div class="item-icone">⏭️</div><div class="item-meio"><div class="item-titulo">Mudar a data</div><div class="item-sub">Adiar ou adiantar o retorno</div></div></button></li>
      <li><button class="item" data-acao="agenda" data-id="${a.id}"><div class="item-icone">📅</div><div class="item-meio"><div class="item-titulo">Pôr na agenda do celular</div><div class="item-sub">O celular avisa no dia, mesmo com o app fechado</div></div></button></li>
      <li><button class="item" data-acao="paciente" data-id="${a.pacienteId}"><div class="item-icone">👤</div><div class="item-meio"><div class="item-titulo">Ver paciente</div><div class="item-sub">Histórico e telefone</div></div></button></li>
    </ul></div>`);
};
ACOES['retorno-adiar'] = d => {
  const a = E.atendimentos.find(x => x.id === d.id);
  const base = hoje();
  const opcoes = [[7, '1 semana'], [15, '15 dias'], [30, '1 mês'], [90, '3 meses'], [180, '6 meses']];
  abrirFolha(`${topoFolha('Nova data do retorno')}
    <label class="campo"><span>Data</span><input type="date" id="nova-data" value="${a.retorno}"></label>
    <div class="opcoes">${opcoes.map(([n, t]) => `<button class="chip" data-dias="${n}">daqui a ${t}</button>`).join('')}</div>
    <div class="botoes"><button class="btn primario" id="salvar-data">Salvar</button></div>`, f => {
    $$('[data-dias]', f).forEach(b => b.onclick = () => { $('#nova-data', f).value = somaDias(base, +b.dataset.dias); });
    $('#salvar-data', f).onclick = async () => {
      const v = $('#nova-data', f).value; if (!v) return;
      await salvarEm('atendimentos', { ...a, retorno: v, whatsEm: null, retornoFeito: false });
      fecharFolha(); render(); aviso(`Retorno para ${dataLonga(v)}.`, { rotulo: '📅 Agenda', acao: () => porNaAgenda(a.id) });
    };
  });
};
ACOES.agenda = d => porNaAgenda(d.id);

/* .ics para o iPhone; Google Agenda para Android e computador */
const ehIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function porNaAgenda(atendimentoId) {
  const a = E.atendimentos.find(x => x.id === atendimentoId);
  if (!a?.retorno) return;
  const nome = primeiroNome(paciente(a.pacienteId).nome);
  const titulo = `Retorno: ${nome} (mandar WhatsApp)`;
  const detalhe = `Abra o app Clínica e toque em WhatsApp para chamar ${nome}.`;
  const dia = a.retorno.replace(/-/g, '');
  if (ehIOS()) {
    const escICS = s => s.replace(/[\\;,]/g, m => '\\' + m);
    const carimbo = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Clinica Rebeca//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
      `UID:${a.id}-${dia}@clinica`, `DTSTAMP:${carimbo}`, `DTSTART:${dia}T090000`, `DTEND:${dia}T091500`,
      `SUMMARY:${escICS(titulo)}`, `DESCRIPTION:${escICS(detalhe)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escICS(titulo)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    baixar(new Blob([ics], { type: 'text/calendar' }), `retorno-${nome.toLowerCase()}.ics`);
  } else {
    const fim = somaDias(a.retorno, 0).replace(/-/g, '');
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(titulo)}&details=${encodeURIComponent(detalhe)}&dates=${dia}T090000/${fim}T091500`;
    window.open(url, '_blank', 'noopener');
  }
  if (folhaAberta) fecharFolha();
}
function baixar(blob, nome) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function atualizarSelo() {
  const n = retornosPendentes().filter(a => a.retorno <= hoje() && !a.whatsEm).length;
  const s = $('#selo-retornos');
  s.hidden = !n; s.textContent = n;
  try { n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.(); } catch { /* sem selo no ícone */ }
  const se = $('#selo-estoque'), nb = acabando().length;
  if (se) { se.hidden = !nb; se.textContent = nb; }
}

/* ---------- salvar ---------- */
async function salvarEm(tabela, registro) {
  const r = await db.salvar(tabela, registro);
  const lista = E[tabela];
  const i = lista.findIndex(x => x.id === r.id);
  if (i >= 0) lista[i] = r; else lista.push(r);
  return r;
}
async function excluirDe(tabela, id) {
  const r = await db.excluir(tabela, id);
  const i = E[tabela].findIndex(x => x.id === id);
  if (i >= 0 && r) E[tabela][i] = r;
  for (const an of anexosDe(id)) await excluirDe('anexos', an.id);
}

/* =====================================================================
   INÍCIO
   ===================================================================== */
let eventoInstalar = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); eventoInstalar = e; });
/* passo a passo de instalação conforme o navegador */
function comoInstalar() {
  const ua = navigator.userAgent;
  if (ehIOS()) {
    if (/CriOS/i.test(ua)) return 'No Chrome, toque no botão Compartilhar (quadrado com seta, na barra de endereço) e depois em "Adicionar à Tela de Início".';
    if (/FxiOS|EdgiOS/i.test(ua)) return 'Toque em Compartilhar e depois em "Adicionar à Tela de Início".';
    return 'No Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início".';
  }
  return eventoInstalar ? 'Toque em Instalar: fica como um aplicativo.' : 'No menu do navegador (⋮), toque em "Instalar app" ou "Adicionar à tela inicial".';
}
const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function telaInicio() {
  const h = new Date().getHours();
  const saudacao = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const pend = retornosPendentes();
  const hojeLista = pend.filter(a => a.retorno <= hoje());
  const proximos = pend.filter(a => a.retorno > hoje() && a.retorno <= somaDias(hoje(), 7));
  const c = contasDoMes(mesDe(hoje()), E.atendimentos, E.despesas);
  const temDados = ativos(E.atendimentos).length + ativos(E.despesas).length > 0;
  const contas = ativos(E.despesas).filter(d => d.status === 'a_pagar' && (d.vencimento || d.data) <= somaDias(hoje(), 7))
    .sort((a, b) => (a.vencimento || a.data).localeCompare(b.vencimento || b.data));
  const receber = ativos(E.atendimentos).filter(a => a.status === 'a_receber').sort((a, b) => a.data.localeCompare(b.data));
  const faixas = [];
  if (window.CLINICA_NOVO_ENDERECO) faixas.push(`<div class="faixa critico"><p><strong>O app mudou de endereço</strong>Para levar o que você lançou aqui: 1) toque em Fazer backup; 2) abra o endereço novo, instale e vá em Ajustes → Restaurar.</p>
    <span class="linha-flex"><button class="btn pequeno primario" data-acao="backup">Fazer backup</button><a class="btn pequeno secundario" href="${esc(window.CLINICA_NOVO_ENDERECO)}">Abrir o novo</a></span></div>`);
  if (window.CLINICA_DEMO) faixas.push('<div class="faixa alerta"><p><strong>Prévia com dados de exemplo</strong>Pacientes e valores são fictícios. Pode lançar, editar e apagar à vontade: fica só neste navegador.</p></div>');
  else if (!window.CLINICA_NOVO_ENDERECO && !instalado() && !E.aj.instalarDispensado) {
    faixas.push(`<div class="faixa suave"><p><strong>Instale na tela inicial</strong>${comoInstalar()} Assim os dados ficam guardados com segurança.</p>
      ${eventoInstalar ? '<button class="btn pequeno primario" data-acao="instalar">Instalar</button>' : ''}<button class="icone-btn" data-acao="dispensar-instalar" aria-label="Dispensar">${SVG_X}</button></div>`);
  }
  const baixos = acabando();
  if (baixos.length) faixas.push(`<div class="faixa alerta"><p><strong>Estoque acabando</strong>${baixos.slice(0, 3).map(i => `${esc(i.nome)} (${esc(textoSaldo(i))})`).join(', ')}${baixos.length > 3 ? '…' : ''}</p><a class="btn pequeno secundario" href="#estoque">Ver</a></div>`);
  if (temDados && !window.CLINICA_DEMO) {
    const dias = E.aj.ultimoBackup ? diasEntre(E.aj.ultimoBackup.slice(0, 10), hoje()) : null;
    if (dias === null || dias >= 7) {
      faixas.push(`<div class="faixa ${dias === null || dias >= 14 ? 'critico' : 'alerta'}"><p><strong>${dias === null ? 'Você ainda não fez backup' : `Último backup há ${dias} dias`}</strong>Os dados ficam só neste celular. Guarde uma cópia no Drive.</p><button class="btn pequeno primario" data-acao="backup">Fazer</button></div>`);
    }
  }
  return `
    <h1 class="titulo">${saudacao}, Rebeca <em>${new Date().toLocaleDateString('pt-BR', { weekday: 'long' })}</em></h1>
    ${faixas.join('')}
    <div class="secao"><h2>Retornos para falar hoje</h2>${pend.length ? `<a href="#pacientes" data-acao="ver-retornos">Ver todos (${pend.length})</a>` : ''}</div>
    <div class="cartao">${hojeLista.length ? hojeLista.map(htmlRetorno).join('') : `<div class="vazio"><strong>Nenhum retorno para hoje 🌿</strong>${proximos.length ? `${proximos.length} nos próximos 7 dias.` : 'Ao lançar um atendimento, o retorno é marcado sozinho.'}</div>`}</div>
    ${proximos.length ? `<div class="secao"><h2>Próximos 7 dias</h2></div><div class="cartao">${proximos.map(htmlRetorno).join('')}</div>` : ''}

    <div class="secao"><h2>${nomeMes(mesDe(hoje()))}</h2><a href="#resumo">Ver resumo</a></div>
    ${placar(c)}

    ${contas.length ? `<div class="secao"><h2>Contas a pagar</h2><a href="#lancamentos" data-acao="filtro-lanc" data-filtro="a_pagar">Ver todas</a></div>
      <div class="cartao"><ul class="lista">${contas.slice(0, 5).map(d => `<li>${htmlLancamento({ tipo: 'despesa', r: d })}</li>`).join('')}</ul></div>` : ''}
    ${receber.length ? `<div class="secao"><h2>A receber</h2><a href="#lancamentos" data-acao="filtro-lanc" data-filtro="a_receber">Ver todos</a></div>
      <div class="cartao"><ul class="lista">${receber.slice(0, 5).map(a => `<li>${htmlLancamento({ tipo: 'atendimento', r: a })}</li>`).join('')}</ul></div>` : ''}
    ${!temDados ? `<div class="cartao pad mt"><p><strong>Comece pelo botão + lá embaixo.</strong></p><p class="nota mt">Fale ou escreva do seu jeito: "atendi a Maria, botox, 1.500 no pix" ou "paguei 1.200 de aluguel". Também dá para tirar foto da nota ou do boleto.</p></div>` : ''}
  `;
}
function placar(c) {
  const sinal = c.lucro >= 0 ? 'positivo' : 'negativo';
  return `<a class="placar" href="#resumo" style="text-decoration:none">
    <div class="grande"><div class="rotulo">Lucro líquido ${Number.isFinite(c.margem) ? `<span class="pilula ${c.margem >= 0.3 ? 'bom' : c.margem >= 0 ? 'alerta' : 'critico'}">margem ${pct(c.margem)}</span>` : ''}</div>
      <div class="valor ${sinal}">${brl(c.lucro)}</div></div>
    <div><div class="rotulo"><i class="ponto receita"></i>Receita</div><div class="valor">${brlCurto(c.receita)}</div></div>
    <div><div class="rotulo"><i class="ponto despesa"></i>Despesas${c.taxas ? ' e taxas' : ''}</div><div class="valor">${brlCurto(c.despesa + c.taxas)}</div></div>
  </a>`;
}
ACOES.instalar = async () => { if (eventoInstalar) { eventoInstalar.prompt(); await eventoInstalar.userChoice; eventoInstalar = null; render(); } };
ACOES['dispensar-instalar'] = async () => { await ajustar('instalarDispensado', true); render(); };
ACOES['ver-retornos'] = () => { UI.filtroPac = 'retorno'; };
ACOES['filtro-lanc'] = d => { UI.filtroLanc = d.filtro; UI.mesLanc = mesDe(hoje()); };

/* =====================================================================
   LANÇAMENTOS
   ===================================================================== */
function htmlLancamento({ tipo, r }) {
  const clipe = anexosDe(r.id).length ? ' 📎' : '';
  if (tipo === 'atendimento') {
    const p = paciente(r.pacienteId), pr = proc(r.procedimento);
    const pag = nomePagamento(r.pagamento);
    const parc = r.parcelas > 1 ? ` ${r.parcelas}${r.pagamento === 'boleto' ? ' boletos' : 'x'}` : '';
    const st = r.status === 'a_receber' ? '<span class="pilula alerta">a receber</span>' : '';
    return `<button class="item" data-acao="editar-atendimento" data-id="${r.id}">
      <div class="item-icone receita">${ICONE_AREA[pr.area] || '🦷'}</div>
      <div class="item-meio"><div class="item-titulo">${esc(p.nome)}${clipe}</div><div class="item-sub">${esc(pr.nome)}${pag ? ' · ' + esc(pag) + parc : ''} · ${dataCurta(r.data)}</div></div>
      <div class="item-fim"><span class="item-valor receita">+ ${brl(r.valor)}</span>${st}</div></button>`;
  }
  const cat = CATEGORIA[r.categoria] || CATEGORIA.outros;
  const venc = r.vencimento || r.data;
  const st = r.status === 'a_pagar'
    ? `<span class="pilula ${venc < hoje() ? 'critico' : venc <= somaDias(hoje(), 3) ? 'alerta' : 'neutra'}">${venc < hoje() ? 'venceu ' : 'vence '}${dataCurta(venc)}</span>` : '';
  return `<button class="item" data-acao="editar-despesa" data-id="${r.id}">
    <div class="item-icone despesa">${cat.icone}</div>
    <div class="item-meio"><div class="item-titulo">${esc(r.descricao || cat.nome)}${clipe}</div><div class="item-sub">${esc(cat.nome)} · ${dataCurta(r.data)}</div></div>
    <div class="item-fim"><span class="item-valor">− ${brl(r.valor)}</span>${st}</div></button>`;
}
function navMes(chave, titulo) {
  const ym = UI[chave];
  return `<div class="mes">
    <button class="icone-btn" data-acao="mes" data-chave="${chave}" data-passo="-1" aria-label="Mês anterior">${SVG_ESQ}</button>
    <h1>${nomeMes(ym).replace(' de ', ' <small>de ')}${titulo ? ' · ' + titulo : ''}</small></h1>
    <button class="icone-btn" data-acao="mes" data-chave="${chave}" data-passo="1" aria-label="Próximo mês" ${ym >= mesDe(hoje()) ? 'disabled style="opacity:.3"' : ''}>${SVG_DIR}</button>
  </div>`;
}
ACOES.mes = d => { UI[d.chave] = somaMesYM(UI[d.chave], +d.passo); render(); };

function fixosPendentes(ym) {
  const doMes = ativos(E.despesas).filter(d => mesDe(d.data) === ym);
  const feitos = new Set(doMes.filter(d => d.fixoId).map(d => d.fixoId));
  /* se ela já lançou por voz ("paguei o aluguel"), não pede de novo */
  const mesmo = (f, d) => d.categoria === f.categoria && semAcento(d.descricao).includes(semAcento(f.descricao).split(' ')[0]);
  return ativos(E.fixos).filter(f => !feitos.has(f.id) && !doMes.some(d => !d.fixoId && mesmo(f, d)));
}
const abasFinancas = atual => `<div class="segmento abas-topo" role="tablist"><a href="#resumo" role="tab" aria-pressed="${atual === 'resumo'}">Resumo</a><a href="#lancamentos" role="tab" aria-pressed="${atual === 'lancamentos'}">Lançamentos</a></div>`;
function telaLancamentos() {
  const ym = UI.mesLanc;
  const c = contasDoMes(ym, E.atendimentos, E.despesas);
  const filtros = [['tudo', 'Tudo'], ['receitas', 'Receitas'], ['despesas', 'Despesas'], ['a_pagar', 'A pagar'], ['a_receber', 'A receber'], ['fixas', 'Custos fixos']];
  const f = UI.filtroLanc;
  /* "a pagar" e "a receber" mostram tudo que está em aberto, de qualquer mês */
  const emAberto = f === 'a_pagar' || f === 'a_receber';
  let itens = [
    ...ativos(E.atendimentos).map(r => ({ tipo: 'atendimento', r, data: r.data })),
    ...ativos(E.despesas).map(r => ({ tipo: 'despesa', r, data: r.data }))
  ];
  if (!emAberto) itens = itens.filter(i => mesDe(i.data) === ym);
  itens = itens.filter(i => f === 'tudo' || (f === 'receitas' && i.tipo === 'atendimento') || (f === 'despesas' && i.tipo === 'despesa')
    || (f === 'a_pagar' && i.r.status === 'a_pagar') || (f === 'a_receber' && i.r.status === 'a_receber')
    || (f === 'fixas' && i.tipo === 'despesa' && CATEGORIA[i.r.categoria]?.grupo === 'fixa'));
  itens.sort((a, b) => b.data.localeCompare(a.data) || (b.r.criadoEm || '').localeCompare(a.r.criadoEm || ''));
  const grupos = [];
  for (const i of itens) { const g = grupos.at(-1); if (g && g.data === i.data) g.itens.push(i); else grupos.push({ data: i.data, itens: [i] }); }
  const pendFixos = fixosPendentes(ym);
  return `
    ${abasFinancas('lancamentos')}
    ${emAberto ? `<h1 class="titulo">${f === 'a_pagar' ? 'Contas a pagar' : 'A receber'}</h1>` : navMes('mesLanc')}
    ${emAberto ? '' : `<div class="placar tres">
      <div><div class="rotulo"><i class="ponto receita"></i>Entrou</div><div class="valor" style="font-size:16px">${brlCurto(c.receita)}</div></div>
      <div><div class="rotulo"><i class="ponto despesa"></i>Saiu</div><div class="valor" style="font-size:16px">${brlCurto(c.despesa + c.taxas)}</div></div>
      <div><div class="rotulo">Sobrou</div><div class="valor ${c.lucro >= 0 ? 'positivo' : 'negativo'}" style="font-size:16px">${brlCurto(c.lucro).replace('-', '−')}</div></div></div>`}
    <div class="chips" role="group" aria-label="Filtro">${filtros.map(([id, t]) => `<button class="chip" aria-pressed="${f === id}" data-acao="filtrar" data-filtro="${id}">${t}</button>`).join('')}</div>
    ${!emAberto && pendFixos.length && ym <= mesDe(hoje()) ? `<div class="faixa suave"><p><strong>Custos fixos de ${nomeMes(ym).split(' ')[0]}</strong>${pendFixos.length} ainda não ${pendFixos.length === 1 ? 'foi lançado' : 'foram lançados'} (${pendFixos.slice(0, 3).map(x => esc(x.descricao)).join(', ')}${pendFixos.length > 3 ? '…' : ''}).</p><button class="btn pequeno primario" data-acao="lancar-fixos" data-mes="${ym}">Lançar</button></div>` : ''}
    ${grupos.length ? grupos.map(g => `<div class="dia">${dataDe(g.data).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' })}</div>
      <div class="cartao"><ul class="lista">${g.itens.map(i => `<li>${htmlLancamento(i)}</li>`).join('')}</ul></div>`).join('')
      : `<div class="cartao vazio"><strong>Nada por aqui</strong>Toque no + para lançar.</div>`}
    ${!emAberto && itens.length ? `<p class="nota centro mt"><button class="btn pequeno secundario" data-acao="csv" data-mes="${ym}">Baixar planilha do mês</button></p>` : ''}
  `;
}
ACOES.filtrar = d => { UI.filtroLanc = d.filtro; render(); };

/* Planilha (CSV) do mês, para o contador */
ACOES.csv = d => {
  const ym = d.mes;
  const linhas = [['Data', 'Tipo', 'Descrição', 'Categoria / procedimento', 'Valor', 'Taxa (cartão/boleto)', 'Situação', 'Pagamento', 'Vencimento']];
  const num = v => (Number(v) || 0).toFixed(2).replace('.', ',');
  for (const a of ativos(E.atendimentos).filter(x => mesDe(x.data) === ym)) {
    linhas.push([dataLonga(a.data), 'Receita', paciente(a.pacienteId).nome, proc(a.procedimento).nome, num(a.valor), num(taxaDe(a)),
      a.status === 'a_receber' ? 'A receber' : 'Recebido', nomePagamento(a.pagamento) + (a.parcelas > 1 ? ` ${a.parcelas}x` : '') + (a.entrada ? ` (entrada ${num(a.entrada)})` : ''), '']);
  }
  for (const x of ativos(E.despesas).filter(x => mesDe(x.data) === ym)) {
    linhas.push([dataLonga(x.data), 'Despesa', x.descricao || '', CATEGORIA[x.categoria]?.nome || '', num(x.valor), '', x.status === 'a_pagar' ? 'A pagar' : 'Pago', '', dataLonga(x.vencimento)]);
  }
  const csv = '﻿' + linhas.map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
  baixar(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `clinica-${ym}.csv`);
};

/* =====================================================================
   PACIENTES
   ===================================================================== */
function telaPacientes() {
  const pend = retornosPendentes();
  const proxRetorno = new Map();
  for (const a of pend) if (!proxRetorno.has(a.pacienteId)) proxRetorno.set(a.pacienteId, a);
  const ultimo = new Map();
  for (const a of ativos(E.atendimentos)) { const u = ultimo.get(a.pacienteId); if (!u || a.data > u.data) ultimo.set(a.pacienteId, a); }
  const busca = semAcento(UI.buscaPac);
  let lista = ativos(E.pacientes).filter(p => !busca || semAcento(p.nome).includes(busca) || (p.telefone || '').includes(busca.replace(/\D/g, '') || '§'));
  if (UI.filtroPac === 'retorno') lista = lista.filter(p => proxRetorno.has(p.id)).sort((a, b) => proxRetorno.get(a.id).retorno.localeCompare(proxRetorno.get(b.id).retorno));
  else lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  return `
    <h1 class="titulo">Pacientes</h1>
    <div class="busca">${SVG_BUSCA}<input type="search" id="busca-pac" placeholder="Buscar por nome ou telefone" value="${esc(UI.buscaPac)}" autocomplete="off"></div>
    <div class="chips"><button class="chip" aria-pressed="${UI.filtroPac === 'todos'}" data-acao="filtro-pac" data-filtro="todos">Todos (${ativos(E.pacientes).length})</button>
      <button class="chip" aria-pressed="${UI.filtroPac === 'retorno'}" data-acao="filtro-pac" data-filtro="retorno">Com retorno marcado (${proxRetorno.size})</button>
      <button class="chip" data-acao="novo-paciente">＋ Novo paciente</button></div>
    ${UI.filtroPac === 'retorno' && pend.length ? `<div class="cartao">${pend.map(htmlRetorno).join('')}</div>` : lista.length ? `<div class="cartao"><ul class="lista">${lista.map(p => {
      const r = proxRetorno.get(p.id), u = ultimo.get(p.id);
      const tag = r ? (r.retorno <= hoje() ? '<span class="pilula alerta">falar hoje</span>' : `<span class="pilula neutra">retorno ${dataCurta(r.retorno)}</span>`) : '';
      return `<li><button class="item" data-acao="paciente" data-id="${p.id}">
        <div class="item-icone">${esc(p.nome.trim().charAt(0).toUpperCase() || '?')}</div>
        <div class="item-meio"><div class="item-titulo">${esc(p.nome)}</div><div class="item-sub">${u ? `${esc(proc(u.procedimento).nome)} · ${dataLonga(u.data)}` : esc(telefoneBonito(p.telefone)) || 'Sem atendimento ainda'}</div></div>
        <div class="item-fim">${tag}</div></button></li>`;
    }).join('')}</ul></div>` : `<div class="cartao vazio"><strong>${busca ? 'Ninguém com esse nome' : 'Nenhum paciente ainda'}</strong>Ao lançar um atendimento, o paciente é cadastrado junto.</div>`}
  `;
}
ACOES['filtro-pac'] = d => { UI.filtroPac = d.filtro; render(); };
ACOES['novo-paciente'] = () => formPaciente({});

ACOES.paciente = d => {
  const p = E.pacientes.find(x => x.id === d.id);
  if (!p) return;
  const hist = ativos(E.atendimentos).filter(a => a.pacienteId === p.id).sort((a, b) => b.data.localeCompare(a.data));
  const total = hist.reduce((s, a) => s + (a.valor || 0), 0);
  const tel = telefoneWhats(p.telefone);
  const r = retornosPendentes().find(a => a.pacienteId === p.id);
  abrirFolha(`${topoFolha(esc(p.nome), p.telefone ? esc(telefoneBonito(p.telefone)) : 'Sem telefone')}
    <div class="linha-flex" style="margin-bottom:14px">
      ${tel ? `<a class="btn-whats" href="https://wa.me/${tel}" target="_blank" rel="noopener">${SVG_WHATS}WhatsApp</a><a class="btn pequeno secundario" href="tel:+${tel}">Ligar</a>` : ''}
      <button class="btn pequeno secundario" data-acao="orcamento" data-paciente="${p.id}">🧮 Orçamento</button>
      <button class="btn pequeno secundario" data-acao="editar-paciente" data-id="${p.id}">Editar dados</button>
    </div>
    ${r ? `<div class="cartao" style="margin-bottom:12px">${htmlRetorno(r)}</div>` : ''}
    <div class="placar" style="margin-bottom:12px"><div><div class="rotulo">Atendimentos</div><div class="valor">${hist.length}</div></div><div><div class="rotulo">Total</div><div class="valor">${brlCurto(total)}</div></div></div>
    ${p.obs ? `<p class="nota" style="margin-bottom:12px">📝 ${esc(p.obs)}</p>` : ''}
    ${p.aceitaWhats === false ? '<p class="nota" style="margin-bottom:12px">⚠️ Não autorizou lembretes por WhatsApp.</p>' : ''}
    <div class="cartao"><ul class="lista">${hist.map(a => `<li>${htmlLancamento({ tipo: 'atendimento', r: a })}</li>`).join('') || '<li class="vazio">Nenhum atendimento.</li>'}</ul></div>
    <div class="botoes"><button class="btn primario" data-acao="novo-atendimento-de" data-id="${p.id}">＋ Novo atendimento</button></div>`);
};
ACOES['editar-paciente'] = d => formPaciente(E.pacientes.find(x => x.id === d.id));
ACOES['novo-atendimento-de'] = d => formAtendimento({ pacienteId: d.id });

function formPaciente(p) {
  abrirFolha(`${topoFolha(p.id ? 'Editar paciente' : 'Novo paciente')}
    <label class="campo"><span>Nome</span><input id="p-nome" value="${esc(p.nome)}" autocomplete="off" autocapitalize="words" required></label>
    <label class="campo"><span>WhatsApp (com DDD)</span><input id="p-tel" type="tel" inputmode="tel" value="${esc(telefoneBonito(p.telefone))}" placeholder="(27) 99999-9999"></label>
    <label class="interruptor"><span>Autorizou lembretes por WhatsApp</span><input type="checkbox" id="p-aceita" ${p.aceitaWhats === false ? '' : 'checked'}></label>
    <label class="campo"><span>Observação (opcional)</span><textarea id="p-obs" placeholder="Ex.: alérgica a lidocaína; prefere horário da manhã">${esc(p.obs)}</textarea>
      <span class="ajuda">Guarde só o necessário. Prontuário e fotos clínicas ficam fora deste app.</span></label>
    <div class="botoes"><button class="btn primario" id="p-salvar">Salvar</button></div>
    ${p.id ? `<div class="botoes"><button class="btn perigo" id="p-apagar">Apagar dados do paciente</button></div>
      <p class="nota mt">Apagar remove nome, telefone e observação (pedido do paciente, LGPD). Os valores dos atendimentos continuam nas contas.</p>` : ''}`, f => {
    $('#p-salvar', f).onclick = async () => {
      const nome = $('#p-nome', f).value.trim();
      if (!nome) { $('#p-nome', f).focus(); return; }
      const r = await salvarEm('pacientes', { ...p, nome, telefone: $('#p-tel', f).value.replace(/\D/g, ''), aceitaWhats: $('#p-aceita', f).checked, obs: $('#p-obs', f).value.trim() });
      fecharFolha(); render(); aviso('Paciente salvo.');
      if (!p.id) setTimeout(() => ACOES.paciente({ id: r.id }), 50);
    };
    if (p.id) $('#p-apagar', f).onclick = async () => {
      fecharFolha();
      if (!await confirmar(`Apagar os dados de ${p.nome}?`, { sim: 'Apagar', perigo: true })) return;
      await salvarEm('pacientes', { ...p, nome: 'Paciente removido', telefone: '', obs: '', excluido: true });
      for (const a of ativos(E.atendimentos).filter(a => a.pacienteId === p.id && a.retorno && !a.retornoFeito)) await salvarEm('atendimentos', { ...a, retornoFeito: true });
      render(); aviso('Dados do paciente apagados.');
    };
  });
}

/* =====================================================================
   ANEXOS (foto da nota, boleto, comprovante)
   ===================================================================== */
const urls = new Map();
function urlAnexo(a) {
  if (!a.arquivo) return '';
  if (!urls.has(a.id)) urls.set(a.id, URL.createObjectURL(a.arquivo));
  return urls.get(a.id);
}
function widgetAnexos(raiz, existentes, novos) {
  const caixa = $('.anexos', raiz);
  const desenhar = () => {
    caixa.innerHTML = [
      ...existentes.filter(a => !a.remover).map(a => {
        const img = a.tipoArquivo?.startsWith('image/');
        return `<div class="anexo" data-ver="${a.id}">${img ? `<img src="${urlAnexo(a)}" alt="">` : '📄 PDF'}<button type="button" class="tirar" data-tirar="${a.id}" aria-label="Remover">×</button></div>`;
      }),
      ...novos.map((n, i) => `<div class="anexo">${n.type.startsWith('image/') ? `<img src="${n._url ||= URL.createObjectURL(n)}" alt="">` : '📄 PDF'}<button type="button" class="tirar" data-tirar-novo="${i}" aria-label="Remover">×</button></div>`),
      `<label class="anexo anexo-add">${SVG_CLIPE}<span>Anexar</span><input type="file" accept="image/*,application/pdf" multiple hidden></label>`
    ].join('');
    $('input', caixa).onchange = async e => {
      for (const arq of e.target.files) novos.push(await db.comprimirImagem(arq));
      desenhar();
    };
    $$('[data-tirar]', caixa).forEach(b => b.onclick = ev => { ev.stopPropagation(); existentes.find(a => a.id === b.dataset.tirar).remover = true; desenhar(); });
    $$('[data-tirar-novo]', caixa).forEach(b => b.onclick = ev => { ev.stopPropagation(); novos.splice(+b.dataset.tirarNovo, 1); desenhar(); });
    $$('[data-ver]', caixa).forEach(b => b.onclick = () => { const a = existentes.find(x => x.id === b.dataset.ver); window.open(urlAnexo(a), '_blank'); });
  };
  desenhar();
}
async function gravarAnexos(donoId, existentes, novos) {
  for (const a of existentes) if (a.remover) await excluirDe('anexos', a.id);
  for (const arq of novos) await salvarEm('anexos', { donoId, nome: arq.name || 'anexo', tipoArquivo: arq.type || 'image/jpeg', arquivo: arq });
}

/* =====================================================================
   FORMULÁRIO · ATENDIMENTO (receita + retorno)
   ===================================================================== */
function opcoesProcedimentos(sel) {
  return Object.entries(AREAS).map(([area, nome]) => `<optgroup label="${nome}">${procs().filter(p => p.area === area)
    .map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</optgroup>`).join('');
}
const valorCampo = v => (v || v === 0) && v !== '' ? Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';

function formAtendimento(dados = {}, fila = null) {
  const editando = !!dados.id;
  const a = { data: hoje(), status: 'recebido', pagamento: 'pix', ...dados };
  let p = a.pacienteId ? E.pacientes.find(x => x.id === a.pacienteId) : null;
  if (!p && a.paciente) p = ativos(E.pacientes).find(x => semAcento(x.nome) === semAcento(a.paciente)) || null;
  const nomeInicial = p?.nome || a.paciente || '';
  const telInicial = p?.telefone || a.telefone || '';
  if (!a.procedimento) a.procedimento = procs()[0]?.id;
  let retornoManual = editando || !!a.retorno;
  if (!a.retorno && !editando) a.retorno = somaDias(a.data, proc(a.procedimento).retornoDias);
  if (a.pagamento === 'parcelado') a.pagamento = 'credito';
  if ((a.valor === null || a.valor === undefined) && proc(a.procedimento).valor) a.valor = proc(a.procedimento).valor;
  if (a.entrada === undefined && a.entradaPct && a.valor) a.entrada = Math.round(a.valor * a.entradaPct) / 100;
  /* material: o que foi salvo, ou a ficha do procedimento */
  const fichaDe = id => (proc(id).ficha || []).filter(f => insumo(f.insumo) && !insumo(f.insumo).excluido).map(f => ({ id: f.insumo, qtd: f.qtd }));
  let mat = editando || a.insumos ? (a.insumos || []).map(u => ({ ...u })) : fichaDe(a.procedimento);
  let matMexido = editando || !!a.insumos;
  const existentes = editando ? anexosDe(a.id).map(x => ({ ...x })) : [];
  const novos = [...(a.anexosNovos || [])];
  const passo = fila && fila.itens.length > 1 ? `${fila.i + 1} de ${fila.itens.length}` : '';
  const prazos = [[15, '15 dias'], [30, '1 mês'], [90, '3 meses'], [120, '4 meses'], [180, '6 meses'], [365, '1 ano']];

  abrirFolha(`${topoFolha(editando ? 'Editar atendimento' : 'Atendimento', passo || (a.origem ? `"${esc(a.origem)}"` : ''))}
    <label class="campo"><span>Paciente</span><input id="a-nome" list="lista-pac" value="${esc(nomeInicial)}" autocomplete="off" autocapitalize="words" placeholder="Nome do paciente"></label>
    <datalist id="lista-pac">${ativos(E.pacientes).map(x => `<option value="${esc(x.nome)}">`).join('')}</datalist>
    <label class="campo"><span>WhatsApp <small id="a-pac-info" style="font-weight:400"></small></span><input id="a-tel" type="tel" inputmode="tel" value="${esc(telefoneBonito(telInicial))}" placeholder="(27) 99999-9999">
      ${navigator.contacts?.select ? '<button type="button" class="btn pequeno secundario mt" id="a-contato">📇 Pegar dos contatos</button>' : '<span class="ajuda">Dica: copie o número no WhatsApp ou nos Contatos e cole aqui.</span>'}</label>
    <div class="dupla">
      <label class="campo"><span>Procedimento</span><select id="a-proc">${opcoesProcedimentos(a.procedimento)}</select></label>
      <label class="campo"><span>Data</span><input id="a-data" type="date" value="${a.data}"></label>
    </div>
    <label class="campo campo-valor"><span>Valor cobrado (R$)</span><input id="a-valor" inputmode="decimal" value="${valorCampo(a.valor)}" placeholder="0,00"></label>
    <div class="campo"><span>Forma de pagamento</span><div class="opcoes" id="a-pag">${PAGAMENTOS.map(x => `<button type="button" class="chip" data-pag="${x.id}" aria-pressed="${a.pagamento === x.id}">${x.nome}</button>`).join('')}</div>
      <div class="dupla mt" id="a-parc-caixa">
        <label class="campo" id="a-parc-campo"><span id="a-parc-rotulo">Parcelas</span><select id="a-parc"></select></label>
        <label class="campo" id="a-ent-campo"><span>Entrada no Pix (R$)</span><input id="a-ent" inputmode="decimal" value="${a.entrada ? valorCampo(a.entrada) : ''}" placeholder="0,00"></label>
      </div>
      <div class="opcoes" id="a-ent-chips"><button type="button" class="chip" data-ent="30">Entrada de 30%</button><button type="button" class="chip" data-ent="0">Sem entrada</button></div>
      <div class="conta-mini" id="a-taxa-info"></div></div>
    <div class="campo"><span>Material usado <small style="font-weight:400">· sai do estoque</small></span>
      <div class="cartao" id="a-mat"></div>
      <select id="a-mat-add" class="mt"><option value="">＋ Outro insumo</option>${insumos().map(i => `<option value="${i.id}">${esc(i.nome)} (${esc(i.unidade)})</option>`).join('')}</select></div>
    <div class="campo"><span>Já recebeu?</span><div class="segmento" id="a-status"><button type="button" data-st="recebido">Recebido</button><button type="button" data-st="a_receber">A receber</button></div></div>
    <div class="campo"><span>Quando voltar a falar com o paciente</span>
      <input id="a-retorno" type="date" value="${a.retorno || ''}">
      <div class="opcoes mt">${prazos.map(([n, t]) => `<button type="button" class="chip" data-prazo="${n}">${t}</button>`).join('')}<button type="button" class="chip" data-prazo="0">Sem retorno</button></div>
      <span class="ajuda" id="a-retorno-info"></span></div>
    <label class="campo"><span>Observação (opcional)</span><textarea id="a-obs" placeholder="Ex.: 50U de toxina; retoque em 15 dias">${esc(a.obs)}</textarea></label>
    <div class="campo"><span>Comprovante ou recibo</span><div class="anexos"></div></div>
    <div class="botoes">${fila && fila.itens.length > 1 ? '<button class="btn secundario" id="a-pular">Pular</button>' : ''}<button class="btn primario" id="a-salvar">${fila && fila.i < fila.itens.length - 1 ? 'Salvar e próximo' : 'Salvar'}</button></div>
    ${editando ? '<div class="botoes"><button class="btn perigo" id="a-excluir">Excluir atendimento</button></div>' : ''}`, f => {
    const el = id => $('#' + id, f);
    const infoPac = () => {
      const achado = ativos(E.pacientes).find(x => semAcento(x.nome) === semAcento(el('a-nome').value.trim()));
      el('a-pac-info').textContent = achado ? '· paciente já cadastrado' : el('a-nome').value.trim() ? '· paciente novo' : '';
      if (achado && !el('a-tel').value) el('a-tel').value = telefoneBonito(achado.telefone);
    };
    const infoRetorno = () => {
      const pr = proc(el('a-proc').value);
      const v = el('a-retorno').value;
      el('a-retorno-info').textContent = v
        ? `Retorno ${quando(v)} (${dataLonga(v)}). Sugestão para ${pr.nome}: ${textoPrazo(pr.retornoDias)}.`
        : 'Sem retorno marcado.';
    };
    const pagAtual = () => f.querySelector('[data-pag][aria-pressed="true"]')?.dataset.pag || null;
    let entradaManual = editando || a.entrada !== undefined;
    let entPct = a.entradaPct ?? null;
    /* taxa embutida: o preço de costume é o do Pix; no cartão ou boleto o valor sobe para ela receber o mesmo */
    let digitado = editando || !!a.origem;
    let basePix = a.precoPix || proc(a.procedimento).valor || numeroDe(a.valor);
    let repasse = !digitado && (!!a.precoPix || !!proc(a.procedimento).valor);
    const temTaxa = pg => pg === 'credito' || pg === 'boleto' || pg === 'debito';
    let parcAtual = a.parcelas || 1;
    const montarParcelas = () => {
      const pg = pagAtual();
      const tem = pg === 'credito' || pg === 'boleto';
      el('a-parc-caixa').style.display = tem ? '' : 'none';
      el('a-ent-chips').style.display = tem ? '' : 'none';
      if (!tem) return;
      const max = pg === 'credito' ? (E.aj.tarifas.credito || []).length || 10 : 12;
      parcAtual = Math.min(parcAtual, max);
      el('a-parc-rotulo').textContent = pg === 'credito' ? 'Parcelas no cartão' : 'Quantos boletos';
      el('a-parc').innerHTML = Array.from({ length: max }, (_, k) => k + 1).map(n => `<option value="${n}" ${n === parcAtual ? 'selected' : ''}>${pg === 'credito'
        ? `${n}x · taxa ${String(taxaCredito(E.aj.tarifas, n)).replace('.', ',')}%` : `${n} boleto${n > 1 ? 's' : ''}`}</option>`).join('');
    };
    const desenharMat = () => {
      el('a-mat').innerHTML = mat.length ? mat.map((u, k) => {
        const i = insumo(u.id); if (!i) return '';
        return `<div class="item mat-linha"><div class="item-meio"><div class="item-titulo">${esc(i.nome)}</div><div class="item-sub">tem ${esc(textoSaldo(i))}</div></div>
          <input data-mat="${k}" inputmode="decimal" value="${fmtQtd(u.qtd)}" aria-label="Quantidade de ${esc(i.nome)}"><span class="mat-un">${esc(i.unidade)}</span>
          <button type="button" class="icone-btn" data-mat-tirar="${k}" aria-label="Tirar">${SVG_X}</button></div>`;
      }).join('') : '<p class="nota pad">Nenhum material. Use a lista abaixo para incluir.</p>';
      $$('[data-mat]', f).forEach(inp => inp.oninput = () => { mat[+inp.dataset.mat].qtd = numeroDe(inp.value); matMexido = true; infoTaxa(); });
      $$('[data-mat-tirar]', f).forEach(b => b.onclick = () => { mat.splice(+b.dataset.matTirar, 1); matMexido = true; desenharMat(); infoTaxa(); });
    };
    const infoTaxa = () => {
      const pg = pagAtual();
      const comEnt = pg === 'credito' || pg === 'boleto';
      const pctPadrao = pg === 'boleto' ? (E.aj.tarifas.entradaBoleto ?? 30) : 0;
      const pctUsado = !comEnt ? 0 : entPct ?? (entradaManual ? (numeroDe(el('a-ent').value) / (numeroDe(el('a-valor').value) || 1)) * 100 : pctPadrao);
      const alvo = basePix > 0 && temTaxa(pg) ? precoRepassado(basePix, { pagamento: pg, parcelas: parcAtual, entradaPct: pctUsado }, E.aj.tarifas) : basePix;
      if (repasse && basePix > 0) el('a-valor').value = valorCampo(alvo);
      const valor = numeroDe(el('a-valor').value);
      if (comEnt && (!entradaManual || entPct !== null)) {
        const pct = entPct ?? pctPadrao;
        el('a-ent').value = pct && valor ? valorCampo(Math.round(valor * pct) / 100) : '';
      }
      const entrada = pg === 'credito' || pg === 'boleto' ? numeroDe(el('a-ent').value) : 0;
      const t = calcularTaxa({ valor, pagamento: pg, parcelas: parcAtual, entrada }, E.aj.tarifas);
      const material = mat.reduce((s, u) => s + (Number(u.qtd) || 0) * custoInsumo(u.id), 0);
      if (!(valor > 0)) { el('a-taxa-info').innerHTML = ''; return; }
      const parcela = comEnt && parcAtual > 1 ? ` (${parcAtual} × ${brl((alvo - (alvo * pctUsado / 100)) / parcAtual)})` : '';
      const dica = !(basePix > 0 && temTaxa(pg)) ? ''
        : Math.abs(valor - alvo) < 0.01
          ? `<p class="repasse ok">✓ Taxa embutida${parcela ? ` · ${parcAtual}x de ${brl((valor - valor * pctUsado / 100) / parcAtual)}` : ''}: você recebe o mesmo que ${brl(basePix)} no Pix.${basePix !== valor ? ` <button type="button" class="link" data-repasse="0">Cobrar ${brl(basePix)} sem repassar</button>` : ''}</p>`
          : `<p class="repasse">Para receber o mesmo que ${brl(basePix)} no Pix, cobre <b>${brl(alvo)}</b>${parcela}. <button type="button" class="link" data-repasse="1">Cobrar ${brl(alvo)}</button></p>`;
      el('a-taxa-info').innerHTML = dica + `<table class="conta">
        ${t.entrada ? `<tr><td>Entrada no Pix</td><td>${brl(t.entrada)}</td></tr><tr><td>Resto ${pg === 'boleto' ? `em ${parcAtual} boleto${parcAtual > 1 ? 's' : ''}` : `no cartão ${parcAtual}x`}</td><td>${brl(t.resto)}${parcAtual > 1 ? ` <small>(${parcAtual} × ${brl(t.resto / parcAtual)})</small>` : ''}</td></tr>` : ''}
        <tr><td class="menos">− Taxa ${t.texto ? `<small>(${esc(t.texto)})</small>` : ''}</td><td class="menos">${brl(t.taxa)}</td></tr>
        ${material ? `<tr><td class="menos">− Material usado</td><td class="menos">${brl(material)}</td></tr>` : ''}
        <tr class="total"><td>Sobra deste atendimento</td><td class="${valor - t.taxa - material >= 0 ? 'positivo' : 'negativo'}">${brl(valor - t.taxa - material)}</td></tr></table>`;
      $$('[data-repasse]', f).forEach(b => b.onclick = () => {
        repasse = b.dataset.repasse === '1';
        if (!repasse) el('a-valor').value = valorCampo(basePix);
        infoTaxa();
      });
    };
    const marcarStatus = st => $$('[data-st]', f).forEach(b => b.setAttribute('aria-pressed', b.dataset.st === st));
    marcarStatus(a.status);
    $$('[data-st]', f).forEach(b => b.onclick = () => marcarStatus(b.dataset.st));
    $$('[data-pag]', f).forEach(b => b.onclick = () => {
      $$('[data-pag]', f).forEach(x => x.setAttribute('aria-pressed', x === b));
      if (b.dataset.pag === 'boleto' && !editando) marcarStatus('a_receber');
      if (!editando) { entradaManual = false; entPct = null; }
      montarParcelas(); infoTaxa();
    });
    el('a-parc').onchange = () => { parcAtual = parseInt(el('a-parc').value) || 1; infoTaxa(); };
    el('a-ent').oninput = () => { entradaManual = true; entPct = null; infoTaxa(); };
    $$('[data-ent]', f).forEach(b => b.onclick = () => {
      entradaManual = true;
      const v = numeroDe(el('a-valor').value);
      entPct = +b.dataset.ent;
      el('a-ent').value = +b.dataset.ent && v ? valorCampo(Math.round(v * +b.dataset.ent) / 100) : '';
      infoTaxa();
    });
    el('a-mat-add').onchange = () => {
      const id = el('a-mat-add').value; el('a-mat-add').value = '';
      if (!id) return;
      const ja = mat.find(u => u.id === id);
      if (!ja) mat.push({ id, qtd: 1 });
      matMexido = true; desenharMat(); infoTaxa();
    };
    el('a-proc').onchange = () => {
      const pr = proc(el('a-proc').value);
      if (!retornoManual) el('a-retorno').value = somaDias(el('a-data').value || hoje(), pr.retornoDias);
      if (!digitado) { basePix = pr.valor || 0; repasse = !!pr.valor; if (pr.valor) el('a-valor').value = valorCampo(pr.valor); }
      if (!matMexido) { mat = fichaDe(pr.id); desenharMat(); }
      infoRetorno(); infoTaxa();
    };
    el('a-data').onchange = () => { if (!retornoManual) el('a-retorno').value = somaDias(el('a-data').value || hoje(), proc(el('a-proc').value).retornoDias); infoRetorno(); };
    el('a-retorno').onchange = () => { retornoManual = true; infoRetorno(); };
    $$('[data-prazo]', f).forEach(b => b.onclick = () => {
      retornoManual = true;
      el('a-retorno').value = +b.dataset.prazo ? somaDias(el('a-data').value || hoje(), +b.dataset.prazo) : '';
      infoRetorno();
    });
    el('a-nome').oninput = infoPac;
    el('a-valor').oninput = () => { digitado = true; repasse = false; basePix = proc(el('a-proc').value).valor || numeroDe(el('a-valor').value); infoTaxa(); };
    /* Android: escolhe o contato da agenda do celular (o iPhone não permite isso em apps da web) */
    if (el('a-contato')) el('a-contato').onclick = async () => {
      try {
        const [c] = await navigator.contacts.select(['name', 'tel'], { multiple: false });
        if (!c) return;
        if (c.name?.[0] && !el('a-nome').value.trim()) el('a-nome').value = c.name[0];
        if (c.tel?.[0]) el('a-tel').value = telefoneBonito(c.tel[0].replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''));
        infoPac();
      } catch { aviso('Não deu para abrir os contatos. Digite ou cole o número.'); }
    };
    montarParcelas(); desenharMat(); infoPac(); infoRetorno(); infoTaxa();
    widgetAnexos(f, existentes, novos);
    if (!nomeInicial) setTimeout(() => el('a-nome').focus(), 300);

    const proximo = () => { fecharFolha(); if (fila && fila.i < fila.itens.length - 1) setTimeout(() => abrirItem(fila, fila.i + 1), 120); else render(); };
    if (el('a-pular')) el('a-pular').onclick = proximo;
    el('a-salvar').onclick = async () => {
      const nome = el('a-nome').value.trim();
      if (!nome) { el('a-nome').focus(); aviso('Coloque o nome do paciente.'); return; }
      const valor = numeroDe(el('a-valor').value);
      /* paciente: acha pelo nome ou cria */
      let pac = ativos(E.pacientes).find(x => semAcento(x.nome) === semAcento(nome));
      const tel = el('a-tel').value.replace(/\D/g, '');
      if (!pac) pac = await salvarEm('pacientes', { nome, telefone: tel, aceitaWhats: true });
      else if (tel && tel !== pac.telefone) pac = await salvarEm('pacientes', { ...pac, telefone: tel });
      const pagamento = pagAtual();
      const pr = proc(el('a-proc').value);
      const comParcela = pagamento === 'credito' || pagamento === 'boleto';
      const entrada = comParcela ? Math.min(valor, numeroDe(el('a-ent').value)) : 0;
      const t = calcularTaxa({ valor, pagamento, parcelas: parcAtual, entrada }, E.aj.tarifas);
      const reg = {
        ...(editando ? E.atendimentos.find(x => x.id === a.id) : {}),
        pacienteId: pac.id, procedimento: pr.id, area: pr.area, data: el('a-data').value || hoje(), valor,
        pagamento, parcelas: comParcela ? parcAtual : null, entrada, taxaValor: t.taxa, taxa: null,
        insumos: mat.filter(u => Number(u.qtd) > 0 && insumo(u.id)).map(u => ({ id: u.id, qtd: Number(u.qtd) })),
        ...(a.tempoMin ? { tempoMin: a.tempoMin } : {}),
        status: f.querySelector('[data-st][aria-pressed="true"]').dataset.st, retorno: el('a-retorno').value || null,
        obs: el('a-obs').value.trim()
      };
      if (editando && reg.retorno !== a.retorno) { reg.retornoFeito = false; reg.whatsEm = null; }
      const salvo = await salvarEm('atendimentos', reg);
      /* paciente voltou: os retornos antigos dele saem da lista */
      if (!editando) for (const velho of ativos(E.atendimentos).filter(x => x.pacienteId === pac.id && x.id !== salvo.id && x.retorno && !x.retornoFeito && x.data <= salvo.data)) {
        await salvarEm('atendimentos', { ...velho, retornoFeito: true, retornoFeitoEm: hoje() });
      }
      await gravarAnexos(salvo.id, existentes, novos);
      proximo();
      const baixos = salvo.insumos.map(u => insumo(u.id)).filter(i => i && saldo(i) <= (i.minimo || 0));
      if (baixos.length) aviso(`Salvo. Atenção: ${baixos.map(i => `${i.nome} com ${textoSaldo(i)}`).join('; ')}.`, { rotulo: 'Ver estoque', acao: () => { location.hash = 'estoque'; }, tempo: 9000 });
      else aviso(`${primeiroNome(nome)} · ${brl(valor)} salvo.`, salvo.retorno ? { rotulo: '📅 Pôr retorno na agenda', acao: () => porNaAgenda(salvo.id) } : {});
    };
    if (editando) el('a-excluir').onclick = async () => {
      fecharFolha();
      if (!await confirmar('Excluir este atendimento?', { sim: 'Excluir', perigo: true })) return;
      await excluirDe('atendimentos', a.id); render(); aviso('Atendimento excluído.');
    };
  });
}
ACOES['editar-atendimento'] = d => { const a = E.atendimentos.find(x => x.id === d.id); if (a) formAtendimento({ ...a }); };

/* =====================================================================
   FORMULÁRIO · DESPESA
   ===================================================================== */
function formDespesa(dados = {}, fila = null) {
  const editando = !!dados.id;
  const d = { data: hoje(), status: 'pago', categoria: 'outros', ...dados };
  const existentes = editando ? anexosDe(d.id).map(x => ({ ...x })) : [];
  const novos = [...(d.anexosNovos || [])];
  const passo = fila && fila.itens.length > 1 ? `${fila.i + 1} de ${fila.itens.length}` : '';
  const grupos = [['variavel', 'Do atendimento'], ['fixa', 'Fixas do mês'], ['outros', 'Outras'], ['investimento', 'Investimento (sai do lucro)'], ['retirada', 'Pró-labore (sai do lucro)']];
  /* compra de insumo: liga ao estoque */
  if (d.insumoId === undefined && !editando && CATEGORIA[d.categoria]?.grupo === 'variavel') d.insumoId = acharInsumo(`${d.descricao || ''} ${d.origem || ''}`)?.id || '';
  if (d.qtdCompra === undefined) d.qtdCompra = d.quantidade || (d.insumoId ? 1 : '');
  abrirFolha(`${topoFolha(editando ? 'Editar despesa' : 'Despesa', passo || (d.origem ? `"${esc(d.origem)}"` : ''))}
    ${d.aviso ? `<div class="faixa alerta"><p>${esc(d.aviso)}</p></div>` : ''}
    <label class="campo campo-valor"><span>Valor (R$)</span><input id="d-valor" inputmode="decimal" value="${valorCampo(d.valor)}" placeholder="0,00"></label>
    <label class="campo"><span>Descrição</span><input id="d-desc" value="${esc(d.descricao)}" placeholder="Ex.: Toxina 100U, Dental Cremer" autocapitalize="sentences"></label>
    <label class="campo"><span>Categoria</span><select id="d-cat">${grupos.map(([g, t]) => `<optgroup label="${t}">${CATEGORIAS.filter(c => c.grupo === g).map(c => `<option value="${c.id}" ${c.id === d.categoria ? 'selected' : ''}>${c.icone} ${esc(c.nome)}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <div class="campo" id="d-est-campo"><span>Entrou no estoque?</span>
      <div class="dupla"><select id="d-ins" aria-label="Insumo"><option value="">Não entra no estoque</option>${insumos().map(i => `<option value="${i.id}" ${i.id === d.insumoId ? 'selected' : ''}>${esc(i.nome)}</option>`).join('')}</select>
      <input id="d-qtd" inputmode="decimal" value="${d.qtdCompra ? fmtQtd(d.qtdCompra) : ''}" placeholder="Quantas?" aria-label="Quantidade comprada"></div>
      <span class="ajuda" id="d-est-info"></span></div>
    <div class="campo"><span>Já pagou?</span><div class="segmento" id="d-status"><button type="button" data-st="pago">Pago</button><button type="button" data-st="a_pagar">A pagar</button></div></div>
    <div class="dupla">
      <label class="campo"><span>Data da compra</span><input id="d-data" type="date" value="${d.data}"></label>
      <label class="campo" id="d-venc-campo"><span>Vencimento</span><input id="d-venc" type="date" value="${d.vencimento || ''}"></label>
    </div>
    <div class="campo"><span>Nota, cupom ou boleto</span><div class="anexos"></div></div>
    <label class="campo"><span>Observação (opcional)</span><textarea id="d-obs">${esc(d.obs)}</textarea></label>
    <div class="botoes">${fila && fila.itens.length > 1 ? '<button class="btn secundario" id="d-pular">Pular</button>' : ''}<button class="btn primario" id="d-salvar">${fila && fila.i < fila.itens.length - 1 ? 'Salvar e próximo' : 'Salvar'}</button></div>
    ${editando ? '<div class="botoes"><button class="btn perigo" id="d-excluir">Excluir despesa</button></div>' : ''}`, f => {
    const el = id => $('#' + id, f);
    const marcar = st => { $$('[data-st]', f).forEach(b => b.setAttribute('aria-pressed', b.dataset.st === st)); el('d-venc-campo').style.visibility = st === 'a_pagar' ? 'visible' : 'hidden'; };
    marcar(d.status);
    $$('[data-st]', f).forEach(b => b.onclick = () => marcar(b.dataset.st));
    const infoEst = () => {
      const i = insumo(el('d-ins').value);
      const grupoCat = CATEGORIA[el('d-cat').value]?.grupo;
      el('d-est-campo').style.display = i || grupoCat === 'variavel' ? '' : 'none';
      el('d-qtd').style.visibility = i ? 'visible' : 'hidden';
      if (!i) { el('d-est-info').textContent = 'Escolha o insumo para o estoque subir sozinho.'; return; }
      const q = numeroDe(el('d-qtd').value), v = numeroDe(el('d-valor').value);
      const un = q * (i.porEmbalagem || 1);
      el('d-est-info').textContent = q > 0
        ? `${fmtQtd(q)} ${i.embalagem}${q === 1 ? '' : 's'}${i.porEmbalagem > 1 ? ` = ${fmtQtd(un)} ${i.unidade}` : ''}${v > 0 ? ` · ${brl(v / un)} por ${i.unidade}` : ''}. O estoque sobe sozinho.`
        : `Quantas ${i.embalagem}s vieram?`;
    };
    el('d-ins').onchange = () => {
      const i = insumo(el('d-ins').value);
      if (i) { el('d-cat').value = i.categoria; if (!numeroDe(el('d-qtd').value)) el('d-qtd').value = '1'; if (!el('d-desc').value.trim()) el('d-desc').value = i.nome; }
      infoEst();
    };
    el('d-cat').onchange = infoEst; el('d-qtd').oninput = infoEst; el('d-valor').addEventListener('input', infoEst);
    infoEst();
    widgetAnexos(f, existentes, novos);
    if (d.valor == null && !editando) setTimeout(() => el('d-valor').focus(), 300);
    const proximo = () => { fecharFolha(); if (fila && fila.i < fila.itens.length - 1) setTimeout(() => abrirItem(fila, fila.i + 1), 120); else render(); };
    if (el('d-pular')) el('d-pular').onclick = proximo;
    el('d-salvar').onclick = async () => {
      const valor = numeroDe(el('d-valor').value);
      if (!(valor > 0)) { el('d-valor').focus(); aviso('Coloque o valor.'); return; }
      const cat = el('d-cat').value;
      const status = f.querySelector('[data-st][aria-pressed="true"]').dataset.st;
      const reg = {
        ...(editando ? E.despesas.find(x => x.id === d.id) : {}),
        ...(d.fixoId ? { fixoId: d.fixoId } : {}),
        valor, descricao: el('d-desc').value.trim() || CATEGORIA[cat].nome, categoria: cat, status,
        data: el('d-data').value || hoje(), vencimento: status === 'a_pagar' ? (el('d-venc').value || null) : (el('d-venc').value || null),
        pagoEm: status === 'pago' ? (d.pagoEm || hoje()) : null, obs: el('d-obs').value.trim()
      };
      const ins = insumo(el('d-ins').value);
      const qtd = numeroDe(el('d-qtd').value);
      if (ins && qtd > 0) Object.assign(reg, { insumoId: ins.id, qtdCompra: qtd, porEmbalagem: ins.porEmbalagem || 1 });
      else Object.assign(reg, { insumoId: null, qtdCompra: null });
      const salvo = await salvarEm('despesas', reg);
      await gravarAnexos(salvo.id, existentes, novos);
      proximo();
      aviso(reg.insumoId ? `${reg.descricao} salvo. Estoque: ${textoSaldo(insumo(reg.insumoId))}.` : `${reg.descricao} · ${brl(valor)} salvo.`);
    };
    if (editando) el('d-excluir').onclick = async () => {
      fecharFolha();
      if (!await confirmar('Excluir esta despesa?', { sim: 'Excluir', perigo: true })) return;
      await excluirDe('despesas', d.id); render(); aviso('Despesa excluída.');
    };
  });
}
ACOES['editar-despesa'] = d => { const x = E.despesas.find(y => y.id === d.id); if (x) formDespesa({ ...x }); };

/* fila de itens vindos da voz/foto: abre um formulário por vez */
function abrirItem(fila, i) {
  fila.i = i;
  const item = fila.itens[i];
  if (item.tipo === 'atendimento') formAtendimento({ ...item, id: undefined }, fila);
  else formDespesa({ ...item, id: undefined }, fila);
}

/* =====================================================================
   LANÇAR (+): falar, escrever, foto
   ===================================================================== */
const Reconhecimento = window.SpeechRecognition || window.webkitSpeechRecognition;
let ouvinte = null;

function folhaLancar() {
  abrirFolha(`${topoFolha('O que você quer lançar?')}
    <div class="falar campo">
      <textarea id="l-texto" placeholder="Fale ou escreva do seu jeito…" autocapitalize="sentences"></textarea>
      ${Reconhecimento ? `<button type="button" class="mic" id="l-mic" aria-label="Falar">${SVG_MIC}</button>` : ''}
    </div>
    <p class="exemplos">Exemplos: <i>"atendi a Maria, botox, 1.500 no pix"</i> · <i>"paguei 1.200 de aluguel e 450 de condomínio"</i> · <i>"boleto da Dental Cremer, 890, vence dia 28"</i>${Reconhecimento ? '' : '<br>Dica: toque no 🎤 do teclado para ditar.'}</p>
    <button class="btn primario cheio mt" id="l-entender">Entender e conferir</button>
    <div class="atalhos">
      <label class="atalho largo"><span class="emoji">📷</span><span><strong>Foto da nota ou boleto</strong><br><small>${E.aj.iaLigada ? 'A IA lê o valor, a data e o vencimento' : 'Fica anexada e você digita o valor'}</small></span>
        <input type="file" id="l-foto" accept="image/*,application/pdf" hidden></label>
      <button class="atalho" data-acao="novo-atendimento"><span class="emoji">✨🦷</span><strong>Atendimento</strong><small>Receita do paciente e retorno</small></button>
      <button class="atalho" data-acao="nova-despesa"><span class="emoji">🧾</span><strong>Despesa</strong><small>Material, botox, conta</small></button>
      <button class="atalho largo" data-acao="orcamento"><span class="emoji">🧮</span><span><strong>Orçamento</strong><br><small>Material, tempo e seu lucro para este paciente</small></span></button>
      <button class="atalho largo" data-acao="compra-estoque"><span class="emoji">📦</span><span><strong>Compra para o estoque</strong><br><small>Botox, preenchedor, agulha… o estoque sobe sozinho</small></span></button>
      <button class="atalho largo" data-acao="lancar-fixos" data-mes="${mesDe(hoje())}"><span class="emoji">🏠</span><span><strong>Custos fixos do mês</strong><br><small>Aluguel, condomínio, contas, contador…</small></span></button>
    </div>`, f => {
    const texto = $('#l-texto', f);
    const mic = $('#l-mic', f);
    if (mic) mic.onclick = () => alternarMic(mic, texto);
    $('#l-entender', f).onclick = () => entender(texto.value);
    $('#l-foto', f).onchange = e => { const arq = e.target.files[0]; if (arq) lerFoto(arq, texto.value); };
  });
}
ACOES['novo-atendimento'] = () => formAtendimento({});
ACOES['nova-despesa'] = () => formDespesa({});
ACOES['compra-estoque'] = d => { const i = insumo(d.id) || insumos()[0]; formDespesa({ categoria: i?.categoria || 'toxina', insumoId: i?.id || '', qtdCompra: 1, descricao: i?.nome || '' }); };

function alternarMic(botao, campo) {
  if (ouvinte) { ouvinte.stop(); return; }
  const r = new Reconhecimento();
  r.lang = 'pt-BR'; r.interimResults = true; r.continuous = true;
  const antes = campo.value ? campo.value.trim() + ' ' : '';
  let final = '';
  r.onresult = ev => {
    let parcial = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      if (ev.results[i].isFinal) final += ev.results[i][0].transcript + ' ';
      else parcial += ev.results[i][0].transcript;
    }
    campo.value = (antes + final + parcial).replace(/\s+/g, ' ').trimStart();
  };
  r.onerror = ev => {
    aviso(ev.error === 'not-allowed' || ev.error === 'service-not-allowed'
      ? 'O microfone não foi liberado. Use o 🎤 do teclado para ditar.'
      : ev.error === 'no-speech' ? 'Não ouvi nada. Tente de novo.' : 'O ditado do app falhou. Use o 🎤 do teclado.');
  };
  r.onend = () => { ouvinte = null; botao.classList.remove('ouvindo'); botao.setAttribute('aria-label', 'Falar'); };
  try { r.start(); ouvinte = r; botao.classList.add('ouvindo'); botao.setAttribute('aria-label', 'Parar'); }
  catch { aviso('O ditado do app não está disponível. Use o 🎤 do teclado.'); }
}

function carregando(msg) {
  abrirFolha(`${topoFolha(msg)}<div class="carregando"><div class="giro"></div><span>Só um instante…</span></div>`);
}
async function entender(frase) {
  if (ouvinte) ouvinte.stop();
  frase = frase.trim();
  if (!frase) { aviso('Fale ou escreva o que quer lançar.'); return; }
  let itens = [];
  let avisoIA = '';
  if (E.aj.iaLigada && E.aj.chaveIA && navigator.onLine) {
    carregando('Entendendo…');
    try { itens = await (await import('./ia.js')).entenderTexto(E.aj.chaveIA, frase, procs()); }
    catch (e) { avisoIA = e.message; }
  }
  if (!itens.length) itens = interpretar(frase, { procedimentos: procs() });
  if (folhaAberta) fecharFolha();
  if (avisoIA) aviso(avisoIA + ' Usei a leitura do próprio aparelho.');
  if (!itens.length) {
    setTimeout(() => { folhaLancar(); $('#l-texto').value = frase; aviso('Não achei um valor. Ex.: "paguei 300 de luva".'); }, 150);
    return;
  }
  setTimeout(() => abrirItem({ itens, i: 0 }, 0), 150);
}

async function lerFoto(arquivo, observacao) {
  const foto = await db.comprimirImagem(arquivo);
  if (!E.aj.iaLigada || !E.aj.chaveIA) {
    fecharFolha();
    setTimeout(() => formDespesa({ anexosNovos: [foto], aviso: 'Foto anexada. Digite o valor. (Para a IA ler sozinha, ligue em Ajustes.)' }), 150);
    return;
  }
  if (!navigator.onLine) {
    fecharFolha();
    setTimeout(() => formDespesa({ anexosNovos: [foto], aviso: 'Sem internet: a foto ficou anexada, digite o valor.' }), 150);
    return;
  }
  carregando('Lendo a nota…');
  let itens = [], erro = '';
  try {
    const ia = await import('./ia.js');
    itens = await ia.entenderImagem(E.aj.chaveIA, await db.blobParaBase64(foto), foto.type, procs(), observacao.trim());
  } catch (e) { erro = e.message; }
  fecharFolha();
  if (!itens.length) {
    setTimeout(() => formDespesa({ anexosNovos: [foto], aviso: erro || 'Não consegui ler valores na foto. Ela ficou anexada; digite o valor.' }), 150);
    return;
  }
  itens[0].anexosNovos = [foto];
  setTimeout(() => abrirItem({ itens, i: 0 }, 0), 150);
}

/* custos fixos do mês: marca, ajusta o valor e lança */
ACOES['lancar-fixos'] = d => {
  const ym = d.mes || mesDe(hoje());
  const pend = fixosPendentes(ym);
  if (!ativos(E.fixos).length) { location.hash = 'ajustes'; aviso('Cadastre seus custos fixos primeiro.'); return; }
  abrirFolha(`${topoFolha('Custos fixos', nomeMes(ym))}
    ${pend.length ? `<p class="nota" style="margin-bottom:10px">Confira os valores deste mês e toque em lançar. Entram como "a pagar", com o vencimento no dia de cada um.</p>
    <div class="cartao">${pend.map(x => `<div class="item">
      <input type="checkbox" data-fixo="${x.id}" ${x.valor > 0 ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--escuro)" aria-label="${esc(x.descricao)}">
      <div class="item-meio"><div class="item-titulo">${CATEGORIA[x.categoria]?.icone || ''} ${esc(x.descricao)}</div><div class="item-sub">vence dia ${x.dia}</div></div>
      <input data-valor="${x.id}" inputmode="decimal" value="${valorCampo(x.valor)}" placeholder="0,00" style="width:110px;height:42px;border:1px solid var(--linha-forte);border-radius:10px;padding:0 10px;text-align:right;font-weight:600">
    </div>`).join('')}</div>
    <div class="botoes"><button class="btn primario" id="f-lancar">Lançar selecionados</button></div>`
    : '<div class="cartao vazio"><strong>Tudo lançado ✓</strong>Os custos fixos deste mês já estão nos lançamentos.</div>'}
    <p class="nota centro mt"><a href="#ajustes" data-acao="fechar">Editar a lista de custos fixos</a></p>`, f => {
    $$('[data-valor]', f).forEach(i => i.oninput = () => { $(`[data-fixo="${i.dataset.valor}"]`, f).checked = numeroDe(i.value) > 0; });
    const b = $('#f-lancar', f);
    if (b) b.onclick = async () => {
      let n = 0;
      for (const x of pend) {
        if (!$(`[data-fixo="${x.id}"]`, f).checked) continue;
        const valor = numeroDe($(`[data-valor="${x.id}"]`, f).value);
        if (!(valor > 0)) continue;
        const [a, m] = ym.split('-').map(Number);
        const ultimo = new Date(a, m, 0).getDate();
        const dia = `${ym}-${String(Math.min(x.dia || 10, ultimo)).padStart(2, '0')}`;
        await salvarEm('despesas', { fixoId: x.id, descricao: x.descricao, categoria: x.categoria, valor, data: dia, vencimento: dia, status: 'a_pagar' });
        if (valor !== x.valor) await salvarEm('fixos', { ...x, valor }); // guarda o último valor para o mês que vem
        n++;
      }
      fecharFolha(); UI.mesLanc = ym; if (location.hash !== '#lancamentos') location.hash = 'lancamentos'; else render();
      aviso(n ? `${n} custo${n > 1 ? 's' : ''} fixo${n > 1 ? 's' : ''} lançado${n > 1 ? 's' : ''}.` : 'Nada lançado: coloque os valores.');
    };
  });
};

/* =====================================================================
   RESUMO
   ===================================================================== */
function telaResumo() {
  const ym = UI.mesResumo;
  const c = contasDoMes(ym, E.atendimentos, E.despesas);
  const ant = contasDoMes(somaMesYM(ym, -1), E.atendimentos, E.despesas);
  const variacao = (agora, antes) => antes > 0 ? `<span class="pilula ${agora >= antes ? 'bom' : 'neutra'}">${agora >= antes ? '▲' : '▼'} ${pct(Math.abs(agora / antes - 1))} vs. mês anterior</span>` : '';
  const meses = Array.from({ length: 6 }, (_, i) => somaMesYM(ym, i - 5)).map(m => ({ m, ...contasDoMes(m, E.atendimentos, E.despesas) }));
  const cats = Object.entries(c.porCategoria).sort((a, b) => b[1] - a[1]);
  const maxCat = cats[0]?.[1] || 1;
  const procsMes = Object.entries(c.porProc).sort((a, b) => b[1].valor - a[1].valor);
  const maxProc = procsMes[0]?.[1].valor || 1;
  const totalArea = (c.porArea.estetica || 0) + (c.porArea.odonto || 0);
  const ehMesAtual = ym === mesDe(hoje());
  let equilibrio = '';
  if (c.equilibrio !== null && c.fixas > 0) {
    const falta = c.equilibrio - c.qtd;
    equilibrio = falta > 0
      ? `<div class="valor">${falta} ${falta === 1 ? 'atendimento' : 'atendimentos'}</div><p>${ehMesAtual ? 'faltam' : 'faltaram'} para pagar os custos fixos (${c.equilibrio} no total, com o ticket do mês)</p>`
      : `<div class="valor positivo">Pago ✓</div><p>Os custos fixos já se pagaram com ${c.equilibrio} ${c.equilibrio === 1 ? 'atendimento' : 'atendimentos'}. O resto vira lucro.</p>`;
  } else if (c.fixas > 0) equilibrio = c.qtd
    ? `<div class="valor negativo">Não fecha</div><p>Os gastos com material e taxas passaram da receita do mês. Nenhum número de atendimentos paga os ${brlCurto(c.fixas)} de custos fixos assim.</p>`
    : `<div class="valor">—</div><p>Lance os atendimentos para ver quantos pagam os ${brlCurto(c.fixas)} de custos fixos.</p>`;
  const dv = dividirLucro(c.lucro, E.aj.divisao);
  const horasAtend = ativos(E.atendimentos).filter(a => mesDe(a.data) === ym).reduce((s, a) => s + (a.tempoMin || totalMin(temposDe(proc(a.procedimento)))), 0) / 60;
  const lucroHora = {};
  for (const p of procs()) { const x = precoDe(p); if (x.lucroHora) lucroHora[p.id] = x.lucroHora; }
  const cursos = sugerirCursos(E.atendimentos, { procedimentos: procs(), lucroHora, base: hoje() });
  const material = id => ativos(E.atendimentos).filter(a => mesDe(a.data) === ym && a.procedimento === id).reduce((s, a) => s + custoMaterialDe(a), 0);
  const pags = Object.entries(c.porPagamento).sort((a, b) => b[1].valor - a[1].valor);
  const caixa = c.lucro - c.retiradas - c.reinvestido - c.cursos;
  const linhaDv = (rot, d, usado, rotUsado) => `<tr><td>${rot}${d.falta > 0 ? ` <small class="negativo">faltam ${brl(d.falta)}</small>` : ''}<br><small>${rotUsado}: ${brl(usado)}</small></td><td>${brl(d.valor)}</td></tr>`;
  return `
    ${abasFinancas('resumo')}
    ${navMes('mesResumo')}
    ${placar(c)}
    <div class="cartao pad mt">
      <table class="conta">
        <tr><td><i class="ponto receita"></i> Receita dos atendimentos</td><td>${brl(c.receita)}</td></tr>
        <tr><td class="menos">− Taxas de cartão e boleto</td><td class="menos">${brl(c.taxas)}</td></tr>
        <tr><td class="menos"><i class="ponto despesa"></i> − Custos fixos</td><td class="menos">${brl(c.fixas)}</td></tr>
        <tr><td class="menos"><i class="ponto despesa"></i> − Custos variáveis e outros</td><td class="menos">${brl(c.variaveis)}</td></tr>
        <tr class="total"><td>Lucro líquido</td><td class="${c.lucro >= 0 ? 'positivo' : 'negativo'}">${brl(c.lucro)}</td></tr>
        <tr><td>Margem</td><td>${pct(c.margem)}</td></tr>
      </table>
      <p class="nota mt">${variacao(c.lucro, ant.lucro) || 'Margem = quanto sobra de cada R$ 100 que entram.'}</p>
    </div>

    <div class="secao"><h2>Divisão do lucro</h2><button class="link" data-acao="editar-divisao">Editar</button></div>
    <div class="cartao pad">
      <table class="conta">
        ${linhaDv('👛 Seu pró-labore', dv.proLabore, c.retiradas, 'já retirado')}
        ${linhaDv('🌱 Reinvestir na clínica', dv.reinvestimento, c.reinvestido, 'já usado')}
        ${linhaDv('🎓 Cursos', dv.cursos, c.cursos, 'já usado')}
        <tr><td>🛟 Reserva</td><td>${brl(dv.reserva)}</td></tr>
        <tr class="total"><td>Ainda no caixa da clínica</td><td class="${caixa >= 0 ? 'positivo' : 'negativo'}">${brl(caixa)}</td></tr>
      </table>
      <p class="nota mt">${c.lucro <= 0 ? 'Sem lucro neste mês: nada para dividir ainda.' : 'Para registrar, lance como despesa nas categorias "Pró-labore", "Reinvestimento" ou "Cursos". Elas não contam como custo.'}</p>
    </div>

    <div class="indicadores mt">
      <div class="indicador"><div class="rotulo">Lucro por hora</div><div class="valor">${horasAtend ? brl(c.lucro / horasAtend) : '—'}</div><p>${horasAtend ? `~${fmtQtd(Math.round(horasAtend * 10) / 10)} h de cadeira no mês (pelo tempo de cada procedimento)` : 'lance atendimentos para ver'}</p></div>
      <div class="indicador"><div class="rotulo">Hora clínica</div><div class="valor">${horaAtual().comProLabore ? brl(horaAtual().comProLabore) : '—'}</div><p>o que cada hora precisa pagar (aba Preços)</p></div>
      <div class="indicador"><div class="rotulo">Atendimentos</div><div class="valor">${c.qtd}</div><p>ticket médio ${brl(c.ticket)}</p></div>
      <div class="indicador"><div class="rotulo">Ponto de equilíbrio</div>${equilibrio || '<div class="valor">—</div><p>Lance os custos fixos para calcular.</p>'}</div>
      <div class="indicador"><div class="rotulo">A receber</div><div class="valor">${brlCurto(c.aReceber)}</div><p>atendimentos do mês ainda não pagos</p></div>
      <div class="indicador"><div class="rotulo">A pagar</div><div class="valor">${brlCurto(c.aPagar)}</div><p>contas do mês em aberto</p></div>
    </div>

    <div class="secao"><h2>Últimos 6 meses</h2></div>
    <div class="cartao pad">${grafico(meses)}</div>

    ${totalArea ? `<div class="secao"><h2>Receita por área</h2></div>
    <div class="cartao pad"><ul class="barras">${['estetica', 'odonto'].map(ar => `<li><div class="cab"><span>${ICONE_AREA[ar]} ${AREAS[ar]} · ${pct((c.porArea[ar] || 0) / totalArea)}</span><span>${brl(c.porArea[ar] || 0)}</span></div>
      <div class="trilho"><div class="enchimento" style="width:${(c.porArea[ar] || 0) / totalArea * 100}%;background:var(--receita)"></div></div></li>`).join('')}</ul></div>` : ''}

    ${pags.length ? `<div class="secao"><h2>Formas de pagamento</h2></div>
    <div class="cartao pad"><table class="conta">${pags.map(([id, v]) => `<tr><td>${esc(nomePagamento(id))} · ${v.qtd}×<br><small>taxa ${brl(v.taxas)}</small></td><td>${brl(v.valor)}</td></tr>`).join('')}</table></div>` : ''}

    ${procsMes.length ? `<div class="secao"><h2>Procedimentos</h2></div>
    <div class="cartao pad"><ul class="barras">${procsMes.map(([id, v]) => `<li><div class="cab"><span>${esc(proc(id).nome)} · ${v.qtd}×</span><span>${brl(v.valor)}<small class="nota"> · sobra ${brl(v.valor - v.taxas - material(id))}</small></span></div>
      <div class="trilho"><div class="enchimento" style="width:${v.valor / maxProc * 100}%;background:var(--receita)"></div></div></li>`).join('')}</ul></div>` : ''}

    ${cats.length ? `<div class="secao"><h2>Para onde foi o dinheiro</h2></div>
    <div class="cartao pad"><ul class="barras">${cats.map(([id, v]) => `<li><div class="cab"><span>${CATEGORIA[id]?.icone || ''} ${esc(CATEGORIA[id]?.nome || id)}</span><span>${brl(v)} · ${pct(v / c.despesa)}</span></div>
      <div class="trilho"><div class="enchimento" style="width:${v / maxCat * 100}%;background:var(--despesa)"></div></div></li>`).join('')}</ul>
      <p class="nota mt">Fixas: ${brl(c.fixas)} · Do atendimento e outras: ${brl(c.variaveis)}</p></div>` : ''}
    <div class="secao"><h2>Cursos que fazem sentido agora</h2></div>
    <div class="cartao"><ul class="lista">${cursos.map(x => `<li class="item"><div class="item-icone">🎓</div><div class="item-meio"><div class="item-titulo" style="white-space:normal">${esc(x.curso)}</div><div class="item-sub" style="white-space:normal">${esc(x.motivo)}</div></div></li>`).join('')}</ul></div>
    <p class="nota mt">${dv.cursos.meta > 0 ? `Com ${brl(dv.cursos.meta)} separados por mês, um curso de R$ 3.000 cabe em ${Math.ceil(3000 / dv.cursos.meta)} ${Math.ceil(3000 / dv.cursos.meta) === 1 ? 'mês' : 'meses'}.` : ''} Sugestões pelo seu histórico dos últimos 6 meses; escolha a instituição pela reputação e pelo CRO.</p>
    <p class="nota centro mt"><button class="btn pequeno secundario" data-acao="csv" data-mes="${ym}">Baixar planilha do mês</button></p>
  `;
}

/* gráfico de barras: receita × despesa por mês (um eixo só, com dica ao tocar) */
function grafico(meses) {
  const W = 340, H = 180, topo = 10, base = 150, esq = 44;
  const max = Math.max(1, ...meses.map(m => Math.max(m.receita, m.despesa + m.taxas)));
  const passo = niceStep(max / 3);
  const teto = Math.ceil(max / passo) * passo;
  const y = v => base - (v / teto) * (base - topo);
  const larg = (W - esq) / meses.length;
  const barra = Math.min(16, larg / 2 - 5);
  const linhas = [];
  for (let v = 0; v <= teto + 0.01; v += passo) linhas.push(`<line class="grade" x1="${esq}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text class="eixo" x="${esq - 6}" y="${y(v) + 4}" text-anchor="end">${v >= 1000 ? (v / 1000).toLocaleString('pt-BR') + 'k' : v}</text>`);
  const rr = (x, top, w) => { const h = Math.max(0, base - top); if (h < 1) return ''; const r = Math.min(4, h, w / 2); return `M${x},${base}V${top + r}Q${x},${top} ${x + r},${top}H${x + w - r}Q${x + w},${top} ${x + w},${top + r}V${base}Z`; };
  const barras = meses.map((m, i) => {
    const cx = esq + larg * i + larg / 2;
    const desp = m.despesa + m.taxas;
    return `<g class="mes-grupo" data-i="${i}">
      <rect x="${cx - larg / 2}" y="${topo}" width="${larg}" height="${base - topo + 24}" fill="transparent"/>
      <path d="${rr(cx - barra - 1, y(m.receita), barra)}" fill="var(--receita)"/>
      <path d="${rr(cx + 1, y(desp), barra)}" fill="var(--despesa)"/>
      <text class="eixo" x="${cx}" y="${base + 16}" text-anchor="middle">${nomeMesCurto(m.m)}</text></g>`;
  }).join('');
  const dados = JSON.stringify(meses.map(m => ({ m: nomeMes(m.m), r: brl(m.receita), d: brl(m.despesa + m.taxas), l: brl(m.lucro) })));
  return `<div class="legenda"><span><i class="ponto receita"></i>Receita</span><span><i class="ponto despesa"></i>Despesas e taxas</span></div>
    <div class="grafico" data-meses='${esc(dados)}'><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Receita e despesas dos últimos 6 meses">${linhas.join('')}${barras}</svg><div class="dica" hidden></div></div>
    <details class="mt"><summary class="nota">Ver em tabela</summary>
      <table class="conta mt"><tr><td><b>Mês</b></td><td><b>Receita</b></td><td><b>Despesas</b></td><td><b>Lucro</b></td></tr>
      ${meses.map(m => `<tr><td style="text-transform:capitalize">${nomeMesCurto(m.m)}</td><td>${brlCurto(m.receita)}</td><td>${brlCurto(m.despesa + m.taxas)}</td><td>${brlCurto(m.lucro)}</td></tr>`).join('')}</table></details>`;
}
function niceStep(v) {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(v, 1))));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}
function montarGrafico() {
  const g = $('.grafico', tela);
  if (!g) return;
  const dados = JSON.parse(g.dataset.meses);
  const dica = $('.dica', g);
  const mostrar = grupo => {
    const d = dados[+grupo.dataset.i];
    const caixa = grupo.getBoundingClientRect(), pai = g.getBoundingClientRect();
    dica.innerHTML = `<b>${d.m}</b><br>Receita ${d.r}<br>Despesas ${d.d}<br>Lucro ${d.l}`;
    dica.hidden = false;
    const x = Math.min(Math.max(caixa.left - pai.left + caixa.width / 2, 70), pai.width - 70);
    dica.style.left = x + 'px'; dica.style.top = '10px';
  };
  $$('.mes-grupo', g).forEach(gr => { gr.addEventListener('pointerenter', () => mostrar(gr)); gr.addEventListener('click', () => mostrar(gr)); });
  g.addEventListener('pointerleave', () => { dica.hidden = true; });
}

/* =====================================================================
   ESTOQUE
   Saldo = compras lançadas − material usado nos atendimentos + acertos de contagem.
   ===================================================================== */
function telaEstoque() {
  const lista = insumos();
  const valorTotal = lista.reduce((s, i) => s + Math.max(0, saldo(i)) * custoDe(i).valor, 0);
  const baixos = acabando();
  const comecou = lista.some(temMovimento);
  return `
    <h1 class="titulo">Estoque <em>o que você tem de cada insumo</em></h1>
    <div class="placar tres">
      <div><div class="rotulo">Itens</div><div class="valor" style="font-size:18px">${lista.length}</div></div>
      <div><div class="rotulo">Acabando</div><div class="valor ${baixos.length ? 'negativo' : ''}" style="font-size:18px">${baixos.length}</div></div>
      <div><div class="rotulo">Valor parado</div><div class="valor" style="font-size:18px">${brlCurto(valorTotal)}</div></div>
    </div>
    ${!comecou ? `<div class="faixa suave mt"><p><strong>Comece contando o que você tem hoje</strong>Toque em cada insumo e em "Contei o estoque". Depois disso, as compras somam e os atendimentos descontam sozinhos.</p></div>` : ''}
    ${baixos.length ? `<div class="faixa alerta mt"><p><strong>Hora de comprar</strong>${baixos.map(i => `${esc(i.nome)} (${esc(textoSaldo(i))})`).join(', ')}.</p></div>` : ''}
    <div class="chips mt"><button class="chip" data-acao="compra-estoque">📦 Registrar compra</button><button class="chip" data-acao="editar-insumo">＋ Novo insumo</button></div>
    <div class="cartao"><ul class="lista">${lista.map(i => {
      const s = saldo(i), c = custoDe(i);
      const tag = !temMovimento(i) ? '<span class="pilula neutra">contar</span>'
        : s < 0 ? '<span class="pilula critico">contar de novo</span>' : s <= 0 ? '<span class="pilula critico">zerado</span>' : s <= (i.minimo || 0) ? '<span class="pilula alerta">acabando</span>' : '';
      return `<li><button class="item" data-acao="insumo" data-id="${i.id}">
        <div class="item-icone">${CATEGORIA[i.categoria]?.icone || '📦'}</div>
        <div class="item-meio"><div class="item-titulo">${esc(i.nome)}</div><div class="item-sub">${temMovimento(i) ? esc(textoSaldo(i)) : 'ainda não contado'}${c.valor ? ` · ${brl(c.valor)}/${esc(i.unidade)}` : ''}</div></div>
        <div class="item-fim">${tag}</div></button></li>`;
    }).join('') || '<li class="vazio">Nenhum insumo.</li>'}</ul></div>
    <p class="nota mt">Ao lançar um atendimento, o material da ficha do procedimento sai do estoque (dá para ajustar na hora). A ficha de cada procedimento fica na aba Preços.</p>
  `;
}
ACOES.insumo = d => {
  const i = insumo(d.id); if (!i) return;
  const c = custoDe(i);
  const hist = [
    ...ativos(E.despesas).filter(x => x.insumoId === i.id).map(x => ({ data: x.data, q: x.qtdCompra * (x.porEmbalagem || i.porEmbalagem || 1), t: `Compra · ${brl(x.valor)}` })),
    ...ativos(E.atendimentos).flatMap(a => (a.insumos || []).filter(u => u.id === i.id).map(u => ({ data: a.data, q: -u.qtd, t: `${proc(a.procedimento).nome} · ${primeiroNome(paciente(a.pacienteId).nome)}` }))),
    ...ativos(E.movimentos).filter(m => m.insumoId === i.id).map(m => ({ data: m.data, q: m.qtd, t: m.motivo || 'Acerto de contagem' }))
  ].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 25);
  const origem = { compras: 'média das compras', informado: 'preço que você informou', referencia: 'preço de referência; lance uma compra para usar o seu', sem: 'sem preço ainda' }[c.origem];
  abrirFolha(`${topoFolha(esc(i.nome), temMovimento(i) ? `Tem ${esc(textoSaldo(i))}` : 'Ainda não contado')}
    <div class="placar" style="margin-bottom:12px"><div><div class="rotulo">Custo por ${esc(i.unidade)}</div><div class="valor">${c.valor ? brl(c.valor) : '—'}</div></div>
      <div><div class="rotulo">Avisar com</div><div class="valor">${fmtQtd(i.minimo || 0)} ${esc(i.unidade)}</div></div></div>
    <p class="nota" style="margin-bottom:12px">Custo: ${origem}.${i.porEmbalagem > 1 ? ` Cada ${esc(i.embalagem)} tem ${fmtQtd(i.porEmbalagem)} ${esc(i.unidade)}.` : ''}</p>
    <div class="botoes"><button class="btn primario" data-acao="compra-estoque" data-id="${i.id}">📦 Registrar compra</button><button class="btn secundario" data-acao="contar-insumo" data-id="${i.id}">Contei o estoque</button></div>
    <div class="secao"><h2>Movimento</h2></div>
    <div class="cartao"><ul class="lista">${hist.map(h => `<li class="item"><div class="item-meio"><div class="item-titulo">${esc(h.t)}</div><div class="item-sub">${dataLonga(h.data)}</div></div>
      <div class="item-fim"><span class="item-valor ${h.q >= 0 ? 'receita' : ''}">${h.q >= 0 ? '+' : '−'} ${fmtQtd(Math.abs(h.q))} ${esc(i.unidade)}</span></div></li>`).join('') || '<li class="vazio">Nada ainda.</li>'}</ul></div>
    <div class="botoes"><button class="btn secundario" data-acao="editar-insumo" data-id="${i.id}">Editar insumo</button></div>`);
};
ACOES['contar-insumo'] = d => {
  const i = insumo(d.id); if (!i) return;
  abrirFolha(`${topoFolha('Contei o estoque', esc(i.nome))}
    <p class="nota" style="margin-bottom:12px">Quanto você tem agora, contando na prateleira? O app acerta a diferença.</p>
    <div class="dupla"><label class="campo"><span>${i.porEmbalagem > 1 ? `Em ${esc(i.unidade)}` : `${esc(i.unidade)}s`}</span><input id="c-un" inputmode="decimal" value="${temMovimento(i) ? fmtQtd(saldo(i)) : ''}"></label>
    ${i.porEmbalagem > 1 ? `<label class="campo"><span>ou em ${esc(i.embalagem)}s</span><input id="c-emb" inputmode="decimal" placeholder="ex.: 2,5"></label>` : '<div></div>'}</div>
    <div class="botoes"><button class="btn primario" id="c-ok">Salvar contagem</button></div>`, f => {
    const emb = $('#c-emb', f);
    if (emb) emb.oninput = () => { $('#c-un', f).value = fmtQtd(numeroDe(emb.value) * i.porEmbalagem); };
    $('#c-ok', f).onclick = async () => {
      const contado = numeroDe($('#c-un', f).value);
      const dif = Math.round((contado - saldo(i)) * 100) / 100;
      if (dif !== 0 || !temMovimento(i)) await salvarEm('movimentos', { insumoId: i.id, qtd: dif, data: hoje(), motivo: temMovimento(i) ? 'Acerto de contagem' : 'Contagem inicial' });
      fecharFolha(); render(); aviso(`${i.nome}: ${textoSaldo(i)}.`);
    };
  });
};
ACOES['editar-insumo'] = d => {
  const i = d.id ? insumo(d.id) : { id: 'i-' + db.novoId().slice(0, 8), nome: '', categoria: 'preenchedor', embalagem: 'frasco', porEmbalagem: 1, unidade: 'un', minimo: 0, chaves: [] };
  const cats = CATEGORIAS.filter(c => c.grupo === 'variavel');
  abrirFolha(`${topoFolha(d.id ? 'Editar insumo' : 'Novo insumo')}
    <label class="campo"><span>Nome</span><input id="n-nome" value="${esc(i.nome)}" placeholder="Ex.: Fio de PDO"></label>
    <label class="campo"><span>Categoria da despesa</span><select id="n-cat">${cats.map(c => `<option value="${c.id}" ${c.id === i.categoria ? 'selected' : ''}>${c.icone} ${esc(c.nome)}</option>`).join('')}</select></label>
    <div class="dupla"><label class="campo"><span>Compra em</span><input id="n-emb" value="${esc(i.embalagem)}" placeholder="frasco, caixa, seringa"></label>
      <label class="campo"><span>Gasta em</span><input id="n-un" value="${esc(i.unidade)}" placeholder="U, ml, un"></label></div>
    <div class="dupla"><label class="campo"><span>Quanto vem em cada ${esc(i.embalagem || 'embalagem')}</span><input id="n-por" inputmode="decimal" value="${fmtQtd(i.porEmbalagem || 1)}"></label>
      <label class="campo"><span>Avisar quando tiver</span><input id="n-min" inputmode="decimal" value="${fmtQtd(i.minimo || 0)}"></label></div>
    <label class="campo campo-valor"><span>Preço da embalagem (R$, se ainda não lançou compra)</span><input id="n-custo" inputmode="decimal" value="${valorCampo(i.custoEmbalagem || '')}" placeholder="${i.custoRef ? 'referência ' + valorCampo(i.custoRef) : '0,00'}"><span class="ajuda">Depois da primeira compra lançada, vale a média do que você pagou.</span></label>
    <div class="botoes"><button class="btn primario" id="n-salvar">Salvar</button></div>
    ${d.id ? '<div class="botoes"><button class="btn perigo" id="n-excluir">Tirar do estoque</button></div>' : ''}`, f => {
    $('#n-salvar', f).onclick = async () => {
      const nome = $('#n-nome', f).value.trim();
      if (!nome) { $('#n-nome', f).focus(); return; }
      await salvarEm('insumos', { ...i, nome, categoria: $('#n-cat', f).value, embalagem: $('#n-emb', f).value.trim() || 'unidade', unidade: $('#n-un', f).value.trim() || 'un',
        porEmbalagem: numeroDe($('#n-por', f).value) || 1, minimo: numeroDe($('#n-min', f).value), custoEmbalagem: numeroDe($('#n-custo', f).value),
        chaves: [...new Set([...(i.chaves || []), semAcento(nome)])] });
      fecharFolha(); render(); aviso('Insumo salvo.');
    };
    if (d.id) $('#n-excluir', f).onclick = async () => { fecharFolha(); if (!await confirmar(`Tirar ${i.nome} do estoque?`, { sim: 'Tirar', perigo: true })) return; await excluirDe('insumos', i.id); render(); };
  });
};

/* =====================================================================
   PREÇOS (precificação)
   ===================================================================== */
function posicaoMercado(preco, ref) {
  if (!preco || !ref) return '';
  if (preco < ref.acessivel[0]) return '<span class="pilula critico">abaixo do mercado</span>';
  if (preco <= ref.acessivel[1]) return '<span class="pilula neutra">faixa acessível</span>';
  if (preco < ref.premium[0]) return '<span class="pilula bom">intermediário</span>';
  return '<span class="pilula bom">faixa premium</span>';
}
const faixa = ([a, b]) => `${brlCurto(a).replace(',00', '')}–${brlCurto(b).replace(',00', '').replace('R$ ', '')}`;
const cobrar = (base, pagamento, parcelas, entradaPct = 0) => precoRepassado(base, { pagamento, parcelas, entradaPct }, E.aj.tarifas);
function tabelaCobrar(base) {
  if (!(base > 0)) return '<p class="nota">Coloque o seu preço (no Pix) para ver quanto cobrar em cada forma.</p>';
  const ent = E.aj.tarifas.entradaBoleto ?? 30;
  const linhas = [['Pix ou dinheiro', base, '']];
  linhas.push(['Débito', cobrar(base, 'debito', 1), '']);
  (E.aj.tarifas.credito || []).forEach((_, k) => { const v = cobrar(base, 'credito', k + 1); linhas.push([`Crédito ${k + 1}x`, v, k ? `${k + 1} × ${brl(v / (k + 1))}` : '']); });
  for (const n of [1, 3, 6]) { const v = cobrar(base, 'boleto', n, ent); linhas.push([`${ent}% no Pix + ${n} boleto${n > 1 ? 's' : ''}`, v, `entrada ${brl(v * ent / 100)} + ${n} × ${brl(v * (1 - ent / 100) / n)}`]); }
  return `<table class="conta">${linhas.map(([r, v, d]) => `<tr><td>${r}${d ? `<br><small>${d}</small>` : ''}</td><td>${brl(v)}</td></tr>`).join('')}</table>
    <p class="nota mt">Em todas, você recebe líquido o mesmo que ${brl(base)} no Pix. Ao lançar o atendimento, o valor já vem assim.</p>`;
}
const semPreco = p => (p.ficha || []).map(f => insumo(f.insumo)).filter(i => i && !i.excluido && !custoDe(i).valor).map(i => i.nome);
function telaPrecos() {
  const fx = fixosDoMes(), h = horaAtual(), pr = E.aj.preco, pl = proLaboreMeta();
  const lista = procs().filter(p => !p.id.startsWith('outro'));
  return `
    <h1 class="titulo">Preços <em>quanto cobrar para ter lucro</em></h1>
    <div class="cartao pad">
      <div class="rotulo-grande">Sua hora clínica</div>
      <div class="hora-valor">${h.comProLabore ? brl(h.comProLabore) : '—'}<small>/hora</small></div>
      <p class="nota">${h.soFixos ? `${brl(h.soFixos)} só de custos fixos${pl ? ` + ${brl(pl / (pr.horasMes || 1))} do seu pró-labore` : ''}.` : 'Coloque os custos fixos (Ajustes) para calcular.'} É o que cada hora de cadeira precisa pagar antes do material.</p>
      <table class="conta mt">
        <tr><td>Custos fixos do mês ${fx.origem === 'lista' ? '<small>(sua lista)</small>' : fx.origem === 'mes' ? '<small>(mês passado)</small>' : fx.origem === 'este' ? '<small>(lançados este mês)</small>' : ''}</td><td>${brl(fx.valor)}</td></tr>
        <tr><td>Pró-labore que você quer</td><td><button class="link" data-acao="editar-divisao">${pl ? brl(pl) : 'definir'}</button></td></tr>
      </table>
      <div class="dupla mt">
        <label class="campo"><span>Horas de atendimento por mês</span><input data-preco="horasMes" inputmode="numeric" value="${pr.horasMes}"></label>
        <label class="campo"><span>Lucro padrão (%)</span><input data-preco="margemPct" inputmode="decimal" value="${String(pr.margemPct).replace('.', ',')}"></label>
        <label class="campo"><span>Imposto sobre o que entra (%)</span><input data-preco="impostoPct" inputmode="decimal" value="${String(pr.impostoPct).replace('.', ',')}"></label>
      </div>
      <div class="botoes"><button class="btn primario" data-acao="orcamento">🧮 Fazer orçamento para um paciente</button></div>
      <p class="nota mt">Os preços são os do Pix. No cartão e no boleto, o app embute a taxa para você receber o mesmo. Horas: ex. 6 h por dia × 20 dias = 120. Imposto: pergunte ao contador (no Simples costuma começar em 6%). O lucro padrão vale para os procedimentos sem lucro próprio; cada procedimento e cada orçamento pode ter o seu.</p>
    </div>

    <div class="secao"><h2>Procedimentos</h2><button class="link" data-acao="editar-proc">＋ Adicionar</button></div>
    ${lista.map(p => {
      const c = precoDe(p), ref = REFERENCIAS[p.id];
      const meta = pctTexto(margemDe(p));
      const base = c.preco || c.sugerido;
      let cls, titulo, sub;
      if (c.preco && c.preco >= c.sugerido) { cls = 'ok'; titulo = `✓ ${brl(c.preco)} está bom`; sub = `Você fica com ${brl(c.lucroPix)} por atendimento (${pct(c.margemPix)} de lucro).`; }
      else if (c.preco && c.lucroPix > 0) { cls = 'ajuste'; titulo = `Para ter ${meta} de lucro, cobre ${brl(c.sugerido)}`; sub = `Com ${brl(c.preco)} você fica com ${brl(c.lucroPix)} (${pct(c.margemPix)}). Ainda dá lucro, só que menos que a sua meta.`; }
      else if (c.preco) { cls = 'ruim'; titulo = `✗ ${brl(c.preco)} não paga os custos`; sub = `Cobre pelo menos ${brl(c.sugerido)} para ter ${meta} de lucro.`; }
      else { cls = 'vazio-p'; titulo = `Cobre ${brl(c.sugerido)} no Pix`; sub = `para ter ${meta} de lucro. Toque para colocar o seu preço.`; }
      return `<button class="cartao pad preco-cartao" data-acao="editar-proc" data-id="${p.id}">
        <div class="preco-topo"><strong>${ICONE_AREA[p.area]} ${esc(p.nome)}</strong>${posicaoMercado(c.preco, ref)}</div>
        <div class="veredito ${cls}"><b>${titulo}</b><span>${sub}</span></div>
        ${base ? `<p class="nota">No cartão em 10x, cobre ${brl(cobrar(base, 'credito', 10))} para receber o mesmo.</p>` : ''}
        ${ref ? `<p class="nota">Mercado: acessível ${faixa(ref.acessivel)} · premium ${faixa(ref.premium)}</p>` : ''}
        ${semPreco(p).length ? `<p class="nota" style="color:var(--alerta)">Falta o preço de ${semPreco(p).map(esc).join(', ')} (Estoque) para a conta ficar exata.</p>` : ''}
      </button>`;
    }).join('')}

    <div class="secao"><h2>Cartão: quanto cobrar a mais</h2></div>
    <div class="cartao pad">
      <p class="nota" style="margin-bottom:8px">Para receber líquido o mesmo que R$ 1.000 no Pix:</p>
      <table class="conta">${(E.aj.tarifas.credito || []).map((t, k) => `<tr><td>${k + 1}x <small>(taxa ${String(t).replace('.', ',')}%)</small></td><td>${brl(1000 / (1 - t / 100))}</td></tr>`).join('')}
        <tr><td>Boleto <small>(${brl(E.aj.tarifas.boleto)} cada)</small></td><td>+ ${brl(E.aj.tarifas.boleto)} por boleto</td></tr></table>
      <p class="nota mt">As taxas ficam em Ajustes. Se cobrar o mesmo preço em 10x, a maquininha fica com ${String(taxaCredito(E.aj.tarifas, 10)).replace('.', ',')}%.</p>
    </div>
    <p class="nota mt">Referências de mercado: pesquisa de dezembro de 2026 em matérias e tabelas públicas. Onde diz "estimativa", não havia fonte confiável de 2026: confira com clínicas da sua cidade. Fontes: ${[...new Set(Object.values(REFERENCIAS).map(r => r.fonte).filter(f => f !== 'estimativa'))].map(esc).join('; ')}.</p>
  `;
}
function montarPrecos() {
  $$('[data-preco]', tela).forEach(i => i.onchange = async () => { await ajustar('preco', { ...E.aj.preco, [i.dataset.preco]: numeroDe(i.value) }); render(); });
}


/* Calculadora do caso: material, tempos e lucro. Usada no procedimento (padrão) e no orçamento (paciente a paciente). */
function htmlCalculadora(e) {
  const tp = e.tempos;
  return `
    <div class="campo"><span>Material</span><div class="cartao" id="k-ficha"></div>
      <select id="k-ficha-add" class="mt"><option value="">＋ Incluir insumo</option>${insumos().map(i => `<option value="${i.id}">${esc(i.nome)} (${esc(i.unidade)})</option>`).join('')}</select></div>
    <label class="campo campo-valor"><span>Outros materiais (R$)</span><input id="k-extra" inputmode="decimal" value="${valorCampo(e.materialExtra || '')}" placeholder="luva, gaze…"></label>
    <div class="campo"><span>Tempo com o paciente (minutos)</span>
      <div class="tres-campos"><label><small>Avaliação</small><input id="k-av" inputmode="numeric" value="${tp.avaliacao || 0}"></label>
        <label><small>Procedimento</small><input id="k-pr" inputmode="numeric" value="${tp.procedimento || 0}"></label>
        <label><small>Retorno</small><input id="k-rt" inputmode="numeric" value="${tp.retorno || 0}"></label></div>
      <span class="ajuda" id="k-tempo-info"></span></div>
    <div class="campo"><span>Quanto você quer de lucro (%)</span>
      <div class="linha-flex"><input id="k-mg" inputmode="decimal" value="${String(e.margemPct).replace('.', ',')}" style="width:90px;height:48px;border:1px solid var(--linha-forte);border-radius:12px;padding:0 12px;font-size:17px;font-weight:600">
        ${[20, 30, 40, 50].map(n => `<button type="button" class="chip" data-mg="${n}">${n}%</button>`).join('')}</div>
      <span class="ajuda">É a sua remuneração além do custo, sobre o preço.</span></div>`;
}
function montarCalculadora(f, e, aoMudar) {
  const el = id => $('#' + id, f);
  const ler = () => {
    e.materialExtra = numeroDe(el('k-extra').value);
    e.tempos = { avaliacao: parseInt(el('k-av').value) || 0, procedimento: parseInt(el('k-pr').value) || 0, retorno: parseInt(el('k-rt').value) || 0 };
    e.margemPct = numeroDe(el('k-mg').value);
    const h = horaAtual().comProLabore;
    el('k-tempo-info').textContent = `Total ${textoMin(totalMin(e.tempos))} × hora clínica ${brl(h)} = ${brl(totalMin(e.tempos) / 60 * h)}`;
    aoMudar();
  };
  const desenhar = () => {
    el('k-ficha').innerHTML = e.ficha.length ? e.ficha.map((x, k) => {
      const i = insumo(x.insumo); if (!i) return '';
      const cu = custoInsumo(i.id);
      return `<div class="item mat-linha"><div class="item-meio"><div class="item-titulo">${esc(i.nome)}</div><div class="item-sub">${cu ? `${brl(cu)}/${esc(i.unidade)} · ${brl(cu * (x.qtd || 0))}` : 'sem preço: lance uma compra'}</div></div>
        <input data-ficha="${k}" inputmode="decimal" value="${fmtQtd(x.qtd)}"><span class="mat-un">${esc(i.unidade)}</span>
        <button type="button" class="icone-btn" data-ficha-tirar="${k}" aria-label="Tirar">${SVG_X}</button></div>`;
    }).join('') : '<p class="nota pad">Sem insumos. Inclua o que vai usar.</p>';
    $$('[data-ficha]', f).forEach(inp => inp.oninput = () => { e.ficha[+inp.dataset.ficha].qtd = numeroDe(inp.value); ler(); });
    $$('[data-ficha]', f).forEach(inp => inp.onchange = desenhar);
    $$('[data-ficha-tirar]', f).forEach(b => b.onclick = () => { e.ficha.splice(+b.dataset.fichaTirar, 1); desenhar(); ler(); });
  };
  el('k-ficha-add').onchange = ev => { const id = ev.target.value; ev.target.value = ''; if (id && !e.ficha.some(x => x.insumo === id)) e.ficha.push({ insumo: id, qtd: 1 }); desenhar(); ler(); };
  ['k-extra', 'k-av', 'k-pr', 'k-rt', 'k-mg'].forEach(id => { el(id).oninput = ler; });
  $$('[data-mg]', f).forEach(b => b.onclick = () => { el('k-mg').value = b.dataset.mg; ler(); });
  desenhar(); ler();
}
const contaCalculo = c => `<table class="conta">
  <tr><td>Material</td><td>${brl(c.material)}</td></tr>
  <tr><td>Tempo (hora clínica)</td><td>${brl(c.tempo)}</td></tr>
  <tr class="total"><td>Custo</td><td>${brl(c.custo)}</td></tr>
  ${E.aj.preco.impostoPct ? `<tr><td>Imposto</td><td>${pctTexto(E.aj.preco.impostoPct)}</td></tr>` : ''}
  <tr><td>Seu lucro</td><td>${brl(c.sugerido * (1 - (E.aj.preco.impostoPct || 0) / 100) - c.custo)}</td></tr>
  <tr class="total"><td>Preço no Pix</td><td>${brl(c.sugerido)}</td></tr></table>`;
const arredondar = v => v >= 500 ? Math.ceil(v / 50) * 50 : Math.ceil(v / 10) * 10;

/* orçamento paciente a paciente */
ACOES.orcamento = d => {
  const pac = d.paciente ? E.pacientes.find(x => x.id === d.paciente) : null;
  let p = proc(d.proc || procs()[0]?.id);
  const novoEstado = pr => ({ ficha: (pr.ficha || []).map(x => ({ ...x })), tempos: { ...temposDe(pr) }, margemPct: margemDe(pr), materialExtra: pr.materialExtra || 0 });
  let e = novoEstado(p);
  let finalManual = false;
  abrirFolha(`${topoFolha('Orçamento', 'Para este paciente: material, tempo e o seu lucro')}
    <label class="campo"><span>Paciente</span><input id="o-nome" list="o-lista" value="${esc(pac?.nome || '')}" autocomplete="off" autocapitalize="words" placeholder="Nome (opcional)"></label>
    <datalist id="o-lista">${ativos(E.pacientes).map(x => `<option value="${esc(x.nome)}">`).join('')}</datalist>
    <label class="campo"><span>Procedimento</span><select id="o-proc">${opcoesProcedimentos(p.id)}</select></label>
    <div id="o-calc">${htmlCalculadora(e)}</div>
    <div class="conta-mini" id="o-conta"></div>
    <label class="campo campo-valor"><span>Preço que você vai passar (Pix)</span><input id="o-final" inputmode="decimal"><span class="ajuda" id="o-final-info"></span></label>
    <div class="campo"><span>Em cada forma de pagamento</span><div class="conta-mini" id="o-formas"></div></div>
    <div class="botoes"><button class="btn secundario" id="o-copiar">Copiar orçamento</button><button class="btn primario" id="o-whats">Mandar no WhatsApp</button></div>
    <div class="botoes"><button class="btn secundario" id="o-lancar">Fechou: lançar atendimento</button></div>
    <p class="nota mt">Os ajustes deste orçamento valem só para este paciente. Para mudar o padrão do procedimento, use a aba Preços.</p>`, f => {
    const el = id => $('#' + id, f);
    const calcAtual = () => precoDe({ ...p, ficha: e.ficha, tempos: e.tempos, margemPct: e.margemPct, materialExtra: e.materialExtra, valor: 0 });
    const precoFinal = () => numeroDe(el('o-final').value);
    const atualizar = () => {
      const c = calcAtual();
      el('o-conta').innerHTML = contaCalculo(c);
      if (!finalManual) el('o-final').value = valorCampo(arredondar(c.sugerido));
      const v = precoFinal();
      const lucro = v * (1 - (E.aj.preco.impostoPct || 0) / 100) - c.custo;
      el('o-final-info').textContent = v ? `Com ${brl(v)} você fica com ${brl(lucro)} (${pct(lucro / v)} de lucro).` : '';
      el('o-formas').innerHTML = tabelaCobrar(v);
    };
    const montar = () => { montarCalculadora(f, e, atualizar); };
    el('o-final').oninput = () => { finalManual = true; atualizar(); };
    el('o-proc').onchange = () => { p = proc(el('o-proc').value); e = novoEstado(p); finalManual = false; el('o-calc').innerHTML = htmlCalculadora(e); montar(); };
    montar();
    const pacAtual = () => ativos(E.pacientes).find(x => semAcento(x.nome) === semAcento(el('o-nome').value.trim()));
    const texto = () => {
      const v = precoFinal(), ent = E.aj.tarifas.entradaBoleto ?? 30;
      const dez = cobrar(v, 'credito', 10), bol = cobrar(v, 'boleto', 3, ent);
      const nome = primeiroNome(el('o-nome').value.trim());
      return [`Oi${nome ? ', ' + nome : ''}! Segue o orçamento de ${p.nome.toLowerCase()}:`, '',
        `• Pix ou dinheiro: ${brl(v)}`,
        `• Cartão: ${brl(cobrar(v, 'credito', 1))} à vista ou 10x de ${brl(dez / 10)} (total ${brl(dez)})`,
        `• Boleto: entrada de ${brl(bol * ent / 100)} + 3x de ${brl(bol * (1 - ent / 100) / 3)}`, '',
        'Qualquer dúvida, estou à disposição. Dra. Rebeca'].join('\n');
    };
    el('o-copiar').onclick = async () => {
      try { await navigator.clipboard.writeText(texto()); aviso('Orçamento copiado. É só colar no WhatsApp.'); }
      catch { abrirFolha(`${topoFolha('Copie o orçamento')}<textarea class="campo" style="width:100%;min-height:220px">${esc(texto())}</textarea>`); }
    };
    el('o-whats').onclick = () => {
      const tel = telefoneWhats(pacAtual()?.telefone);
      window.open(`https://wa.me/${tel}?text=${encodeURIComponent(texto())}`, '_blank', 'noopener');
      if (!tel) aviso('Sem telefone cadastrado: escolha o contato no WhatsApp.');
    };
    el('o-lancar').onclick = () => {
      const pc = pacAtual(), v = precoFinal();
      formAtendimento({ paciente: el('o-nome').value.trim(), pacienteId: pc?.id, procedimento: p.id, valor: v, precoPix: v,
        tempoMin: totalMin(e.tempos), insumos: e.ficha.filter(x => x.qtd > 0 && insumo(x.insumo)).map(x => ({ id: x.insumo, qtd: x.qtd })) });
    };
  });
};

/* procedimento: preço, tempo, ficha de material e retorno */
ACOES['editar-proc'] = d => {
  const p = d.id ? { ...E.aj.procedimentos.find(y => y.id === d.id) } : { id: 'p-' + db.novoId().slice(0, 8), nome: '', area: 'estetica', retornoDias: 90, valor: 0, tempoMin: 45, ficha: [], chaves: [] };
  const e = { ficha: (p.ficha || []).map(x => ({ ...x })), tempos: { ...temposDe(p) }, margemPct: margemDe(p), materialExtra: p.materialExtra || 0 };
  const ref = REFERENCIAS[p.id];
  const prazos = [[7, '7 dias'], [15, '15 dias'], [30, '1 mês'], [45, '45 dias'], [90, '3 meses'], [120, '4 meses'], [180, '6 meses'], [270, '9 meses'], [365, '1 ano']];
  abrirFolha(`${topoFolha(d.id ? esc(p.nome) : 'Novo procedimento', 'O padrão: cada orçamento pode mudar')}
    <label class="campo"><span>Nome</span><input id="r-nome" value="${esc(p.nome)}"></label>
    <div class="campo"><span>Área</span><div class="segmento"><button type="button" data-area="estetica">✨ Estética</button><button type="button" data-area="odonto">🦷 Odontologia</button></div></div>
    ${htmlCalculadora(e)}
    <div class="conta-mini" id="r-calc"></div>
    <label class="campo campo-valor"><span>Seu preço de costume (Pix)</span><input id="r-valor" inputmode="decimal" value="${valorCampo(p.valor || '')}" placeholder="0,00"><span class="ajuda" id="r-valor-info">Já vem preenchido ao lançar o atendimento.</span></label>
    ${ref ? `<p class="nota" style="margin:-4px 0 12px">Mercado: acessível <b>${faixa(ref.acessivel)}</b> · premium <b>${faixa(ref.premium)}</b>. ${esc(ref.obs)}. <small>(${esc(ref.fonte)})</small></p>` : ''}
    <div class="campo"><span>Quanto cobrar em cada forma de pagamento</span><div class="conta-mini" id="r-cobrar"></div></div>
    <label class="campo"><span>Mensagem de retorno em quantos dias</span><input id="r-dias" inputmode="numeric" value="${p.retornoDias}">
      <div class="opcoes mt">${prazos.map(([n, t]) => `<button type="button" class="chip" data-dias="${n}">${t}</button>`).join('')}</div></label>
    <div class="botoes"><button class="btn primario" id="r-salvar">Salvar</button></div>
    ${d.id ? `<div class="botoes"><button class="btn secundario" data-acao="orcamento" data-proc="${p.id}">🧮 Orçamento com este procedimento</button></div><div class="botoes"><button class="btn perigo" id="r-ocultar">Tirar da lista</button></div>` : ''}`, f => {
    let area = p.area;
    const marcar = () => $$('[data-area]', f).forEach(b => b.setAttribute('aria-pressed', b.dataset.area === area));
    marcar();
    $$('[data-area]', f).forEach(b => b.onclick = () => { area = b.dataset.area; marcar(); });
    $$('[data-dias]', f).forEach(b => b.onclick = () => { $('#r-dias', f).value = b.dataset.dias; });
    const atual = () => ({ ...p, ficha: e.ficha, tempos: e.tempos, margemPct: e.margemPct, materialExtra: e.materialExtra, valor: numeroDe($('#r-valor', f).value) });
    const calc = () => {
      const c = precoDe(atual());
      $('#r-calc', f).innerHTML = contaCalculo(c);
      $('#r-valor-info', f).textContent = c.preco ? `Com ${brl(c.preco)} você fica com ${brl(c.lucroPix)} (${pct(c.margemPix)} de lucro).` : `Sugestão: ${brl(arredondar(c.sugerido))}.`;
      $('#r-cobrar', f).innerHTML = tabelaCobrar(c.preco || arredondar(c.sugerido));
    };
    $('#r-valor', f).oninput = calc;
    montarCalculadora(f, e, calc);
    const gravar = async mudanca => {
      const lista = E.aj.procedimentos.some(y => y.id === p.id) ? E.aj.procedimentos.map(y => y.id === p.id ? { ...y, ...mudanca } : y) : [...E.aj.procedimentos, { ...p, ...mudanca }];
      await ajustar('procedimentos', lista); fecharFolha(); render(); aviso('Procedimento salvo.');
    };
    $('#r-salvar', f).onclick = () => {
      const nome = $('#r-nome', f).value.trim();
      if (!nome) { $('#r-nome', f).focus(); return; }
      const a = atual();
      gravar({ nome, area, retornoDias: Math.max(1, parseInt($('#r-dias', f).value) || 90), valor: a.valor, tempos: e.tempos, tempoMin: totalMin(e.tempos), margemPct: e.margemPct,
        ficha: e.ficha.filter(x => x.qtd > 0), materialExtra: e.materialExtra });
    };
    if (d.id) $('#r-ocultar', f).onclick = () => gravar({ oculto: true });
  });
};

/* divisão do lucro: pró-labore, reinvestimento, cursos */
ACOES['editar-divisao'] = () => {
  const dv = E.aj.divisao;
  const linha = (k, rotulo, ajuda) => `<div class="campo"><span>${rotulo}</span>
    <div class="linha-flex"><input data-dv="${k}" inputmode="decimal" value="${dv[k].valor ? String(dv[k].valor).replace('.', ',') : ''}" placeholder="0" style="flex:1;height:48px;border:1px solid var(--linha-forte);border-radius:12px;padding:0 12px;font-size:17px">
    <div class="segmento" style="width:120px"><button type="button" data-modo="${k}" data-m="%" aria-pressed="${dv[k].modo !== 'R$'}">%</button><button type="button" data-modo="${k}" data-m="R$" aria-pressed="${dv[k].modo === 'R$'}">R$</button></div></div>
    <span class="ajuda">${ajuda}</span></div>`;
  abrirFolha(`${topoFolha('Divisão do lucro', 'Todo mês, do lucro líquido')}
    ${linha('proLabore', '👛 Seu pró-labore', 'O seu salário. Em R$, entra também no cálculo da hora clínica.')}
    ${linha('reinvestimento', '🌱 Reinvestir na clínica', 'Equipamento, reforma, marketing de crescimento.')}
    ${linha('cursos', '🎓 Cursos e congressos', 'Separar todo mês para não pesar quando surgir o curso.')}
    <p class="nota">O que sobrar vira reserva. Na ordem: primeiro o pró-labore, depois reinvestimento e cursos.</p>
    <div class="botoes"><button class="btn primario" id="dv-ok">Salvar</button></div>`, f => {
    const modo = { proLabore: dv.proLabore.modo, reinvestimento: dv.reinvestimento.modo, cursos: dv.cursos.modo };
    $$('[data-modo]', f).forEach(b => b.onclick = () => { modo[b.dataset.modo] = b.dataset.m; $$(`[data-modo="${b.dataset.modo}"]`, f).forEach(x => x.setAttribute('aria-pressed', x === b)); });
    $('#dv-ok', f).onclick = async () => {
      const nova = {};
      for (const k of ['proLabore', 'reinvestimento', 'cursos']) nova[k] = { modo: modo[k], valor: numeroDe($(`[data-dv="${k}"]`, f).value) };
      await ajustar('divisao', nova); fecharFolha(); render(); aviso('Divisão salva.');
    };
  });
};

/* =====================================================================
   AJUSTES
   ===================================================================== */
function telaAjustes() {
  const ult = E.aj.ultimoBackup;
  return `
    <h1 class="titulo">Ajustes</h1>

    <div class="secao"><h2>Backup</h2></div>
    <div class="cartao pad">
      <p>${ult ? `Último backup: <strong>${dataLonga(ult.slice(0, 10))}</strong> (${quando(ult.slice(0, 10))}).` : '<strong>Nenhum backup ainda.</strong>'}</p>
      <p class="nota mt">Os dados ficam só neste celular. O backup gera um arquivo protegido por senha para guardar no Google Drive ou no iCloud. Para levar tudo para um celular novo, é só restaurar lá.</p>
      <div class="botoes"><button class="btn primario" data-acao="backup">Fazer backup</button><label class="btn secundario">Restaurar<input type="file" id="aj-restaurar" accept=".clinica,application/octet-stream,application/json" hidden></label></div>
      ${E.aj.senhaBackup ? '<p class="nota centro mt"><button class="btn pequeno secundario" data-acao="ver-senha">Ver ou trocar a senha do backup</button></p>' : ''}
    </div>

    <div class="secao"><h2>Custos fixos</h2><button class="link" data-acao="editar-fixo">＋ Adicionar</button></div>
    <div class="cartao"><ul class="lista">${ativos(E.fixos).map(x => `<li><button class="item" data-acao="editar-fixo" data-id="${x.id}">
      <div class="item-icone despesa">${CATEGORIA[x.categoria]?.icone || '📦'}</div>
      <div class="item-meio"><div class="item-titulo">${esc(x.descricao)}</div><div class="item-sub">vence dia ${x.dia}</div></div>
      <div class="item-fim"><span class="item-valor">${x.valor ? brl(x.valor) : '<span class="nota">sem valor</span>'}</span></div></button></li>`).join('') || '<li class="vazio">Nenhum custo fixo.</li>'}</ul></div>

    <div class="secao"><h2>Procedimentos, preços e retornos</h2><button class="link" data-acao="editar-proc">＋ Adicionar</button></div>
    <div class="cartao"><ul class="lista">${E.aj.procedimentos.filter(p => !p.oculto).map(p => `<li><button class="item" data-acao="editar-proc" data-id="${p.id}">
      <div class="item-icone">${ICONE_AREA[p.area]}</div>
      <div class="item-meio"><div class="item-titulo">${esc(p.nome)}</div><div class="item-sub">retorno em ${textoPrazo(p.retornoDias)}${p.valor ? ' · ' + brl(p.valor) : ''} · ${textoMin(totalMin(temposDe(p)))}</div></div></button></li>`).join('')}</ul></div>

    <div class="secao"><h2>Taxas da maquininha e do boleto</h2></div>
    <div class="cartao pad"><div class="grade-taxas">${(E.aj.tarifas.credito || []).map((t, k) => `<label class="campo"><span>Crédito ${k + 1}x (%)</span><input inputmode="decimal" data-tarifa="credito" data-n="${k}" value="${String(t).replace('.', ',')}"></label>`).join('')}
      <label class="campo"><span>Débito (%)</span><input inputmode="decimal" data-tarifa="debito" value="${String(E.aj.tarifas.debito).replace('.', ',')}"></label>
      <label class="campo"><span>Boleto (R$ cada)</span><input inputmode="decimal" data-tarifa="boleto" value="${String(E.aj.tarifas.boleto).replace('.', ',')}"></label>
      <label class="campo"><span>Entrada no boleto (%)</span><input inputmode="decimal" data-tarifa="entradaBoleto" value="${String(E.aj.tarifas.entradaBoleto).replace('.', ',')}"></label></div>
      <p class="nota">Pix e dinheiro não têm taxa. A entrada (Pix) não paga taxa: a taxa vale só sobre o resto. Taxas novas valem para os próximos lançamentos; os antigos guardam a taxa do dia.</p></div>

    <div class="secao"><h2>Mensagem de retorno</h2></div>
    <div class="cartao pad">
      <label class="campo"><textarea id="aj-msg" rows="4">${esc(E.aj.mensagem)}</textarea><span class="ajuda">{nome} vira o primeiro nome do paciente. Evite citar o procedimento: a prévia da mensagem aparece na tela bloqueada do celular.</span></label>
      <button class="btn pequeno secundario" data-acao="msg-padrao">Voltar ao texto original</button>
    </div>

    <div class="secao"><h2>Leitura com IA (opcional)</h2></div>
    <div class="cartao pad">
      <label class="interruptor"><span>Ler fotos e frases com IA</span><input type="checkbox" id="aj-ia" ${E.aj.iaLigada ? 'checked' : ''}></label>
      <p class="nota">Sem a IA, o app já entende frases simples e guarda as fotos. Com a IA, ele também lê o valor, a data e o vencimento das fotos de nota e boleto.</p>
      <p class="nota mt"><strong>Privacidade:</strong> ao ligar, o texto e as fotos que você mandar para leitura vão para a Anthropic (empresa do Claude, nos EUA), só para extrair os valores. Prefira fotografar notas de fornecedor e evite nomes completos de pacientes.</p>
      <label class="campo mt"><span>Chave da API (fica só neste celular)</span><input id="aj-chave" type="password" autocomplete="off" value="${esc(E.aj.chaveIA)}" placeholder="sk-ant-…"></label>
      <button class="btn pequeno secundario" data-acao="testar-ia">Testar</button>
    </div>

    <div class="secao"><h2>Privacidade</h2></div>
    <div class="cartao pad">
      <label class="interruptor"><span>Pedir PIN ao abrir</span><input type="checkbox" id="aj-pin" ${E.aj.pinHash ? 'checked' : ''}></label>
      <p class="nota">O PIN esconde a tela de quem pegar o celular. Não é criptografia: a proteção de verdade é o bloqueio do próprio celular.</p>
    </div>

    <div class="secao"><h2>Sobre</h2></div>
    <div class="cartao pad"><p class="nota">Clínica · versão 2 (estoque e preços). Os dados ficam só neste aparelho, guardados pelo navegador.
      ${instalado() ? 'App instalado na tela inicial ✓' : comoInstalar()}</p></div>
  `;
}
function montarAjustes() {
  $$('[data-tarifa]', tela).forEach(i => i.onchange = async () => {
    const t = { ...E.aj.tarifas, credito: [...E.aj.tarifas.credito] };
    if (i.dataset.tarifa === 'credito') t.credito[+i.dataset.n] = numeroDe(i.value); else t[i.dataset.tarifa] = numeroDe(i.value);
    await ajustar('tarifas', t); aviso('Taxa salva.');
  });
  $('#aj-msg', tela).onchange = async e => { await ajustar('mensagem', e.target.value.trim() || MENSAGEM_PADRAO); aviso('Mensagem salva.'); };
  $('#aj-ia', tela).onchange = async e => {
    if (e.target.checked && !$('#aj-chave', tela).value.trim()) { aviso('Cole a chave da API para ligar.'); }
    await ajustar('iaLigada', e.target.checked);
  };
  $('#aj-chave', tela).onchange = async e => { await ajustar('chaveIA', e.target.value.trim()); aviso('Chave salva neste celular.'); };
  $('#aj-pin', tela).onchange = e => { if (e.target.checked) criarPin(); else { ajustar('pinHash', null); aviso('PIN desligado.'); } };
  $('#aj-restaurar', tela).onchange = e => { const arq = e.target.files[0]; if (arq) restaurar(arq); e.target.value = ''; };
}
ACOES['msg-padrao'] = async () => { await ajustar('mensagem', MENSAGEM_PADRAO); render(); aviso('Texto original de volta.'); };
ACOES['testar-ia'] = async () => {
  const chave = $('#aj-chave').value.trim();
  if (!chave) { aviso('Cole a chave primeiro.'); return; }
  await ajustar('chaveIA', chave);
  aviso('Testando…', { tempo: 20000 });
  try {
    const itens = await (await import('./ia.js')).entenderTexto(chave, 'paguei 10 reais de luva', procs());
    aviso(itens[0]?.valor === 10 ? 'Funcionou ✓ A IA está pronta.' : 'A IA respondeu, mas não como esperado.');
    if (!E.aj.iaLigada) { await ajustar('iaLigada', true); render(); }
  } catch (e) { aviso(e.message); }
};

ACOES['editar-fixo'] = d => {
  const x = d.id ? E.fixos.find(y => y.id === d.id) : { descricao: '', categoria: 'aluguel', valor: 0, dia: 10 };
  abrirFolha(`${topoFolha(d.id ? 'Custo fixo' : 'Novo custo fixo')}
    <label class="campo"><span>Nome</span><input id="x-desc" value="${esc(x.descricao)}" placeholder="Ex.: Aluguel"></label>
    <label class="campo"><span>Categoria</span><select id="x-cat">${CATEGORIAS.filter(c => c.grupo !== 'retirada').map(c => `<option value="${c.id}" ${c.id === x.categoria ? 'selected' : ''}>${c.icone} ${esc(c.nome)}</option>`).join('')}</select></label>
    <div class="dupla"><label class="campo campo-valor"><span>Valor de sempre (R$)</span><input id="x-valor" inputmode="decimal" value="${valorCampo(x.valor || '')}" placeholder="0,00"></label>
    <label class="campo"><span>Vence todo dia</span><input id="x-dia" inputmode="numeric" value="${x.dia}"></label></div>
    <div class="botoes"><button class="btn primario" id="x-salvar">Salvar</button></div>
    ${d.id ? '<div class="botoes"><button class="btn perigo" id="x-excluir">Remover da lista</button></div>' : ''}`, f => {
    $('#x-salvar', f).onclick = async () => {
      const descricao = $('#x-desc', f).value.trim();
      if (!descricao) { $('#x-desc', f).focus(); return; }
      await salvarEm('fixos', { ...x, descricao, categoria: $('#x-cat', f).value, valor: numeroDe($('#x-valor', f).value), dia: Math.min(31, Math.max(1, parseInt($('#x-dia', f).value) || 10)) });
      fecharFolha(); render(); aviso('Custo fixo salvo.');
    };
    if (d.id) $('#x-excluir', f).onclick = async () => { await excluirDe('fixos', x.id); fecharFolha(); render(); };
  });
};
/* ---------- backup ---------- */
function pedirSenhaNova() {
  return new Promise(ok => {
    abrirFolha(`${topoFolha('Senha do backup')}
      <p class="nota" style="margin-bottom:12px">O arquivo de backup fica trancado com esta senha. <strong>Anote num lugar seguro:</strong> sem ela, o backup não abre em outro celular.</p>
      <label class="campo"><span>Senha (mínimo 6 caracteres)</span><input id="s-1" type="text" autocomplete="off" autocapitalize="off"></label>
      <label class="campo"><span>Repita a senha</span><input id="s-2" type="text" autocomplete="off" autocapitalize="off"></label>
      <div class="botoes"><button class="btn primario" id="s-ok">Guardar senha</button></div>`, f => {
      setTimeout(() => $('#s-1', f).focus(), 300);
      $('#s-ok', f).onclick = async () => {
        const a = $('#s-1', f).value, b = $('#s-2', f).value;
        if (a.length < 6) { aviso('Use pelo menos 6 caracteres.'); return; }
        if (a !== b) { aviso('As duas senhas estão diferentes.'); return; }
        await ajustar('senhaBackup', a); fecharFolha(); ok(a);
      };
    });
  });
}
ACOES['ver-senha'] = () => {
  abrirFolha(`${topoFolha('Senha do backup')}<p class="cartao pad" style="font-size:20px;font-weight:600;letter-spacing:.05em;user-select:all">${esc(E.aj.senhaBackup)}</p>
    <p class="nota mt">Trocar a senha vale para os próximos backups. Os antigos continuam abrindo com a senha antiga.</p>
    <div class="botoes"><button class="btn secundario" id="s-trocar">Trocar senha</button></div>`, f => { $('#s-trocar', f).onclick = () => pedirSenhaNova(); });
};
ACOES.backup = async () => {
  const senha = E.aj.senhaBackup || await pedirSenhaNova();
  if (!senha) return;
  carregando('Preparando o backup…');
  try {
    const blob = await db.gerarBackup(senha);
    const nome = `clinica-backup-${hoje()}.clinica`;
    const arquivo = new File([blob], nome, { type: 'application/octet-stream' });
    fecharFolha();
    let ok = false;
    if (navigator.canShare?.({ files: [arquivo] })) {
      try { await navigator.share({ files: [arquivo], title: 'Backup da Clínica' }); ok = true; }
      catch (e) { if (e.name === 'AbortError') { aviso('Backup cancelado.'); return; } }
    }
    if (!ok) { baixar(blob, nome); ok = true; }
    await ajustar('ultimoBackup', new Date().toISOString());
    render(); aviso('Backup feito ✓ Guarde o arquivo no Drive ou no iCloud.');
  } catch (e) { fecharFolha(); aviso('Não deu para fazer o backup: ' + e.message); }
};
async function restaurar(arquivo) {
  const senha = await new Promise(ok => abrirFolha(`${topoFolha('Restaurar backup')}
    <p class="nota" style="margin-bottom:12px">Os dados do arquivo são juntados aos deste celular. Nada é apagado: fica sempre a versão mais nova de cada registro.</p>
    <label class="campo"><span>Senha do backup</span><input id="r-senha" type="text" autocomplete="off" autocapitalize="off" value="${esc(E.aj.senhaBackup)}"></label>
    <div class="botoes"><button class="btn primario" id="r-ok">Restaurar</button></div>`, f => { $('#r-ok', f).onclick = () => { const s = $('#r-senha', f).value; fecharFolha(); ok(s); }; }));
  if (!senha) return;
  carregando('Restaurando…');
  try {
    const dados = await db.lerBackup(arquivo, senha);
    const n = await db.restaurarBackup(dados);
    if (!E.aj.senhaBackup) await db.gravarAjuste('senhaBackup', senha);
    await carregar(); fecharFolha(); render(); aviso(`Backup restaurado ✓ (${n} registros).`);
  } catch (e) { fecharFolha(); aviso(e.message); }
}

/* ---------- PIN (tela de privacidade) ---------- */
const hashPin = pin => db.hashTexto('clinica-rebeca:' + pin);
function teclado(ao) {
  const t = $('#trava-teclado');
  t.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => `<button type="button" class="${k === '' ? 'vazio' : k === '⌫' ? 'apagar' : ''}" data-k="${k}">${k === '⌫' ? 'apagar' : k}</button>`).join('');
  let digitado = '';
  const pontos = () => $$('#trava-pontos i').forEach((i, n) => i.classList.toggle('cheio', n < digitado.length));
  t.onclick = async e => {
    const k = e.target.closest('[data-k]')?.dataset.k;
    if (k === undefined || k === '') return;
    if (k === '⌫') digitado = digitado.slice(0, -1); else if (digitado.length < 4) digitado += k;
    pontos();
    if (digitado.length === 4) { const d = digitado; digitado = ''; setTimeout(pontos, 150); await ao(d); }
  };
  pontos();
}
function errarPin() { const p = $('#trava-pontos'); p.classList.remove('erro'); void p.offsetWidth; p.classList.add('erro'); }
function travar() {
  if (!E.aj.pinHash) return;
  $('#trava').hidden = false; $('#trava-texto').textContent = 'Digite o PIN';
  teclado(async pin => { if (await hashPin(pin) === E.aj.pinHash) $('#trava').hidden = true; else errarPin(); });
}
function criarPin() {
  let primeiro = null;
  $('#trava').hidden = false; $('#trava-texto').textContent = 'Escolha um PIN de 4 números';
  teclado(async pin => {
    if (!primeiro) { primeiro = pin; $('#trava-texto').textContent = 'Repita o PIN'; return; }
    if (pin !== primeiro) { primeiro = null; errarPin(); $('#trava-texto').textContent = 'Não bateu. Escolha de novo'; return; }
    await ajustar('pinHash', await hashPin(pin));
    $('#trava').hidden = true; aviso('PIN ligado.');
  });
}
let escondidoEm = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) escondidoEm = Date.now();
  else {
    if (E.aj.pinHash && Date.now() - escondidoEm > 2 * 60_000) travar();
    if (location.hash === '' || location.hash === '#inicio') render(); // o dia pode ter virado
  }
});

/* ---------- montar cada tela depois de desenhar ---------- */
function montarTela(aba) {
  $('#topo-sub').textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  if (aba === 'pacientes') {
    const b = $('#busca-pac');
    b.oninput = () => { UI.buscaPac = b.value; const pos = b.selectionStart; render(); const nb = $('#busca-pac'); nb.focus(); nb.setSelectionRange(pos, pos); };
  }
  if (aba === 'resumo') montarGrafico();
  if (aba === 'ajustes') montarAjustes();
  if (aba === 'precos') montarPrecos();
}

/* ---------- começo ---------- */
async function iniciar() {
  try {
    await carregar();
  } catch (e) {
    tela.innerHTML = `<div class="cartao pad"><p><strong>Não consegui abrir o banco de dados deste aparelho.</strong></p><p class="nota mt">${esc(e.message)}. Se estiver numa aba anônima, abra numa aba normal.</p></div>`;
    return;
  }
  /* endereço antigo sem nada lançado: vai direto para o novo */
  if (window.CLINICA_NOVO_ENDERECO && !E.atendimentos.length && !E.despesas.length && !E.pacientes.length) {
    location.replace(window.CLINICA_NOVO_ENDERECO);
    return;
  }
  if (!E.aj.insumosIniciados) {
    for (const x of INSUMOS_PADRAO) if (!E.insumos.some(i => i.id === x.id)) await salvarEm('insumos', { ...x });
    await ajustar('insumosIniciados', true);
  }
  if (!E.aj.fixosIniciados) {
    for (const x of FIXOS_PADRAO) await salvarEm('fixos', { ...x });
    await ajustar('fixosIniciados', true);
  }
  /* prévia: preenche com dados de exemplo na primeira vez */
  if (window.CLINICA_DEMO) {
    try {
      const demo = await import('./demo.js');
      /* exemplo novo publicado: troca o exemplo antigo guardado neste navegador */
      if (E.aj.demoVersao !== demo.VERSAO_EXEMPLO) {
        await db.esvaziarDados();
        await ajustar('insumosIniciados', true);
        for (const x of FIXOS_PADRAO) await db.salvar('fixos', { ...x });
        await demo.semearExemplo();
        await ajustar('demoVersao', demo.VERSAO_EXEMPLO);
        await carregar();
      }
    } catch (e) { console.warn('exemplo', e); }
  }
  db.pedirPersistencia();
  travar();
  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
iniciar();
