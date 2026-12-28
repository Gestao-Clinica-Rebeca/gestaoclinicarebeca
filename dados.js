/* =====================================================================
   CLÍNICA · dados fixos e utilidades (sem nada de navegador aqui,
   para poder ser testado no Node também)
   ===================================================================== */

/* ---------- Categorias de despesa ----------
   grupo: 'variavel' (ligado ao atendimento), 'fixa' (todo mês),
          'outros' (marketing, impostos, manutenção), 'investimento' (cursos e reinvestimento:
          saem do lucro, não entram no custo), 'retirada' (pró-labore: também sai do lucro) */
export const CATEGORIAS = [
  { id: 'toxina',       nome: 'Toxina botulínica',            grupo: 'variavel', icone: '💉',
    chaves: ['botox', 'toxina', 'botulinica', 'dysport', 'xeomin', 'botulift', 'nabota', 'prosigne'] },
  { id: 'preenchedor',  nome: 'Ácido hialurônico e bioestimulador', grupo: 'variavel', icone: '💧',
    chaves: ['acido hialuronico', 'hialuronico', 'preenchedor', 'bioestimulador', 'sculptra', 'radiesse', 'skinbooster', 'fio de pdo', 'fios de pdo', 'canula', 'hialuronidase', 'enzima'] },
  { id: 'material',     nome: 'Materiais odontológicos',      grupo: 'variavel', icone: '🦷',
    chaves: ['material', 'materiais', 'resina', 'anestesico', 'anestesia', 'broca', 'ionomero', 'adesivo', 'fio de sutura', 'sutura', 'amalgama', 'flúor', 'fluor', 'pasta profilatica', 'clareador', 'agulha', 'carpule'] },
  { id: 'descartaveis', nome: 'Descartáveis, EPI e esterilização', grupo: 'variavel', icone: '🧤',
    chaves: ['luva', 'luvas', 'mascara', 'gaze', 'algodao', 'sugador', 'touca', 'avental', 'descartavel', 'descartaveis', 'epi', 'esterilizacao', 'grau cirurgico', 'envelope', 'alcool', 'babador'] },
  { id: 'laboratorio',  nome: 'Laboratório / protético',      grupo: 'variavel', icone: '🔬',
    chaves: ['laboratorio', 'protetico', 'protese', 'coroa', 'placa'] },
  { id: 'aluguel',      nome: 'Aluguel',                      grupo: 'fixa', icone: '🏠', chaves: ['aluguel'] },
  { id: 'condominio',   nome: 'Condomínio e IPTU',            grupo: 'fixa', icone: '🏢', chaves: ['condominio', 'iptu'] },
  { id: 'contas',       nome: 'Luz, água, internet e telefone', grupo: 'fixa', icone: '💡',
    chaves: ['luz', 'energia', 'agua', 'internet', 'telefone', 'celular', 'wifi', 'gas'] },
  { id: 'pessoal',      nome: 'Secretária, auxiliar e limpeza', grupo: 'fixa', icone: '👩‍💼',
    chaves: ['secretaria', 'auxiliar', 'asb', 'salario', 'funcionaria', 'funcionario', 'diarista', 'faxina', 'limpeza da clinica', 'vale transporte'] },
  { id: 'contador',     nome: 'Contador',                     grupo: 'fixa', icone: '📒', chaves: ['contador', 'contabilidade', 'contabil'] },
  { id: 'software',     nome: 'Sistemas e assinaturas',       grupo: 'fixa', icone: '📱', chaves: ['software', 'sistema', 'assinatura', 'aplicativo', 'app'] },
  { id: 'manutencao',   nome: 'Equipamentos e manutenção',    grupo: 'outros', icone: '🛠️',
    chaves: ['equipamento', 'manutencao', 'conserto', 'autoclave', 'compressor', 'cadeira', 'reparo', 'tecnico'] },
  { id: 'marketing',    nome: 'Marketing e Instagram',        grupo: 'outros', icone: '📣',
    chaves: ['marketing', 'instagram', 'anuncio', 'anuncios', 'trafego', 'fotografo', 'panfleto', 'impulsionamento', 'social media'] },
  { id: 'impostos',     nome: 'Impostos, CRO e taxas',        grupo: 'outros', icone: '🧾',
    chaves: ['imposto', 'impostos', 'das', 'simples nacional', 'iss', 'inss', 'carne leao', 'cro', 'anuidade', 'alvara', 'seguro'] },
  { id: 'cursos',       nome: 'Cursos e congressos',          grupo: 'investimento', icone: '🎓', chaves: ['curso', 'cursos', 'curso de', 'curso do', 'curso da', 'congresso', 'especializacao', 'mentoria', 'pos graduacao'] },
  { id: 'reinvestimento', nome: 'Reinvestimento na clínica',   grupo: 'investimento', icone: '🌱',
    chaves: ['reinvestimento', 'reinvestir', 'investimento', 'reforma', 'equipamento novo', 'aparelho novo', 'laser', 'ultrassom', 'moveis'] },
  { id: 'outros',       nome: 'Outros',                       grupo: 'outros', icone: '📦', chaves: [] },
  { id: 'retirada',     nome: 'Retirada pessoal (pró-labore)', grupo: 'retirada', icone: '👛', chaves: ['retirada', 'pro labore', 'prolabore'] }
];
export const CATEGORIA = Object.fromEntries(CATEGORIAS.map(c => [c.id, c]));

/* ---------- Procedimentos ----------
   retornoDias: sugestão de quando voltar a falar com o paciente (editável em Ajustes).
   Fontes: bulas de toxina (não reaplicar antes de 3 meses; usual 4–6), SBCP (AH 6–12+ meses),
   Manual MSD (profilaxia 6 meses), sutura de siso 7–10 dias. */
export const PROCEDIMENTOS_PADRAO = [
  { id: 'botox',        nome: 'Botox (toxina)',         area: 'estetica', retornoDias: 120, valor: 0, tempoMin: 30, ficha: [{ insumo: 'toxina', qtd: 50 }, { insumo: 'agulha', qtd: 2 }], chaves: ['botox', 'toxina', 'botulinica'] },
  { id: 'labial',       nome: 'Preenchimento labial',   area: 'estetica', retornoDias: 270, valor: 0, tempoMin: 45, ficha: [{ insumo: 'ah', qtd: 1 }, { insumo: 'canula', qtd: 1 }, { insumo: 'agulha', qtd: 2 }], chaves: ['preenchimento labial', 'labial', 'labio', 'labios', 'boca', 'preenchimento'] },
  { id: 'harmonizacao', nome: 'Harmonização facial',    area: 'estetica', retornoDias: 150, valor: 0, tempoMin: 90, ficha: [{ insumo: 'ah', qtd: 3 }, { insumo: 'canula', qtd: 2 }, { insumo: 'agulha', qtd: 4 }], chaves: ['harmonizacao', 'harmonizar', 'full face', 'mandibula', 'mento', 'olheira', 'bigode chines', 'malar'] },
  { id: 'bioestimulador', nome: 'Bioestimulador',       area: 'estetica', retornoDias: 45,  valor: 0, tempoMin: 45, ficha: [{ insumo: 'bio', qtd: 1 }, { insumo: 'canula', qtd: 1 }, { insumo: 'agulha', qtd: 2 }], chaves: ['bioestimulador', 'sculptra', 'radiesse', 'colageno'] },
  { id: 'skinbooster',  nome: 'Skinbooster',            area: 'estetica', retornoDias: 30,  valor: 0, tempoMin: 40, ficha: [{ insumo: 'skin', qtd: 1 }, { insumo: 'agulha', qtd: 3 }], chaves: ['skinbooster', 'skin booster'] },
  { id: 'limpeza',      nome: 'Limpeza (profilaxia)',   area: 'odonto',   retornoDias: 180, valor: 0, tempoMin: 50, ficha: [], chaves: ['limpeza', 'profilaxia', 'tartaro', 'raspagem'] },
  { id: 'siso',         nome: 'Extração de siso',       area: 'odonto',   retornoDias: 7,   valor: 0, tempoMin: 60, ficha: [{ insumo: 'anestesico', qtd: 3 }], chaves: ['siso', 'extracao', 'extrai', 'extraí', 'exodontia', 'arranquei', 'tirei o dente', 'tirar o dente'] },
  { id: 'restauracao',  nome: 'Restauração',            area: 'odonto',   retornoDias: 180, valor: 0, tempoMin: 50, ficha: [{ insumo: 'anestesico', qtd: 1 }, { insumo: 'resina', qtd: 0.1 }], chaves: ['restauracao', 'restaurei', 'restaurar', 'obturacao', 'carie'] },
  { id: 'clareamento',  nome: 'Clareamento',            area: 'odonto',   retornoDias: 180, valor: 0, tempoMin: 60, ficha: [{ insumo: 'clareador', qtd: 1 }], chaves: ['clareamento', 'clarear', 'clareei'] },
  { id: 'canal',        nome: 'Canal (endodontia)',     area: 'odonto',   retornoDias: 30,  valor: 0, tempoMin: 90, ficha: [{ insumo: 'anestesico', qtd: 2 }], chaves: ['canal', 'endodontia'] },
  { id: 'consulta',     nome: 'Consulta / avaliação',   area: 'odonto',   retornoDias: 180, valor: 0, tempoMin: 30, ficha: [], chaves: ['consulta', 'avaliacao', 'avaliei', 'revisao'] },
  { id: 'outro_est',    nome: 'Outro (estética)',       area: 'estetica', retornoDias: 90,  valor: 0, tempoMin: 45, ficha: [], chaves: [] },
  { id: 'outro_odo',    nome: 'Outro (odontologia)',    area: 'odonto',   retornoDias: 180, valor: 0, tempoMin: 45, ficha: [], chaves: [] }
];

/* ---------- Estoque: insumos que já vêm na lista ----------
   unidade = como se gasta no atendimento; porEmbalagem = quantas unidades vêm em cada compra.
   custoRef = preço de varejo encontrado em dez/2026 (só para a precificação funcionar no primeiro dia;
   a primeira compra lançada substitui). */
export const INSUMOS_PADRAO = [
  { id: 'toxina',     nome: 'Toxina botulínica',          categoria: 'toxina',      embalagem: 'frasco', porEmbalagem: 100, unidade: 'U',       minimo: 100, custoRef: 1534, chaves: ['botox', 'toxina', 'botulinica', 'dysport', 'xeomin', 'botulift', 'nabota', 'prosigne', 'botulim'] },
  { id: 'ah',         nome: 'Ácido hialurônico (preenchedor)', categoria: 'preenchedor', embalagem: 'seringa', porEmbalagem: 1, unidade: 'seringa', minimo: 2, custoRef: 400, chaves: ['acido hialuronico', 'hialuronico', 'preenchedor', 'rennova', 'restylane', 'juvederm', 'belotero', 'seringa'] },
  { id: 'bio',        nome: 'Bioestimulador de colágeno', categoria: 'preenchedor', embalagem: 'frasco', porEmbalagem: 1,   unidade: 'frasco',  minimo: 1,   custoRef: 0, chaves: ['bioestimulador', 'sculptra', 'radiesse', 'elleva', 'diamond', 'colageno', 'pdlla', 'hidroxiapatita'] },
  { id: 'skin',       nome: 'Skinbooster',                categoria: 'preenchedor', embalagem: 'seringa', porEmbalagem: 1,  unidade: 'seringa', minimo: 1,   custoRef: 0, chaves: ['skinbooster', 'skin booster', 'profhilo'] },
  { id: 'agulha',     nome: 'Agulhas',                    categoria: 'descartaveis', embalagem: 'caixa', porEmbalagem: 100, unidade: 'un',      minimo: 20,  custoRef: 0, chaves: ['agulha', 'agulhas'] },
  { id: 'canula',     nome: 'Cânulas',                    categoria: 'preenchedor', embalagem: 'caixa',  porEmbalagem: 10,  unidade: 'un',      minimo: 3,   custoRef: 0, chaves: ['canula', 'canulas'] },
  { id: 'anestesico', nome: 'Anestésico (tubetes)',       categoria: 'material',    embalagem: 'caixa',  porEmbalagem: 50,  unidade: 'tubete',  minimo: 10,  custoRef: 0, chaves: ['anestesico', 'anestesia', 'lidocaina', 'articaina', 'mepivacaina', 'tubete', 'tubetes', 'carpule'] },
  { id: 'resina',     nome: 'Resina composta',            categoria: 'material',    embalagem: 'seringa', porEmbalagem: 1,  unidade: 'seringa', minimo: 2,   custoRef: 0, chaves: ['resina'] },
  { id: 'clareador',  nome: 'Gel clareador (kit)',        categoria: 'material',    embalagem: 'kit',    porEmbalagem: 1,   unidade: 'kit',     minimo: 1,   custoRef: 0, chaves: ['clareador', 'gel clareador', 'peroxido'] }
];

/* ---------- Referência de mercado (preço ao paciente, por sessão) ----------
   Pesquisa de dez/2026. Faixas largas: cidade, marca do produto e quantidade mudam muito o preço.
   "estimativa" = não achei fonte de 2026 confiável; é uma faixa de partida para conferir na sua cidade. */
export const REFERENCIAS = {
  botox:          { acessivel: [600, 1000],   premium: [1800, 3000],  obs: 'R$ 25–40 por unidade; rosto completo R$ 1.000–3.000 em clínica média/alta', fonte: 'Catraca Livre, 2026' },
  labial:         { acessivel: [900, 1300],   premium: [2000, 3500],  obs: 'por seringa de 1 ml', fonte: 'Catraca Livre, 2026 (R$ 1.300–2.500 a seringa)' },
  harmonizacao:   { acessivel: [3000, 5000],  premium: [8000, 15000], obs: 'full face; depende de quantas seringas', fonte: 'Plusdin, mar/2026 (R$ 2.000–15.000+)' },
  bioestimulador: { acessivel: [1500, 2200],  premium: [2800, 4500],  obs: 'por frasco (Sculptra, Radiesse, Elleva)', fonte: 'estimativa' },
  skinbooster:    { acessivel: [600, 1000],   premium: [1500, 2500],  obs: 'por sessão', fonte: 'estimativa' },
  limpeza:        { acessivel: [150, 250],    premium: [350, 600],    obs: 'convênios pagam R$ 136–336 em 2026', fonte: 'tabelas PF e MPU, 2026' },
  siso:           { acessivel: [300, 600],    premium: [900, 2000],   obs: 'por dente; incluso custa mais', fonte: 'estimativa' },
  restauracao:    { acessivel: [150, 250],    premium: [350, 700],    obs: 'resina; convênios pagam R$ 98–196', fonte: 'tabela MPU, 2026' },
  clareamento:    { acessivel: [800, 1200],   premium: [2000, 3000],  obs: 'de consultório', fonte: 'Tupi FM, 2026 (R$ 800–3.000+)' },
  canal:          { acessivel: [600, 900],    premium: [1500, 2500],  obs: 'por dente', fonte: 'estimativa' },
  consulta:       { acessivel: [100, 200],    premium: [300, 500],    obs: 'avaliação', fonte: 'Cronoshare (R$ 170–400)' }
};

export const AREAS = { estetica: 'Estética', odonto: 'Odontologia' };

/* ---------- Formas de pagamento ----------
   A entrada (ex.: 30% no Pix) não paga taxa; a taxa vale só sobre o resto. */
export const PAGAMENTOS = [
  { id: 'pix',      nome: 'Pix' },
  { id: 'dinheiro', nome: 'Dinheiro' },
  { id: 'debito',   nome: 'Débito' },
  { id: 'credito',  nome: 'Crédito' },
  { id: 'boleto',   nome: 'Boleto' }
];
export const nomePagamento = id => id === 'parcelado' ? 'Crédito' : (PAGAMENTOS.find(p => p.id === id)?.nome || '');
/* Taxas da maquininha da Rebeca (dez/2026). credito[0] = 1x … credito[9] = 10x. Boleto: R$ por boleto. */
export const TARIFAS_PADRAO = {
  debito: 1.5,
  credito: [3.59, 4.64, 5.54, 6.46, 7.38, 8.32, 9.26, 10.22, 11.19, 12.18],
  boleto: 2.5,
  entradaBoleto: 30
};
export function taxaCredito(tarifas, parcelas) {
  const t = tarifas.credito || TARIFAS_PADRAO.credito;
  const n = Math.max(1, Math.min(parseInt(parcelas) || 1, t.length));
  return t[n - 1] ?? t.at(-1);
}
/* Quanto a maquininha / o banco fica de um atendimento */
export function calcularTaxa({ valor, pagamento, parcelas, entrada }, tarifas = TARIFAS_PADRAO) {
  const v = Number(valor) || 0;
  const ent = Math.min(v, Math.max(0, Number(entrada) || 0));
  const resto = v - ent;
  let taxa = 0, texto = '';
  if (pagamento === 'credito' || pagamento === 'parcelado') {
    const n = parseInt(parcelas) || 1, p = taxaCredito(tarifas, n);
    taxa = resto * p / 100; texto = `crédito ${n}x: ${String(p).replace('.', ',')}%`;
  } else if (pagamento === 'debito') {
    taxa = resto * (tarifas.debito || 0) / 100; texto = `débito: ${String(tarifas.debito || 0).replace('.', ',')}%`;
  } else if (pagamento === 'boleto') {
    const n = parseInt(parcelas) || 1;
    taxa = resto > 0 ? n * (tarifas.boleto || 0) : 0; texto = `${n} boleto${n > 1 ? 's' : ''} × ${brl(tarifas.boleto || 0)}`;
  }
  taxa = Math.round(taxa * 100) / 100;
  return { taxa, liquido: Math.round((v - taxa) * 100) / 100, entrada: ent, resto, texto };
}
/* Preço que deixa o MESMO líquido do Pix, com a taxa embutida (repassada ao paciente).
   Cartão com entrada p no Pix: total × (p + (1 − p)(1 − taxa)) = base. Boleto: base + R$ por boleto. */
export function precoRepassado(base, { pagamento, parcelas, entradaPct = 0 }, tarifas = TARIFAS_PADRAO) {
  const b = Number(base) || 0;
  const p = Math.min(1, Math.max(0, (Number(entradaPct) || 0) / 100));
  let total = b;
  if (pagamento === 'credito' || pagamento === 'parcelado') total = b / (1 - (1 - p) * taxaCredito(tarifas, parcelas) / 100);
  else if (pagamento === 'debito') total = b / (1 - (1 - p) * (tarifas.debito || 0) / 100);
  else if (pagamento === 'boleto') total = b + (parseInt(parcelas) || 1) * (tarifas.boleto || 0);
  return Math.round(total * 100) / 100;
}
/* taxa em R$ de um atendimento já salvo (os antigos guardavam só a %) */
export const taxaDe = a => a.taxaValor ?? ((a.valor || 0) * (a.taxa || 0) / 100);

/* Custos fixos que já vêm na lista (ela coloca os valores) */
export const FIXOS_PADRAO = [
  { descricao: 'Aluguel',    categoria: 'aluguel',    valor: 0, dia: 10 },
  { descricao: 'Condomínio', categoria: 'condominio', valor: 0, dia: 10 },
  { descricao: 'Energia',    categoria: 'contas',     valor: 0, dia: 15 },
  { descricao: 'Internet e telefone', categoria: 'contas', valor: 0, dia: 15 },
  { descricao: 'Contador',   categoria: 'contador',   valor: 0, dia: 5 }
];

/* Mensagem de retorno. Não cita o procedimento: a prévia do WhatsApp
   aparece na tela bloqueada e outras pessoas podem ver. */
export const MENSAGEM_PADRAO =
  'Oi, {nome}! Tudo bem? Aqui é a Dra. Rebeca 😊 Já está chegando a hora do seu retorno aqui no consultório. Quer que eu reserve um horário para você? Me fala o melhor dia.';

/* ---------- Dinheiro ---------- */
const fmtBRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const brl = v => fmtBRL.format(Number(v) || 0);
export const brlCurto = v => {
  const n = Number(v) || 0;
  if (Math.abs(n) >= 1e6) return 'R$ ' + (n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi';
  if (Math.abs(n) >= 1e4) return 'R$ ' + (n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
  return brl(n);
};
export const pct = v => (Number.isFinite(v) ? (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%' : '—');
/* "1.234,56" ou "1234.56" → 1234.56 */
export function numeroDe(texto) {
  if (typeof texto === 'number') return texto;
  let s = String(texto || '').replace(/[^\d,.-]/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

/* ---------- Datas (sempre 'AAAA-MM-DD', no fuso do aparelho) ---------- */
const dois = n => String(n).padStart(2, '0');
export const isoDe = d => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
export const dataDe = iso => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d); };
export const hoje = () => isoDe(new Date());
export const somaDias = (iso, n) => { const d = dataDe(iso); d.setDate(d.getDate() + n); return isoDe(d); };
export const somaMeses = (iso, n) => {
  const d = dataDe(iso); const dia = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(dia, ultimo)); return isoDe(d);
};
export const diasEntre = (a, b) => Math.round((dataDe(b) - dataDe(a)) / 864e5);
export const mesDe = iso => iso.slice(0, 7);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const nomeMes = ym => { const [a, m] = ym.split('-').map(Number); return `${MESES[m - 1]} de ${a}`; };
export const nomeMesCurto = ym => MESES[Number(ym.slice(5, 7)) - 1].slice(0, 3);
export const somaMesYM = (ym, n) => somaMeses(ym + '-01', n).slice(0, 7);
export const dataCurta = iso => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '';
export const dataLonga = iso => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '';
export function quando(iso, base = hoje()) {
  const d = diasEntre(base, iso);
  if (d === 0) return 'hoje';
  if (d === 1) return 'amanhã';
  if (d === -1) return 'ontem';
  if (d < 0) return `há ${-d} dias`;
  if (d < 60) return `em ${d} dias`;
  return `em ${Math.round(d / 30)} meses`;
}
/* "120 dias" → texto amigável */
export function textoPrazo(dias) {
  if (dias % 30 === 0 && dias >= 30) { const m = dias / 30; return m === 1 ? '1 mês' : `${m} meses`; }
  if (dias % 7 === 0 && dias >= 7 && dias < 60) { const s = dias / 7; return s === 1 ? '1 semana' : `${s} semanas`; }
  return dias === 1 ? '1 dia' : `${dias} dias`;
}

/* ---------- Texto ---------- */
export const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const primeiroNome = nome => String(nome || '').trim().split(/\s+/)[0] || '';
export const capitalizar = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
/* Telefone → só dígitos com 55 na frente (para o wa.me) */
export function telefoneWhats(tel) {
  let d = String(tel || '').replace(/\D/g, '');
  if (!d) return '';
  d = d.replace(/^0+/, '');
  if (d.length === 10 || d.length === 11) d = '55' + d;
  return d;
}
export function telefoneBonito(tel) {
  const d = String(tel || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return tel || '';
}

/* ---------- Contas do mês ----------
   Receita = valor cobrado nos atendimentos (competência: data do atendimento).
   Taxas = maquininha e boletos de cada atendimento.
   Despesas = custos da clínica (fixos, do atendimento e outros).
   Lucro líquido = receita − taxas − despesas. Margem = lucro ÷ receita.
   Pró-labore (retirada), cursos e reinvestimento NÃO são custo: saem do lucro e aparecem na divisão. */
const GRUPOS_FORA = new Set(['retirada', 'investimento']);
export function contasDoMes(ym, atendimentos, despesas) {
  const at = atendimentos.filter(a => !a.excluido && mesDe(a.data) === ym);
  const de = despesas.filter(d => !d.excluido && mesDe(d.data) === ym);
  const grupo = d => CATEGORIA[d.categoria]?.grupo;
  const receita = soma(at, a => a.valor);
  const taxas = soma(at, taxaDe);
  const operacionais = de.filter(d => !GRUPOS_FORA.has(grupo(d)));
  const despesa = soma(operacionais, d => d.valor);
  const fixas = soma(operacionais.filter(d => grupo(d) === 'fixa'), d => d.valor);
  const retiradas = soma(de.filter(d => grupo(d) === 'retirada'), d => d.valor);
  const cursos = soma(de.filter(d => d.categoria === 'cursos'), d => d.valor);
  const reinvestido = soma(de.filter(d => d.categoria === 'reinvestimento'), d => d.valor);
  const lucro = Math.round((receita - taxas - despesa) * 100) / 100;
  const margem = receita > 0 ? lucro / receita : NaN;
  const aReceber = soma(at.filter(a => a.status === 'a_receber'), a => (a.valor || 0) - (a.entrada || 0));
  const aPagar = soma(de.filter(d => d.status === 'a_pagar'), d => d.valor);
  const qtd = at.length;
  const ticket = qtd ? receita / qtd : 0;
  /* Ponto de equilíbrio em atendimentos: quantos atendimentos pagam todas as despesas,
     usando o ticket médio líquido de taxas e de insumos variáveis do mês. */
  const variaveis = despesa - fixas;
  const contribuicao = qtd ? (receita - taxas - variaveis) / qtd : 0;
  const equilibrio = contribuicao > 0 ? Math.ceil(fixas / contribuicao) : null;
  const porArea = { estetica: 0, odonto: 0 };
  const porProc = {};
  const porPagamento = {};
  for (const a of at) {
    porArea[a.area] = (porArea[a.area] || 0) + (a.valor || 0);
    const p = (porProc[a.procedimento] ||= { qtd: 0, valor: 0, taxas: 0 });
    p.qtd++; p.valor += a.valor || 0; p.taxas += taxaDe(a);
    const pg = a.pagamento === 'parcelado' ? 'credito' : (a.pagamento || 'pix');
    const q = (porPagamento[pg] ||= { qtd: 0, valor: 0, taxas: 0 });
    q.qtd++; q.valor += a.valor || 0; q.taxas += taxaDe(a);
  }
  const porCategoria = {};
  for (const d of operacionais) porCategoria[d.categoria] = (porCategoria[d.categoria] || 0) + (d.valor || 0);
  return { receita, taxas, despesa, fixas, variaveis, retiradas, cursos, reinvestido, lucro, margem, aReceber, aPagar, qtd, ticket, equilibrio, porArea, porProc, porPagamento, porCategoria };
}
const soma = (lista, f) => Math.round(lista.reduce((s, x) => s + (Number(f(x)) || 0), 0) * 100) / 100;

/* ---------- Estoque ----------
   Saldo = compras (despesas ligadas ao insumo) − o que foi usado nos atendimentos + acertos de contagem.
   Nada é guardado à parte: o saldo sempre bate com os lançamentos. */
export function saldoEstoque(insumo, { despesas = [], atendimentos = [], movimentos = [] }) {
  let entra = 0, sai = 0, acerto = 0;
  for (const d of despesas) if (!d.excluido && d.insumoId === insumo.id) entra += (Number(d.qtdCompra) || 0) * (d.porEmbalagem || insumo.porEmbalagem || 1);
  for (const a of atendimentos) if (!a.excluido) for (const u of a.insumos || []) if (u.id === insumo.id) sai += Number(u.qtd) || 0;
  for (const m of movimentos) if (!m.excluido && m.insumoId === insumo.id) acerto += Number(m.qtd) || 0;
  return Math.round((entra - sai + acerto) * 100) / 100;
}
/* Custo de uma unidade (U, ml, un…): média das compras lançadas; sem compra, o preço informado ou o de referência */
export function custoUnidade(insumo, despesas = []) {
  let valor = 0, unidades = 0;
  for (const d of despesas) if (!d.excluido && d.insumoId === insumo.id && d.qtdCompra > 0) {
    valor += Number(d.valor) || 0; unidades += d.qtdCompra * (d.porEmbalagem || insumo.porEmbalagem || 1);
  }
  if (unidades > 0) return { valor: valor / unidades, origem: 'compras' };
  const emb = Number(insumo.custoEmbalagem) || 0;
  if (emb > 0) return { valor: emb / (insumo.porEmbalagem || 1), origem: 'informado' };
  if (insumo.custoRef > 0) return { valor: insumo.custoRef / (insumo.porEmbalagem || 1), origem: 'referencia' };
  return { valor: 0, origem: 'sem' };
}

/* ---------- Precificação ----------
   Hora clínica = (custos fixos do mês + pró-labore que ela quer tirar) ÷ horas de atendimento no mês.
   Custo do procedimento = material + tempo × hora clínica.
   Preço sugerido = custo ÷ (1 − imposto − margem), para receber no Pix.
   No cartão, o preço que deixa o mesmo líquido = preço ÷ (1 − taxa). */
export function horaClinica({ fixos, proLabore, horasMes }) {
  const h = Number(horasMes) || 0;
  return {
    soFixos: h ? (fixos || 0) / h : 0,
    comProLabore: h ? ((fixos || 0) + (proLabore || 0)) / h : 0
  };
}
export function precificar(p, { custoInsumo, hora, impostoPct = 0, margemPct = 30, tarifas = TARIFAS_PADRAO }) {
  const material = (p.ficha || []).reduce((s, f) => s + (Number(f.qtd) || 0) * (custoInsumo(f.insumo) || 0), 0) + (Number(p.materialExtra) || 0);
  const tempo = (Number(p.tempoMin) || 0) / 60 * hora;
  const custo = material + tempo;
  const imp = (Number(impostoPct) || 0) / 100, mg = (Number(margemPct) || 0) / 100;
  const minimo = imp < 1 ? custo / (1 - imp) : 0;
  const sugerido = imp + mg < 1 ? custo / (1 - imp - mg) : 0;
  const t10 = taxaCredito(tarifas, 10) / 100, t1 = taxaCredito(tarifas, 1) / 100;
  const preco = Number(p.valor) || 0;
  /* quanto sobra de cada atendimento, depois de material, hora, imposto e taxa */
  const sobra = taxa => preco ? preco * (1 - imp - taxa) - custo : 0;
  return {
    material, tempo, custo, minimo, sugerido,
    sugerido1x: sugerido / (1 - t1), sugerido10x: sugerido / (1 - t10),
    preco,
    lucroPix: sobra(0), lucro1x: sobra(t1), lucro10x: sobra(t10),
    margemPix: preco ? sobra(0) / preco : NaN, margem10x: preco ? sobra(t10) / preco : NaN,
    lucroHora: preco && p.tempoMin ? (preco * (1 - imp) - material) / (p.tempoMin / 60) : 0
  };
}

/* ---------- Divisão do lucro ----------
   Do lucro líquido do mês: primeiro o pró-labore, depois reinvestimento e cursos; o resto fica de reserva.
   Cada parte pode ser em % do lucro ou valor fixo em R$. */
export const DIVISAO_PADRAO = {
  proLabore: { modo: '%', valor: 60 },
  reinvestimento: { modo: '%', valor: 15 },
  cursos: { modo: '%', valor: 10 }
};
export function dividirLucro(lucro, divisao = DIVISAO_PADRAO) {
  let resta = Math.max(0, lucro);
  const parte = k => {
    const d = divisao[k] || DIVISAO_PADRAO[k];
    const v = d.modo === 'R$' ? Number(d.valor) || 0 : Math.max(0, lucro) * (Number(d.valor) || 0) / 100;
    const real = Math.min(v, resta); resta -= real;
    return { meta: Math.round(v * 100) / 100, valor: Math.round(real * 100) / 100, falta: Math.round((v - real) * 100) / 100 };
  };
  const proLabore = parte('proLabore'), reinvestimento = parte('reinvestimento'), cursos = parte('cursos');
  return { proLabore, reinvestimento, cursos, reserva: Math.round(resta * 100) / 100 };
}

/* ---------- Cursos que fazem sentido, pelo histórico ----------
   Regras simples e explicadas: aprofundar o que ela mais faz, abrir o próximo passo natural
   para os mesmos pacientes, e segurança quando usa preenchedor. */
const CURSOS = {
  botox: { nome: 'Toxina avançada: terço inferior, masseter (bruxismo) e hiperidrose', porque: 'é o que você mais faz; usa o mesmo frasco e abre procedimentos novos para as mesmas pacientes' },
  labial: { nome: 'Preenchimento avançado: lábios, mento e mandíbula', porque: 'você já faz muito lábio; o próximo passo aumenta o ticket com o mesmo produto' },
  harmonizacao: { nome: 'Full face e rinomodelação', porque: 'harmonização é o seu ticket mais alto; refinar a técnica sustenta o preço premium' },
  bioestimulador: { nome: 'Protocolos de bioestimulador (corpo, pescoço e colo)', porque: 'bioestimulador tem retorno em 45 dias e pacote de sessões: receita recorrente' },
  skinbooster: { nome: 'Skinbooster e combinação com bioestimulador', porque: 'pacotes combinados fidelizam e aumentam o ticket' },
  limpeza: { nome: 'Clareamento e estética do sorriso', porque: 'quem vem para a limpeza é o seu público de clareamento; ticket bem maior' },
  restauracao: { nome: 'Facetas e lentes em resina', porque: 'você já domina resina; facetas cobram muito mais pela mesma habilidade' },
  siso: { nome: 'Cirurgia oral menor avançada (sisos inclusos)', porque: 'siso incluso cobra 2 a 3 vezes mais que o simples' },
  canal: { nome: 'Endodontia mecanizada', porque: 'reduz o tempo de cadeira e aumenta o lucro por hora' },
  clareamento: { nome: 'Lentes e facetas (estética do sorriso)', porque: 'quem clareia costuma querer o próximo passo' },
  consulta: { nome: 'Gestão e vendas para consultório', porque: 'muitas avaliações: converter mais avaliações em tratamento' }
};
export function sugerirCursos(atendimentos, { procedimentos, lucroHora = {}, base }) {
  const desde = somaDias(base, -180);
  const conta = {};
  for (const a of atendimentos) if (!a.excluido && a.data >= desde) {
    const c = (conta[a.procedimento] ||= { qtd: 0, valor: 0 }); c.qtd++; c.valor += a.valor || 0;
  }
  const nome = id => procedimentos.find(p => p.id === id)?.nome || id;
  const lista = [];
  const ja = new Set();
  const por = k => Object.entries(conta).filter(([id]) => CURSOS[id]).sort((a, b) => b[1][k] - a[1][k]);
  const add = (id, motivo) => { if (ja.has(id) || !CURSOS[id]) return; ja.add(id); lista.push({ curso: CURSOS[id].nome, motivo }); };
  const [maisFeito] = por('qtd');
  if (maisFeito) add(maisFeito[0], `${nome(maisFeito[0])}: ${maisFeito[1].qtd} atendimentos em 6 meses. ${CURSOS[maisFeito[0]].porque}.`);
  const [maisReceita] = por('valor');
  if (maisReceita) add(maisReceita[0], `${nome(maisReceita[0])} trouxe ${brl(maisReceita[1].valor)} em 6 meses. ${CURSOS[maisReceita[0]].porque}.`);
  const melhorHora = Object.entries(lucroHora).filter(([id, v]) => v > 0 && conta[id]).sort((a, b) => b[1] - a[1])[0];
  if (melhorHora) add(melhorHora[0], `${nome(melhorHora[0])} é o que mais rende por hora (${brl(melhorHora[1])}/h). ${CURSOS[melhorHora[0]].porque}.`);
  /* próximo passo: muita toxina e pouco bioestimulador */
  if ((conta.botox?.qtd || 0) >= 5 && (conta.bioestimulador?.qtd || 0) < (conta.botox?.qtd || 0) / 3 && !ja.has('bioestimulador')) {
    ja.add('bioestimulador');
    lista.push({ curso: 'Bioestimuladores de colágeno (Sculptra, Radiesse)', motivo: `Você fez ${conta.botox.qtd} botox e ${conta.bioestimulador?.qtd || 0} bioestimulador em 6 meses: as pacientes de botox são o público natural, com ticket maior.` });
  }
  if ((conta.labial?.qtd || 0) + (conta.harmonizacao?.qtd || 0) > 0) {
    lista.push({ curso: 'Intercorrências em preenchedores (hialuronidase e oclusão vascular)', motivo: 'Você aplica ácido hialurônico. Saber agir numa intercorrência protege a paciente e o seu nome.' });
  }
  if (!lista.length) lista.push({ curso: 'Ainda sem histórico suficiente', motivo: 'Depois de alguns atendimentos lançados, as sugestões aparecem aqui, com o motivo.' });
  return lista.slice(0, 4);
}
