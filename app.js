/* ===================== Utils ===================== */
function uid() {
  return (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2));
}
function fmtMoney(v) {
  return (v < 0 ? '-' : '') + Math.abs(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
// Máscara de valor "estilo caixa eletrônico": só dígitos, os 2 últimos viram centavos.
// Evita o bug do teclado numérico do iOS, que mostra vírgula mas não deixa digitá-la.
function formatAmountDigits(digitsStr) {
  const digits = digitsStr.replace(/\D/g, '');
  if (!digits) return '';
  const padded = digits.padStart(3, '0');
  const intPart = padded.slice(0, -2).replace(/^0+(?=\d)/, '');
  const centsPart = padded.slice(-2);
  const intFormatted = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return intFormatted + ',' + centsPart;
}
function toMaskedAmount(v) {
  if (v === undefined || v === null || v === '') return '';
  if (typeof v === 'string') return v;
  return formatAmountDigits(String(Math.round(v * 100)));
}
function parseMaskedAmount(str) {
  if (!str) return NaN;
  return parseFloat(str.replace(/\./g, '').replace(',', '.'));
}
function todayISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function currentMonthKey() {
  return todayISO().slice(0, 7);
}
function monthKeyOf(dateISO) {
  return dateISO.slice(0, 7);
}
function addMonths(monthKey, n) {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}
function monthLabel(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  const s = d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function dayLabel(dateISO) {
  const d = new Date(dateISO + 'T00:00:00');
  const s = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', weekday: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ===================== Storage ===================== */
const KEYS = { categories: 'gf.categories', cards: 'gf.cards', transactions: 'gf.transactions', installments: 'gf.installments', forecasts: 'gf.forecasts', cardLoads: 'gf.cardLoads' };
function load(key) { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } }
function save(key, arr) { localStorage.setItem(key, JSON.stringify(arr)); }

const DEFAULT_CATEGORIES = [
  { id: uid(), type: 'expense', name: 'Alimentação', icon: '🍔', color: '#ef4444' },
  { id: uid(), type: 'expense', name: 'Transporte', icon: '🚗', color: '#f97316' },
  { id: uid(), type: 'expense', name: 'Moradia', icon: '🏠', color: '#a855f7' },
  { id: uid(), type: 'expense', name: 'Saúde', icon: '⚕️', color: '#ec4899', reembolsavel: true },
  { id: uid(), type: 'expense', name: 'Lazer', icon: '🎮', color: '#06b6d4' },
  { id: uid(), type: 'expense', name: 'Educação', icon: '📚', color: '#3b82f6' },
  { id: uid(), type: 'expense', name: 'Compras', icon: '🛍️', color: '#14b8a6' },
  { id: uid(), type: 'expense', name: 'Assinaturas', icon: '🔁', color: '#8b5cf6' },
  { id: uid(), type: 'expense', name: 'Contas', icon: '🧾', color: '#f59e0b' },
  { id: uid(), type: 'expense', name: 'Outros', icon: '📦', color: '#6b7280' },
  { id: uid(), type: 'income', name: 'Salário', icon: '💰', color: '#22c55e' },
  { id: uid(), type: 'income', name: 'Extra', icon: '✨', color: '#16a34a' },
];

const ICON_CHOICES = ['🍔','🚗','🏠','⚕️','🎮','📚','🛍️','🔁','🧾','📦','💰','✨','🐶','✈️','🎁','💻','🧴','🏋️','🍺','☕','🎓','🧒','🔧','💳'];
const COLOR_CHOICES = ['#ef4444','#f97316','#f59e0b','#84cc16','#22c55e','#14b8a6','#06b6d4','#3b82f6','#6366f1','#8b5cf6','#a855f7','#ec4899','#6b7280'];
const CARD_COLORS = ['#4f46e5','#7c3aed','#0f172a','#0891b2','#be123c','#15803d','#b45309'];

const PAY_METHODS = [
  { id: 'dinheiro', label: 'Dinheiro', icon: '💵' },
  { id: 'pix', label: 'Pix', icon: '⚡' },
  { id: 'debito', label: 'Débito', icon: '💳' },
  { id: 'credito', label: 'Crédito', icon: '🏦' },
];

/* ===================== State ===================== */
const state = {
  tab: 'home',
  month: currentMonthKey(),
  categories: [],
  cards: [],
  transactions: [],
  installments: [],
  forecasts: [],
  cardLoads: [], // cargas de cartões de benefício (Pluxee, Alelo...): {id, cardId, date, amount, description}
  sheet: null, // {type: 'transaction'|'card'|'category'|'forecast', data: {...}}
  catTypeFilter: 'expense',
  openCardId: null,
  lancAllMonths: false,
  lancPayFilter: 'todos',
  lancSort: 'data-desc',
};

const SORT_OPTIONS = [
  { id: 'data-desc', label: 'Mais recentes' },
  { id: 'data-asc', label: 'Mais antigos' },
  { id: 'valor-desc', label: 'Maior valor' },
  { id: 'valor-asc', label: 'Menor valor' },
];

function seedIfNeeded() {
  if (!localStorage.getItem(KEYS.categories)) save(KEYS.categories, DEFAULT_CATEGORIES);
}
function loadState() {
  seedIfNeeded();
  state.categories = load(KEYS.categories);
  state.cards = load(KEYS.cards);
  state.transactions = load(KEYS.transactions);
  state.installments = load(KEYS.installments);
  state.forecasts = load(KEYS.forecasts);
  state.cardLoads = load(KEYS.cardLoads);
  // Migração: contas previstas antigas não tinham mês (eram uma lista única).
  // Associa o que já existia ao mês atual, que é como elas já apareciam na tela.
  let migrated = false;
  for (const f of state.forecasts) {
    if (!f.month) { f.month = currentMonthKey(); migrated = true; }
  }
  if (migrated) persistLocalOnly();
  if (syncInstallments()) persistLocalOnly();
}
// As parcelas são derivadas dos lançamentos. Se as gravadas divergem do que a
// regra atual geraria (ex.: foram calculadas quando o fechamento ainda entrava na conta, ou
// em compras num cartão que depois virou "carga"), recalcula tudo.
function syncInstallments() {
  const expected = state.transactions.filter(t => cardById(t.cardId)).flatMap(generateInstallments);
  const key = i => [i.transactionId, i.number, i.dueMonth, i.amount.toFixed(2)].join('|');
  const a = expected.map(key).sort().join(), b = state.installments.map(key).sort().join();
  if (a === b) return false;
  state.installments = expected;
  return true;
}
// Se o mês ainda não tem nenhuma conta prevista própria, copia as do mês
// anterior mais recente que tiver — assim cada mês "nasce" com o mesmo
// baseline do mês passado, mas pode ser ajustado dali pra frente sem mexer
// nos outros meses.
function ensureMonthForecasts(monthKey) {
  let copiou = false;
  for (const receita of [false, true]) {
    const lado = state.forecasts.filter(f => isIncomeForecast(f) === receita);
    if (lado.some(f => f.month === monthKey)) continue;
    const sourceMonth = lado.map(f => f.month).filter(m => m < monthKey).sort().pop();
    if (!sourceMonth) continue;
    // receita extraordinária (férias, 13º...) não se repete no mês seguinte
    for (const f of lado.filter(f => f.month === sourceMonth && !(receita && ehExtraordinario(f.description)))) {
      state.forecasts.push({ id: uid(), description: f.description, amount: f.amount, categoryId: f.categoryId, dueDay: f.dueDay, month: monthKey });
      copiou = true;
    }
  }
  if (copiou) persist();
}
function persistLocalOnly() {
  save(KEYS.categories, state.categories);
  save(KEYS.cards, state.cards);
  save(KEYS.transactions, state.transactions);
  save(KEYS.installments, state.installments);
  save(KEYS.forecasts, state.forecasts);
  save(KEYS.cardLoads, state.cardLoads);
}
function persist() {
  persistLocalOnly();
  pushToRemote();
}

function catById(id) { return state.categories.find(c => c.id === id); }
function cardById(id) { return state.cards.find(c => c.id === id); }

/* ===================== Sincronização (Firebase) =====================
   Se firebase-config.js não tiver chaves preenchidas, tudo isto vira
   no-op e o app continua funcionando 100% local, como antes. */
const fb = (typeof FIREBASE_CONFIG !== 'undefined' && FIREBASE_CONFIG.apiKey && typeof firebase !== 'undefined')
  ? (() => {
      firebase.initializeApp(FIREBASE_CONFIG);
      return { auth: firebase.auth(), db: firebase.firestore() };
    })()
  : null;

let currentUser = null;
let authReady = !fb; // sem Firebase configurado não há sessão a esperar
let unsubscribeSnapshot = null;
let pushTimer = null;

function remoteDocRef(uid) {
  return fb.db.collection('users').doc(uid).collection('sync').doc('data');
}

function attachRemoteSync(uid) {
  detachRemoteSync();
  unsubscribeSnapshot = remoteDocRef(uid).onSnapshot(doc => {
    if (!doc.exists) { pushToRemote(true); return; }
    const remote = doc.data();
    const localUpdatedAt = Number(localStorage.getItem('gf.updatedAt') || 0);
    if ((remote.updatedAt || 0) > localUpdatedAt) {
      state.categories = remote.categories || state.categories;
      state.cards = remote.cards || state.cards;
      state.transactions = remote.transactions || state.transactions;
      state.installments = remote.installments || state.installments;
      state.forecasts = remote.forecasts || state.forecasts;
      state.cardLoads = remote.cardLoads || state.cardLoads;
      syncInstallments();
      localStorage.setItem('gf.updatedAt', String(remote.updatedAt || 0));
      persistLocalOnly();
      render();
    }
  });
}
function detachRemoteSync() {
  if (unsubscribeSnapshot) { unsubscribeSnapshot(); unsubscribeSnapshot = null; }
}
function pushToRemote(immediate) {
  if (!fb || !currentUser) return;
  clearTimeout(pushTimer);
  const doPush = () => {
    const updatedAt = Date.now();
    localStorage.setItem('gf.updatedAt', String(updatedAt));
    remoteDocRef(currentUser.uid).set({
      categories: state.categories, cards: state.cards,
      transactions: state.transactions, installments: state.installments,
      forecasts: state.forecasts,
      cardLoads: state.cardLoads,
      updatedAt,
    });
  };
  if (immediate) doPush(); else pushTimer = setTimeout(doPush, 800);
}

function sendMagicLink(email) {
  const actionCodeSettings = { url: window.location.href.split('?')[0], handleCodeInApp: true };
  fb.auth.sendSignInLinkToEmail(email, actionCodeSettings).then(() => {
    localStorage.setItem('gf.pendingEmail', email);
    alert('Link enviado para ' + email + '. Abra seu e-mail e toque no link (nesse aparelho ou em outro) para entrar.');
  }).catch(err => alert('Não consegui enviar o link: ' + err.message));
}
function signOutUser() {
  detachRemoteSync();
  fb.auth.signOut();
}

if (fb) {
  fb.auth.onAuthStateChanged(user => {
    currentUser = user;
    authReady = true;
    if (user) attachRemoteSync(user.uid); else detachRemoteSync();
    render();
  });
  if (fb.auth.isSignInWithEmailLink(window.location.href)) {
    let email = localStorage.getItem('gf.pendingEmail');
    if (!email) email = prompt('Confirme seu e-mail para concluir o login:');
    if (email) {
      fb.auth.signInWithEmailLink(email, window.location.href)
        .then(() => { localStorage.removeItem('gf.pendingEmail'); history.replaceState(null, '', window.location.pathname); })
        .catch(err => alert('Erro ao entrar: ' + err.message));
    }
  }
}

/* ===================== Domain logic ===================== */
// Gera as alocações de fatura (parcelas) de uma compra no cartão.
// A soma sempre bate com o valor total da compra (ajuste de arredondamento na última parcela).
function generateInstallments(tx) {
  if (tx.paymentMethod !== 'credito') return [];
  const n = Math.max(1, tx.installmentsCount || 1);
  const card = cardById(tx.cardId);
  if (isCargaCard(card)) return []; // cartão de carga não tem fatura
  const purchase = new Date(tx.date + 'T00:00:00');
  // Só a data da compra importa: o dia de fechamento do cartão é meramente
  // informativo. Tudo que é comprado num mês vence a partir do mês seguinte,
  // uma parcela por mês.
  const base = Math.floor((tx.amount / n) * 100) / 100;
  const remainder = Math.round((tx.amount - base * n) * 100) / 100;
  const out = [];
  for (let i = 1; i <= n; i++) {
    const due = new Date(purchase.getFullYear(), purchase.getMonth() + i, 1);
    const amount = i === n ? Math.round((base + remainder) * 100) / 100 : base;
    out.push({
      id: uid(),
      transactionId: tx.id,
      cardId: tx.cardId,
      number: i,
      of: n,
      amount,
      dueMonth: due.getFullYear() + '-' + String(due.getMonth() + 1).padStart(2, '0'),
    });
  }
  return out;
}

function upsertTransaction(tx) {
  const idx = state.transactions.findIndex(t => t.id === tx.id);
  if (idx >= 0) state.transactions[idx] = tx; else state.transactions.push(tx);
  state.installments = state.installments.filter(i => i.transactionId !== tx.id);
  state.installments.push(...generateInstallments(tx));
  persist();
}
function deleteTransaction(id) {
  state.transactions = state.transactions.filter(t => t.id !== id);
  state.installments = state.installments.filter(i => i.transactionId !== id);
  persist();
}

// Importação em lote (aba Conta). Recebe um array de objetos:
// { date, description, amount, type, category, paymentMethod, cardName, installmentsCount }
// categoria e cartão são resolvidos por NOME (os ids são UUIDs gerados por navegador).
function importRows(rows) {
  let ok = 0;
  const falhas = [];
  for (const r of rows) {
    const type = r.type || 'expense';
    const cat = state.categories.find(c => c.name === r.category && c.type === type);
    if (!cat) { falhas.push(`Categoria não encontrada: "${r.category}" (${r.description || 'sem descrição'})`); continue; }
    let cardId = null;
    if (r.paymentMethod === 'credito') {
      const card = state.cards.find(c => c.name === r.cardName);
      if (!card) { falhas.push(`Cartão não encontrado: "${r.cardName}" (${r.description || 'sem descrição'})`); continue; }
      cardId = card.id;
    }
    upsertTransaction({
      id: uid(),
      type,
      amount: r.amount,
      description: r.description || '',
      date: r.date,
      categoryId: cat.id,
      paymentMethod: r.paymentMethod,
      cardId,
      installmentsCount: r.paymentMethod === 'credito' ? (r.installmentsCount || 1) : 1,
      reimbursedAmount: r.reimbursedAmount || 0,
      createdAt: Date.now(),
    });
    ok++;
  }
  return { ok, falhas };
}

function monthTransactions(monthKey) {
  return state.transactions.filter(t => monthKeyOf(t.date) === monthKey).sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
}
// Categoria usada para lançamentos de períodos anteriores (import retroativo).
// Fica de fora do total de "Gastos do mês" para não inflar o mês atual — mas
// continua aparecendo à parte, e segue listada normalmente em Lançamentos.
const OLD_CATEGORY_NAME = 'OLD';
function isOldCategory(categoryId) {
  const cat = catById(categoryId);
  return !!cat && cat.name === OLD_CATEGORY_NAME;
}
// Valor efetivo de uma despesa já descontando reembolso recebido.
// É esse valor (não t.amount) que entra em "Gastos do mês" e no breakdown
// por categoria — o valor bruto fica guardado em t.amount para histórico.
function netAmount(t) {
  return t.amount - (t.reimbursedAmount || 0);
}
function monthTotals(monthKey) {
  const txs = monthTransactions(monthKey);
  let expense = 0, income = 0, oldExpense = 0;
  for (const t of txs) {
    if (t.type !== 'expense') { income += t.amount; continue; }
    if (isOldCategory(t.categoryId)) { oldExpense += netAmount(t); continue; }
    expense += netAmount(t);
  }
  return { expense, oldExpense, income, balance: income - expense, txs };
}
function categoryBreakdown(monthKey) {
  const txs = monthTransactions(monthKey).filter(t => t.type === 'expense' && !isOldCategory(t.categoryId));
  const map = new Map();
  for (const t of txs) {
    map.set(t.categoryId, (map.get(t.categoryId) || 0) + netAmount(t));
  }
  const total = [...map.values()].reduce((a, b) => a + b, 0);
  return [...map.entries()]
    .map(([categoryId, amount]) => ({ category: catById(categoryId), amount, pct: total ? (amount / total) * 100 : 0 }))
    .filter(x => x.category)
    .sort((a, b) => b.amount - a.amount);
}
// Gasto por categoria já comparado ao budget (Previsto) do mês: budgetPct é
// o quanto do previsto já foi consumido (null se a categoria não tem previsão).
// Ordena de quem mais consumiu o budget para quem menos; sem previsão vão ao fim.
function categoryBudgetBreakdown(monthKey) {
  ensureMonthForecasts(monthKey);
  const previstoByCat = new Map();
  for (const f of state.forecasts) {
    if (f.month === monthKey) previstoByCat.set(f.categoryId, (previstoByCat.get(f.categoryId) || 0) + f.amount);
  }
  return categoryBreakdown(monthKey)
    .map(b => {
      const previsto = previstoByCat.get(b.category.id) || 0;
      return { ...b, previsto, budgetPct: previsto > 0 ? (b.amount / previsto) * 100 : null };
    })
    .sort((a, b) => {
      if (a.budgetPct === null && b.budgetPct === null) return b.amount - a.amount;
      if (a.budgetPct === null) return 1;
      if (b.budgetPct === null) return -1;
      return b.budgetPct - a.budgetPct;
    });
}
// Cartão de carga (benefício): recebe uma carga mensal e o consumo abate o saldo.
// Enquanto o usuário não escolher o tipo explicitamente, Pluxee e Alelo já são
// tratados como cartões de carga pelo nome.
function isCargaCard(card) {
  return !!card && (card.tipo === 'carga' || (card.tipo === undefined && /pluxee|alelo/i.test(card.name || '')));
}
// Saldo é acumulado: o que sobra de um mês passa para o seguinte.
function cardMonthSummary(cardId, monthKey) {
  const r2 = n => Math.round(n * 100) / 100;
  const mk = date => date.slice(0, 7);
  const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
  const loads = state.cardLoads.filter(l => l.cardId === cardId);
  const spend = state.transactions.filter(t => t.cardId === cardId && t.type === 'expense');
  const loadsMonth = loads.filter(l => mk(l.date) === monthKey).sort((a, b) => b.date.localeCompare(a.date));
  const spendMonth = spend.filter(t => mk(t.date) === monthKey).sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
  const inicial = r2(sum(loads.filter(l => mk(l.date) < monthKey), l => l.amount) - sum(spend.filter(t => mk(t.date) < monthKey), netAmount));
  const carga = r2(sum(loadsMonth, l => l.amount));
  const consumo = r2(sum(spendMonth, netAmount));
  return { inicial, carga, consumo, final: r2(inicial + carga - consumo), loads: loadsMonth, txs: spendMonth };
}
function cardBalance(cardId) {
  return cardMonthSummary(cardId, currentMonthKey()).final;
}
function cardCommitted(cardId) {
  // soma das parcelas futuras (a partir do mês atual) já registradas para esse cartão
  const cur = currentMonthKey();
  return state.installments.filter(i => i.cardId === cardId && i.dueMonth >= cur).reduce((a, b) => a + b.amount, 0);
}
function cardInvoices(cardId, count = 6) {
  const start = currentMonthKey();
  const months = [];
  for (let i = 0; i < count; i++) months.push(addMonths(start, i));
  return months.map(m => ({
    month: m,
    total: state.installments.filter(i => i.cardId === cardId && i.dueMonth === m).reduce((a, b) => a + b.amount, 0),
  }));
}

// ---------- Receitas: previsto x confirmado ----------
function isIncomeForecast(f) {
  return (catById(f.categoryId) || {}).type === 'income';
}
function ehExtraordinario(desc) {
  return /f[eé]rias|13\s*(º|°|o\b|sal)|d[eé]cimo|plr|b[oô]nus|rescis/i.test(desc || '');
}
// Salário regular do último mês (antes de `mes`) em que houve salário.
function salarioBase(mes) {
  const salarios = state.transactions.filter(t => t.type !== 'expense'
    && /sal[aá]rio/i.test((catById(t.categoryId) || {}).name || '') && !ehExtraordinario(t.description));
  const base = salarios.map(t => monthKeyOf(t.date)).filter(m => m < mes).sort().pop() || null;
  return { mes: base, itens: salarios.filter(t => monthKeyOf(t.date) === base) };
}
// Confirmado = lançado com data até hoje. Cargas de benefício também são ganho
// (o gasto desses cartões entra em "Gastos do mês"); o previsto delas é a carga
// mensal do cadastro. Sem receita prevista no mês, estima pelo salário base.
function incomeSummary(mes, hoje = todayISO()) {
  ensureMonthForecasts(mes);
  const itens = state.forecasts.filter(f => f.month === mes && isIncomeForecast(f));
  const base = itens.length ? null : salarioBase(mes);
  const previstos = itens.length ? itens : base.itens;
  const confirmados = state.transactions.filter(t => t.type !== 'expense' && monthKeyOf(t.date) === mes && t.date <= hoje);
  const linhas = new Map();
  const soma = (key, info, campo, valor, extra) => {
    if (!linhas.has(key)) linhas.set(key, { ...info, previsto: 0, confirmado: 0, baldes: [{ p: 0, c: 0 }, { p: 0, c: 0 }] });
    const l = linhas.get(key);
    l[campo] += valor;
    l.baldes[extra ? 1 : 0][campo === 'previsto' ? 'p' : 'c'] += valor;
  };
  const daCategoria = id => {
    const c = catById(id) || { icon: '❓', name: '—', color: '#999' };
    return { categoryId: id, icon: c.icon, name: c.name, color: c.color };
  };
  const cargas = state.cards.filter(c => isCargaCard(c) && c.name);
  // item ou lançamento que cita o cartão (na descrição ou na categoria) é a carga dele
  const cartaoDe = x => {
    const texto = ((x.description || '') + ' ' + ((catById(x.categoryId) || {}).name || '')).toLowerCase();
    return cargas.find(c => texto.includes(c.name.toLowerCase()));
  };
  for (const f of previstos.filter(f => !cartaoDe(f))) soma(f.categoryId, daCategoria(f.categoryId), 'previsto', f.amount, ehExtraordinario(f.description));
  for (const t of confirmados.filter(t => !cartaoDe(t))) soma(t.categoryId, daCategoria(t.categoryId), 'confirmado', t.amount, ehExtraordinario(t.description));
  const automaticas = []; // previstas só pela carga mensal do cadastro, sem item próprio
  const total_ = arr => arr.reduce((a, x) => a + x.amount, 0);
  for (const card of cargas) {
    const info = { cardId: card.id, icon: '💳', name: 'Carga ' + card.name, color: card.color };
    const manuais = previstos.filter(f => cartaoDe(f) === card);
    const previsto = manuais.length ? total_(manuais) : (card.monthlyLoad || 0);
    if (previsto) soma(card.id, info, 'previsto', previsto);
    if (!manuais.length && card.monthlyLoad) automaticas.push(card);
    const doCartao = state.cardLoads.filter(l => l.cardId === card.id && monthKeyOf(l.date) === mes && l.date <= hoje);
    const recebido = doCartao.length ? total_(doCartao) : total_(confirmados.filter(t => cartaoDe(t) === card));
    if (recebido) soma(card.id, info, 'confirmado', recebido);
  }
  const rows = [...linhas.values()]
    // férias não "quitam" o salário pendente: cada balde abate só o seu previsto
    .map(l => ({ ...l, aConfirmar: l.baldes.reduce((a, b) => a + Math.max(0, b.p - b.c), 0) }))
    .sort((a, b) => (b.previsto || b.confirmado) - (a.previsto || a.confirmado));
  const total = k => Math.round(rows.reduce((a, r) => a + r[k], 0) * 100) / 100;
  const previsto = total('previsto'), confirmado = total('confirmado'), aConfirmar = total('aConfirmar');
  return { rows, itens, automaticas, previsto, confirmado, aConfirmar, esperado: confirmado + aConfirmar,
    estimadoDe: !itens.length && base.itens.length ? base.mes : null };
}

// ---------- One page da semana ----------
// Fotografia do dia: semana (segunda até hoje) contra os mesmos dias da semana
// anterior, e mês até hoje contra a média dos 3 meses anteriores no mesmo dia.
function shiftDays(iso, n) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function onePage(hoje = todayISO()) {
  const mes = monthKeyOf(hoje), dia = hoje.slice(8);
  const desp = state.transactions.filter(t => t.type === 'expense' && !isOldCategory(t.categoryId));
  const soma = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
  const gasto = (de, ate) => soma(desp.filter(t => t.date >= de && t.date <= ate), netAmount);
  const seg = shiftDays(hoje, -((new Date(hoje + 'T12:00:00').getDay() + 6) % 7));
  const semana = gasto(seg, hoje), semanaAnt = gasto(shiftDays(seg, -7), shiftDays(hoje, -7));
  const base = [1, 2, 3].map(n => addMonths(mes, -n)).filter(m => desp.some(t => monthKeyOf(t.date) === m));
  const media = f => base.length ? soma(base, f) / base.length : 0;
  const gastoMes = gasto(mes + '-01', hoje);
  // Ganho = receita já confirmada + o que ainda falta da receita prevista (aba Previsão).
  const receita = incomeSummary(mes, hoje);
  const ganho = receita.esperado;
  const restante = media(m => gasto(m + '-' + String(Number(dia) + 1).padStart(2, '0'), m + '-31'));
  const estimativa = gastoMes + restante;
  const planejado = soma(state.forecasts.filter(f => f.month === mes && !isIncomeForecast(f) && !isOldCategory(f.categoryId)), f => f.amount);
  const uso = ganho > 0 ? estimativa / ganho : null;
  const sinal = uso === null || !base.length ? 'sem-base' : uso > 1 ? 'fora' : uso > 0.95 ? 'atencao' : 'dentro';
  const cats = [...new Set(desp.map(t => t.categoryId))].map(id => {
    const g = (de, ate) => soma(desp.filter(t => t.categoryId === id && t.date >= de && t.date <= ate), netAmount);
    const atual = g(mes + '-01', hoje), med = media(m => g(m + '-01', m + '-' + dia));
    return { category: catById(id), atual, media: med, dif: atual - med };
  }).filter(c => c.category && (c.atual || c.media)).sort((a, b) => b.dif - a.dif);
  return { hoje, seg, mes, semana, semanaAnt, gastoMes, ganho, receita, planejado, estimativa, uso, sinal, cats, base };
}
const SINAIS = {
  dentro: ['🟢', 'Dentro do ganho'], atencao: ['🟡', 'Atenção: no limite'], fora: ['🔴', 'Fora do ganho'], 'sem-base': ['⚪', 'Sem histórico para projetar'],
};
const brDay = iso => iso.slice(8) + '/' + iso.slice(5, 7);
const difMoney = v => (v > 0.005 ? '+' : v < -0.005 ? '−' : '') + fmtMoney(Math.abs(v));
function onePageText(o = onePage()) {
  const top = o.cats.filter(c => c.dif > 0).slice(0, 3);
  return [
    `One page financeiro · ${brDay(o.hoje)}`,
    `Sinal: ${SINAIS[o.sinal].join(' ')}`,
    `Semana (desde ${brDay(o.seg)}): ${fmtMoney(o.semana)} · ${difMoney(o.semana - o.semanaAnt)} contra a anterior`,
    `Mês até hoje: ${fmtMoney(o.gastoMes)} · ganho ${fmtMoney(o.ganho)}${o.receita.aConfirmar ? ` (${fmtMoney(o.receita.aConfirmar)} a confirmar)` : ''}`,
    o.planejado ? `Previsão do mês: ${fmtMoney(o.planejado)}` : '',
    o.base.length ? `Estimativa do mês: ${fmtMoney(o.estimativa)}${o.planejado ? ` (${difMoney(o.estimativa - o.planejado)} contra a previsão)` : ''}` : '',
    o.base.length && top.length ? `Acima da média: ${top.map(c => `${c.category.name} ${difMoney(c.dif)}`).join(' · ')}` : '',
  ].filter(Boolean).join('\n');
}
function renderOnePage() {
  const o = onePage(), [ic, txt] = SINAIS[o.sinal];
  return `
  <section class="view">
    <div class="summary-card">
      <div class="row"><span class="label">${brDay(o.hoje)} · ${monthLabel(o.mes)}</span></div>
      <div class="row"><span class="value big">${ic} ${txt}</span></div>
      <div class="divider"></div>
      <div class="row"><span class="label">Gasto do mês até hoje</span><span class="value">${fmtMoney(o.gastoMes)}</span></div>
      <div class="row"><span class="label">Previsão do mês</span><span class="value">${o.planejado ? fmtMoney(o.planejado) : '—'}</span></div>
      <div class="row"><span class="label">Estimativa do mês</span><span class="value">${o.base.length ? fmtMoney(o.estimativa) : '—'}</span></div>
      ${o.planejado && o.base.length ? `<div class="row"><span class="label">· ${o.estimativa > o.planejado ? 'acima' : 'abaixo'} da previsão</span><span class="value">${fmtMoney(Math.abs(o.estimativa - o.planejado))}</span></div>` : ''}
      <div class="row"><span class="label">Ganho do mês</span><span class="value">${fmtMoney(o.ganho)}</span></div>
      <div class="row"><span class="label">· confirmado</span><span class="value">${fmtMoney(o.receita.confirmado)}</span></div>
      <div class="row"><span class="label">· a confirmar</span><span class="value">${fmtMoney(o.receita.aConfirmar)}</span></div>
      ${o.uso !== null && o.base.length ? `<div class="row"><span class="label">${o.estimativa <= o.ganho ? 'Sobra estimada' : 'Falta estimada'}</span><span class="value">${fmtMoney(Math.abs(o.ganho - o.estimativa))}</span></div>` : ''}
    </div>

    <div class="section-title">Semana contra a anterior</div>
    <div class="card">
      <div class="cat-row"><div class="top"><span class="name">Esta semana (${brDay(o.seg)} a ${brDay(o.hoje)})</span><span class="amount">${fmtMoney(o.semana)}</span></div></div>
      <div class="cat-row"><div class="top"><span class="name">Anterior, mesmos dias</span><span class="amount">${fmtMoney(o.semanaAnt)}</span></div></div>
      <div class="cat-row"><div class="top"><span class="name">Diferença</span><span class="amount" style="color:var(--${o.semana > o.semanaAnt ? 'expense' : 'income'})">${difMoney(o.semana - o.semanaAnt)}</span></div></div>
    </div>

    <div class="section-title">Por tipo de despesa, contra a média até o dia ${Number(o.hoje.slice(8))}</div>
    <div class="card">
      ${o.cats.length === 0 ? '<div class="hint">Nenhum gasto registrado.</div>' : o.cats.map(c => `
        <div class="cat-row"><div class="top">
          <span class="name">${c.category.icon} ${escapeHtml(c.category.name)}</span>
          <span class="amount">${fmtMoney(c.atual)}${o.base.length ? ` · <span style="color:var(--${c.dif > 0 ? 'expense' : 'income'})">${difMoney(c.dif)}</span>` : ''}</span>
        </div></div>`).join('')}
    </div>
    <div class="hint" style="margin:8px 4px">Média de ${o.base.length ? o.base.map(m => monthLabel(m).toLowerCase()).join(', ') : 'nenhum mês anterior'}. Previsão = despesas cadastradas na aba Previsão. Estimativa = gasto até hoje + o que costuma sair no resto do mês. O sinal compara a estimativa com o ganho: verde até 95%, amarelo até 100%. Ganho = receita confirmada + o que falta da receita prevista na aba Previsão, com as cargas de benefício.${o.receita.estimadoDe ? ` Sem receita prevista neste mês: usando o salário de ${monthLabel(o.receita.estimadoDe).toLowerCase()}.` : ''} Compras no crédito contam na data da compra.</div>
    <button class="btn" data-action="copy-onepage">Copiar resumo</button>
    <button class="btn secondary" data-action="set-tab" data-tab="home" style="margin-top:10px">Voltar ao Início</button>
  </section>`;
}

/* ===================== Rendering ===================== */
const app = document.getElementById('app');

function render() {
  // Com Firebase configurado, os dados locais continuam no navegador mesmo
  // deslogado — por isso nada é mostrado até a sessão ser confirmada.
  if (fb && !authReady) {
    app.innerHTML = `<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;color:var(--text-dim)">Carregando…</div>`;
    return;
  }
  if (fb && !currentUser) {
    app.innerHTML = renderLockedScreen();
    afterRender();
    return;
  }
  const parts = [];
  parts.push(renderTopbar());
  if (state.tab === 'home') parts.push(renderHome());
  else if (state.tab === 'lancamentos') parts.push(renderLancamentos());
  else if (state.tab === 'cartoes') parts.push(renderCartoes());
  else if (state.tab === 'categorias') parts.push(renderCategorias());
  else if (state.tab === 'previsao') parts.push(renderPrevisao());
  else if (state.tab === 'conta') parts.push(renderConta());
  else if (state.tab === 'onepage') parts.push(renderOnePage());
  parts.push(renderFab());
  parts.push(renderBottomNav());
  if (state.sheet) parts.push(renderSheet());
  app.innerHTML = parts.join('');
  afterRender();
}

function renderTopbar() {
  const titles = { home: 'Início', lancamentos: 'Lançamentos', cartoes: 'Cartões', categorias: 'Categorias', previsao: 'Previsão', conta: 'Conta', onepage: 'One page' };
  const showMonth = state.tab === 'home' || state.tab === 'previsao' || (state.tab === 'lancamentos' && !state.lancAllMonths)
    || (state.tab === 'cartoes' && state.openCardId && isCargaCard(cardById(state.openCardId)));
  return `
  <div class="topbar">
    <h1>${titles[state.tab]}</h1>
    ${showMonth ? `
    <div class="month-switcher">
      <button data-action="month-prev">‹</button>
      <div class="month-label">${monthLabel(state.month)}</div>
      <button data-action="month-next">›</button>
    </div>` : ''}
  </div>`;
}

function renderFab() {
  if (state.tab !== 'home' && state.tab !== 'lancamentos') return '';
  return `<button class="fab" data-action="open-add-tx" aria-label="Novo lançamento">+</button>`;
}

function renderBottomNav() {
  const items = [
    { id: 'home', ic: '🏠', label: 'Início' },
    { id: 'lancamentos', ic: '📋', label: 'Lançamentos' },
    { id: 'cartoes', ic: '💳', label: 'Cartões' },
    { id: 'categorias', ic: '🏷️', label: 'Categorias' },
    { id: 'previsao', ic: '📅', label: 'Previsão' },
  ];
  if (fb) items.push({ id: 'conta', ic: currentUser ? '☁️' : '👤', label: 'Conta' });
  return `
  <div class="bottom-nav">
    <div class="bottom-nav-inner">
      ${items.map(i => `
        <button class="nav-btn ${state.tab === i.id ? 'active' : ''}" data-action="set-tab" data-tab="${i.id}">
          <span class="ic">${i.ic}</span>
          <span>${i.label}</span>
        </button>
      `).join('')}
    </div>
  </div>`;
}

function renderHome() {
  const { expense, oldExpense, income, balance, txs } = monthTotals(state.month);
  const breakdown = categoryBudgetBreakdown(state.month);
  const recent = txs.slice(0, 5);
  return `
  <section class="view">
    <div class="summary-card">
      <div class="row"><span class="label">Gastos do mês</span><span class="value big">${fmtMoney(expense)}</span></div>
      <div class="divider"></div>
      <div class="row" data-action="open-income-detail" style="cursor:pointer"><span class="label">Receitas ›</span><span class="value">${fmtMoney(income)}</span></div>
      <div class="row"><span class="label">Saldo</span><span class="value">${fmtMoney(balance)}</span></div>
    </div>
    <div class="card" data-action="set-tab" data-tab="onepage" style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;cursor:pointer">
      <div>
        <div style="font-weight:600">📄 One page da semana</div>
        <div class="hint" style="margin-top:2px">Semana, mês e tipos de despesa contra a média</div>
      </div>
      <div style="font-weight:700">${SINAIS[onePage().sinal][0]} ›</div>
    </div>
    ${oldExpense > 0 ? `
    <div class="card" data-action="open-old-detail" style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;cursor:pointer">
      <div>
        <div style="font-weight:600">Períodos anteriores</div>
        <div class="hint" style="margin-top:2px">Categoria OLD · fora do total do mês</div>
      </div>
      <div style="font-weight:700;color:var(--text-dim)">${fmtMoney(oldExpense)}</div>
    </div>` : ''}

    <div class="section-title">Por categoria</div>
    <div class="card">
      ${breakdown.length === 0 ? `<div class="hint">Nenhum gasto registrado neste mês.</div>` : breakdown.map(b => `
        <div class="cat-row" style="cursor:pointer" data-action="open-category-detail" data-cat-id="${b.category.id}">
          <div class="top">
            <span class="name">${b.category.icon} ${escapeHtml(b.category.name)}</span>
            <span class="amount">${b.budgetPct === null
              ? `${fmtMoney(b.amount)} · sem previsão`
              : `${fmtMoney(b.amount)} / ${fmtMoney(b.previsto)} · ${b.budgetPct.toFixed(0)}%`}</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${b.budgetPct === null ? 0 : Math.min(100, b.budgetPct)}%;background:${b.budgetPct !== null && b.budgetPct > 100 ? 'var(--expense)' : b.category.color}"></div></div>
        </div>
      `).join('')}
    </div>

    <div class="section-title">Últimos lançamentos <a data-action="set-tab" data-tab="lancamentos">ver todos</a></div>
    ${recent.length === 0 ? emptyState('🧾', 'Sem lançamentos', 'Toque em + para adicionar o primeiro.') : `<div class="tx-list">${recent.map(renderTxRow).join('')}</div>`}
  </section>`;
}

function emptyState(icon, title, sub) {
  return `<div class="empty-state"><div class="icon">${icon}</div><div class="title">${title}</div><div>${sub}</div></div>`;
}

function renderTxRow(t) {
  const cat = catById(t.categoryId) || { icon: '❓', color: '#999', name: '—' };
  const pay = PAY_METHODS.find(p => p.id === t.paymentMethod);
  const card = t.cardId ? cardById(t.cardId) : null;
  let sub = pay ? pay.label : '';
  if (t.paymentMethod === 'credito') {
    sub = (card ? card.name : 'Cartão');
    if (t.installmentsCount > 1) sub += ` · <span class="badge">${t.installmentsCount}x de ${fmtMoney(t.amount / t.installmentsCount)}</span>`;
  }
  if (t.reimbursedAmount > 0) {
    sub += ` · <span class="badge" style="background:var(--income-soft);color:var(--income)">reembolso ${fmtMoney(t.reimbursedAmount)} de ${fmtMoney(t.amount)}</span>`;
  }
  const shownAmount = t.type === 'expense' ? netAmount(t) : t.amount;
  return `
  <div class="tx-row" data-action="edit-tx" data-id="${t.id}">
    <div class="tx-icon" style="background:${cat.color}22;color:${cat.color}">${cat.icon}</div>
    <div class="tx-mid">
      <div class="tx-desc">${escapeHtml(t.description || cat.name)}</div>
      <div class="tx-sub">${sub}</div>
    </div>
    <div class="tx-amount ${t.type}">${t.type === 'expense' ? '-' : '+'}${fmtMoney(shownAmount)}</div>
  </div>`;
}

const LANC_SORTERS = {
  'data-desc': (a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0),
  'data-asc': (a, b) => a.date.localeCompare(b.date) || (a.createdAt || 0) - (b.createdAt || 0),
  'valor-desc': (a, b) => b.amount - a.amount,
  'valor-asc': (a, b) => a.amount - b.amount,
};

function renderLancamentos() {
  let txs = state.lancAllMonths ? state.transactions.slice() : monthTransactions(state.month);
  if (state.lancPayFilter !== 'todos') txs = txs.filter(t => t.paymentMethod === state.lancPayFilter);
  txs = txs.slice().sort(LANC_SORTERS[state.lancSort] || LANC_SORTERS['data-desc']);

  const payLabel = state.lancPayFilter === 'todos' ? null : (PAY_METHODS.find(p => p.id === state.lancPayFilter) || {}).label;
  const summary = [state.lancAllMonths ? 'todos os meses' : null, payLabel].filter(Boolean).join(' · ');
  const header = `
  <div class="section-title" style="margin-top:0">
    <span>${txs.length} lançamento${txs.length === 1 ? '' : 's'}${summary ? ' · ' + summary : ''}</span>
    <a data-action="open-lanc-filter">Filtrar/ordenar</a>
  </div>`;

  if (txs.length === 0) {
    return `<section class="view">${header}${emptyState('📋', 'Nada por aqui', 'Nenhum lançamento encontrado com esse filtro.')}</section>`;
  }

  // Ordenar por valor não combina com agrupar por dia — lista direta nesse caso.
  if (state.lancSort === 'valor-desc' || state.lancSort === 'valor-asc') {
    return `
    <section class="view">
      ${header}
      <div class="tx-list">${txs.map(renderTxRow).join('')}</div>
    </section>`;
  }

  const groups = new Map();
  for (const t of txs) {
    if (!groups.has(t.date)) groups.set(t.date, []);
    groups.get(t.date).push(t);
  }
  return `
  <section class="view">
    ${header}
    ${[...groups.entries()].map(([date, items]) => `
      <div class="day-group">
        <div class="day-header">${dayLabel(date)}</div>
        <div class="tx-list">${items.map(renderTxRow).join('')}</div>
      </div>
    `).join('')}
  </section>`;
}

function lancFilterSheetBody() {
  return `
  <h2>Filtrar e ordenar</h2>
  <div class="field">
    <label>Período</label>
    <div class="tabs-2">
      <button class="${!state.lancAllMonths ? 'active' : ''}" data-action="lanc-set-period" data-val="mes">Este mês</button>
      <button class="${state.lancAllMonths ? 'active' : ''}" data-action="lanc-set-period" data-val="todos">Todos os meses</button>
    </div>
  </div>
  <div class="field">
    <label>Forma de pagamento</label>
    <div class="chip-grid">
      <div class="chip ${state.lancPayFilter === 'todos' ? 'selected' : ''}" data-action="lanc-set-pay" data-val="todos">Todas</div>
      ${PAY_METHODS.map(p => `<div class="chip ${state.lancPayFilter === p.id ? 'selected' : ''}" data-action="lanc-set-pay" data-val="${p.id}">${p.icon} ${p.label}</div>`).join('')}
    </div>
  </div>
  <div class="field">
    <label>Ordenar por</label>
    <div class="chip-grid">
      ${SORT_OPTIONS.map(s => `<div class="chip ${state.lancSort === s.id ? 'selected' : ''}" data-action="lanc-set-sort" data-val="${s.id}">${s.label}</div>`).join('')}
    </div>
  </div>
  <button class="btn" data-action="close-sheet">Aplicar</button>
  <button class="close-x" data-action="close-sheet" aria-label="Fechar">✕</button>
  `;
}

function renderCartoes() {
  if (state.openCardId) {
    const card = cardById(state.openCardId);
    if (!card) { state.openCardId = null; }
    else if (isCargaCard(card)) {
      const s = cardMonthSummary(card.id, state.month);
      const dd = d => d.slice(8) + '/' + d.slice(5, 7);
      return `
      <section class="view">
        <button class="btn secondary" data-action="close-card-detail" style="margin-bottom:14px">‹ Voltar</button>
        <div class="ccard" style="background:${card.color}">
          <div class="ccard-name">${escapeHtml(card.name)}</div>
          <div class="ccard-sub">Cartão de carga${card.monthlyLoad ? ' · carga mensal ' + fmtMoney(card.monthlyLoad) : ''}</div>
          <div class="ccard-total-label">Saldo ao fim de ${monthLabel(state.month)}</div>
          <div class="ccard-total">${fmtMoney(s.final)}</div>
        </div>
        <div class="card" style="padding:0">
          <div class="invoice-row"><div class="m">Saldo anterior</div><div class="v">${fmtMoney(s.inicial)}</div></div>
          <div class="invoice-row"><div class="m">+ Carga do mês</div><div class="v" style="color:var(--income)">${fmtMoney(s.carga)}</div></div>
          <div class="invoice-row"><div class="m">− Consumo do mês</div><div class="v" style="color:var(--expense)">${fmtMoney(s.consumo)}</div></div>
        </div>

        <div class="section-title">Cargas do mês</div>
        ${s.loads.length === 0 ? `<div class="hint">Nenhuma carga lançada neste mês.</div>` : `<div class="tx-list">${s.loads.map(l => `
          <div class="tx-row" data-action="edit-card-load" data-id="${l.id}">
            <div class="tx-icon" style="background:var(--income-soft);color:var(--income)">💰</div>
            <div class="tx-mid">
              <div class="tx-desc">${escapeHtml(l.description || 'Carga')}</div>
              <div class="tx-sub">${dd(l.date)}</div>
            </div>
            <div class="tx-amount income">+${fmtMoney(l.amount)}</div>
          </div>`).join('')}</div>`}
        <button class="btn secondary" data-action="open-add-card-load" data-card-id="${card.id}" style="margin-top:14px">+ Lançar carga</button>

        <div class="section-title">Consumo do mês</div>
        ${s.txs.length === 0 ? `<div class="hint">Nenhum consumo neste mês.</div>` : `<div class="tx-list">${s.txs.map(renderTxRow).join('')}</div>`}

        <div class="btn-row" style="margin-top:20px">
          <button class="btn secondary" data-action="edit-card" data-id="${card.id}">Editar</button>
          <button class="btn danger" data-action="delete-card" data-id="${card.id}">Excluir</button>
        </div>
      </section>`;
    }
    else {
      const invoices = cardInvoices(card.id, 6);
      return `
      <section class="view">
        <button class="btn secondary" data-action="close-card-detail" style="margin-bottom:14px">‹ Voltar</button>
        <div class="ccard" style="background:${card.color}">
          <div class="ccard-name">${escapeHtml(card.name)}</div>
          <div class="ccard-sub">Fecha dia ${card.closingDay || '—'} · Vence dia ${card.dueDay || '—'}</div>
          <div class="ccard-total-label">Comprometido (a partir de agora)</div>
          <div class="ccard-total">${fmtMoney(cardCommitted(card.id))}</div>
        </div>
        <div class="section-title">Próximas faturas</div>
        <div class="card" style="padding:0">
          ${invoices.map(inv => `
            <div class="invoice-row">
              <div class="m">${monthLabel(inv.month)}</div>
              <div class="v">${fmtMoney(inv.total)}</div>
            </div>
          `).join('')}
        </div>
        <div class="hint" style="margin:14px 4px 0">Esses valores mostram quanto vai cair na fatura em cada mês. O total da compra já conta como gasto no mês em que ela foi feita, na tela Início.</div>
        <div class="btn-row" style="margin-top:20px">
          <button class="btn secondary" data-action="edit-card" data-id="${card.id}">Editar</button>
          <button class="btn danger" data-action="delete-card" data-id="${card.id}">Excluir</button>
        </div>
      </section>`;
    }
  }
  return `
  <section class="view">
    ${state.cards.length === 0 ? emptyState('💳', 'Nenhum cartão', 'Adicione um cartão para acompanhar as faturas.') : state.cards.map(c => isCargaCard(c) ? `
      <div class="ccard" style="background:${c.color}" data-action="open-card-detail" data-id="${c.id}">
        <div class="ccard-name">${escapeHtml(c.name)}</div>
        <div class="ccard-sub">Cartão de carga${c.monthlyLoad ? ' · carga mensal ' + fmtMoney(c.monthlyLoad) : ''}</div>
        <div class="ccard-total-label">Saldo disponível</div>
        <div class="ccard-total">${fmtMoney(cardBalance(c.id))}</div>
      </div>
    ` : `
      <div class="ccard" style="background:${c.color}" data-action="open-card-detail" data-id="${c.id}">
        <div class="ccard-name">${escapeHtml(c.name)}</div>
        <div class="ccard-sub">Fecha dia ${c.closingDay || '—'} · Vence dia ${c.dueDay || '—'}</div>
        <div class="ccard-total-label">Comprometido</div>
        <div class="ccard-total">${fmtMoney(cardCommitted(c.id))}</div>
      </div>
    `).join('')}
    <button class="btn secondary" data-action="open-add-card" style="margin-top:8px">+ Novo cartão</button>
  </section>`;
}

function renderCategorias() {
  const list = state.categories.filter(c => c.type === state.catTypeFilter);
  return `
  <section class="view">
    <div class="tabs-2">
      <button class="${state.catTypeFilter === 'expense' ? 'active' : ''}" data-action="set-cat-filter" data-val="expense">Despesas</button>
      <button class="${state.catTypeFilter === 'income' ? 'active' : ''}" data-action="set-cat-filter" data-val="income">Receitas</button>
    </div>
    <div class="chip-grid">
      ${list.map(c => `
        <div class="chip del" data-action="edit-category" data-id="${c.id}">
          <span>${c.icon} ${escapeHtml(c.name)}${c.reembolsavel ? ' 💰' : ''}</span>
          <span class="x" data-action="delete-category" data-id="${c.id}">✕</span>
        </div>
      `).join('')}
    </div>
    <button class="btn secondary" data-action="open-add-category" style="margin-top:18px">+ Nova categoria</button>
  </section>`;
}

function renderPrevisao() {
  ensureMonthForecasts(state.month);
  const toggle = `
    <div class="toggle-2" style="margin-bottom:12px">
      <button type="button" class="${state.prevView === 'receitas' ? '' : 'active'}" data-action="prev-view" data-val="despesas">Despesas</button>
      <button type="button" class="${state.prevView === 'receitas' ? 'active income' : ''}" data-action="prev-view" data-val="receitas">Receitas</button>
    </div>`;
  if (state.prevView === 'receitas') return renderPrevisaoReceitas(toggle);
  const monthForecasts = state.forecasts.filter(f => f.month === state.month && !isIncomeForecast(f));
  const totalPrevisto = monthForecasts.reduce((a, f) => a + f.amount, 0);
  const totalRealizado = monthTotals(state.month).expense;

  const previstoByCat = new Map();
  for (const f of monthForecasts) previstoByCat.set(f.categoryId, (previstoByCat.get(f.categoryId) || 0) + f.amount);
  const realizadoByCat = new Map();
  for (const b of categoryBreakdown(state.month)) realizadoByCat.set(b.category.id, b.amount);

  const catIds = new Set([...previstoByCat.keys(), ...realizadoByCat.keys()]);
  const rows = [...catIds]
    .map(id => {
      const category = catById(id);
      return category ? { category, previsto: previstoByCat.get(id) || 0, realizado: realizadoByCat.get(id) || 0 } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.previsto - a.previsto || b.realizado - a.realizado);

  const sortedForecasts = monthForecasts.slice().sort((a, b) => (a.dueDay || 99) - (b.dueDay || 99));

  return `
  <section class="view">
    ${toggle}
    <div class="summary-card">
      <div class="row"><span class="label">Previsto</span><span class="value big">${fmtMoney(totalPrevisto)}</span></div>
      <div class="divider"></div>
      <div class="row"><span class="label">Realizado no mês</span><span class="value">${fmtMoney(totalRealizado)}</span></div>
      <div class="row"><span class="label">Diferença</span><span class="value">${fmtMoney(totalPrevisto - totalRealizado)}</span></div>
    </div>
    <div class="hint" style="margin:0 4px 4px">"Previsto" começa igual ao do mês anterior e pode ser ajustado aqui sem afetar outros meses. "Realizado" é apurado a partir dos lançamentos de ${monthLabel(state.month)}.</div>

    <div class="section-title">Previsto x realizado por categoria</div>
    <div class="card">
      ${rows.length === 0 ? `<div class="hint">Cadastre despesas previstas para comparar com o mês.</div>` : rows.map(r => {
        const pct = r.previsto > 0 ? Math.min(100, (r.realizado / r.previsto) * 100) : (r.realizado > 0 ? 100 : 0);
        const over = r.previsto > 0 && r.realizado > r.previsto;
        return `
        <div class="cat-row" style="cursor:pointer" data-action="open-previsao-category-detail" data-cat-id="${r.category.id}">
          <div class="top">
            <span class="name">${r.category.icon} ${escapeHtml(r.category.name)}</span>
            <span class="amount">${fmtMoney(r.realizado)} / ${fmtMoney(r.previsto)}</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${over ? 'var(--expense)' : r.category.color}"></div></div>
        </div>`;
      }).join('')}
    </div>

    <div class="section-title">Contas previstas</div>
    ${sortedForecasts.length === 0
      ? emptyState('📅', 'Nenhuma conta prevista', 'Cadastre as despesas fixas que você espera pagar todo mês.')
      : `<div class="tx-list">${sortedForecasts.map(renderForecastRow).join('')}</div>`}
    <button class="btn secondary" data-action="open-add-forecast" style="margin-top:14px">+ Nova despesa prevista</button>
  </section>`;
}

function renderPrevisaoReceitas(toggle) {
  const r = incomeSummary(state.month);
  const itens = r.itens.slice().sort((a, b) => (a.dueDay || 99) - (b.dueDay || 99));
  const recebidas = monthTransactions(state.month).filter(t => t.type !== 'expense' && t.date <= todayISO());
  return `
  <section class="view">
    ${toggle}
    <div class="summary-card">
      <div class="row"><span class="label">Receita prevista</span><span class="value big">${fmtMoney(r.previsto)}</span></div>
      <div class="divider"></div>
      <div class="row"><span class="label">Confirmada</span><span class="value">${fmtMoney(r.confirmado)}</span></div>
      <div class="row"><span class="label">A confirmar</span><span class="value">${fmtMoney(r.aConfirmar)}</span></div>
      <div class="row"><span class="label">Ganho esperado no mês</span><span class="value">${fmtMoney(r.esperado)}</span></div>
    </div>
    ${r.estimadoDe ? `
    <div class="hint" style="margin:8px 4px">Estimativa automática pelo salário de ${monthLabel(r.estimadoDe).toLowerCase()}. Salve como previsão para poder ajustar.</div>
    <button class="btn" data-action="use-salary-forecast">Salvar como receita prevista</button>` : ''}

    <div class="section-title">Previsto x confirmado</div>
    <div class="card">
      ${r.rows.length === 0 ? `<div class="hint">Nenhuma receita prevista ou confirmada neste mês.</div>` : r.rows.map(l => {
        const pct = l.previsto > 0 ? Math.min(100, (l.confirmado / l.previsto) * 100) : (l.confirmado > 0 ? 100 : 0);
        return `
        <div class="cat-row" ${l.categoryId ? `style="cursor:pointer" data-action="open-previsao-category-detail" data-cat-id="${l.categoryId}"` : ''}>
          <div class="top">
            <span class="name">${l.icon} ${escapeHtml(l.name)}</span>
            <span class="amount">${fmtMoney(l.confirmado)} / ${fmtMoney(l.previsto)}</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:var(--income)"></div></div>
        </div>`;
      }).join('')}
    </div>

    <div class="section-title">Receitas previstas</div>
    ${itens.length === 0 && r.automaticas.length === 0
      ? `<div class="hint" style="margin:0 4px">Nenhuma cadastrada neste mês.</div>`
      : `<div class="tx-list">${itens.map(renderForecastRow).join('')}${r.automaticas.map(c => `
        <div class="tx-row" data-action="edit-card" data-id="${c.id}">
          <div class="tx-icon" style="background:${c.color}22">💳</div>
          <div class="tx-mid">
            <div class="tx-desc">Carga ${escapeHtml(c.name)}</div>
            <div class="tx-sub">Carga mensal do cadastro do cartão</div>
          </div>
          <div class="tx-amount income">${fmtMoney(c.monthlyLoad)}</div>
        </div>`).join('')}</div>`}
    <button class="btn secondary" data-action="open-add-forecast" data-type="income" style="margin-top:14px">+ Nova receita prevista</button>

    <div class="section-title">Receitas confirmadas</div>
    ${recebidas.length === 0
      ? `<div class="hint" style="margin:0 4px">Nada recebido até agora.</div>`
      : `<div class="tx-list">${recebidas.map(renderTxRow).join('')}</div>`}
  </section>`;
}

function renderForecastRow(f) {
  const cat = catById(f.categoryId) || { icon: '❓', color: '#999', name: '—' };
  return `
  <div class="tx-row" data-action="edit-forecast" data-id="${f.id}">
    <div class="tx-icon" style="background:${cat.color}22;color:${cat.color}">${cat.icon}</div>
    <div class="tx-mid">
      <div class="tx-desc">${escapeHtml(f.description || cat.name)}</div>
      <div class="tx-sub">${f.dueDay ? `Todo dia ${f.dueDay} · ` : ''}${escapeHtml(cat.name)}</div>
    </div>
    <div class="tx-amount ${cat.type === 'income' ? 'income' : 'expense'}">${fmtMoney(f.amount)}</div>
  </div>`;
}

function forecastSheetBody(d) {
  const isEdit = !!d.id;
  const tipo = d.kind || (catById(d.categoryId) || {}).type || 'expense';
  const receita = tipo === 'income';
  const cats = state.categories.filter(c => c.type === tipo);
  const nome = receita ? 'receita prevista' : 'conta prevista';
  return `
  <h2>${isEdit ? 'Editar ' + nome : 'Nova ' + nome}</h2>
  <div class="field">
    <label>Valor esperado</label>
    <input class="amount-input" id="f-amount" type="text" inputmode="numeric" placeholder="0,00" value="${toMaskedAmount(d.amount)}">
  </div>
  <div class="field">
    <label>Descrição</label>
    <input id="f-desc" type="text" placeholder="${receita ? 'Ex: Salário' : 'Ex: Aluguel'}" value="${escapeHtml(d.description || '')}">
  </div>
  <div class="field">
    <label>Categoria</label>
    <div class="chip-grid">
      ${cats.map(c => `<div class="chip ${d.categoryId === c.id ? 'selected' : ''}" data-action="tx-set-cat" data-id="${c.id}">${c.icon} ${escapeHtml(c.name)}</div>`).join('') || '<div class="hint">Crie categorias na aba Categorias.</div>'}
    </div>
  </div>
  <div class="field">
    <label>Dia do ${receita ? 'recebimento' : 'vencimento'} (opcional)</label>
    <input id="f-dueday" type="number" min="1" max="31" placeholder="Ex: 10" value="${d.dueDay || ''}">
  </div>
  <button class="btn" data-action="save-forecast">Salvar</button>
  ${isEdit ? `<button class="btn danger" data-action="delete-forecast" data-id="${d.id}" style="margin-top:10px">Excluir</button>` : ''}
  <button class="close-x" data-action="close-sheet" aria-label="Fechar">✕</button>
  `;
}

function renderLockedScreen() {
  return `
  <div style="min-height:100vh;display:flex;flex-direction:column;justify-content:center;padding:24px;max-width:480px;margin:0 auto">
    <div style="text-align:center;margin-bottom:22px">
      <div style="font-size:38px">🔒</div>
      <h1 style="margin:10px 0 4px;font-size:20px">Gestão Financeira</h1>
      <div class="hint">Entre com seu e-mail para ver seus lançamentos neste aparelho.</div>
    </div>
    <div class="field">
      <label>E-mail</label>
      <input id="f-login-email" type="text" inputmode="email" autocomplete="email" placeholder="voce@email.com">
    </div>
    <button class="btn" data-action="send-magic-link">Enviar link de acesso</button>
    <div class="hint" style="text-align:center;margin-top:10px">Vamos enviar um link por e-mail — sem senha.</div>
  </div>`;
}

function renderConta() {
  const importCard = `
    <div class="section-title">Importação em lote</div>
    <div class="card">
      <p style="margin-top:0">Cole um JSON com vários lançamentos de uma vez (gerado por você ou pelo Claude).</p>
      <button class="btn secondary" data-action="open-import">Importar lançamentos</button>
    </div>`;

  if (!currentUser) {
    return `
    <section class="view">
      <div class="card">
        <p style="margin-top:0">Entre com seu e-mail para sincronizar os lançamentos entre aparelhos.</p>
        <div class="field">
          <label>E-mail</label>
          <input id="f-login-email" type="text" inputmode="email" autocomplete="email" placeholder="voce@email.com">
        </div>
        <button class="btn" data-action="send-magic-link">Enviar link de acesso</button>
        <div class="hint">Vamos enviar um link por e-mail — sem senha. Abra o e-mail no aparelho onde quer entrar.</div>
      </div>
      ${importCard}
    </section>`;
  }
  return `
  <section class="view">
    <div class="card">
      <div class="hint" style="margin-top:0">CONECTADO COMO</div>
      <div style="font-weight:700">${escapeHtml(currentUser.email)}</div>
      <div class="hint" style="margin-top:10px">Seus lançamentos estão sincronizados na nuvem e vão aparecer em qualquer aparelho onde você entrar com este e-mail.</div>
      <button class="btn secondary" data-action="sign-out" style="margin-top:14px">Sair</button>
    </div>
    ${importCard}
  </section>`;
}

function importSheetBody(d) {
  const result = d.result;
  return `
  <h2>Importar lançamentos</h2>
  <div class="field">
    <label>JSON dos lançamentos</label>
    <textarea id="f-import-json" rows="10" placeholder='[{"date":"2026-08-05","description":"Mercado","amount":250.9,"type":"expense","category":"Alimentação","paymentMethod":"dinheiro"}]'>${escapeHtml(d.text || '')}</textarea>
    <div class="hint">Cole aqui um array JSON. Categorias e cartões são resolvidos pelo nome exato já cadastrado no app.</div>
  </div>
  ${result ? `
  <div class="hint" style="margin-bottom:14px">
    <div style="color:var(--income);font-weight:700">${result.ok} lançamento(s) importado(s) com sucesso.</div>
    ${result.falhas.length ? `<div style="color:var(--expense);font-weight:700;margin-top:6px">${result.falhas.length} falha(s):</div>
      ${result.falhas.map(f => `<div>• ${escapeHtml(f)}</div>`).join('')}` : ''}
  </div>` : ''}
  <button class="btn" data-action="run-import">Importar</button>
  <button class="close-x" data-action="close-sheet" aria-label="Fechar">✕</button>
  `;
}

function categoryDetailSheetBody(d) {
  const cat = catById(d.categoryId);
  if (!cat) return `<h2>Categoria</h2><div class="hint">Categoria não encontrada.</div><button class="close-x" data-action="close-sheet" aria-label="Fechar">✕</button>`;
  const items = monthTransactions(state.month).filter(t => t.type === 'expense' && t.categoryId === d.categoryId);
  const total = items.reduce((a, t) => a + netAmount(t), 0);
  return `
  <h2>${cat.icon} ${escapeHtml(cat.name)}</h2>
  <div class="hint" style="margin-top:-8px;margin-bottom:14px">${monthLabel(state.month)} · ${fmtMoney(total)} · ${items.length} lançamento${items.length === 1 ? '' : 's'}</div>
  ${items.length === 0 ? `<div class="hint">Nenhum lançamento nesta categoria neste mês.</div>` : `<div class="tx-list">${items.map(renderTxRow).join('')}</div>`}
  <button class="close-x" data-action="close-sheet" aria-label="Fechar">✕</button>
  `;
}

function previsaoCategoryDetailSheetBody(d) {
  const cat = catById(d.categoryId);
  if (!cat) return `<h2>Categoria</h2><div class="hint">Categoria não encontrada.</div><button class="close-x" data-action="close-sheet" aria-label="Fechar">✕</button>`;
  const forecastItems = state.forecasts.filter(f => f.categoryId === d.categoryId && f.month === state.month);
  const receita = cat.type === 'income';
  const realizadoItems = monthTransactions(state.month).filter(t => t.type === cat.type && t.categoryId === d.categoryId && (!receita || t.date <= todayISO()));
  const totalPrevisto = forecastItems.reduce((a, f) => a + f.amount, 0);
  const totalRealizado = realizadoItems.reduce((a, t) => a + netAmount(t), 0);
  return `
  <h2>${cat.icon} ${escapeHtml(cat.name)}</h2>
  <div class="hint" style="margin-top:-8px;margin-bottom:14px">${monthLabel(state.month)} · ${receita ? 'Confirmado' : 'Realizado'} ${fmtMoney(totalRealizado)} / Previsto ${fmtMoney(totalPrevisto)}</div>
  <div class="section-title" style="margin-top:0">Previsto</div>
  ${forecastItems.length === 0 ? `<div class="hint">${receita ? 'Nenhuma receita prevista' : 'Nenhuma conta prevista'} nesta categoria.</div>` : `<div class="tx-list">${forecastItems.map(renderForecastRow).join('')}</div>`}
  <div class="section-title">${receita ? 'Confirmado' : 'Realizado'}</div>
  ${realizadoItems.length === 0 ? `<div class="hint">Nenhum lançamento nesta categoria neste mês.</div>` : `<div class="tx-list">${realizadoItems.map(renderTxRow).join('')}</div>`}
  <button class="close-x" data-action="close-sheet" aria-label="Fechar">✕</button>
  `;
}

function oldDetailSheetBody() {
  const items = monthTransactions(state.month).filter(t => t.type === 'expense' && isOldCategory(t.categoryId));
  const total = items.reduce((a, t) => a + t.amount, 0);
  return `
  <h2>Períodos anteriores</h2>
  <div class="hint" style="margin-top:-8px;margin-bottom:14px">${monthLabel(state.month)} · ${fmtMoney(total)} ao todo, fora do total do mês</div>
  ${items.length === 0 ? `<div class="hint">Nenhum item OLD neste mês.</div>` : `<div class="tx-list">${items.map(renderTxRow).join('')}</div>`}
  <button class="close-x" data-action="close-sheet" aria-label="Fechar">✕</button>
  `;
}

function incomeDetailSheetBody() {
  const items = monthTransactions(state.month).filter(t => t.type !== 'expense');
  const total = items.reduce((a, t) => a + t.amount, 0);
  return `
  <h2>Receitas</h2>
  <div class="hint" style="margin-top:-8px;margin-bottom:14px">${monthLabel(state.month)} · ${fmtMoney(total)} ao todo</div>
  ${items.length === 0 ? `<div class="hint">Nenhuma receita neste mês.</div>` : `<div class="tx-list">${items.map(renderTxRow).join('')}</div>`}
  <button class="close-x" data-action="close-sheet" aria-label="Fechar">✕</button>
  `;
}

/* ===================== Sheets (modals) ===================== */
function renderSheet() {
  const s = state.sheet;
  let body = '';
  if (s.type === 'transaction') body = txSheetBody(s.data);
  else if (s.type === 'card') body = cardSheetBody(s.data);
  else if (s.type === 'category') body = categorySheetBody(s.data);
  else if (s.type === 'forecast') body = forecastSheetBody(s.data);
  else if (s.type === 'import') body = importSheetBody(s.data);
  else if (s.type === 'old-detail') body = oldDetailSheetBody();
  else if (s.type === 'income-detail') body = incomeDetailSheetBody();
  else if (s.type === 'category-detail') body = categoryDetailSheetBody(s.data);
  else if (s.type === 'previsao-category-detail') body = previsaoCategoryDetailSheetBody(s.data);
  else if (s.type === 'lanc-filter') body = lancFilterSheetBody();
  else if (s.type === 'card-load') body = cardLoadSheetBody(s.data);
  return `
  <div class="sheet-overlay" data-action="close-sheet-overlay">
    <div class="sheet" data-action="noop">
      <div class="sheet-handle"></div>
      ${body}
    </div>
  </div>`;
}

function txSheetBody(d) {
  const isEdit = !!d.id;
  const expenseCats = state.categories.filter(c => c.type === d.type);
  const creditCards = state.cards;
  return `
  <h2>${isEdit ? 'Editar lançamento' : 'Novo lançamento'}</h2>
  <div class="field">
    <div class="toggle-2">
      <button type="button" class="${d.type === 'expense' ? 'active expense' : ''}" data-action="tx-set-type" data-val="expense">Despesa</button>
      <button type="button" class="${d.type === 'income' ? 'active income' : ''}" data-action="tx-set-type" data-val="income">Receita</button>
    </div>
  </div>
  <div class="field">
    <label>Valor total</label>
    <input class="amount-input" id="f-amount" type="text" inputmode="numeric" placeholder="0,00" value="${toMaskedAmount(d.amount)}">
  </div>
  <div class="field">
    <label>Descrição</label>
    <input id="f-desc" type="text" placeholder="Ex: Supermercado" value="${escapeHtml(d.description || '')}">
  </div>
  <div class="field">
    <label>Data</label>
    <input id="f-date" type="date" value="${d.date}">
  </div>
  <div class="field">
    <label>Categoria</label>
    <div class="chip-grid">
      ${expenseCats.map(c => `<div class="chip ${d.categoryId === c.id ? 'selected' : ''}" data-action="tx-set-cat" data-id="${c.id}">${c.icon} ${escapeHtml(c.name)}</div>`).join('') || '<div class="hint">Crie categorias na aba Categorias.</div>'}
    </div>
  </div>
  ${(() => {
    const selCat = catById(d.categoryId);
    if (d.type !== 'expense' || !selCat || !selCat.reembolsavel) return '';
    return `
  <div class="field">
    <label>Reembolso recebido (opcional)</label>
    <input class="amount-input" id="f-reimbursed" type="text" inputmode="numeric" placeholder="0,00" value="${toMaskedAmount(d.reimbursedAmount)}">
    <div class="hint">Reduz o valor que conta como gasto do mês — o valor original fica guardado para histórico.</div>
  </div>`;
  })()}
  <div class="field">
    <label>Forma de pagamento</label>
    <div class="pay-grid">
      ${PAY_METHODS.map(p => `
        <div class="pay-opt ${d.paymentMethod === p.id ? 'selected' : ''}" data-action="tx-set-pay" data-val="${p.id}">
          <span class="ic">${p.icon}</span>${p.label}
        </div>
      `).join('')}
    </div>
  </div>
  ${d.paymentMethod === 'credito' ? `
  <div class="field">
    <label>Cartão</label>
    <select id="f-card">
      <option value="">Selecione...</option>
      ${creditCards.map(c => `<option value="${c.id}" ${d.cardId === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
    </select>
    ${creditCards.length === 0 ? '<div class="hint">Nenhum cartão cadastrado — adicione um na aba Cartões.</div>' : ''}
  </div>
  <div class="field">
    <label>Parcelas</label>
    <input id="f-installments" type="number" min="1" max="36" value="${d.installmentsCount || 1}">
    <div class="hint">O valor total já conta como gasto no mês da compra. As parcelas ficam registradas para você acompanhar a fatura do cartão.</div>
  </div>
  ` : ''}
  <button class="btn" data-action="save-tx">Salvar</button>
  ${isEdit ? `<button class="btn danger" data-action="delete-tx" data-id="${d.id}" style="margin-top:10px">Excluir</button>` : ''}
  <button class="close-x" data-action="close-sheet">✕</button>
  `;
}

function cardSheetBody(d) {
  const isEdit = !!d.id;
  return `
  <h2>${isEdit ? 'Editar cartão' : 'Novo cartão'}</h2>
  <div class="field">
    <label>Nome</label>
    <input id="f-cname" type="text" placeholder="Ex: Nubank" value="${escapeHtml(d.name || '')}">
  </div>
  <div class="field">
    <label>Tipo</label>
    <div class="toggle-2">
      <button type="button" class="${d.tipo !== 'carga' ? 'active' : ''}" data-action="card-set-tipo" data-val="credito">Crédito</button>
      <button type="button" class="${d.tipo === 'carga' ? 'active' : ''}" data-action="card-set-tipo" data-val="carga">Carga (benefício)</button>
    </div>
  </div>
  ${d.tipo === 'carga' ? `
  <div class="field">
    <label>Carga mensal (valor padrão)</label>
    <input class="amount-input" id="f-monthly" type="text" inputmode="numeric" placeholder="0,00" value="${toMaskedAmount(d.monthlyLoad)}">
    <div class="hint">Preenche o valor ao lançar a carga de cada mês. O consumo no cartão abate o saldo.</div>
  </div>` : `
  <div class="field">
    <label>Dia de fechamento (informativo)</label>
    <input id="f-closing" type="number" min="1" max="31" value="${d.closingDay || ''}">
    <div class="hint">Só para consulta: não altera nenhum cálculo. O que vale é a data da compra.</div>
  </div>
  <div class="field">
    <label>Dia de vencimento</label>
    <input id="f-due" type="number" min="1" max="31" value="${d.dueDay || ''}">
  </div>`}
  <div class="field">
    <label>Cor</label>
    <div class="color-grid">
      ${CARD_COLORS.map(c => `<div class="color-dot ${d.color === c ? 'selected' : ''}" style="background:${c}" data-action="card-set-color" data-val="${c}"></div>`).join('')}
    </div>
  </div>
  <button class="btn" data-action="save-card">Salvar</button>
  <button class="close-x" data-action="close-sheet">✕</button>
  `;
}

function cardLoadSheetBody(d) {
  const card = cardById(d.cardId);
  const isEdit = !!d.id;
  return `
  <h2>${isEdit ? 'Editar carga' : 'Lançar carga'}</h2>
  <div class="hint" style="margin-top:-8px;margin-bottom:14px">${escapeHtml(card ? card.name : '')}</div>
  <div class="field">
    <label>Valor da carga</label>
    <input class="amount-input" id="f-amount" type="text" inputmode="numeric" placeholder="0,00" value="${toMaskedAmount(d.amount)}">
  </div>
  <div class="field">
    <label>Data</label>
    <input id="f-date" type="date" value="${d.date}">
  </div>
  <div class="field">
    <label>Descrição (opcional)</label>
    <input id="f-desc" type="text" placeholder="Ex: Carga do mês" value="${escapeHtml(d.description || '')}">
  </div>
  <button class="btn" data-action="save-card-load">Salvar</button>
  ${isEdit ? `<button class="btn danger" data-action="delete-card-load" data-id="${d.id}" style="margin-top:10px">Excluir</button>` : ''}
  <button class="close-x" data-action="close-sheet" aria-label="Fechar">✕</button>
  `;
}

function categorySheetBody(d) {
  const isEdit = !!d.id;
  return `
  <h2>${isEdit ? 'Editar categoria' : 'Nova categoria'}</h2>
  <div class="field">
    <div class="toggle-2">
      <button type="button" class="${d.type === 'expense' ? 'active expense' : ''}" data-action="cat-set-type" data-val="expense">Despesa</button>
      <button type="button" class="${d.type === 'income' ? 'active income' : ''}" data-action="cat-set-type" data-val="income">Receita</button>
    </div>
  </div>
  <div class="field">
    <label>Nome</label>
    <input id="f-catname" type="text" placeholder="Ex: Pets" value="${escapeHtml(d.name || '')}">
  </div>
  <div class="field">
    <label>Ícone</label>
    <div class="icon-grid">
      ${ICON_CHOICES.map(i => `<div class="icon-opt ${d.icon === i ? 'selected' : ''}" data-action="cat-set-icon" data-val="${i}">${i}</div>`).join('')}
    </div>
  </div>
  <div class="field">
    <label>Cor</label>
    <div class="color-grid">
      ${COLOR_CHOICES.map(c => `<div class="color-dot ${d.color === c ? 'selected' : ''}" style="background:${c}" data-action="cat-set-color" data-val="${c}"></div>`).join('')}
    </div>
  </div>
  ${d.type === 'expense' ? `
  <div class="field">
    <label>Reembolso</label>
    <div class="toggle-2">
      <button type="button" class="${!d.reembolsavel ? 'active' : ''}" data-action="cat-set-reembolsavel" data-val="0">Não se aplica</button>
      <button type="button" class="${d.reembolsavel ? 'active' : ''}" data-action="cat-set-reembolsavel" data-val="1">Aceita reembolso</button>
    </div>
    <div class="hint">Lançamentos nessa categoria ganham um campo para registrar reembolso depois, que reduz o valor contado como gasto.</div>
  </div>` : ''}
  <button class="btn" data-action="save-category">Salvar</button>
  ${isEdit ? `<button class="btn danger" data-action="delete-category" data-id="${d.id}" style="margin-top:10px">Excluir</button>` : ''}
  <button class="close-x" data-action="close-sheet">✕</button>
  `;
}

/* ===================== Event handling ===================== */
function afterRender() {}

app.addEventListener('click', onClick);
app.addEventListener('input', e => {
  if (e.target.id === 'f-amount' || e.target.id === 'f-reimbursed' || e.target.id === 'f-monthly') e.target.value = formatAmountDigits(e.target.value);
});

// Antes de qualquer clique que possa disparar um re-render, guarda o que já
// estiver digitado nos campos da folha aberta — senão um clique num chip
// (categoria, forma de pagamento, etc.) reconstrói o HTML e apaga o texto.
function syncSheetInputs() {
  if (!state.sheet) return;
  const d = state.sheet.data;
  const fields = {
    'f-amount': 'amount', 'f-desc': 'description', 'f-date': 'date',
    'f-cname': 'name', 'f-closing': 'closingDay', 'f-due': 'dueDay',
    'f-catname': 'name', 'f-installments': 'installmentsCount', 'f-dueday': 'dueDay',
    'f-import-json': 'text', 'f-reimbursed': 'reimbursedAmount', 'f-monthly': 'monthlyLoad',
  };
  for (const [id, key] of Object.entries(fields)) {
    const el = document.getElementById(id);
    if (el) d[key] = el.value;
  }
}

// Num duplo clique, o 1º clique abre a folha e o 2º cairia em cima dela
// (normalmente no fundo escuro, fechando-a na hora). Ignoramos esse 2º clique.
let sheetOpenedAt = 0;
function onClick(e) {
  if (e.detail > 1 && Date.now() - sheetOpenedAt < 600) return;
  const before = state.sheet;
  handleClick(e);
  if (state.sheet && state.sheet !== before) sheetOpenedAt = Date.now();
}

function handleClick(e) {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  syncSheetInputs();
  const action = el.dataset.action;
  const d = state.sheet ? state.sheet.data : null;

  switch (action) {
    case 'set-tab':
      state.tab = el.dataset.tab;
      state.openCardId = null;
      render();
      break;
    case 'copy-onepage':
      navigator.clipboard.writeText(onePageText())
        .then(() => { el.textContent = 'Copiado ✓'; })
        .catch(() => alert(onePageText()));
      break;
    case 'month-prev':
      state.month = addMonths(state.month, -1);
      render();
      break;
    case 'month-next':
      state.month = addMonths(state.month, 1);
      render();
      break;

    case 'open-add-tx': {
      const firstExpenseCat = state.categories.find(c => c.type === 'expense');
      state.sheet = { type: 'transaction', data: { type: 'expense', date: todayISO(), categoryId: firstExpenseCat ? firstExpenseCat.id : null, paymentMethod: 'dinheiro', installmentsCount: 1 } };
      render();
      break;
    }
    case 'edit-tx': {
      const tx = state.transactions.find(t => t.id === el.dataset.id);
      if (tx) { state.sheet = { type: 'transaction', data: { ...tx } }; render(); }
      break;
    }
    case 'tx-set-type': {
      d.type = el.dataset.val;
      const firstCat = state.categories.find(c => c.type === d.type);
      d.categoryId = firstCat ? firstCat.id : null;
      render();
      break;
    }
    case 'tx-set-cat':
      d.categoryId = el.dataset.id;
      render();
      break;
    case 'tx-set-pay':
      d.paymentMethod = el.dataset.val;
      if (d.paymentMethod !== 'credito') { d.cardId = null; d.installmentsCount = 1; }
      render();
      break;
    case 'save-tx': {
      const amount = parseMaskedAmount(document.getElementById('f-amount').value);
      const description = document.getElementById('f-desc').value.trim();
      const date = document.getElementById('f-date').value;
      if (!amount || amount <= 0) { alert('Informe um valor válido.'); return; }
      if (!date) { alert('Informe a data.'); return; }
      if (!d.categoryId) { alert('Escolha uma categoria.'); return; }
      if (d.paymentMethod === 'credito') {
        const cardSel = document.getElementById('f-card');
        d.cardId = cardSel ? cardSel.value : null;
        if (!d.cardId) { alert('Escolha o cartão.'); return; }
        const inst = document.getElementById('f-installments');
        d.installmentsCount = Math.max(1, parseInt(inst.value, 10) || 1);
        if (isCargaCard(cardById(d.cardId))) d.installmentsCount = 1;
      }
      const reimbursedEl = document.getElementById('f-reimbursed');
      const reimbursedAmount = reimbursedEl ? (parseMaskedAmount(reimbursedEl.value) || 0) : 0;
      const tx = {
        id: d.id || uid(),
        type: d.type,
        amount,
        description,
        date,
        categoryId: d.categoryId,
        paymentMethod: d.paymentMethod,
        cardId: d.paymentMethod === 'credito' ? d.cardId : null,
        installmentsCount: d.paymentMethod === 'credito' ? d.installmentsCount : 1,
        reimbursedAmount,
        createdAt: d.createdAt || Date.now(),
      };
      upsertTransaction(tx);
      state.sheet = null;
      state.month = monthKeyOf(tx.date);
      render();
      break;
    }
    case 'delete-tx':
      if (confirm('Excluir este lançamento?')) {
        deleteTransaction(el.dataset.id);
        state.sheet = null;
        render();
      }
      break;

    case 'open-add-card':
      state.sheet = { type: 'card', data: { color: CARD_COLORS[0], tipo: 'credito' } };
      render();
      break;
    case 'card-set-color':
      d.color = el.dataset.val;
      render();
      break;
    case 'card-set-tipo':
      d.tipo = el.dataset.val;
      render();
      break;
    case 'save-card': {
      const name = document.getElementById('f-cname').value.trim();
      if (!name) { alert('Informe o nome do cartão.'); return; }
      const tipo = d.tipo === 'carga' ? 'carga' : 'credito';
      const closingEl = document.getElementById('f-closing');
      const dueEl = document.getElementById('f-due');
      const monthlyEl = document.getElementById('f-monthly');
      const card = {
        id: d.id || uid(), name, tipo, color: d.color || CARD_COLORS[0],
        closingDay: tipo === 'credito' && closingEl ? (parseInt(closingEl.value, 10) || null) : null,
        dueDay: tipo === 'credito' && dueEl ? (parseInt(dueEl.value, 10) || null) : null,
        monthlyLoad: tipo === 'carga' && monthlyEl ? (parseMaskedAmount(monthlyEl.value) || null) : null,
      };
      const idx = state.cards.findIndex(c => c.id === card.id);
      if (idx >= 0) state.cards[idx] = card; else state.cards.push(card);
      persist();
      state.sheet = null;
      render();
      break;
    }
    case 'edit-card': {
      const card = cardById(el.dataset.id);
      if (card) { state.sheet = { type: 'card', data: { ...card, tipo: isCargaCard(card) ? 'carga' : 'credito' } }; render(); }
      break;
    }
    case 'open-add-card-load': {
      const card = cardById(el.dataset.cardId);
      if (!card) break;
      state.sheet = { type: 'card-load', data: {
        cardId: card.id,
        date: state.month === currentMonthKey() ? todayISO() : state.month + '-01',
        amount: card.monthlyLoad || undefined,
      } };
      render();
      break;
    }
    case 'edit-card-load': {
      const l = state.cardLoads.find(x => x.id === el.dataset.id);
      if (l) { state.sheet = { type: 'card-load', data: { ...l } }; render(); }
      break;
    }
    case 'save-card-load': {
      const amount = parseMaskedAmount(document.getElementById('f-amount').value);
      const date = document.getElementById('f-date').value;
      const description = document.getElementById('f-desc').value.trim();
      if (!amount || amount <= 0) { alert('Informe o valor da carga.'); return; }
      if (!date) { alert('Informe a data.'); return; }
      const load = { id: d.id || uid(), cardId: d.cardId, date, amount, description };
      const idx = state.cardLoads.findIndex(x => x.id === load.id);
      if (idx >= 0) state.cardLoads[idx] = load; else state.cardLoads.push(load);
      persist();
      state.sheet = null;
      state.month = monthKeyOf(date);
      render();
      break;
    }
    case 'delete-card-load':
      if (confirm('Excluir esta carga?')) {
        state.cardLoads = state.cardLoads.filter(x => x.id !== el.dataset.id);
        persist();
        state.sheet = null;
        render();
      }
      break;
    case 'open-card-detail':
      state.openCardId = el.dataset.id;
      render();
      break;
    case 'close-card-detail':
      state.openCardId = null;
      render();
      break;
    case 'delete-card':
      if (confirm('Excluir este cartão? Lançamentos feitos nele permanecem, mas perdem o vínculo.')) {
        const id = el.dataset.id;
        state.cards = state.cards.filter(c => c.id !== id);
        state.installments = state.installments.filter(i => i.cardId !== id);
        state.cardLoads = state.cardLoads.filter(l => l.cardId !== id);
        persist();
        state.openCardId = null;
        render();
      }
      break;

    case 'set-cat-filter':
      state.catTypeFilter = el.dataset.val;
      render();
      break;
    case 'open-add-category':
      state.sheet = { type: 'category', data: { type: state.catTypeFilter, icon: ICON_CHOICES[0], color: COLOR_CHOICES[0], reembolsavel: false } };
      render();
      break;
    case 'edit-category': {
      const cat = catById(el.dataset.id);
      if (cat) { state.sheet = { type: 'category', data: { ...cat } }; render(); }
      break;
    }
    case 'cat-set-reembolsavel':
      d.reembolsavel = el.dataset.val === '1';
      render();
      break;
    case 'cat-set-type':
      d.type = el.dataset.val;
      render();
      break;
    case 'cat-set-icon':
      d.icon = el.dataset.val;
      render();
      break;
    case 'cat-set-color':
      d.color = el.dataset.val;
      render();
      break;
    case 'save-category': {
      const name = document.getElementById('f-catname').value.trim();
      if (!name) { alert('Informe o nome da categoria.'); return; }
      const cat = { id: d.id || uid(), type: d.type, name, icon: d.icon, color: d.color, reembolsavel: d.type === 'expense' ? !!d.reembolsavel : false };
      const idx = state.categories.findIndex(c => c.id === cat.id);
      if (idx >= 0) state.categories[idx] = cat; else state.categories.push(cat);
      persist();
      state.sheet = null;
      render();
      break;
    }
    case 'delete-category': {
      const id = el.dataset.id;
      const inUse = state.transactions.some(t => t.categoryId === id);
      if (inUse) { alert('Essa categoria está em uso por lançamentos e não pode ser excluída.'); return; }
      if (confirm('Excluir esta categoria?')) {
        state.categories = state.categories.filter(c => c.id !== id);
        persist();
        state.sheet = null;
        render();
      }
      break;
    }

    case 'close-sheet':
      state.sheet = null;
      render();
      break;
    case 'close-sheet-overlay':
      state.sheet = null;
      render();
      break;

    case 'open-income-detail':
      state.sheet = { type: 'income-detail', data: {} };
      render();
      break;

    case 'open-category-detail':
      state.sheet = { type: 'category-detail', data: { categoryId: el.dataset.catId } };
      render();
      break;
    case 'open-previsao-category-detail':
      state.sheet = { type: 'previsao-category-detail', data: { categoryId: el.dataset.catId } };
      render();
      break;

    case 'open-old-detail':
      state.sheet = { type: 'old-detail', data: {} };
      render();
      break;

    case 'open-lanc-filter':
      state.sheet = { type: 'lanc-filter', data: {} };
      render();
      break;
    case 'lanc-set-period':
      state.lancAllMonths = el.dataset.val === 'todos';
      render();
      break;
    case 'lanc-set-pay':
      state.lancPayFilter = el.dataset.val;
      render();
      break;
    case 'lanc-set-sort':
      state.lancSort = el.dataset.val;
      render();
      break;

    case 'prev-view':
      state.prevView = el.dataset.val;
      render();
      break;
    case 'use-salary-forecast': {
      for (const t of salarioBase(state.month).itens) {
        state.forecasts.push({ id: uid(), description: t.description, amount: t.amount, categoryId: t.categoryId,
          dueDay: Number(t.date.slice(8)), month: state.month });
      }
      persist();
      render();
      break;
    }
    case 'open-add-forecast':
      state.sheet = { type: 'forecast', data: { kind: el.dataset.type || 'expense' } };
      render();
      break;
    case 'edit-forecast': {
      const f = state.forecasts.find(x => x.id === el.dataset.id);
      if (f) { state.sheet = { type: 'forecast', data: { ...f } }; render(); }
      break;
    }
    case 'save-forecast': {
      const amount = parseMaskedAmount(document.getElementById('f-amount').value);
      const description = document.getElementById('f-desc').value.trim();
      if (!amount || amount <= 0) { alert('Informe um valor válido.'); return; }
      if (!d.categoryId) { alert('Escolha uma categoria.'); return; }
      const dueDayRaw = document.getElementById('f-dueday').value;
      const dueDay = dueDayRaw ? parseInt(dueDayRaw, 10) : null;
      const forecast = { id: d.id || uid(), description, amount, categoryId: d.categoryId, dueDay, month: d.month || state.month };
      const idx = state.forecasts.findIndex(x => x.id === forecast.id);
      if (idx >= 0) state.forecasts[idx] = forecast; else state.forecasts.push(forecast);
      persist();
      state.sheet = null;
      render();
      break;
    }
    case 'delete-forecast':
      if (confirm('Excluir este item previsto?')) {
        state.forecasts = state.forecasts.filter(x => x.id !== el.dataset.id);
        persist();
        state.sheet = null;
        render();
      }
      break;

    case 'open-import':
      state.sheet = { type: 'import', data: { text: '', result: null } };
      render();
      break;
    case 'run-import': {
      let rows;
      try {
        rows = JSON.parse(document.getElementById('f-import-json').value);
        if (!Array.isArray(rows)) throw new Error('O JSON precisa ser um array de lançamentos.');
      } catch (err) {
        alert('JSON inválido: ' + err.message);
        return;
      }
      d.result = importRows(rows);
      render();
      break;
    }

    case 'send-magic-link': {
      const email = document.getElementById('f-login-email').value.trim();
      if (!email) { alert('Informe seu e-mail.'); return; }
      sendMagicLink(email);
      break;
    }
    case 'sign-out':
      signOutUser();
      break;
  }
}

/* ===================== Init ===================== */
loadState();
render();
