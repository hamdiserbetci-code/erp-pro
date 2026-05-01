const STORAGE_KEY = "atlas-construction-erp-v1";
const API_URL = "/api/state";
const REPORT_FILTER_KEY = "atlas-report-filters-v1";

const navItems = [
  { id: "dashboard", label: "Dashboard", hint: "Genel durum" },
  { id: "ledger", label: "Genel Muhasebe", hint: "Fiş motoru" },
  { id: "finance", label: "Finans", hint: "Kasa ve banka" },
  { id: "warehouse", label: "Stok", hint: "Depo ve malzeme" },
  { id: "bank", label: "Banka", hint: "Hareket ve hesap" },
  { id: "checks", label: "Çek / Senet", hint: "Portföy" },
  { id: "sales", label: "Satış Yönetimi", hint: "Fatura ve tahsilat" },
  { id: "purchasing", label: "Satınalma Yönetimi", hint: "Fatura ve ödeme" },
  { id: "partners", label: "Cari Hesaplar", hint: "Müşteri / tedarikçi" },
  { id: "projects", label: "İş Takibi", hint: "Şantiye / proje" },
  { id: "documents", label: "Evrak Takibi", hint: "Tarih, görev, durum" },
  { id: "delivery", label: "İrsaliye", hint: "Sevkiyat" },
  { id: "progress", label: "Hakediş", hint: "İş bazlı tahakkuk" },
  { id: "pnl", label: "Kar Zarar", hint: "Performans" },
  { id: "plans", label: "Ödeme Planı", hint: "Vadeler" },
  { id: "reports", label: "Raporlar", hint: "Filtreli çıktı" },
  { id: "users", label: "Kullanıcılar", hint: "Yetki ve parola" },
];

const accountCatalog = [
  { id: "1000", code: "1000", name: "Kasa", type: "asset", normalSide: "debit" },
  { id: "1020", code: "1020", name: "Bankalar", type: "asset", normalSide: "debit" },
  { id: "1200", code: "1200", name: "Ticari Alacaklar", type: "asset", normalSide: "debit" },
  { id: "1530", code: "1530", name: "İnşaat Malzemeleri Stok", type: "asset", normalSide: "debit" },
  { id: "1910", code: "1910", name: "İndirilecek KDV", type: "asset", normalSide: "debit" },
  { id: "3200", code: "3200", name: "Satıcılar", type: "liability", normalSide: "credit" },
  { id: "3400", code: "3400", name: "Alınan Avanslar", type: "liability", normalSide: "credit" },
  { id: "3910", code: "3910", name: "Hesaplanan KDV", type: "liability", normalSide: "credit" },
  { id: "3600", code: "3600", name: "Ödenecek Vergi ve Fonlar", type: "liability", normalSide: "credit" },
  { id: "5000", code: "5000", name: "Ödenmiş Sermaye", type: "equity", normalSide: "credit" },
  { id: "5700", code: "5700", name: "Geçmiş Yıl Karları", type: "equity", normalSide: "credit" },
  { id: "6000", code: "6000", name: "Yurt İçi Satışlar", type: "income", normalSide: "credit" },
  { id: "6210", code: "6210", name: "Satılan Hizmet Maliyeti", type: "expense", normalSide: "debit" },
  { id: "6300", code: "6300", name: "Direkt İşçilik Giderleri", type: "expense", normalSide: "debit" },
  { id: "7400", code: "7400", name: "Genel Yönetim Giderleri", type: "expense", normalSide: "debit" },
  { id: "7700", code: "7700", name: "Finansman Giderleri", type: "expense", normalSide: "debit" },
];

const baseState = {
  activeTab: "dashboard",
  company: {
    name: "Atlas Insaat ERP",
    currency: "TRY",
    numbering: {
      sales: { prefix: "SF", next: 1, padding: 4 },
      purchasing: { prefix: "AF", next: 1, padding: 4 },
      delivery: { prefix: "IRS", next: 1, padding: 4 },
      progress: { prefix: "HAK", next: 1, padding: 4 },
    },
  },
  partners: [
    { id: "cust-ankara", type: "customer", name: "Anka Konut A.S." },
    { id: "cust-tek", type: "customer", name: "Tek Yapi Ltd." },
    { id: "sup-cim", type: "supplier", name: "Cimsa Tedarik" },
    { id: "sup-demir", type: "supplier", name: "Demirhan Metal" },
  ],
  projects: [
    {
      id: "prj-001",
      code: "SNT-2026-01",
      name: "Sancaktepe 48 Daire Konut Projesi",
      status: "devam",
      budgetRevenue: 12400000,
      budgetCost: 9380000,
      startDate: todayISO(),
      endDate: addDays(todayISO(), 210),
    },
    {
      id: "prj-002",
      code: "YOL-2026-03",
      name: "Sanayi Yolu Altyapi Isi",
      status: "plan",
      budgetRevenue: 6800000,
      budgetCost: 5150000,
      startDate: todayISO(),
      endDate: addDays(todayISO(), 150),
    },
  ],
  documents: [
    {
      id: "doc-001",
      createdAt: todayISO(),
      title: "SGK Aski Belgesi",
      type: "resmi",
      relatedType: "project",
      relatedId: "prj-001",
      owner: "Muhasebe",
      dueDate: addDays(todayISO(), 12),
      status: "bekliyor",
      notes: "Kontrol ve dosyalama gerekli.",
    },
  ],
  invoices: [],
  purchaseBills: [],
  journalEntries: [],
  paymentPlans: [],
  cashTransactions: [],
  stockItems: [],
  stockMovements: [],
  bankAccounts: [
    { id: "bank-1", code: "1020-01", name: "Ana Banka Hesabı", iban: "TR000000000000000000000001", balance: 0 },
  ],
  bankTransactions: [],
  checks: [],
  deliveryNotes: [],
  progressBills: [],
};

let state = clone(baseState);
let currentUser = null;
let users = [];
let appActionsWired = false;

wireActions();
void bootstrap();

async function bootstrap() {
  currentUser = await fetchMe();
  if (!currentUser?.authenticated) {
    showAuthScreen();
    return;
  }

  hideAuthScreen();
  state = await loadState();
  seedIfEmpty();
  users = currentUser?.user?.role === "admin" ? await fetchUsers() : [];
  await persistState();
  render();
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function addDays(dateISO, days) {
  const date = new Date(`${dateISO}T00:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function uid(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function getSeriesConfig(kind) {
  const fallback = { prefix: "SF", next: 1, padding: 4 };
  const config = state.company?.numbering?.[kind] || fallback;
  return {
    prefix: String(config.prefix || fallback.prefix).trim().toUpperCase() || fallback.prefix,
    next: Math.max(1, Math.floor(Number(config.next || fallback.next))),
    padding: Math.max(2, Math.floor(Number(config.padding || fallback.padding))),
  };
}

function setSeriesConfig(kind, config) {
  state.company.numbering ??= {};
  const current = getSeriesConfig(kind);
  state.company.numbering[kind] = {
    prefix: String(config.prefix || current.prefix).trim().toUpperCase() || current.prefix,
    next: Math.max(1, Math.floor(Number(config.next || current.next))),
    padding: Math.max(2, Math.floor(Number(config.padding || current.padding))),
  };
}

function formatSeriesNumber(kind, number) {
  const config = getSeriesConfig(kind);
  return `${config.prefix}-${String(number).padStart(config.padding, "0")}`;
}

function peekSeriesNumber(kind) {
  const config = getSeriesConfig(kind);
  return formatSeriesNumber(kind, config.next);
}

function nextSeriesNumber(kind) {
  const config = getSeriesConfig(kind);
  const formatted = formatSeriesNumber(kind, config.next);
  setSeriesConfig(kind, { ...config, next: config.next + 1 });
  return formatted;
}

async function loadState() {
  const remote = await fetchState();
  if (remote && Object.keys(remote).length > 0) {
    return normalizeState({ ...clone(baseState), ...remote });
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return clone(baseState);
    const parsed = JSON.parse(raw);
    return normalizeState({ ...clone(baseState), ...parsed });
  } catch {
    return clone(baseState);
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeState(nextState) {
  nextState.partners ??= [];
  nextState.projects ??= [];
  nextState.documents ??= [];
  nextState.invoices ??= [];
  nextState.purchaseBills ??= [];
  nextState.journalEntries ??= [];
  nextState.paymentPlans ??= [];
  nextState.cashTransactions ??= [];
  nextState.stockItems ??= [];
  nextState.stockMovements ??= [];
  nextState.bankAccounts ??= [];
  nextState.bankTransactions ??= [];
  nextState.checks ??= [];
  nextState.deliveryNotes ??= [];
  nextState.progressBills ??= [];
  nextState.activeTab ??= "dashboard";
  nextState.company ??= { name: "Atlas Insaat ERP", currency: "TRY" };
  nextState.company.numbering ??= {};
  nextState.company.numbering.sales ??= { prefix: "SF", next: 1, padding: 4 };
  nextState.company.numbering.purchasing ??= { prefix: "AF", next: 1, padding: 4 };
  nextState.company.numbering.delivery ??= { prefix: "IRS", next: 1, padding: 4 };
  nextState.company.numbering.progress ??= { prefix: "HAK", next: 1, padding: 4 };
  return nextState;
}

async function persistState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  try {
    await fetch(API_URL, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(state),
    });
  } catch {
    // Offline fallback remains in localStorage.
  }
}

async function fetchState() {
  try {
    const response = await fetch(API_URL);
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

async function fetchMe() {
  try {
    const response = await fetch("/api/me");
    if (!response.ok) return { authenticated: false };
    return await response.json();
  } catch {
    return { authenticated: false };
  }
}

async function login(username, password) {
  const response = await fetch("/api/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Giriş yapılamadı.");
  return body;
}

async function logout() {
  await fetch("/api/logout", { method: "POST" });
}

async function fetchUsers() {
  const response = await fetch("/api/users");
  if (!response.ok) return [];
  const body = await response.json();
  return body.users || [];
}

async function createUser(payload) {
  const response = await fetch("/api/users", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Kullanıcı oluşturulamadı.");
  return body.user;
}

async function updateUser(payload) {
  const response = await fetch("/api/users", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Kullanıcı güncellenemedi.");
  return body.user;
}

async function setUserPassword(payload) {
  const response = await fetch("/api/users/password", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Parola güncellenemedi.");
}

async function changeMyPassword(payload) {
  const response = await fetch("/api/me/password", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Parola değiştirilemedi.");
}

async function deleteUser(id) {
  const response = await fetch("/api/users", {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Kullanıcı silinemedi.");
}

async function saveState() {
  return persistState();
}

function getReportFilters() {
  const defaults = {
    from: addDays(todayISO(), -30),
    to: todayISO(),
    module: "",
    partnerId: "",
    projectId: "",
  };

  try {
    const raw = localStorage.getItem(REPORT_FILTER_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return { ...defaults, ...parsed };
  } catch {
    return defaults;
  }
}

function setReportFilters(filters) {
  localStorage.setItem(REPORT_FILTER_KEY, JSON.stringify(filters));
}

function clearReportFilters() {
  localStorage.removeItem(REPORT_FILTER_KEY);
}

function getFilteredReportRows(filters) {
  return state.journalEntries
    .filter((entry) => {
      if (filters.module && entry.module !== filters.module) return false;
      if (filters.partnerId && entry.partnerId !== filters.partnerId) return false;
      if (filters.projectId && entry.projectId !== filters.projectId) return false;
      return entry.date >= filters.from && entry.date <= filters.to;
    })
    .map((entry) => {
      const totals = entry.lines.reduce(
        (acc, line) => {
          acc.debit += Number(line.debit || 0);
          acc.credit += Number(line.credit || 0);
          return acc;
        },
        { debit: 0, credit: 0 },
      );

      return {
        date: entry.date,
        module: entry.module,
        description: entry.description,
        partnerId: entry.partnerId || "",
        partnerName: entry.partnerId ? partnerById(entry.partnerId)?.name || "-" : "-",
        projectId: entry.projectId || "",
        projectName: entry.projectId ? projectById(entry.projectId)?.name || "-" : "-",
        debit: totals.debit,
        credit: totals.credit,
      };
    });
}

function summarizeReportRows(rows) {
  return rows.reduce(
    (totals, row) => {
      totals.count += 1;
      totals.debit += row.debit;
      totals.credit += row.credit;
      return totals;
    },
    { count: 0, debit: 0, credit: 0 },
  );
}

function getFilteredJournalEntries(filters) {
  return state.journalEntries.filter((entry) => {
    if (filters.module && entry.module !== filters.module) return false;
    if (filters.partnerId && entry.partnerId !== filters.partnerId) return false;
    if (filters.projectId && entry.projectId !== filters.projectId) return false;
    return entry.date >= filters.from && entry.date <= filters.to;
  });
}

function planModule(sourceType) {
  const map = {
    sales_invoice: "sales",
    progress_bill: "sales",
    purchase_bill: "purchasing",
    manual: "finance",
  };
  return map[sourceType] || "";
}

function planOpenAmount(plan) {
  return round2(Math.max(0, num(plan.amount) - num(plan.paidAmount)));
}

function ageBucketLabel(dueDate) {
  if (!dueDate) return "Vadesiz";
  const today = new Date(`${todayISO()}T00:00:00`);
  const due = new Date(`${dueDate}T00:00:00`);
  const diffDays = Math.floor((today - due) / 86400000);
  if (diffDays < 0) return "Vadesi gelmemiş";
  if (diffDays <= 30) return "0-30";
  if (diffDays <= 60) return "31-60";
  if (diffDays <= 90) return "61-90";
  return "90+";
}

function buildReportAnalytics(filters, entries, rows) {
  const moduleTotals = new Map();
  const monthlyTotals = new Map();
  const partnerTotals = new Map();
  const projectTotals = new Map();
  const aging = {
    receivable: new Map(),
    payable: new Map(),
  };
  const agingLabels = ["Vadesi gelmemiş", "0-30", "31-60", "61-90", "90+"];

  for (const label of agingLabels) {
    aging.receivable.set(label, { label, count: 0, amount: 0 });
    aging.payable.set(label, { label, count: 0, amount: 0 });
  }

  for (const row of rows) {
    const moduleBucket = moduleTotals.get(row.module) || {
      module: row.module,
      label: moduleLabel(row.module),
      count: 0,
      debit: 0,
      credit: 0,
      net: 0,
    };
    moduleBucket.count += 1;
    moduleBucket.debit += row.debit;
    moduleBucket.credit += row.credit;
    moduleBucket.net += row.debit - row.credit;
    moduleTotals.set(row.module, moduleBucket);

    const partnerKey = row.partnerId || row.partnerName || "-";
    const partnerBucket = partnerTotals.get(partnerKey) || {
      partnerId: row.partnerId || "",
      partnerName: row.partnerName || "-",
      count: 0,
      debit: 0,
      credit: 0,
      net: 0,
    };
    partnerBucket.count += 1;
    partnerBucket.debit += row.debit;
    partnerBucket.credit += row.credit;
    partnerBucket.net += row.debit - row.credit;
    partnerTotals.set(partnerKey, partnerBucket);
  }

  for (const entry of entries) {
    const monthKey = entry.date.slice(0, 7);
    const monthBucket = monthlyTotals.get(monthKey) || {
      month: monthKey,
      count: 0,
      debit: 0,
      credit: 0,
      net: 0,
    };
    const totals = postingLinesTotal(entry.lines);
    monthBucket.count += 1;
    monthBucket.debit += totals.debit;
    monthBucket.credit += totals.credit;
    monthBucket.net += totals.debit - totals.credit;
    monthlyTotals.set(monthKey, monthBucket);

    if (!entry.projectId) continue;
    const project = projectById(entry.projectId);
    const projectBucket = projectTotals.get(entry.projectId) || {
      projectId: entry.projectId,
      code: project?.code || "",
      name: project?.name || "-",
      budgetRevenue: project?.budgetRevenue || 0,
      budgetCost: project?.budgetCost || 0,
      revenue: 0,
      cost: 0,
      count: 0,
    };
    projectBucket.count += 1;
    for (const line of entry.lines) {
      const account = accountById(line.accountId);
      if (!account) continue;
      if (account.type === "income") projectBucket.revenue += line.credit || 0;
      if (account.type === "expense") projectBucket.cost += line.debit || 0;
    }
    projectTotals.set(entry.projectId, projectBucket);
  }

  for (const plan of state.paymentPlans) {
    if (filters.partnerId && plan.partnerId !== filters.partnerId) continue;
    if (filters.projectId && plan.projectId !== filters.projectId) continue;
    const module = planModule(plan.sourceType);
    if (filters.module && module && module !== filters.module) continue;
    if (filters.module && !module && filters.module !== "finance") continue;

    const openAmount = planOpenAmount(plan);
    if (openAmount <= 0) continue;

    const bucketSet = plan.direction === "receivable" ? aging.receivable : aging.payable;
    const bucketLabel = ageBucketLabel(plan.dueDate || plan.date);
    const bucket = bucketSet.get(bucketLabel) || {
      label: bucketLabel,
      count: 0,
      amount: 0,
    };
    bucket.count += 1;
    bucket.amount += openAmount;
    bucketSet.set(bucketLabel, bucket);
  }

  return {
    monthly: [...monthlyTotals.values()].sort((a, b) => a.month.localeCompare(b.month)),
    modules: [...moduleTotals.values()].sort((a, b) => b.net - a.net),
    partners: [...partnerTotals.values()].sort((a, b) => Math.abs(b.net) - Math.abs(a.net)).slice(0, 5),
    projects: [...projectTotals.values()].sort((a, b) => (b.revenue - b.cost) - (a.revenue - a.cost)).slice(0, 5),
    aging: {
      receivable: [...aging.receivable.values()],
      payable: [...aging.payable.values()],
    },
    agingLabels,
  };
}

function monthLabelFromISO(monthISO) {
  const [year, month] = String(monthISO || "").split("-");
  if (!year || !month) return monthISO || "-";
  const date = new Date(Number(year), Number(month) - 1, 1);
  return new Intl.DateTimeFormat("tr-TR", { month: "short", year: "numeric" }).format(date);
}

function renderBarSeries(items, { labelKey, valueKey, formatValue = money, positiveOnly = false }) {
  const values = items.map((item) => Math.abs(Number(item[valueKey] || 0)));
  const max = Math.max(1, ...values);
  return `
    <div class="report-bars">
      ${items.map((item) => {
        const value = Number(item[valueKey] || 0);
        const width = Math.max(8, (Math.abs(value) / max) * 100);
        const isPositive = value >= 0;
        const toneClass = positiveOnly ? "positive" : isPositive ? "positive" : "negative";
        return `
          <div class="bar-row">
            <div class="bar-label">${esc(item[labelKey])}</div>
            <div class="bar-track"><div class="bar-fill ${toneClass}" style="width:${width}%;"></div></div>
            <div class="${isPositive ? "success" : "danger"}">${esc(formatValue(value))}</div>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function renderTrendSvg(series) {
  const width = 640;
  const height = 180;
  const padding = 20;
  const values = series.map((item) => Number(item.value || 0));
  const max = Math.max(1, ...values.map((value) => Math.abs(value)));
  const step = series.length > 1 ? (width - padding * 2) / (series.length - 1) : 0;

  const points = series.map((item, index) => {
    const x = padding + index * step;
    const normalized = (Number(item.value || 0) + max) / (max * 2);
    const y = height - padding - normalized * (height - padding * 2);
    return `${x},${y}`;
  }).join(" ");

  const baselineY = height / 2;
  return `
    <svg class="trend-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Aylık net trend">
      <defs>
        <linearGradient id="trendGradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="var(--accent)" />
          <stop offset="100%" stop-color="var(--accent-3)" />
        </linearGradient>
      </defs>
      <line x1="${padding}" y1="${baselineY}" x2="${width - padding}" y2="${baselineY}" class="trend-baseline" />
      ${series.map((item, index) => {
        const x = padding + index * step;
        const normalized = (Number(item.value || 0) + max) / (max * 2);
        const y = height - padding - normalized * (height - padding * 2);
        return `<circle cx="${x}" cy="${y}" r="4.5" class="trend-dot" />`;
      }).join("")}
      <polyline points="${points}" class="trend-line" />
    </svg>
  `;
}

function money(amount) {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: state.company.currency || "TRY",
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

function datePretty(dateISO) {
  if (!dateISO) return "-";
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${dateISO}T00:00:00`));
}

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function num(value) {
  const parsed = Number(String(value).replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
}

function accountById(accountId) {
  return accountCatalog.find((account) => account.id === accountId) || null;
}

function partnerById(partnerId) {
  return state.partners.find((partner) => partner.id === partnerId) || null;
}

function projectById(projectId) {
  return state.projects.find((project) => project.id === projectId) || null;
}

function journalBalance(accountId) {
  return state.journalEntries.reduce(
    (sum, entry) =>
      sum +
      entry.lines.reduce((lineSum, line) => {
        if (line.accountId !== accountId) return lineSum;
        return lineSum + (line.debit || 0) - (line.credit || 0);
      }, 0),
    0,
  );
}

function accountTotals(accountId) {
  return state.journalEntries.reduce(
    (totals, entry) => {
      for (const line of entry.lines) {
        if (line.accountId !== accountId) continue;
        totals.debit += line.debit || 0;
        totals.credit += line.credit || 0;
      }
      return totals;
    },
    { debit: 0, credit: 0 },
  );
}

function postingLinesTotal(lines) {
  return lines.reduce(
    (totals, line) => {
      totals.debit += line.debit || 0;
      totals.credit += line.credit || 0;
      return totals;
    },
    { debit: 0, credit: 0 },
  );
}

function createJournalEntry({ date, source, module, description, lines, partnerId = null, projectId = null, reference = "" }) {
  const totals = postingLinesTotal(lines);
  const delta = Math.abs(totals.debit - totals.credit);
  if (delta > 0.01) {
    throw new Error("Fiş dengeli değil. Borç ve alacak toplamı eşit olmalı.");
  }

  const entry = {
    id: uid("je"),
    date,
    source,
    module,
    description,
    partnerId,
    projectId,
    reference,
    lines: lines.map((line) => ({
      accountId: line.accountId,
      debit: Number(line.debit || 0),
      credit: Number(line.credit || 0),
      note: line.note || "",
    })),
  };

  state.journalEntries.unshift(entry);
  return entry;
}

function allocatePlans({ partnerId, direction, amount, date, reference, note }) {
  let remaining = Number(amount || 0);
  const candidates = state.paymentPlans
    .filter((plan) => plan.partnerId === partnerId && plan.direction === direction && plan.status !== "closed")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  for (const plan of candidates) {
    if (remaining <= 0) break;
    const openAmount = Math.max(0, plan.amount - plan.paidAmount);
    const applied = Math.min(openAmount, remaining);
    if (applied <= 0) continue;

    plan.paidAmount += applied;
    plan.allocations.push({ date, amount: applied, reference, note });
    if (plan.paidAmount >= plan.amount - 0.01) {
      plan.status = "closed";
      plan.closedAt = date;
    } else {
      plan.status = "partial";
    }
    remaining -= applied;
  }

  return remaining;
}

function postSalesInvoice(payload) {
  const customer = partnerById(payload.customerId);
  const project = payload.projectId ? projectById(payload.projectId) : null;
  if (!customer) throw new Error("Müşteri seçimi gerekli.");

  const net = num(payload.netAmount);
  const vatRate = num(payload.vatRate);
  const vat = round2(net * (vatRate / 100));
  const total = round2(net + vat);
  const invoice = {
    id: uid("inv"),
    date: payload.date,
    number: payload.number || nextSeriesNumber("sales"),
    customerId: customer.id,
    projectId: project?.id || "",
    description: payload.description,
    net,
    vatRate,
    vat,
    total,
    dueDate: payload.dueDate,
    status: "open",
  };

  state.invoices.unshift(invoice);
  state.paymentPlans.unshift({
    id: uid("plan"),
    title: `${invoice.number} tahsilat planı`,
    direction: "receivable",
    partnerId: customer.id,
    partnerName: customer.name,
    projectId: project?.id || "",
    sourceType: "sales_invoice",
    sourceId: invoice.id,
    date: payload.date,
    dueDate: payload.dueDate,
    amount: total,
    paidAmount: 0,
    allocations: [],
    status: "open",
    notes: payload.description,
  });

  createJournalEntry({
    date: payload.date,
    source: "sales_invoice",
    module: "sales",
    description: payload.description || `Satış faturası ${invoice.number}`,
    partnerId: customer.id,
    projectId: project?.id || "",
    reference: invoice.number,
    lines: [
      { accountId: "1200", debit: total, note: customer.name },
      { accountId: "6000", credit: net, note: "Net satış" },
      { accountId: "3910", credit: vat, note: "KDV" },
    ],
  });

  return invoice;
}

function postPurchaseBill(payload) {
  const supplier = partnerById(payload.supplierId);
  const project = payload.projectId ? projectById(payload.projectId) : null;
  if (!supplier) throw new Error("Tedarikçi seçimi gerekli.");

  const net = num(payload.netAmount);
  const vatRate = num(payload.vatRate);
  const vat = round2(net * (vatRate / 100));
  const total = round2(net + vat);
  const expenseAccount = payload.expenseAccount;

  const bill = {
    id: uid("bill"),
    date: payload.date,
    number: payload.number || nextSeriesNumber("purchasing"),
    supplierId: supplier.id,
    projectId: project?.id || "",
    description: payload.description,
    expenseAccount,
    net,
    vatRate,
    vat,
    total,
    dueDate: payload.dueDate,
    status: "open",
  };

  state.purchaseBills.unshift(bill);
  state.paymentPlans.unshift({
    id: uid("plan"),
    title: `${bill.number} ödeme planı`,
    direction: "payable",
    partnerId: supplier.id,
    partnerName: supplier.name,
    projectId: project?.id || "",
    sourceType: "purchase_bill",
    sourceId: bill.id,
    date: payload.date,
    dueDate: payload.dueDate,
    amount: total,
    paidAmount: 0,
    allocations: [],
    status: "open",
    notes: payload.description,
  });

  const expenseLine = {
    accountId: expenseAccount,
    debit: net,
    note: payload.description || supplier.name,
  };
  const vatLine = { accountId: "1910", debit: vat, note: "İndirilecek KDV" };

  createJournalEntry({
    date: payload.date,
    source: "purchase_bill",
    module: "purchasing",
    description: payload.description || `Satınalma faturası ${bill.number}`,
    partnerId: supplier.id,
    projectId: project?.id || "",
    reference: bill.number,
    lines: [
      expenseLine,
      vatLine,
      { accountId: "3200", credit: total, note: supplier.name },
    ],
  });

  return bill;
}

function postPayment(payload) {
  const partner = partnerById(payload.partnerId);
  if (!partner) throw new Error("Cari seçimi gerekli.");

  const amount = num(payload.amount);
  const cashAccount = payload.cashAccount;
  const direction = payload.direction;
  const note = payload.note || "";
  const linkedBank = payload.cashAccount === "1020" ? state.bankAccounts[0] : null;

  const journalLines =
    direction === "collection"
      ? [
          { accountId: cashAccount, debit: amount, note: payload.method },
          { accountId: "1200", credit: amount, note: partner.name },
        ]
      : [
          { accountId: "3200", debit: amount, note: partner.name },
          { accountId: cashAccount, credit: amount, note: payload.method },
        ];

  createJournalEntry({
    date: payload.date,
    source: "payment",
    module: "finance",
    description: note || (direction === "collection" ? "Tahsilat" : "Ödeme"),
    partnerId: partner.id,
    reference: payload.reference || "",
    lines: journalLines,
  });

  if (linkedBank) {
    linkedBank.balance = round2(linkedBank.balance + (direction === "collection" ? amount : -amount));
  }

  const remainder = allocatePlans({
    partnerId: partner.id,
    direction: direction === "collection" ? "receivable" : "payable",
    amount,
    date: payload.date,
    reference: payload.reference || "",
    note,
  });

  state.cashTransactions.unshift({
    id: uid("cash"),
    date: payload.date,
    direction,
    partnerId: partner.id,
    partnerName: partner.name,
    cashAccount,
    amount,
    reference: payload.reference || "",
    note,
    unmatchedAmount: remainder,
  });
}

function postManualJournal(payload) {
  createJournalEntry({
    date: payload.date,
    source: "manual",
    module: "ledger",
    description: payload.description,
    reference: payload.reference || "",
    lines: [
      { accountId: payload.debitAccount, debit: num(payload.amount), note: payload.noteDebit || "" },
      { accountId: payload.creditAccount, credit: num(payload.amount), note: payload.noteCredit || "" },
    ],
  });
}

function addProject(payload) {
  state.projects.unshift({
    id: uid("prj"),
    code: payload.code,
    name: payload.name,
    status: payload.status,
    budgetRevenue: num(payload.budgetRevenue),
    budgetCost: num(payload.budgetCost),
    startDate: payload.startDate,
    endDate: payload.endDate,
  });
}

function addDocument(payload) {
  state.documents.unshift({
    id: uid("doc"),
    createdAt: payload.createdAt || todayISO(),
    title: payload.title,
    type: payload.type,
    relatedType: payload.relatedType,
    relatedId: payload.relatedId || "",
    owner: payload.owner,
    dueDate: payload.dueDate,
    status: payload.status,
    notes: payload.notes || "",
  });
}

function addPaymentPlan(payload) {
  const partner = partnerById(payload.partnerId);
  if (!partner) throw new Error("Cari seçimi gerekli.");

  state.paymentPlans.unshift({
    id: uid("plan"),
    title: payload.title,
    direction: payload.direction,
    partnerId: partner.id,
    partnerName: partner.name,
    projectId: payload.projectId || "",
    sourceType: "manual",
    sourceId: "",
    date: payload.date,
    dueDate: payload.dueDate,
    amount: num(payload.amount),
    paidAmount: 0,
    allocations: [],
    status: "open",
    notes: payload.notes || "",
  });
}

function addStockItem(payload) {
  state.stockItems.unshift({
    id: uid("stk"),
    code: payload.code,
    name: payload.name,
    unit: payload.unit,
    category: payload.category,
    minLevel: num(payload.minLevel),
    quantity: num(payload.quantity || 0),
    cost: num(payload.cost || 0),
    projectId: payload.projectId || "",
  });
}

function postStockMovement(payload) {
  const item = state.stockItems.find((entry) => entry.id === payload.itemId);
  if (!item) throw new Error("Stok kartı seçimi gerekli.");

  const quantity = num(payload.quantity);
  const unitCost = num(payload.unitCost || item.cost || 0);
  const totalCost = round2(quantity * unitCost);
  const movement = {
    id: uid("mov"),
    date: payload.date,
    itemId: item.id,
    itemName: item.name,
    projectId: payload.projectId || item.projectId || "",
    type: payload.type,
    quantity,
    unitCost,
    totalCost,
    note: payload.note || "",
  };

  if (payload.type === "in") {
    item.quantity += quantity;
    item.cost = unitCost || item.cost;
    createJournalEntry({
      date: payload.date,
      source: "stock_in",
      module: "warehouse",
      description: payload.note || `Stok girişi - ${item.name}`,
      projectId: movement.projectId,
      lines: [
        { accountId: "1530", debit: totalCost, note: item.name },
        { accountId: "3200", credit: totalCost, note: payload.vendor || "Stok alımı" },
      ],
    });
  } else if (payload.type === "out") {
    item.quantity = Math.max(0, item.quantity - quantity);
    createJournalEntry({
      date: payload.date,
      source: "stock_out",
      module: "warehouse",
      description: payload.note || `Stok çıkışı - ${item.name}`,
      projectId: movement.projectId,
      lines: [
        { accountId: "6210", debit: totalCost, note: item.name },
        { accountId: "1530", credit: totalCost, note: "Depo çıkışı" },
      ],
    });
  } else {
    item.quantity = item.quantity + (payload.type === "adjust_up" ? quantity : -quantity);
    createJournalEntry({
      date: payload.date,
      source: "stock_adjustment",
      module: "warehouse",
      description: payload.note || `Stok düzeltme - ${item.name}`,
      projectId: movement.projectId,
      lines: [
        {
          accountId: payload.type === "adjust_up" ? "1530" : "7400",
          debit: totalCost,
          note: item.name,
        },
        {
          accountId: payload.type === "adjust_up" ? "7400" : "1530",
          credit: totalCost,
          note: "Stok düzeltme",
        },
      ],
    });
  }

  state.stockMovements.unshift(movement);
}

function addBankAccount(payload) {
  state.bankAccounts.unshift({
    id: uid("bank"),
    code: payload.code,
    name: payload.name,
    iban: payload.iban || "",
    balance: num(payload.balance || 0),
  });
}

function postBankTransaction(payload) {
  const bankAccount = state.bankAccounts.find((account) => account.id === payload.bankAccountId);
  if (!bankAccount) throw new Error("Banka hesabı seçimi gerekli.");

  const amount = num(payload.amount);
  const direction = payload.direction;
  bankAccount.balance = round2(bankAccount.balance + (direction === "in" ? amount : -amount));

  state.bankTransactions.unshift({
    id: uid("btx"),
    date: payload.date,
    bankAccountId: bankAccount.id,
    bankAccountName: bankAccount.name,
    direction,
    amount,
    reference: payload.reference || "",
    note: payload.note || "",
    projectId: payload.projectId || "",
  });

  createJournalEntry({
    date: payload.date,
    source: "bank_transaction",
    module: "finance",
    description: payload.note || `Banka hareketi - ${bankAccount.name}`,
    projectId: payload.projectId || "",
    reference: payload.reference || "",
    lines:
      direction === "in"
        ? [
            { accountId: "1020", debit: amount, note: bankAccount.name },
            { accountId: "1200", credit: amount, note: "Tahsilat" },
          ]
        : [
            { accountId: "3200", debit: amount, note: "Ödeme" },
            { accountId: "1020", credit: amount, note: bankAccount.name },
          ],
  });
}

function addCheckRecord(payload) {
  state.checks.unshift({
    id: uid("chk"),
    type: payload.type,
    partyType: payload.partyType,
    partnerId: payload.partnerId || "",
    partnerName: payload.partnerName || partnerById(payload.partnerId)?.name || "",
    serial: payload.serial,
    bankName: payload.bankName || "",
    amount: num(payload.amount),
    issueDate: payload.issueDate,
    dueDate: payload.dueDate,
    status: payload.status,
    note: payload.note || "",
  });
}

function addDeliveryNote(payload) {
  const project = payload.projectId ? projectById(payload.projectId) : null;
  const customer = payload.customerId ? partnerById(payload.customerId) : null;
  const item = payload.itemId ? state.stockItems.find((entry) => entry.id === payload.itemId) : null;
  const quantity = num(payload.quantity);
  const unitCost = item ? item.cost : 0;
  const totalCost = round2(quantity * unitCost);

  state.deliveryNotes.unshift({
    id: uid("irs"),
    number: payload.number || nextSeriesNumber("delivery"),
    date: payload.date,
    projectId: project?.id || "",
    projectName: project?.name || "",
    customerId: customer?.id || "",
    customerName: customer?.name || "",
    itemName: payload.itemName,
    quantity: num(payload.quantity),
    unit: payload.unit,
    note: payload.note || "",
  });

  if (item) {
    item.quantity = Math.max(0, item.quantity - quantity);
    state.stockMovements.unshift({
      id: uid("mov"),
      date: payload.date,
      itemId: item.id,
      itemName: item.name,
      projectId: project?.id || "",
      type: "out",
      quantity,
      unitCost,
      totalCost,
      note: `İrsaliye: ${payload.number || ""}`,
    });

    createJournalEntry({
      date: payload.date,
      source: "delivery_note",
      module: "warehouse",
      description: payload.note || `İrsaliye - ${item.name}`,
      projectId: project?.id || "",
      reference: payload.number || "",
      lines: [
        { accountId: "6210", debit: totalCost, note: item.name },
        { accountId: "1530", credit: totalCost, note: "Sevkiyat çıkışı" },
      ],
    });
  }
}

function addProgressBill(payload) {
  const project = projectById(payload.projectId);
  const customer = payload.customerId ? partnerById(payload.customerId) : null;
  if (!project) throw new Error("Proje seçimi gerekli.");
  if (!customer) throw new Error("Cari seçimi gerekli.");

  const amount = num(payload.amount);
  const vatRate = num(payload.vatRate);
  const vat = round2(amount * (vatRate / 100));
  const total = round2(amount + vat);
  const bill = {
    id: uid("hak"),
    number: payload.number || nextSeriesNumber("progress"),
    date: payload.date,
    projectId: project.id,
    projectName: project.name,
    customerId: customer.id,
    customerName: customer.name,
    percentage: num(payload.percentage),
    amount,
    vatRate,
    vat,
    total,
    status: payload.status || "taslak",
    note: payload.note || "",
  };

  state.progressBills.unshift(bill);

  createJournalEntry({
    date: payload.date,
    source: "progress_bill",
    module: "sales",
    description: payload.note || `Hakediş - ${project.name}`,
    partnerId: customer.id,
    projectId: project.id,
    reference: bill.number,
    lines: [
      { accountId: "1200", debit: total, note: customer.name },
      { accountId: "6000", credit: amount, note: "Hakediş geliri" },
      { accountId: "3910", credit: vat, note: "KDV" },
    ],
  });

  state.paymentPlans.unshift({
    id: uid("plan"),
    title: `${bill.number} tahsilat planı`,
    direction: "receivable",
    partnerId: customer.id,
    partnerName: customer.name,
    projectId: project.id,
    sourceType: "progress_bill",
    sourceId: bill.id,
    date: payload.date,
    dueDate: payload.dueDate || payload.date,
    amount: total,
    paidAmount: 0,
    allocations: [],
    status: "open",
    notes: payload.note || "",
  });
}

function seedIfEmpty() {
  if (state.journalEntries.length > 0) return;

  createJournalEntry({
    date: todayISO(),
    source: "opening_balance",
    module: "ledger",
    description: "Açılış sermayesi",
    lines: [
      { accountId: "1000", debit: 150000, note: "Kasa açılışı" },
      { accountId: "1020", debit: 500000, note: "Banka açılışı" },
      { accountId: "5000", credit: 650000, note: "Ödenmiş sermaye" },
    ],
  });

  if (state.bankAccounts[0]) {
    state.bankAccounts[0].balance = round2(state.bankAccounts[0].balance + 500000);
  }

  postSalesInvoice({
    date: todayISO(),
    customerId: "cust-ankara",
    projectId: "prj-001",
    netAmount: 180000,
    vatRate: 20,
    dueDate: addDays(todayISO(), 30),
    description: "Hakediş faturası - kaba inşaat",
  });

  postPurchaseBill({
    date: todayISO(),
    supplierId: "sup-cim",
    projectId: "prj-001",
    netAmount: 95000,
    vatRate: 20,
    dueDate: addDays(todayISO(), 20),
    expenseAccount: "6210",
    description: "Çimento ve agrega alımı",
  });

  postPayment({
    date: todayISO(),
    partnerId: "cust-ankara",
    direction: "collection",
    cashAccount: "1020",
    amount: 80000,
    reference: "HAVALE-001",
    note: "Kısmi tahsilat",
    method: "Banka",
  });

  postPayment({
    date: todayISO(),
    partnerId: "sup-cim",
    direction: "payment",
    cashAccount: "1020",
    amount: 25000,
    reference: "EFT-002",
    note: "Kısmi tedarikçi ödemesi",
    method: "Banka",
  });

  addProject({
    code: "REN-2026-04",
    name: "Rezidans Cephe Yenileme",
    status: "plan",
    budgetRevenue: 2450000,
    budgetCost: 1820000,
    startDate: todayISO(),
    endDate: addDays(todayISO(), 120),
  });

  addDocument({
    title: "İş bitirme evrakı",
    type: "sözleşme",
    relatedType: "project",
    relatedId: "prj-001",
    owner: "Proje Yönetimi",
    dueDate: addDays(todayISO(), 14),
    status: "bekliyor",
    notes: "İmzaya gönderilecek.",
  });

  addPaymentPlan({
    title: "Yüklenici ön ödeme planı",
    direction: "payable",
    partnerId: "sup-demir",
    projectId: "prj-002",
    date: todayISO(),
    dueDate: addDays(todayISO(), 15),
    amount: 62000,
    notes: "Demir sevkiyatı için ilk taksit",
  });

  void saveState();
}

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function wireActions() {
  if (appActionsWired) return;
  appActionsWired = true;

  document.getElementById("seedBtn").addEventListener("click", async () => {
    state = clone(baseState);
    localStorage.removeItem(STORAGE_KEY);
    seedIfEmpty();
    await persistState();
    render();
  });

  document.getElementById("exportBtn").addEventListener("click", exportState);
  document.getElementById("pdfBtn").addEventListener("click", exportPdf);
  document.getElementById("printBtn").addEventListener("click", () => window.print());
  document.getElementById("logoutBtn").addEventListener("click", async () => {
    await logout();
    currentUser = null;
    users = [];
    showAuthScreen();
  });

  document.getElementById("nav").addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-tab]");
    if (!button) return;
    state.activeTab = button.dataset.tab;
    await persistState();
    render();
  });

  document.addEventListener("submit", async (event) => {
    const form = event.target.closest("form[data-form]");
    if (!form) return;
    event.preventDefault();
    const action = form.dataset.form;
    const data = Object.fromEntries(new FormData(form).entries());

    try {
      if (action === "login") {
        await login(data.username, data.password);
        currentUser = await fetchMe();
        hideAuthScreen();
        await bootstrap();
        return;
      }
      if (action === "sales") postSalesInvoice(data);
      if (action === "purchase") postPurchaseBill(data);
      if (action === "payment") postPayment(data);
      if (action === "journal") postManualJournal(data);
      if (action === "project") addProject(data);
      if (action === "document") addDocument(data);
      if (action === "plan") addPaymentPlan(data);
      if (action === "stock-item") addStockItem(data);
      if (action === "stock-movement") postStockMovement(data);
      if (action === "bank-account") addBankAccount(data);
      if (action === "bank-transaction") postBankTransaction(data);
      if (action === "check") addCheckRecord(data);
      if (action === "delivery-note") addDeliveryNote(data);
      if (action === "progress-bill") addProgressBill(data);
      if (action === "user-create") {
        await createUser(data);
        users = await fetchUsers();
      }
      if (action === "user-update") {
        await updateUser(data);
        users = await fetchUsers();
      }
      if (action === "user-password") {
        await setUserPassword(data);
        users = await fetchUsers();
      }
      if (action === "self-password") {
        await changeMyPassword(data);
      }
      if (action === "report-filter") {
        setReportFilters({
          from: data.from || addDays(todayISO(), -30),
          to: data.to || todayISO(),
          module: data.module || "",
          partnerId: data.partnerId || "",
          projectId: data.projectId || "",
        });
      }
      if (action === "series-config") {
        setSeriesConfig("sales", { prefix: data.salesPrefix, next: data.salesNext });
        setSeriesConfig("purchasing", { prefix: data.purchasingPrefix, next: data.purchasingNext });
        setSeriesConfig("delivery", { prefix: data.deliveryPrefix, next: data.deliveryNext });
        setSeriesConfig("progress", { prefix: data.progressPrefix, next: data.progressNext });
      }
      await persistState();
      render();
      form.reset();
      flash(action === "report-filter" ? "Rapor filtreleri uygulandı." : action === "series-config" ? "Belge serileri güncellendi." : "Kayıt başarıyla eklendi.");
    } catch (error) {
      flash(error.message || "Bir hata oluştu.", true);
    }
  });

  document.addEventListener("click", async (event) => {
    const clearFiltersButton = event.target.closest("#clearReportFilters");
    if (clearFiltersButton) {
      clearReportFilters();
      render();
      flash("Rapor filtreleri temizlendi.");
      return;
    }

    const button = event.target.closest("[data-delete-user]");
    if (!button) return;
    const userId = Number(button.dataset.deleteUser);
    if (!Number.isFinite(userId)) return;
    if (!confirm("Bu kullanıcıyı silmek istiyor musunuz?")) return;
    try {
      await deleteUser(userId);
      users = await fetchUsers();
      render();
      flash("Kullanıcı silindi.");
    } catch (error) {
      flash(error.message || "Kullanıcı silinemedi.", true);
    }
  });
}

function showAuthScreen() {
  const shell = document.querySelector(".app-shell");
  const auth = document.getElementById("auth-screen");
  if (shell) shell.classList.add("hidden");
  if (auth) {
    auth.classList.remove("hidden");
    auth.innerHTML = `
      <div class="auth-card">
        <div class="brand" style="margin-bottom:18px;">
          <div class="brand-mark">A</div>
          <div>
            <div class="brand-name">Atlas Insaat ERP</div>
            <div class="brand-subtitle">Genel muhasebe merkezli giriş</div>
          </div>
        </div>
        <h2>Oturum aç</h2>
        <p>Sisteme erişmek için kullanıcı adı ve parolanızı girin. İlk kurulumda varsayılan kullanıcı hazırdır.</p>
        <form class="stack" data-form="login">
          <div class="field">
            <label>Kullanıcı adı</label>
            <input name="username" type="text" value="admin" autocomplete="username" required />
          </div>
          <div class="field">
            <label>Parola</label>
            <input name="password" type="password" value="Admin123!" autocomplete="current-password" required />
          </div>
          <button class="primary-btn" type="submit">Giriş Yap</button>
        </form>
      </div>
    `;
  }
}

function hideAuthScreen() {
  const shell = document.querySelector(".app-shell");
  const auth = document.getElementById("auth-screen");
  if (shell) shell.classList.remove("hidden");
  if (auth) auth.classList.add("hidden");
}

function flash(message, isError = false) {
  const existing = document.querySelector(".flash");
  if (existing) existing.remove();

  const node = document.createElement("div");
  node.className = `flash ${isError ? "error" : "success"}`;
  node.textContent = message;
  Object.assign(node.style, {
    position: "fixed",
    right: "20px",
    bottom: "20px",
    zIndex: 50,
    padding: "14px 18px",
    borderRadius: "14px",
    border: "1px solid rgba(255,255,255,0.12)",
    background: isError ? "rgba(127,29,29,0.9)" : "rgba(3,71,61,0.9)",
    color: "#fff",
    boxShadow: "0 18px 40px rgba(0,0,0,0.3)",
  });
  document.body.appendChild(node);
  setTimeout(() => node.remove(), 2600);
}

function exportState() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${state.company.name.replaceAll(" ", "_").toLowerCase()}-backup.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function csvEscape(value) {
  const text = String(value ?? "");
  if (/[",\n\r;]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function buildExcelExport() {
  const stamp = todayISO().replaceAll("-", "");
  switch (state.activeTab) {
    case "reports": {
      const filters = getReportFilters();
      const rows = getFilteredReportRows(filters);
      return {
        filename: `${state.company.name.replaceAll(" ", "_").toLowerCase()}-rapor-${stamp}.csv`,
        headers: ["Tarih", "Modül", "Açıklama", "Cari", "Proje", "Borç", "Alacak"],
        rows: rows.map((row) => [
          datePretty(row.date),
          moduleLabel(row.module),
          row.description,
          row.partnerName || "-",
          row.projectName || "-",
          row.debit,
          row.credit,
        ]),
      };
    }
    case "ledger":
      return {
        filename: `${state.company.name.replaceAll(" ", "_").toLowerCase()}-muhasebe-${stamp}.csv`,
        headers: ["Tarih", "Açıklama", "Referans", "Modül", "Cari", "Proje", "Borç", "Alacak"],
        rows: state.journalEntries.map((entry) => {
          const totals = postingLinesTotal(entry.lines);
          return [
            datePretty(entry.date),
            entry.description,
            entry.reference || "-",
            moduleLabel(entry.module),
            entry.partnerId ? partnerById(entry.partnerId)?.name || "-" : "-",
            entry.projectId ? projectById(entry.projectId)?.name || "-" : "-",
            totals.debit,
            totals.credit,
          ];
        }),
      };
    case "sales":
      return {
        filename: `${state.company.name.replaceAll(" ", "_").toLowerCase()}-satis-${stamp}.csv`,
        headers: ["Tarih", "Numara", "Müşteri", "Proje", "Açıklama", "Net", "KDV", "Toplam", "Vade", "Durum"],
        rows: state.invoices.map((invoice) => [
          datePretty(invoice.date),
          invoice.number,
          partnerById(invoice.customerId)?.name || "-",
          projectById(invoice.projectId)?.name || "-",
          invoice.description || "-",
          invoice.net,
          invoice.vat,
          invoice.total,
          datePretty(invoice.dueDate),
          invoice.status,
        ]),
      };
    case "purchasing":
      return {
        filename: `${state.company.name.replaceAll(" ", "_").toLowerCase()}-satinalma-${stamp}.csv`,
        headers: ["Tarih", "Numara", "Tedarikçi", "Proje", "Açıklama", "Gider Hesabı", "Net", "KDV", "Toplam", "Vade", "Durum"],
        rows: state.purchaseBills.map((bill) => [
          datePretty(bill.date),
          bill.number,
          partnerById(bill.supplierId)?.name || "-",
          projectById(bill.projectId)?.name || "-",
          bill.description || "-",
          bill.expenseAccount || "-",
          bill.net,
          bill.vat,
          bill.total,
          datePretty(bill.dueDate),
          bill.status,
        ]),
      };
    case "partners":
      return {
        filename: `${state.company.name.replaceAll(" ", "_").toLowerCase()}-cari-${stamp}.csv`,
        headers: ["Ad", "Tür"],
        rows: state.partners.map((partner) => [partner.name, partner.type]),
      };
    case "projects":
      return {
        filename: `${state.company.name.replaceAll(" ", "_").toLowerCase()}-projeler-${stamp}.csv`,
        headers: ["Kod", "Ad", "Durum", "Bütçe Gelir", "Bütçe Maliyet", "Başlangıç", "Bitiş"],
        rows: state.projects.map((project) => [
          project.code,
          project.name,
          project.status,
          project.budgetRevenue,
          project.budgetCost,
          datePretty(project.startDate),
          datePretty(project.endDate),
        ]),
      };
    case "documents":
      return {
        filename: `${state.company.name.replaceAll(" ", "_").toLowerCase()}-evrak-${stamp}.csv`,
        headers: ["Oluşturulma", "Başlık", "Tür", "İlgili", "Sahip", "Vade", "Durum", "Not"],
        rows: state.documents.map((doc) => [
          datePretty(doc.createdAt),
          doc.title,
          doc.type,
          doc.relatedType,
          doc.owner,
          datePretty(doc.dueDate),
          doc.status,
          doc.notes || "-",
        ]),
      };
    case "delivery":
      return {
        filename: `${state.company.name.replaceAll(" ", "_").toLowerCase()}-irsaliye-${stamp}.csv`,
        headers: ["Tarih", "Numara", "Proje", "Cari", "Malzeme", "Miktar", "Birim", "Not"],
        rows: state.deliveryNotes.map((note) => [
          datePretty(note.date),
          note.number,
          note.projectName || "-",
          note.customerName || "-",
          note.itemName || "-",
          note.quantity,
          note.unit,
          note.note || "-",
        ]),
      };
    case "progress":
      return {
        filename: `${state.company.name.replaceAll(" ", "_").toLowerCase()}-hakediş-${stamp}.csv`,
        headers: ["Tarih", "Numara", "Proje", "Cari", "Yüzde", "Tutar", "KDV", "Toplam", "Durum", "Not"],
        rows: state.progressBills.map((bill) => [
          datePretty(bill.date),
          bill.number,
          bill.projectName || "-",
          bill.customerName || "-",
          bill.percentage,
          bill.amount,
          bill.vat,
          bill.total,
          bill.status,
          bill.note || "-",
        ]),
      };
    case "plans":
      return {
        filename: `${state.company.name.replaceAll(" ", "_").toLowerCase()}-odeme-plani-${stamp}.csv`,
        headers: ["Başlık", "Yön", "Cari", "Proje", "Tarih", "Vade", "Tutar", "Ödenen", "Durum", "Not"],
        rows: state.paymentPlans.map((plan) => [
          plan.title,
          plan.direction,
          plan.partnerName,
          projectById(plan.projectId)?.name || "-",
          datePretty(plan.date),
          datePretty(plan.dueDate),
          plan.amount,
          plan.paidAmount,
          plan.status,
          plan.notes || "-",
        ]),
      };
    case "bank":
      return {
        filename: `${state.company.name.replaceAll(" ", "_").toLowerCase()}-banka-${stamp}.csv`,
        headers: ["Kod", "Ad", "IBAN", "Bakiye"],
        rows: state.bankAccounts.map((account) => [
          account.code,
          account.name,
          account.iban || "-",
          account.balance,
        ]),
      };
    case "checks":
      return {
        filename: `${state.company.name.replaceAll(" ", "_").toLowerCase()}-cek-senet-${stamp}.csv`,
        headers: ["Tür", "Taraf Türü", "Cari", "Seri", "Banka", "Tutar", "Keşide", "Vade", "Durum", "Not"],
        rows: state.checks.map((check) => [
          check.type,
          check.partyType,
          check.partnerName || "-",
          check.serial,
          check.bankName || "-",
          check.amount,
          datePretty(check.issueDate),
          datePretty(check.dueDate),
          check.status,
          check.note || "-",
        ]),
      };
    case "warehouse":
      return {
        filename: `${state.company.name.replaceAll(" ", "_").toLowerCase()}-stok-${stamp}.csv`,
        headers: ["Kod", "Ad", "Kategori", "Birim", "Miktar", "Maliyet", "Minimum", "Proje"],
        rows: state.stockItems.map((item) => [
          item.code,
          item.name,
          item.category,
          item.unit,
          item.quantity,
          item.cost,
          item.minLevel,
          projectById(item.projectId)?.name || "-",
        ]),
      };
    case "finance":
      return {
        filename: `${state.company.name.replaceAll(" ", "_").toLowerCase()}-finans-${stamp}.csv`,
        headers: ["Tarih", "Yön", "Cari", "Hesap", "Tutar", "Referans", "Not", "Kalan"],
        rows: state.cashTransactions.map((tx) => [
          datePretty(tx.date),
          tx.direction,
          tx.partnerName || "-",
          tx.cashAccount,
          tx.amount,
          tx.reference || "-",
          tx.note || "-",
          tx.unmatchedAmount || 0,
        ]),
      };
    default:
      return {
        filename: `${state.company.name.replaceAll(" ", "_").toLowerCase()}-veri-${stamp}.csv`,
        headers: ["Alan", "Değer"],
        rows: [["activeTab", state.activeTab]],
      };
  }
}

function exportExcel() {
  const exportData = buildExcelExport();
  const csv = [
    exportData.headers.map(csvEscape).join(";"),
    ...exportData.rows.map((row) => row.map(csvEscape).join(";")),
  ].join("\r\n");
  downloadTextFile(exportData.filename, csv, "text/csv;charset=utf-8;");
  flash("Excel uyumlu CSV indirildi.");
}

function exportPdf() {
  const printable = getPrintableSectionForExport();
  const title = printable?.title || "Atlas Insaat ERP";
  const body = printable?.html || renderWholePageHtmlForExport();
  const popup = window.open("", "_blank", "width=1200,height=900");
  if (!popup) {
    flash("PDF penceresi açılamadı. Tarayıcı açılır pencereleri engelliyor olabilir.", true);
    return;
  }

  popup.document.open();
  popup.document.write(`
    <!doctype html>
    <html lang="tr">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${esc(title)}</title>
        <link rel="stylesheet" href="/styles.css" />
        <style>
          body { background: #fff !important; color: #000 !important; }
          .app-shell, .sidebar, .topbar-actions, .nav, .sidebar-card, #logoutBtn, #seedBtn, #exportBtn, #excelBtn, #pdfBtn, #printBtn {
            display: none !important;
          }
          .pdf-page {
            max-width: 1100px;
            margin: 0 auto;
            padding: 28px;
            background: #fff;
          }
          .pdf-header {
            display: flex;
            justify-content: space-between;
            align-items: start;
            margin-bottom: 20px;
            padding-bottom: 14px;
            border-bottom: 2px solid #111;
          }
          .pdf-header h1 {
            margin: 0;
            font-size: 28px;
          }
          .pdf-header p {
            margin: 6px 0 0;
            color: #444;
          }
          .pdf-meta {
            text-align: right;
            color: #444;
            font-size: 13px;
          }
          .report-card, .module-card, .table-card, .panel, .metric-card {
            box-shadow: none !important;
            background: #fff !important;
            color: #000 !important;
            border-color: #cfcfcf !important;
          }
          .print-doc {
            display: block !important;
            margin-bottom: 20px;
          }
          .empty-state {
            color: #555;
            border-color: #ddd;
          }
          @media print {
            .pdf-page { padding: 0; }
          }
        </style>
      </head>
      <body>
        <div class="pdf-page">
          <div class="pdf-header">
            <div>
              <h1>${esc(title)}</h1>
              <p>Atlas Insaat ERP - muhasebe merkezli belge çıktısı</p>
            </div>
            <div class="pdf-meta">
              <div>${esc(datePretty(todayISO()))}</div>
              <div>${esc(currentUser?.user?.display_name || "")}</div>
            </div>
          </div>
          ${body}
        </div>
        <script>
          window.addEventListener('load', () => setTimeout(() => window.print(), 250));
        </script>
      </body>
    </html>
  `);
  popup.document.close();
}

function renderWholePageHtml() {
  const titleMap = {
    sales: "Satış Faturası PDF",
    delivery: "İrsaliye PDF",
    progress: "Hakediş PDF",
  };
  const label = titleMap[state.activeTab] || "ERP PDF";
  return `<div class="pdf-page"><div class="empty-state">${esc(label)} için yazdırılabilir belge bulunamadı.</div></div>`;
}

function getPrintableSection() {
  const map = {
    sales: "Satış Faturası PDF",
    delivery: "İrsaliye PDF",
    progress: "Hakediş PDF",
  };
  if (!map[state.activeTab]) return null;
  const section = document.querySelector(".print-doc");
  if (!section) return null;
  return { title: map[state.activeTab], html: section.outerHTML };
}

function render() {
  renderNav();
  renderMetrics();
  renderTopbarUser();
  const content = document.getElementById("content");
  content.innerHTML = renderTab(state.activeTab);
}

function renderNav() {
  const nav = document.getElementById("nav");
  const visibleItems = navItems.filter((item) => item.id !== "users" || currentUser?.user?.role === "admin");
  nav.innerHTML = visibleItems
    .map(
      (item) => `
        <button type="button" data-tab="${item.id}" class="${state.activeTab === item.id ? "active" : ""}">
          <span>
            <strong>${esc(item.label)}</strong><br />
            <small>${esc(item.hint)}</small>
          </span>
          <span>→</span>
        </button>
      `,
    )
    .join("");
}

function renderTopbarUser() {
  const topbar = document.querySelector(".topbar");
  if (!topbar) return;

  let userBadge = topbar.querySelector(".user-badge");
  if (!userBadge) {
    userBadge = document.createElement("div");
    userBadge.className = "user-badge";
    topbar.insertBefore(userBadge, topbar.querySelector(".topbar-actions"));
  }

  userBadge.innerHTML = currentUser?.user
    ? `<span class="pill">Aktif kullanıcı: ${esc(currentUser.user.display_name)} (${esc(currentUser.user.role)})</span>`
    : "";
}

function renderMetrics() {
  const metrics = [
    {
      label: "Nakit Pozisyonu",
      value: money(journalBalance("1000") + journalBalance("1020")),
      note: "Kasa ve banka toplamı",
    },
    {
      label: "Ticari Alacaklar",
      value: money(Math.max(0, journalBalance("1200"))),
      note: "Tahsil edilmemiş satışlar",
    },
    {
      label: "Ticari Borçlar",
      value: money(Math.max(0, -journalBalance("3200"))),
      note: "Ödenmemiş satınalma",
    },
    {
      label: "Aktif Proje",
      value: String(state.projects.filter((project) => project.status !== "kapali").length),
      note: "Devam eden işler",
    },
    {
      label: "Açık Evrak",
      value: String(state.documents.filter((document) => document.status !== "tamam").length),
      note: "Takipteki dosyalar",
    },
    {
      label: "Net Kar",
      value: money(computeNetProfit()),
      note: "Kâr-zarar özeti",
    },
  ];

  document.getElementById("metrics").innerHTML = metrics
    .map(
      (metric) => `
        <article class="metric-card">
          <div class="metric-label">${esc(metric.label)}</div>
          <div class="metric-value">${esc(metric.value)}</div>
          <div class="metric-note">${esc(metric.note)}</div>
        </article>
      `,
    )
    .join("");
}

function renderTab(tab) {
  switch (tab) {
    case "dashboard":
      return renderDashboard();
    case "ledger":
      return renderLedger();
    case "finance":
      return renderFinance();
    case "warehouse":
      return renderWarehouse();
    case "bank":
      return renderBank();
    case "checks":
      return renderChecks();
    case "sales":
      return renderSales();
    case "purchasing":
      return renderPurchasing();
    case "partners":
      return renderPartners();
    case "projects":
      return renderProjects();
    case "documents":
      return renderDocuments();
    case "delivery":
      return renderDelivery();
    case "progress":
      return renderProgress();
    case "pnl":
      return renderPnL();
    case "plans":
      return renderPlans();
    case "reports":
      return renderReportsV2();
    case "users":
      return renderUsers();
    default:
      return renderDashboard();
  }
}

function renderDashboard() {
  const overduePlans = state.paymentPlans.filter((plan) => plan.status !== "closed" && plan.dueDate < todayISO());
  const dueDocuments = state.documents.filter((doc) => doc.status !== "tamam" && doc.dueDate <= addDays(todayISO(), 14));
  const projectRows = state.projects.slice(0, 4).map(renderProjectRow).join("");

  return `
    <div class="page-grid">
      <div class="module-grid">
        <section class="panel">
          <div class="section-head">
            <div>
              <div class="section-label">Özet</div>
              <h2 class="section-title">Yönetim paneli</h2>
              <p class="section-subtitle">
                Tüm operasyonlar, genel muhasebeye anlık işlenen kayıtlarla birlikte izlenir.
              </p>
            </div>
            <span class="pill">Muhasebe omurgası aktif</span>
          </div>
          <div class="stack">
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Gösterge</th>
                    <th>Değer</th>
                    <th>Açıklama</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><td>Açık vade</td><td>${esc(String(overduePlans.length))}</td><td class="muted">Geciken ödeme planı satırları</td></tr>
                  <tr><td>Yakın evrak</td><td>${esc(String(dueDocuments.length))}</td><td class="muted">14 gün içinde takip edilmesi gereken dosyalar</td></tr>
                  <tr><td>Fiş adedi</td><td>${esc(String(state.journalEntries.length))}</td><td class="muted">Muhasebe hareketlerinin tamamı</td></tr>
                  <tr><td>Haciz/uyarı</td><td>${esc(String(state.cashTransactions.length))}</td><td class="muted">Tahsilat ve ödeme kayıtları</td></tr>
                </tbody>
              </table>
            </div>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Proje</th>
                    <th>Bütçe</th>
                    <th>Durum</th>
                  </tr>
                </thead>
                <tbody>${projectRows || `<tr><td colspan="3" class="muted">Henüz proje yok.</td></tr>`}</tbody>
              </table>
            </div>
          </div>
        </section>

        <section class="panel">
          <div class="section-label">Kısa bakış</div>
          <h2 class="section-title">Cari ve operasyon dengesi</h2>
          <p class="section-subtitle">Satış faturası, satınalma faturası ve ödeme hareketleri çift taraflı kayıtlanır.</p>
          <div class="stack">
            ${renderQuickLedger()}
          </div>
        </section>
      </div>

      <section class="module-card">
        <div class="section-label">Seri Takibi</div>
        <h2 class="section-title">Resmi belge numaralandırma</h2>
        <p class="section-subtitle">
          Satış, satınalma, irsaliye ve hakediş belgeleri için firma bazlı seri ve otomatik artan numara.
        </p>

        <form class="form-grid four" data-form="series-config">
          <div class="field">
            <label>Satış ön ek</label>
            <input name="salesPrefix" type="text" value="${esc(getSeriesConfig("sales").prefix)}" />
          </div>
          <div class="field">
            <label>Satış sonraki no</label>
            <input name="salesNext" type="number" min="1" step="1" value="${esc(String(getSeriesConfig("sales").next))}" />
          </div>
          <div class="field">
            <label>Satınalma ön ek</label>
            <input name="purchasingPrefix" type="text" value="${esc(getSeriesConfig("purchasing").prefix)}" />
          </div>
          <div class="field">
            <label>Satınalma sonraki no</label>
            <input name="purchasingNext" type="number" min="1" step="1" value="${esc(String(getSeriesConfig("purchasing").next))}" />
          </div>
          <div class="field">
            <label>İrsaliye ön ek</label>
            <input name="deliveryPrefix" type="text" value="${esc(getSeriesConfig("delivery").prefix)}" />
          </div>
          <div class="field">
            <label>İrsaliye sonraki no</label>
            <input name="deliveryNext" type="number" min="1" step="1" value="${esc(String(getSeriesConfig("delivery").next))}" />
          </div>
          <div class="field">
            <label>Hakediş ön ek</label>
            <input name="progressPrefix" type="text" value="${esc(getSeriesConfig("progress").prefix)}" />
          </div>
          <div class="field">
            <label>Hakediş sonraki no</label>
            <input name="progressNext" type="number" min="1" step="1" value="${esc(String(getSeriesConfig("progress").next))}" />
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">Serileri Kaydet</button>
          </div>
        </form>

        <div class="table-wrap" style="margin-top:18px;">
          <table>
            <thead>
              <tr>
                <th>Belge</th>
                <th>Ön Ek</th>
                <th>Sonraki Numara</th>
                <th>Örnek</th>
              </tr>
            </thead>
            <tbody>
              ${[
                { key: "sales", label: "Satış" },
                { key: "purchasing", label: "Satınalma" },
                { key: "delivery", label: "İrsaliye" },
                { key: "progress", label: "Hakediş" },
              ].map((item) => {
                const config = getSeriesConfig(item.key);
                return `
                  <tr>
                    <td>${esc(item.label)}</td>
                    <td>${esc(config.prefix)}</td>
                    <td>${esc(String(config.next))}</td>
                    <td>${esc(formatSeriesNumber(item.key, config.next))}</td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderQuickLedger() {
  const latest = state.journalEntries.slice(0, 6);
  if (!latest.length) {
    return `<div class="empty-state">Henüz fiş yok.</div>`;
  }
  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Tarih</th>
            <th>Açıklama</th>
            <th>Modül</th>
            <th>Tutar</th>
          </tr>
        </thead>
        <tbody>
          ${latest
            .map((entry) => {
              const total = entry.lines.reduce((sum, line) => sum + (line.debit || line.credit || 0), 0);
              return `
                <tr>
                  <td>${esc(datePretty(entry.date))}</td>
                  <td>${esc(entry.description)}</td>
                  <td>${esc(moduleLabel(entry.module))}</td>
                  <td>${esc(money(total))}</td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderLedger() {
  const balances = accountCatalog.map((account) => {
    const totals = accountTotals(account.id);
    const balance = account.normalSide === "debit" ? totals.debit - totals.credit : totals.credit - totals.debit;
    return { ...account, totals, balance };
  });

  return `
    <div class="page-grid">
      <section class="module-card">
        <div class="section-head">
          <div>
            <div class="section-label">Genel muhasebe</div>
            <h2 class="section-title">Çift taraflı kayıt motoru</h2>
            <p class="section-subtitle">
              Satış, satınalma ve ödeme hareketleri otomatik fiş üretir. Buradan manuel düzeltme fişi de girebilirsiniz.
            </p>
          </div>
          <span class="pill">Fiş dengesi zorunlu</span>
        </div>

        <form class="form-grid three" data-form="journal">
          <div class="field">
            <label>Tarih</label>
            <input name="date" type="date" value="${todayISO()}" required />
          </div>
          <div class="field">
            <label>Açıklama</label>
            <input name="description" type="text" placeholder="Muhasebe fişi açıklaması" required />
          </div>
          <div class="field">
            <label>Referans</label>
            <input name="reference" type="text" placeholder="İrsaliye, dekont, vb." />
          </div>
          <div class="field">
            <label>Borç Hesabı</label>
            <select name="debitAccount" required>${accountOptions()}</select>
          </div>
          <div class="field">
            <label>Alacak Hesabı</label>
            <select name="creditAccount" required>${accountOptions()}</select>
          </div>
          <div class="field">
            <label>Tutar</label>
            <input name="amount" type="number" min="0" step="0.01" required />
          </div>
          <div class="field">
            <label>Borç Notu</label>
            <input name="noteDebit" type="text" />
          </div>
          <div class="field">
            <label>Alacak Notu</label>
            <input name="noteCredit" type="text" />
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">Fiş Oluştur</button>
          </div>
        </form>
      </section>

      <section class="table-card">
        <div class="section-label">Hesap planı</div>
        <h2 class="section-title">Bakiyeler</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Hesap</th>
                <th>Tür</th>
                <th>Borç</th>
                <th>Alacak</th>
                <th>Bakiye</th>
              </tr>
            </thead>
            <tbody>
              ${balances
                .map(
                  (account) => `
                    <tr>
                      <td>${esc(account.code)} - ${esc(account.name)}</td>
                      <td class="muted">${esc(account.type)}</td>
                      <td>${esc(money(account.totals.debit))}</td>
                      <td>${esc(money(account.totals.credit))}</td>
                      <td class="${account.balance >= 0 ? "success" : "danger"}">${esc(money(account.balance))}</td>
                    </tr>
                  `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="table-card">
        <div class="section-label">Fişler</div>
        <h2 class="section-title">Son hareketler</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Modül</th>
                <th>Açıklama</th>
                <th>Referans</th>
              </tr>
            </thead>
            <tbody>
              ${state.journalEntries
                .slice(0, 12)
                .map(
                  (entry) => `
                    <tr>
                      <td>${esc(datePretty(entry.date))}</td>
                      <td>${esc(moduleLabel(entry.module))}</td>
                      <td>${esc(entry.description)}</td>
                      <td class="muted">${esc(entry.reference || "-")}</td>
                    </tr>
                  `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderFinance() {
  return `
    <div class="page-grid">
      <section class="module-grid">
        <div class="module-card">
          <div class="section-label">Finans</div>
          <h2 class="section-title">Tahsilat ve ödeme</h2>
          <p class="section-subtitle">
            Kasa veya banka hesabı üzerinden ödeme alımı ve ödeme çıkışı yapılır; cari hesaplar otomatik güncellenir.
          </p>

          <form class="form-grid three" data-form="payment">
            <div class="field">
              <label>İşlem tipi</label>
              <select name="direction" required>
                <option value="collection">Tahsilat</option>
                <option value="payment">Ödeme</option>
              </select>
            </div>
            <div class="field">
              <label>Cari</label>
              <select name="partnerId" required>${partnerOptions()}</select>
            </div>
            <div class="field">
              <label>Tarih</label>
              <input name="date" type="date" value="${todayISO()}" required />
            </div>
            <div class="field">
              <label>Tutar</label>
              <input name="amount" type="number" min="0" step="0.01" required />
            </div>
            <div class="field">
              <label>Kasa/Banka hesabı</label>
              <select name="cashAccount" required>
                <option value="1000">1000 - Kasa</option>
                <option value="1020">1020 - Bankalar</option>
              </select>
            </div>
            <div class="field">
              <label>Referans</label>
              <input name="reference" type="text" placeholder="Dekont / fiş no" />
            </div>
            <div class="field">
              <label>Metot</label>
              <input name="method" type="text" placeholder="Havale, çek, nakit..." />
            </div>
            <div class="field">
              <label>Açıklama</label>
              <input name="note" type="text" placeholder="Tahsilat açıklaması" />
            </div>
            <div class="field">
              <label>&nbsp;</label>
              <button class="primary-btn" type="submit">Finans Kaydı Oluştur</button>
            </div>
          </form>
        </div>

        <div class="table-card">
          <div class="section-label">Nakit görünümü</div>
          <h2 class="section-title">Kasa ve banka</h2>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Hesap</th>
                  <th>Bakiye</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>1000 - Kasa</td><td>${esc(money(journalBalance("1000")) )}</td></tr>
                <tr><td>1020 - Bankalar</td><td>${esc(money(journalBalance("1020")) )}</td></tr>
                <tr><td>Toplam</td><td>${esc(money(journalBalance("1000") + journalBalance("1020")) )}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="table-card">
        <div class="section-label">Nakit akışı</div>
        <h2 class="section-title">Tahsilat / ödeme kayıtları</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Tip</th>
                <th>Cari</th>
                <th>Tutar</th>
                <th>Durum</th>
              </tr>
            </thead>
            <tbody>
              ${state.cashTransactions
                .map(
                  (tx) => `
                    <tr>
                      <td>${esc(datePretty(tx.date))}</td>
                      <td>${esc(tx.direction === "collection" ? "Tahsilat" : "Ödeme")}</td>
                      <td>${esc(tx.partnerName)}</td>
                      <td>${esc(money(tx.amount))}</td>
                      <td class="${tx.unmatchedAmount > 0 ? "danger" : "success"}">
                        ${esc(tx.unmatchedAmount > 0 ? `Açık ${money(tx.unmatchedAmount)}` : "Eşleşti")}
                      </td>
                    </tr>
                  `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderWarehouse() {
  return `
    <div class="page-grid">
      <section class="module-card">
        <div class="section-label">Stok yönetimi</div>
        <h2 class="section-title">Malzeme kartı ve depo hareketi</h2>
        <p class="section-subtitle">
          İnşaat firması için stok hareketi, satınalma ve şantiye tüketimiyle doğrudan muhasebeye bağlanır.
        </p>

        <form class="form-grid three" data-form="stock-item">
          <div class="field">
            <label>Kod</label>
            <input name="code" type="text" required />
          </div>
          <div class="field">
            <label>Malzeme Adı</label>
            <input name="name" type="text" required />
          </div>
          <div class="field">
            <label>Birim</label>
            <input name="unit" type="text" value="adet" required />
          </div>
          <div class="field">
            <label>Kategori</label>
            <input name="category" type="text" placeholder="Demir, beton, elektrik..." />
          </div>
          <div class="field">
            <label>Min. Seviye</label>
            <input name="minLevel" type="number" min="0" step="0.01" value="0" />
          </div>
          <div class="field">
            <label>Başlangıç Miktarı</label>
            <input name="quantity" type="number" min="0" step="0.01" value="0" />
          </div>
          <div class="field">
            <label>Birim Maliyet</label>
            <input name="cost" type="number" min="0" step="0.01" value="0" />
          </div>
          <div class="field">
            <label>Proje</label>
            <select name="projectId">
              <option value="">Bağlama yok</option>
              ${projectOptions()}
            </select>
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">Stok Kartı Ekle</button>
          </div>
        </form>

        <hr style="border-color: rgba(255,255,255,0.08); margin: 22px 0;" />

        <form class="form-grid three" data-form="stock-movement">
          <div class="field">
            <label>Tarih</label>
            <input name="date" type="date" value="${todayISO()}" required />
          </div>
          <div class="field">
            <label>Stok Kartı</label>
            <select name="itemId" required>
              <option value="">Seçiniz</option>
              ${stockOptions()}
            </select>
          </div>
          <div class="field">
            <label>Hareket Tipi</label>
            <select name="type" required>
              <option value="in">Giriş</option>
              <option value="out">Çıkış</option>
              <option value="adjust_up">Artırma Düzeltme</option>
              <option value="adjust_down">Azaltma Düzeltme</option>
            </select>
          </div>
          <div class="field">
            <label>Miktar</label>
            <input name="quantity" type="number" min="0" step="0.01" required />
          </div>
          <div class="field">
            <label>Birim Maliyet</label>
            <input name="unitCost" type="number" min="0" step="0.01" />
          </div>
          <div class="field">
            <label>Proje</label>
            <select name="projectId">
              <option value="">Bağlama yok</option>
              ${projectOptions()}
            </select>
          </div>
          <div class="field" style="grid-column: 1 / -1;">
            <label>Açıklama</label>
            <input name="note" type="text" placeholder="Sevkiyat, tüketim, sayım düzeltmesi..." />
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">Hareket Kaydet</button>
          </div>
        </form>
      </section>

      <section class="table-card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kod</th>
                <th>Malzeme</th>
                <th>Stok</th>
                <th>Min</th>
                <th>Birim Maliyet</th>
                <th>Proje</th>
              </tr>
            </thead>
            <tbody>
              ${state.stockItems
                .map(
                  (item) => `
                    <tr>
                      <td>${esc(item.code)}</td>
                      <td>${esc(item.name)}</td>
                      <td>${esc(`${item.quantity} ${item.unit}`)}</td>
                      <td>${esc(String(item.minLevel))}</td>
                      <td>${esc(money(item.cost))}</td>
                      <td>${esc(projectById(item.projectId)?.name || "-")}</td>
                    </tr>
                  `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="table-card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Malzeme</th>
                <th>Tip</th>
                <th>Miktar</th>
                <th>Tutar</th>
                <th>Not</th>
              </tr>
            </thead>
            <tbody>
              ${state.stockMovements
                .map(
                  (move) => `
                    <tr>
                      <td>${esc(datePretty(move.date))}</td>
                      <td>${esc(move.itemName)}</td>
                      <td>${esc(move.type)}</td>
                      <td>${esc(String(move.quantity))}</td>
                      <td>${esc(money(move.totalCost))}</td>
                      <td class="muted">${esc(move.note || "-")}</td>
                    </tr>
                  `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderBank() {
  return `
    <div class="page-grid">
      <section class="module-card">
        <div class="section-label">Banka yönetimi</div>
        <h2 class="section-title">Banka hesapları ve hareketleri</h2>
        <p class="section-subtitle">
          Banka hesapları, genel muhasebe 1020 grubu ile paralel izlenir ve tüm giriş/çıkışlar fişlenir.
        </p>

        <form class="form-grid three" data-form="bank-account">
          <div class="field">
            <label>Hesap Kodu</label>
            <input name="code" type="text" value="1020-02" required />
          </div>
          <div class="field">
            <label>Hesap Adı</label>
            <input name="name" type="text" required />
          </div>
          <div class="field">
            <label>IBAN</label>
            <input name="iban" type="text" />
          </div>
          <div class="field">
            <label>Başlangıç Bakiyesi</label>
            <input name="balance" type="number" min="0" step="0.01" value="0" />
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">Hesap Oluştur</button>
          </div>
        </form>

        <hr style="border-color: rgba(255,255,255,0.08); margin: 22px 0;" />

        <form class="form-grid three" data-form="bank-transaction">
          <div class="field">
            <label>Tarih</label>
            <input name="date" type="date" value="${todayISO()}" required />
          </div>
          <div class="field">
            <label>Banka Hesabı</label>
            <select name="bankAccountId" required>${bankOptions()}</select>
          </div>
          <div class="field">
            <label>Yön</label>
            <select name="direction" required>
              <option value="in">Giriş</option>
              <option value="out">Çıkış</option>
            </select>
          </div>
          <div class="field">
            <label>Tutar</label>
            <input name="amount" type="number" min="0" step="0.01" required />
          </div>
          <div class="field">
            <label>Referans</label>
            <input name="reference" type="text" />
          </div>
          <div class="field">
            <label>Proje</label>
            <select name="projectId">
              <option value="">Bağlama yok</option>
              ${projectOptions()}
            </select>
          </div>
          <div class="field" style="grid-column: 1 / -1;">
            <label>Açıklama</label>
            <input name="note" type="text" placeholder="Virman, ödeme, tahsilat..." />
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">Bankaya İşle</button>
          </div>
        </form>
      </section>

      <section class="table-card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kod</th>
                <th>Hesap</th>
                <th>IBAN</th>
                <th>Bakiye</th>
              </tr>
            </thead>
            <tbody>
              ${state.bankAccounts
                .map(
                  (account) => `
                    <tr>
                      <td>${esc(account.code)}</td>
                      <td>${esc(account.name)}</td>
                      <td class="muted">${esc(account.iban || "-")}</td>
                      <td>${esc(money(account.balance))}</td>
                    </tr>
                  `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="table-card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Hesap</th>
                <th>Yön</th>
                <th>Tutar</th>
                <th>Referans</th>
                <th>Not</th>
              </tr>
            </thead>
            <tbody>
              ${state.bankTransactions
                .map(
                  (tx) => `
                    <tr>
                      <td>${esc(datePretty(tx.date))}</td>
                      <td>${esc(tx.bankAccountName)}</td>
                      <td>${esc(tx.direction === "in" ? "Giriş" : "Çıkış")}</td>
                      <td>${esc(money(tx.amount))}</td>
                      <td>${esc(tx.reference || "-")}</td>
                      <td class="muted">${esc(tx.note || "-")}</td>
                    </tr>
                  `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderChecks() {
  return `
    <div class="page-grid">
      <section class="module-card">
        <div class="section-label">Çek / Senet</div>
        <h2 class="section-title">Portföy takibi</h2>
        <p class="section-subtitle">
          Tahsil edilecek ve ödenecek çek/senetler vade, karşı taraf ve durum bazında takip edilir.
        </p>

        <form class="form-grid three" data-form="check">
          <div class="field">
            <label>Tip</label>
            <select name="type" required>
              <option value="cek">Çek</option>
              <option value="senet">Senet</option>
            </select>
          </div>
          <div class="field">
            <label>Taraf</label>
            <select name="partyType" required>
              <option value="incoming">Alınan</option>
              <option value="outgoing">Verilen</option>
            </select>
          </div>
          <div class="field">
            <label>Cari</label>
            <select name="partnerId" required>${partnerOptions()}</select>
          </div>
          <div class="field">
            <label>Seri / No</label>
            <input name="serial" type="text" required />
          </div>
          <div class="field">
            <label>Banka Adı</label>
            <input name="bankName" type="text" />
          </div>
          <div class="field">
            <label>Tutar</label>
            <input name="amount" type="number" min="0" step="0.01" required />
          </div>
          <div class="field">
            <label>Çıkış Tarihi</label>
            <input name="issueDate" type="date" value="${todayISO()}" required />
          </div>
          <div class="field">
            <label>Vade Tarihi</label>
            <input name="dueDate" type="date" value="${addDays(todayISO(), 30)}" required />
          </div>
          <div class="field">
            <label>Durum</label>
            <select name="status" required>
              <option value="portfoy">Portföyde</option>
              <option value="ciro">Ciro edildi</option>
              <option value="tahsil">Tahsil edildi</option>
              <option value="odendi">Ödendi</option>
            </select>
          </div>
          <div class="field" style="grid-column: 1 / -1;">
            <label>Not</label>
            <input name="note" type="text" />
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">Kayıt Ekle</button>
          </div>
        </form>
      </section>

      <section class="table-card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tip</th>
                <th>Taraf</th>
                <th>Cari</th>
                <th>No</th>
                <th>Tutar</th>
                <th>Vade</th>
                <th>Durum</th>
              </tr>
            </thead>
            <tbody>
              ${state.checks
                .map(
                  (check) => `
                    <tr>
                      <td>${esc(check.type)}</td>
                      <td>${esc(check.partyType === "incoming" ? "Alınan" : "Verilen")}</td>
                      <td>${esc(check.partnerName || "-")}</td>
                      <td>${esc(check.serial)}</td>
                      <td>${esc(money(check.amount))}</td>
                      <td>${esc(datePretty(check.dueDate))}</td>
                      <td><span class="chip">${esc(check.status)}</span></td>
                    </tr>
                  `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderSales() {
  const salesTotal = state.invoices.reduce((sum, invoice) => sum + invoice.total, 0);
  const receivableOpen = Math.max(0, journalBalance("1200"));
  const latestInvoice = state.invoices[0] || null;
  return `
    <div class="page-grid">
      <section class="form-grid three">
        <article class="metric-card">
          <div class="metric-label">Toplam Fatura</div>
          <div class="metric-value">${esc(String(state.invoices.length))}</div>
          <div class="metric-note">Kesilen satış faturaları</div>
        </article>
        <article class="metric-card">
          <div class="metric-label">Brüt Satış</div>
          <div class="metric-value">${esc(money(salesTotal))}</div>
          <div class="metric-note">KDV dahil toplam ciro</div>
        </article>
        <article class="metric-card">
          <div class="metric-label">Açık Alacak</div>
          <div class="metric-value">${esc(money(receivableOpen))}</div>
          <div class="metric-note">Tahsil edilmemiş bakiye</div>
        </article>
      </section>

      <section class="module-card">
        <div class="section-label">Satış yönetimi</div>
        <h2 class="section-title">Satış faturası</h2>
        <p class="section-subtitle">
          Fatura kesildiğinde otomatik olarak ticari alacak, gelir ve KDV fişi oluşur. Vade planı da eklenir.
        </p>

        <form class="form-grid three" data-form="sales">
          <div class="field">
            <label>Tarih</label>
            <input name="date" type="date" value="${todayISO()}" required />
          </div>
          <div class="field">
            <label>Fatura No</label>
            <input name="number" type="text" placeholder="Opsiyonel" />
            <div class="muted">Otomatik seri: ${esc(peekSeriesNumber("sales"))}</div>
          </div>
          <div class="field">
            <label>Müşteri</label>
            <select name="customerId" required>${partnerOptions("customer")}</select>
          </div>
          <div class="field">
            <label>Proje</label>
            <select name="projectId">
              <option value="">Bağlama yok</option>
              ${projectOptions()}
            </select>
          </div>
          <div class="field">
            <label>Net Tutar</label>
            <input name="netAmount" type="number" min="0" step="0.01" required />
          </div>
          <div class="field">
            <label>KDV Oranı (%)</label>
            <input name="vatRate" type="number" min="0" step="0.01" value="20" required />
          </div>
          <div class="field">
            <label>Vade Tarihi</label>
            <input name="dueDate" type="date" value="${addDays(todayISO(), 30)}" required />
          </div>
          <div class="field">
            <label>Açıklama</label>
            <input name="description" type="text" placeholder="Hakediş, mal satışı..." required />
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">Faturalaştır</button>
          </div>
        </form>
      </section>

      <section class="report-card print-doc">
        <div class="section-head">
          <div>
            <div class="section-label">Yazdırılabilir belge</div>
            <h2 class="section-title">Satış faturası özeti</h2>
            <p class="section-subtitle">Bu bölüm çıktı alındığında resmi belge formatında görünür.</p>
          </div>
          <span class="pill">Son fatura</span>
        </div>
        ${latestInvoice ? `
          <div class="print-grid">
            <div><span class="muted">Fatura No</span><strong>${esc(latestInvoice.number)}</strong></div>
            <div><span class="muted">Tarih</span><strong>${esc(datePretty(latestInvoice.date))}</strong></div>
            <div><span class="muted">Müşteri</span><strong>${esc(partnerById(latestInvoice.customerId)?.name || "-")}</strong></div>
            <div><span class="muted">Proje</span><strong>${esc(projectById(latestInvoice.projectId)?.name || "-")}</strong></div>
            <div><span class="muted">Net</span><strong>${esc(money(latestInvoice.net))}</strong></div>
            <div><span class="muted">KDV</span><strong>${esc(money(latestInvoice.vat))}</strong></div>
            <div><span class="muted">Toplam</span><strong>${esc(money(latestInvoice.total))}</strong></div>
            <div><span class="muted">Vade</span><strong>${esc(datePretty(latestInvoice.dueDate))}</strong></div>
          </div>
          <div class="signature-grid">
            <div class="signature-box">Hazırlayan</div>
            <div class="signature-box">Kontrol</div>
            <div class="signature-box">Onay</div>
          </div>
        ` : `<div class="empty-state">Henüz yazdırılacak satış faturası yok.</div>`}
      </section>

      <section class="table-card">
        <div class="section-label">Satışlar</div>
        <h2 class="section-title">Faturalar</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tarih</th>
                <th>No</th>
                <th>Müşteri</th>
                <th>Net</th>
                <th>KDV</th>
                <th>Toplam</th>
                <th>Vade</th>
              </tr>
            </thead>
            <tbody>
              ${state.invoices
                .map(
                  (invoice) => `
                    <tr>
                      <td>${esc(datePretty(invoice.date))}</td>
                      <td>${esc(invoice.number)}</td>
                      <td>${esc(partnerById(invoice.customerId)?.name || "-")}</td>
                      <td>${esc(money(invoice.net))}</td>
                      <td>${esc(money(invoice.vat))}</td>
                      <td>${esc(money(invoice.total))}</td>
                      <td>${esc(datePretty(invoice.dueDate))}</td>
                    </tr>
                  `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderPurchasing() {
  const purchaseTotal = state.purchaseBills.reduce((sum, bill) => sum + bill.total, 0);
  const payableOpen = Math.max(0, -journalBalance("3200"));
  return `
    <div class="page-grid">
      <section class="form-grid three">
        <article class="metric-card">
          <div class="metric-label">Toplam Fatura</div>
          <div class="metric-value">${esc(String(state.purchaseBills.length))}</div>
          <div class="metric-note">Kayıtlı satınalma fişleri</div>
        </article>
        <article class="metric-card">
          <div class="metric-label">Toplam Alış</div>
          <div class="metric-value">${esc(money(purchaseTotal))}</div>
          <div class="metric-note">KDV dahil maliyet</div>
        </article>
        <article class="metric-card">
          <div class="metric-label">Açık Borç</div>
          <div class="metric-value">${esc(money(payableOpen))}</div>
          <div class="metric-note">Ödenmemiş tedarikçi bakiyesi</div>
        </article>
      </section>

      <section class="module-card">
        <div class="section-label">Satınalma yönetimi</div>
        <h2 class="section-title">Tedarikçi faturası</h2>
        <p class="section-subtitle">
          Satınalma hareketleri gider veya stok hesabına borç, tedarikçiye alacak olarak otomatik işlenir.
        </p>

        <form class="form-grid three" data-form="purchase">
          <div class="field">
            <label>Tarih</label>
            <input name="date" type="date" value="${todayISO()}" required />
          </div>
          <div class="field">
            <label>Fatura No</label>
            <input name="number" type="text" placeholder="Opsiyonel" />
            <div class="muted">Otomatik seri: ${esc(peekSeriesNumber("purchasing"))}</div>
          </div>
          <div class="field">
            <label>Tedarikçi</label>
            <select name="supplierId" required>${partnerOptions("supplier")}</select>
          </div>
          <div class="field">
            <label>Proje</label>
            <select name="projectId">
              <option value="">Bağlama yok</option>
              ${projectOptions()}
            </select>
          </div>
          <div class="field">
            <label>Net Tutar</label>
            <input name="netAmount" type="number" min="0" step="0.01" required />
          </div>
          <div class="field">
            <label>KDV Oranı (%)</label>
            <input name="vatRate" type="number" min="0" step="0.01" value="20" required />
          </div>
          <div class="field">
            <label>Vade Tarihi</label>
            <input name="dueDate" type="date" value="${addDays(todayISO(), 20)}" required />
          </div>
          <div class="field">
            <label>Harcama Hesabı</label>
            <select name="expenseAccount" required>
              <option value="6210">6210 - Satılan Hizmet Maliyeti</option>
              <option value="6300">6300 - Direkt İşçilik Giderleri</option>
              <option value="7400">7400 - Genel Yönetim Giderleri</option>
            </select>
          </div>
          <div class="field">
            <label>Açıklama</label>
            <input name="description" type="text" placeholder="Malzeme, hizmet, gider..." required />
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">Satınalma Kaydı Oluştur</button>
          </div>
        </form>
      </section>

      <section class="table-card">
        <div class="section-label">Satınalma</div>
        <h2 class="section-title">Faturalar</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tarih</th>
                <th>No</th>
                <th>Tedarikçi</th>
                <th>Hesap</th>
                <th>Net</th>
                <th>Toplam</th>
                <th>Vade</th>
              </tr>
            </thead>
            <tbody>
              ${state.purchaseBills
                .map(
                  (bill) => `
                    <tr>
                      <td>${esc(datePretty(bill.date))}</td>
                      <td>${esc(bill.number)}</td>
                      <td>${esc(partnerById(bill.supplierId)?.name || "-")}</td>
                      <td>${esc(accountById(bill.expenseAccount)?.name || bill.expenseAccount)}</td>
                      <td>${esc(money(bill.net))}</td>
                      <td>${esc(money(bill.total))}</td>
                      <td>${esc(datePretty(bill.dueDate))}</td>
                    </tr>
                  `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderPartners() {
  const partnerBalances = state.partners.map((partner) => {
    const relevantAccount = partner.type === "customer" ? "1200" : "3200";
    const balance = journalBalance(relevantAccount);
    const total = state.journalEntries.reduce((sum, entry) => {
      if (entry.partnerId !== partner.id) return sum;
      return (
        sum +
        entry.lines.reduce((lineSum, line) => {
          if (line.accountId !== relevantAccount) return lineSum;
          return lineSum + (line.debit || 0) - (line.credit || 0);
        }, 0)
      );
    }, 0);

    const plans = state.paymentPlans.filter((plan) => plan.partnerId === partner.id);
    const open = plans.reduce((sum, plan) => sum + Math.max(0, plan.amount - plan.paidAmount), 0);

    return {
      ...partner,
      relevantAccount,
      balance: total,
      open,
      dueCount: plans.filter((plan) => plan.status !== "closed").length,
    };
  });

  return `
    <div class="page-grid">
      <section class="module-card">
        <div class="section-label">Cari hesaplar</div>
        <h2 class="section-title">Müşteri ve tedarikçi bakiyeleri</h2>
        <p class="section-subtitle">
          Cari kayıtlar, faturalar ve ödemeler üzerinden otomatik oluşur. Geciken planlar burada görünür.
        </p>
      </section>

      <section class="table-card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Cari</th>
                <th>Tip</th>
                <th>Hesap</th>
                <th>Açık Tutar</th>
                <th>Vade Adedi</th>
              </tr>
            </thead>
            <tbody>
              ${partnerBalances
                .map(
                  (partner) => `
                    <tr>
                      <td>${esc(partner.name)}</td>
                      <td class="muted">${esc(partner.type)}</td>
                      <td>${esc(partner.relevantAccount)}</td>
                      <td class="${partner.open >= 0 ? "success" : "danger"}">${esc(money(partner.open))}</td>
                      <td>${esc(String(partner.dueCount))}</td>
                    </tr>
                  `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderProjects() {
  return `
    <div class="page-grid">
      <section class="module-card">
        <div class="section-label">İş takibi</div>
        <h2 class="section-title">Proje / şantiye yönetimi</h2>
        <p class="section-subtitle">
          Her proje için bütçe, vade ve ilerleme bilgisi tutulur. İlgili gelir ve gider fişleri proje bazında izlenir.
        </p>

        <form class="form-grid three" data-form="project">
          <div class="field">
            <label>Proje Kodu</label>
            <input name="code" type="text" placeholder="PRJ-2026-01" required />
          </div>
          <div class="field">
            <label>Proje Adı</label>
            <input name="name" type="text" placeholder="Şantiye adı" required />
          </div>
          <div class="field">
            <label>Durum</label>
            <select name="status" required>
              <option value="plan">Plan</option>
              <option value="devam">Devam</option>
              <option value="tamam">Tamam</option>
            </select>
          </div>
          <div class="field">
            <label>Başlangıç</label>
            <input name="startDate" type="date" value="${todayISO()}" required />
          </div>
          <div class="field">
            <label>Bitiş</label>
            <input name="endDate" type="date" value="${addDays(todayISO(), 90)}" required />
          </div>
          <div class="field">
            <label>Beklenen Gelir</label>
            <input name="budgetRevenue" type="number" min="0" step="0.01" required />
          </div>
          <div class="field">
            <label>Beklenen Maliyet</label>
            <input name="budgetCost" type="number" min="0" step="0.01" required />
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">Proje Oluştur</button>
          </div>
        </form>
      </section>

      <section class="table-card">
        <div class="section-label">Projeler</div>
        <h2 class="section-title">Bütçe ve gerçekleşen</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kod</th>
                <th>Proje</th>
                <th>Bütçe Gelir</th>
                <th>Bütçe Maliyet</th>
                <th>Gerçekleşen Kar</th>
                <th>Durum</th>
              </tr>
            </thead>
            <tbody>
              ${state.projects
                .map((project) => {
                  const actual = projectActuals(project.id);
                  const actualProfit = actual.revenue - actual.expense;
                  return `
                    <tr>
                      <td>${esc(project.code)}</td>
                      <td>${esc(project.name)}</td>
                      <td>${esc(money(project.budgetRevenue))}</td>
                      <td>${esc(money(project.budgetCost))}</td>
                      <td class="${actualProfit >= 0 ? "success" : "danger"}">${esc(money(actualProfit))}</td>
                      <td>${esc(project.status)}</td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderDocuments() {
  return `
    <div class="page-grid">
      <section class="module-card">
        <div class="section-label">Evrak takibi</div>
        <h2 class="section-title">Dosya, onay ve süre kontrolü</h2>
        <p class="section-subtitle">
          Evraklar proje, cari veya kurum bazında izlenebilir. Vade yaklaşınca görünür hale gelir.
        </p>

        <form class="form-grid three" data-form="document">
          <div class="field">
            <label>Evrak Başlığı</label>
            <input name="title" type="text" required />
          </div>
          <div class="field">
            <label>Tür</label>
            <select name="type" required>
              <option value="sözleşme">Sözleşme</option>
              <option value="irsaliye">İrsaliye</option>
              <option value="resmi">Resmi Yazı</option>
              <option value="banka">Banka</option>
              <option value="vergi">Vergi</option>
            </select>
          </div>
          <div class="field">
            <label>İlgili Tür</label>
            <select name="relatedType" required>
              <option value="project">Proje</option>
              <option value="partner">Cari</option>
              <option value="internal">Dahili</option>
            </select>
          </div>
          <div class="field">
            <label>İlgili Kayıt</label>
            <input name="relatedId" type="text" placeholder="Proje veya cari kodu" />
          </div>
          <div class="field">
            <label>Sorumlu</label>
            <input name="owner" type="text" placeholder="Muhasebe / hukuk / şantiye" required />
          </div>
          <div class="field">
            <label>Son Tarih</label>
            <input name="dueDate" type="date" value="${addDays(todayISO(), 10)}" required />
          </div>
          <div class="field">
            <label>Durum</label>
            <select name="status" required>
              <option value="bekliyor">Bekliyor</option>
              <option value="islemde">İşlemde</option>
              <option value="tamam">Tamam</option>
            </select>
          </div>
          <div class="field">
            <label>Not</label>
            <input name="notes" type="text" />
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">Evrak Ekle</button>
          </div>
        </form>
      </section>

      <section class="table-card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Evrak</th>
                <th>Tür</th>
                <th>İlgili</th>
                <th>Sorumlu</th>
                <th>Durum</th>
                <th>Son Tarih</th>
              </tr>
            </thead>
            <tbody>
              ${state.documents
                .map(
                  (doc) => `
                    <tr>
                      <td>${esc(datePretty(doc.createdAt || doc.dueDate || todayISO()))}</td>
                      <td>${esc(doc.title)}</td>
                      <td>${esc(doc.type)}</td>
                      <td>${esc(doc.relatedType)} / ${esc(doc.relatedId || "-")}</td>
                      <td>${esc(doc.owner)}</td>
                      <td>${esc(doc.status)}</td>
                      <td>${esc(datePretty(doc.dueDate))}</td>
                    </tr>
                  `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderDelivery() {
  const deliveryCount = state.deliveryNotes.length;
  const todays = state.deliveryNotes.filter((note) => note.date === todayISO()).length;
  const latestDelivery = state.deliveryNotes[0] || null;
  return `
    <div class="page-grid">
      <section class="form-grid three">
        <article class="metric-card">
          <div class="metric-label">İrsaliye</div>
          <div class="metric-value">${esc(String(deliveryCount))}</div>
          <div class="metric-note">Toplam sevkiyat kaydı</div>
        </article>
        <article class="metric-card">
          <div class="metric-label">Bugün</div>
          <div class="metric-value">${esc(String(todays))}</div>
          <div class="metric-note">Bugün oluşturulan sevkiyatlar</div>
        </article>
        <article class="metric-card">
          <div class="metric-label">Stok Etkisi</div>
          <div class="metric-value">${esc(String(state.stockMovements.filter((m) => m.type === "out").length))}</div>
          <div class="metric-note">Çıkış hareketleriyle eşleşen</div>
        </article>
      </section>

      <section class="module-card">
        <div class="section-label">İrsaliye</div>
        <h2 class="section-title">Sevkiyat ve teslim kayıtları</h2>
        <p class="section-subtitle">
          İrsaliye, stok çıkışı ve proje teslimatı arasında bağ kurar. İstenirse satış faturasıyla eşleşir.
        </p>

        <form class="form-grid three" data-form="delivery-note">
          <div class="field">
            <label>Tarih</label>
            <input name="date" type="date" value="${todayISO()}" required />
          </div>
          <div class="field">
            <label>Numara</label>
            <input name="number" type="text" placeholder="Opsiyonel" />
            <div class="muted">Otomatik seri: ${esc(peekSeriesNumber("delivery"))}</div>
          </div>
          <div class="field">
            <label>Müşteri</label>
            <select name="customerId" required>${partnerOptions("customer")}</select>
          </div>
          <div class="field">
            <label>Proje</label>
            <select name="projectId">
              <option value="">Bağlama yok</option>
              ${projectOptions()}
            </select>
          </div>
          <div class="field">
            <label>Stok Kartı</label>
            <select name="itemId">
              <option value="">Stoktan bağımsız</option>
              ${stockOptions()}
            </select>
          </div>
          <div class="field">
            <label>Malzeme Adı</label>
            <input name="itemName" type="text" required />
          </div>
          <div class="field">
            <label>Miktar</label>
            <input name="quantity" type="number" min="0" step="0.01" required />
          </div>
          <div class="field">
            <label>Birim</label>
            <input name="unit" type="text" value="adet" required />
          </div>
          <div class="field" style="grid-column: 1 / -1;">
            <label>Not</label>
            <input name="note" type="text" />
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">İrsaliye Oluştur</button>
          </div>
        </form>
      </section>

      <section class="report-card print-doc">
        <div class="section-head">
          <div>
            <div class="section-label">Yazdırılabilir belge</div>
            <h2 class="section-title">İrsaliye özeti</h2>
            <p class="section-subtitle">Sevkiyat kaydı çıktı alınırken tek sayfalık teslim belgesi olarak düzenlenir.</p>
          </div>
          <span class="pill">Son irsaliye</span>
        </div>
        ${latestDelivery ? `
          <div class="print-grid">
            <div><span class="muted">No</span><strong>${esc(latestDelivery.number)}</strong></div>
            <div><span class="muted">Tarih</span><strong>${esc(datePretty(latestDelivery.date))}</strong></div>
            <div><span class="muted">Müşteri</span><strong>${esc(latestDelivery.customerName || "-")}</strong></div>
            <div><span class="muted">Proje</span><strong>${esc(latestDelivery.projectName || "-")}</strong></div>
            <div><span class="muted">Malzeme</span><strong>${esc(latestDelivery.itemName)}</strong></div>
            <div><span class="muted">Miktar</span><strong>${esc(`${latestDelivery.quantity} ${latestDelivery.unit}`)}</strong></div>
            <div class="print-full"><span class="muted">Not</span><strong>${esc(latestDelivery.note || "-")}</strong></div>
          </div>
          <div class="signature-grid">
            <div class="signature-box">Sevk Eden</div>
            <div class="signature-box">Teslim Alan</div>
            <div class="signature-box">Kontrol</div>
          </div>
        ` : `<div class="empty-state">Henüz yazdırılacak irsaliye yok.</div>`}
      </section>

      <section class="table-card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tarih</th>
                <th>No</th>
                <th>Müşteri</th>
                <th>Proje</th>
                <th>Malzeme</th>
                <th>Miktar</th>
              </tr>
            </thead>
            <tbody>
              ${state.deliveryNotes
                .map(
                  (note) => `
                    <tr>
                      <td>${esc(datePretty(note.date))}</td>
                      <td>${esc(note.number)}</td>
                      <td>${esc(note.customerName || "-")}</td>
                      <td>${esc(note.projectName || "-")}</td>
                      <td>${esc(note.itemName)}</td>
                      <td>${esc(`${note.quantity} ${note.unit}`)}</td>
                    </tr>
                  `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderProgress() {
  const totalGross = state.progressBills.reduce((sum, bill) => sum + bill.total, 0);
  const averageProgress = state.progressBills.length
    ? state.progressBills.reduce((sum, bill) => sum + bill.percentage, 0) / state.progressBills.length
    : 0;
  const latestProgress = state.progressBills[0] || null;
  return `
    <div class="page-grid">
      <section class="form-grid three">
        <article class="metric-card">
          <div class="metric-label">Hakediş</div>
          <div class="metric-value">${esc(String(state.progressBills.length))}</div>
          <div class="metric-note">Kesilen iş bazlı faturalar</div>
        </article>
        <article class="metric-card">
          <div class="metric-label">Toplam Tutar</div>
          <div class="metric-value">${esc(money(totalGross))}</div>
          <div class="metric-note">KDV dahil hakediş hacmi</div>
        </article>
        <article class="metric-card">
          <div class="metric-label">Ortalama İlerleme</div>
          <div class="metric-value">${esc(`${averageProgress.toFixed(1)}%`)}</div>
          <div class="metric-note">Projelerin ortalama iş seviyesi</div>
        </article>
      </section>

      <section class="module-card">
        <div class="section-label">Hakediş</div>
        <h2 class="section-title">İş bazlı tahakkuk</h2>
        <p class="section-subtitle">
          Proje ilerleme yüzdesine göre hakediş faturası oluşturur, otomatik olarak gelir ve tahsilat planı üretir.
        </p>

        <form class="form-grid three" data-form="progress-bill">
          <div class="field">
            <label>Tarih</label>
            <input name="date" type="date" value="${todayISO()}" required />
          </div>
          <div class="field">
            <label>Numara</label>
            <input name="number" type="text" placeholder="Opsiyonel" />
            <div class="muted">Otomatik seri: ${esc(peekSeriesNumber("progress"))}</div>
          </div>
          <div class="field">
            <label>Proje</label>
            <select name="projectId" required>${projectOptions()}</select>
          </div>
          <div class="field">
            <label>Cari</label>
            <select name="customerId" required>${partnerOptions("customer")}</select>
          </div>
          <div class="field">
            <label>İlerleme (%)</label>
            <input name="percentage" type="number" min="0" max="100" step="0.01" required />
          </div>
          <div class="field">
            <label>Hakediş Tutarı</label>
            <input name="amount" type="number" min="0" step="0.01" required />
          </div>
          <div class="field">
            <label>KDV Oranı (%)</label>
            <input name="vatRate" type="number" min="0" step="0.01" value="20" required />
          </div>
          <div class="field">
            <label>Vade Tarihi</label>
            <input name="dueDate" type="date" value="${addDays(todayISO(), 30)}" />
          </div>
          <div class="field">
            <label>Durum</label>
            <select name="status">
              <option value="taslak">Taslak</option>
              <option value="onay">Onay</option>
              <option value="kesildi">Kesildi</option>
            </select>
          </div>
          <div class="field" style="grid-column: 1 / -1;">
            <label>Not</label>
            <input name="note" type="text" placeholder="Hakediş açıklaması" />
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">Hakediş Kes</button>
          </div>
        </form>
      </section>

      <section class="report-card print-doc">
        <div class="section-head">
          <div>
            <div class="section-label">Yazdırılabilir belge</div>
            <h2 class="section-title">Hakediş özeti</h2>
            <p class="section-subtitle">İş ilerleme raporu ve tahakkuk kaydı çıktı alındığında tek belge halinde görünür.</p>
          </div>
          <span class="pill">Son hakediş</span>
        </div>
        ${latestProgress ? `
          <div class="print-grid">
            <div><span class="muted">No</span><strong>${esc(latestProgress.number)}</strong></div>
            <div><span class="muted">Tarih</span><strong>${esc(datePretty(latestProgress.date))}</strong></div>
            <div><span class="muted">Proje</span><strong>${esc(latestProgress.projectName)}</strong></div>
            <div><span class="muted">Cari</span><strong>${esc(latestProgress.customerName)}</strong></div>
            <div><span class="muted">İlerleme</span><strong>${esc(String(latestProgress.percentage))}%</strong></div>
            <div><span class="muted">Tutar</span><strong>${esc(money(latestProgress.amount))}</strong></div>
            <div><span class="muted">KDV</span><strong>${esc(money(latestProgress.vat))}</strong></div>
            <div><span class="muted">Toplam</span><strong>${esc(money(latestProgress.total))}</strong></div>
            <div class="print-full"><span class="muted">Not</span><strong>${esc(latestProgress.note || "-")}</strong></div>
          </div>
          <div class="signature-grid">
            <div class="signature-box">Hazırlayan</div>
            <div class="signature-box">Şantiye Şefi</div>
            <div class="signature-box">Mali İşler</div>
          </div>
        ` : `<div class="empty-state">Henüz yazdırılacak hakediş yok.</div>`}
      </section>

      <section class="table-card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tarih</th>
                <th>No</th>
                <th>Proje</th>
                <th>Cari</th>
                <th>İlerleme</th>
                <th>Tutar</th>
                <th>Toplam</th>
              </tr>
            </thead>
            <tbody>
              ${state.progressBills
                .map(
                  (bill) => `
                    <tr>
                      <td>${esc(datePretty(bill.date))}</td>
                      <td>${esc(bill.number)}</td>
                      <td>${esc(bill.projectName)}</td>
                      <td>${esc(bill.customerName)}</td>
                      <td>${esc(String(bill.percentage))}%</td>
                      <td>${esc(money(bill.amount))}</td>
                      <td>${esc(money(bill.total))}</td>
                    </tr>
                  `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderPnL() {
  const rows = [
    { label: "Satış Gelirleri", value: accountNet("6000"), color: "accent" },
    { label: "Satılan Hizmet Maliyeti", value: accountNet("6210"), color: "danger" },
    { label: "Direkt İşçilik", value: accountNet("6300"), color: "danger" },
    { label: "Genel Yönetim Giderleri", value: accountNet("7400"), color: "danger" },
    { label: "Finansman Giderleri", value: accountNet("7700"), color: "danger" },
  ];

  const revenue = Math.max(0, accountNet("6000"));
  const expense = Math.max(0, accountNet("6210")) + Math.max(0, accountNet("6300")) + Math.max(0, accountNet("7400")) + Math.max(0, accountNet("7700"));
  const gross = revenue - expense;

  return `
    <div class="page-grid">
      <section class="report-card">
        <div class="section-label">Kar / zarar</div>
        <h2 class="section-title">İşletme sonucu</h2>
        <p class="section-subtitle">
          Muhasebe fişlerinden türeyen performans özeti. İnşaat firmasında gelir genelde hakediş, maliyet ise malzeme, işçilik ve genel giderlerden oluşur.
        </p>

        <div class="form-grid three">
          <div class="metric-card">
            <div class="metric-label">Gelir</div>
            <div class="metric-value">${esc(money(revenue))}</div>
            <div class="metric-note">6000 grup toplamı</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">Gider</div>
            <div class="metric-value">${esc(money(expense))}</div>
            <div class="metric-note">Maliyet ve operasyon giderleri</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">Net Kar</div>
            <div class="metric-value ${gross >= 0 ? "success" : "danger"}">${esc(money(gross))}</div>
            <div class="metric-note">Fişlerden gelen sonuç</div>
          </div>
        </div>
      </section>

      <section class="report-card">
        <div class="section-label">Dağılım</div>
        <h2 class="section-title">Gelir ve gider barları</h2>
        <div class="report-bars">
          ${rows
            .map((row) => {
              const magnitude = Math.abs(row.value);
              const max = Math.max(1, ...rows.map((item) => Math.abs(item.value)));
              const percent = Math.max(8, (magnitude / max) * 100);
              return `
                <div class="bar-row">
                  <div>${esc(row.label)}</div>
                  <div class="bar-track">
                    <div class="bar-fill" style="width:${percent}%;"></div>
                  </div>
                  <div class="${row.value >= 0 ? "success" : "danger"}">${esc(money(row.value))}</div>
                </div>
              `;
            })
            .join("")}
        </div>
      </section>
    </div>
  `;
}

function renderPlans() {
  return `
    <div class="page-grid">
      <section class="module-card">
        <div class="section-label">Ödeme planı</div>
        <h2 class="section-title">Vadeler, taksitler, tahsilat/ödeme dengesi</h2>
        <p class="section-subtitle">
          Plan satırları satış ve satınalma faturalarıyla birlikte oluşabilir; isterseniz manuel olarak da eklenebilir.
        </p>

        <form class="form-grid three" data-form="plan">
          <div class="field">
            <label>Yön</label>
            <select name="direction" required>
              <option value="receivable">Tahsilat</option>
              <option value="payable">Ödeme</option>
            </select>
          </div>
          <div class="field">
            <label>Cari</label>
            <select name="partnerId" required>${partnerOptions()}</select>
          </div>
          <div class="field">
            <label>Proje</label>
            <select name="projectId">
              <option value="">Bağlama yok</option>
              ${projectOptions()}
            </select>
          </div>
          <div class="field">
            <label>Plan Başlığı</label>
            <input name="title" type="text" required />
          </div>
          <div class="field">
            <label>Tarih</label>
            <input name="date" type="date" value="${todayISO()}" required />
          </div>
          <div class="field">
            <label>Vade</label>
            <input name="dueDate" type="date" value="${addDays(todayISO(), 30)}" required />
          </div>
          <div class="field">
            <label>Tutar</label>
            <input name="amount" type="number" min="0" step="0.01" required />
          </div>
          <div class="field">
            <label>Not</label>
            <input name="notes" type="text" />
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">Plan Ekle</button>
          </div>
        </form>
      </section>

      <section class="table-card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Başlık</th>
                <th>Cari</th>
                <th>Yön</th>
                <th>Tutar</th>
                <th>Ödenen</th>
                <th>Kalan</th>
                <th>Vade</th>
                <th>Durum</th>
              </tr>
            </thead>
            <tbody>
              ${state.paymentPlans
                .map((plan) => {
                  const remaining = Math.max(0, plan.amount - plan.paidAmount);
                  const overdue = plan.status !== "closed" && plan.dueDate < todayISO();
                  return `
                    <tr>
                      <td>${esc(plan.title)}</td>
                      <td>${esc(plan.partnerName)}</td>
                      <td>${esc(plan.direction === "receivable" ? "Tahsilat" : "Ödeme")}</td>
                      <td>${esc(money(plan.amount))}</td>
                      <td>${esc(money(plan.paidAmount))}</td>
                      <td>${esc(money(remaining))}</td>
                      <td>${esc(datePretty(plan.dueDate))}</td>
                      <td>
                        <span class="chip ${plan.status === "closed" ? "closed" : overdue ? "overdue" : "open"}">
                          ${esc(plan.status === "closed" ? "Kapalı" : overdue ? "Gecikmiş" : "Açık")}
                        </span>
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderReports() {
  const filters = getReportFilters();
  const rows = getFilteredReportRows(filters);
  const summary = summarizeReportRows(rows);
  const partnerList = state.partners;
  const projectList = state.projects;

  return `
    <div class="page-grid">
      <section class="module-card">
        <div class="section-label">Raporlar</div>
        <h2 class="section-title">Filtreli muhasebe ve operasyon raporu</h2>
        <p class="section-subtitle">
          Tarih aralığına göre satış, satınalma, fiş, tahsilat ve proje hareketlerini tek raporda toplayın.
        </p>

        <form class="form-grid three" data-form="report-filter">
          <div class="field">
            <label>Başlangıç</label>
            <input name="from" type="date" value="${esc(filters.from)}" required />
          </div>
          <div class="field">
            <label>Bitiş</label>
            <input name="to" type="date" value="${esc(filters.to)}" required />
          </div>
          <div class="field">
            <label>Modül</label>
            <select name="module">
              <option value="">Tümü</option>
              ${["ledger", "finance", "sales", "purchasing", "warehouse", "bank"].map((module) => `<option value="${module}" ${filters.module === module ? "selected" : ""}>${esc(moduleLabel(module))}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>Cari</label>
            <select name="partnerId">
              <option value="">Tümü</option>
              ${partnerList.map((partner) => `<option value="${esc(partner.id)}" ${filters.partnerId === partner.id ? "selected" : ""}>${esc(partner.name)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>Proje</label>
            <select name="projectId">
              <option value="">Tümü</option>
              ${projectList.map((project) => `<option value="${esc(project.id)}" ${filters.projectId === project.id ? "selected" : ""}>${esc(project.code)} - ${esc(project.name)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">Filtrele</button>
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="ghost-btn" type="button" id="clearReportFilters">Filtreleri Temizle</button>
          </div>
        </form>
      </section>

      <section class="form-grid three">
        <article class="metric-card">
          <div class="metric-label">Kayıt</div>
          <div class="metric-value">${esc(String(summary.count))}</div>
          <div class="metric-note">Filtreye uyan hareketler</div>
        </article>
        <article class="metric-card">
          <div class="metric-label">Borç Toplamı</div>
          <div class="metric-value">${esc(money(summary.debit))}</div>
          <div class="metric-note">Borç tarafı toplamı</div>
        </article>
        <article class="metric-card">
          <div class="metric-label">Alacak Toplamı</div>
          <div class="metric-value">${esc(money(summary.credit))}</div>
          <div class="metric-note">Alacak tarafı toplamı</div>
        </article>
      </section>

      <section class="report-card print-doc">
        <div class="section-head">
          <div>
            <div class="section-label">Yazdırılabilir belge</div>
            <h2 class="section-title">Filtreli rapor özeti</h2>
            <p class="section-subtitle">PDF ve yazdırma çıktısında tarih aralığına göre özetlenir.</p>
          </div>
          <span class="pill">Rapor özeti</span>
        </div>
        <div class="print-grid">
          <div><span class="muted">Başlangıç</span><strong>${esc(datePretty(filters.from))}</strong></div>
          <div><span class="muted">Bitiş</span><strong>${esc(datePretty(filters.to))}</strong></div>
          <div><span class="muted">Modül</span><strong>${esc(filters.module ? moduleLabel(filters.module) : "Tümü")}</strong></div>
          <div><span class="muted">Cari</span><strong>${esc(filters.partnerId ? (partnerById(filters.partnerId)?.name || "-") : "Tümü")}</strong></div>
          <div><span class="muted">Proje</span><strong>${esc(filters.projectId ? (projectById(filters.projectId)?.name || "-") : "Tümü")}</strong></div>
          <div><span class="muted">Kayıt</span><strong>${esc(String(summary.count))}</strong></div>
          <div><span class="muted">Borç</span><strong>${esc(money(summary.debit))}</strong></div>
          <div><span class="muted">Alacak</span><strong>${esc(money(summary.credit))}</strong></div>
          <div class="print-full"><span class="muted">Net</span><strong>${esc(money(summary.debit - summary.credit))}</strong></div>
        </div>
          <div class="signature-grid">
            <div class="signature-box">Hazırlayan</div>
            <div class="signature-box">Kontrol</div>
            <div class="signature-box">Onay</div>
          </div>
        </section>

      <section class="table-card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Modül</th>
                <th>Açıklama</th>
                <th>Cari</th>
                <th>Proje</th>
                <th>Borç</th>
                <th>Alacak</th>
              </tr>
            </thead>
            <tbody>
              ${rows.length ? rows.map((row) => `
                <tr>
                  <td>${esc(datePretty(row.date))}</td>
                  <td>${esc(moduleLabel(row.module))}</td>
                  <td>${esc(row.description)}</td>
                  <td>${esc(row.partnerName || "-")}</td>
                  <td>${esc(row.projectName || "-")}</td>
                  <td>${esc(money(row.debit))}</td>
                  <td>${esc(money(row.credit))}</td>
                </tr>
              `).join("") : `<tr><td colspan="7" class="muted">Filtreye uyan kayıt bulunamadı.</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderReportsV2() {
  const filters = getReportFilters();
  const rows = getFilteredReportRows(filters);
  const entries = getFilteredJournalEntries(filters);
  const summary = summarizeReportRows(rows);
  const analytics = buildReportAnalytics(filters, entries, rows);
  const partnerList = state.partners;
  const projectList = state.projects;
  const receivableTotal = analytics.aging.receivable.reduce((sum, bucket) => sum + bucket.amount, 0);
  const payableTotal = analytics.aging.payable.reduce((sum, bucket) => sum + bucket.amount, 0);
  const grossMargin = summary.credit > 0 ? ((summary.credit - summary.debit) / summary.credit) * 100 : 0;

  return `
    <div class="page-grid">
      <section class="module-card">
        <div class="section-label">Raporlar</div>
        <h2 class="section-title">Filtreli muhasebe ve operasyon raporu</h2>
        <p class="section-subtitle">
          Tarih aralığına göre satış, satınalma, fiş, tahsilat ve proje hareketlerini tek raporda toplayın.
        </p>

        <form class="form-grid three" data-form="report-filter">
          <div class="field">
            <label>Başlangıç</label>
            <input name="from" type="date" value="${esc(filters.from)}" required />
          </div>
          <div class="field">
            <label>Bitiş</label>
            <input name="to" type="date" value="${esc(filters.to)}" required />
          </div>
          <div class="field">
            <label>Modül</label>
            <select name="module">
              <option value="">Tümü</option>
              ${["ledger", "finance", "sales", "purchasing", "warehouse", "bank"].map((module) => `<option value="${module}" ${filters.module === module ? "selected" : ""}>${esc(moduleLabel(module))}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>Cari</label>
            <select name="partnerId">
              <option value="">Tümü</option>
              ${partnerList.map((partner) => `<option value="${esc(partner.id)}" ${filters.partnerId === partner.id ? "selected" : ""}>${esc(partner.name)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>Proje</label>
            <select name="projectId">
              <option value="">Tümü</option>
              ${projectList.map((project) => `<option value="${esc(project.id)}" ${filters.projectId === project.id ? "selected" : ""}>${esc(project.code)} - ${esc(project.name)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">Filtrele</button>
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="ghost-btn" type="button" id="clearReportFilters">Filtreleri Temizle</button>
          </div>
        </form>
      </section>

      <section class="form-grid four">
        <article class="metric-card">
          <div class="metric-label">Kayıt</div>
          <div class="metric-value">${esc(String(summary.count))}</div>
          <div class="metric-note">Filtreye uyan hareketler</div>
        </article>
        <article class="metric-card">
          <div class="metric-label">Borç Toplamı</div>
          <div class="metric-value">${esc(money(summary.debit))}</div>
          <div class="metric-note">Borç tarafı toplamı</div>
        </article>
        <article class="metric-card">
          <div class="metric-label">Alacak Toplamı</div>
          <div class="metric-value">${esc(money(summary.credit))}</div>
          <div class="metric-note">Alacak tarafı toplamı</div>
        </article>
        <article class="metric-card">
          <div class="metric-label">Brüt Marj</div>
          <div class="metric-value">${esc(grossMargin.toFixed(1))}%</div>
          <div class="metric-note">Borç / alacak dengesine göre</div>
        </article>
      </section>

      <section class="chart-grid">
        <article class="chart-card chart-wide">
          <div class="chart-head">
            <div>
              <div class="section-label">Trend</div>
              <h3 class="section-title">Aylık net hareket</h3>
            </div>
            <span class="pill">Borç - Alacak</span>
          </div>
          ${analytics.monthly.length ? renderTrendSvg(analytics.monthly.map((item) => ({ label: monthLabelFromISO(item.month), value: item.net }))) : `<div class="empty-state">Trend göstermek için yeterli veri yok.</div>`}
          <div class="report-bars" style="margin-top:14px;">
            ${analytics.monthly.length ? analytics.monthly.map((item) => `
              <div class="bar-row">
                <div class="bar-label">${esc(monthLabelFromISO(item.month))}</div>
                <div class="bar-track"><div class="bar-fill ${item.net >= 0 ? "positive" : "negative"}" style="width:${Math.max(8, Math.min(100, Math.abs(item.net) / Math.max(1, ...analytics.monthly.map((m) => Math.abs(m.net))) * 100))}%;"></div></div>
                <div class="${item.net >= 0 ? "success" : "danger"}">${esc(money(item.net))}</div>
              </div>
            `).join("") : ""}
          </div>
        </article>

        <article class="chart-card">
          <div class="chart-head">
            <div>
              <div class="section-label">Modül</div>
              <h3 class="section-title">Hareket dağılımı</h3>
            </div>
            <span class="pill">${esc(String(analytics.modules.length))} alt kırılım</span>
          </div>
          ${analytics.modules.length ? renderBarSeries(
            analytics.modules.slice(0, 6).map((item) => ({ label: item.label, value: item.net })),
            { labelKey: "label", valueKey: "value", formatValue: money, positiveOnly: false },
          ) : `<div class="empty-state">Modül dağılımı yok.</div>`}
        </article>

        <article class="chart-card">
          <div class="chart-head">
            <div>
              <div class="section-label">Vade</div>
              <h3 class="section-title">Açık alacak / borç</h3>
            </div>
            <span class="pill">Yaşlandırma</span>
          </div>
          ${renderBarSeries(
            analytics.agingLabels.map((label) => {
              const receivable = analytics.aging.receivable.find((bucket) => bucket.label === label) || { amount: 0 };
              const payable = analytics.aging.payable.find((bucket) => bucket.label === label) || { amount: 0 };
              return { label, value: receivable.amount - payable.amount };
            }),
            { labelKey: "label", valueKey: "value", formatValue: money, positiveOnly: false },
          )}
        </article>
      </section>

      <section class="report-card print-doc">
        <div class="section-head">
          <div>
            <div class="section-label">Yazdırılabilir belge</div>
            <h2 class="section-title">Filtreli rapor özeti</h2>
            <p class="section-subtitle">PDF ve yazdırma çıktısında tarih aralığına göre özetlenir.</p>
          </div>
          <span class="pill">Rapor özeti</span>
        </div>

        <div class="print-grid">
          <div><span class="muted">Başlangıç</span><strong>${esc(datePretty(filters.from))}</strong></div>
          <div><span class="muted">Bitiş</span><strong>${esc(datePretty(filters.to))}</strong></div>
          <div><span class="muted">Modül</span><strong>${esc(filters.module ? moduleLabel(filters.module) : "Tümü")}</strong></div>
          <div><span class="muted">Cari</span><strong>${esc(filters.partnerId ? (partnerById(filters.partnerId)?.name || "-") : "Tümü")}</strong></div>
          <div><span class="muted">Proje</span><strong>${esc(filters.projectId ? (projectById(filters.projectId)?.name || "-") : "Tümü")}</strong></div>
          <div><span class="muted">Kayıt</span><strong>${esc(String(summary.count))}</strong></div>
          <div><span class="muted">Borç</span><strong>${esc(money(summary.debit))}</strong></div>
          <div><span class="muted">Alacak</span><strong>${esc(money(summary.credit))}</strong></div>
          <div class="print-full"><span class="muted">Net</span><strong>${esc(money(summary.debit - summary.credit))}</strong></div>
        </div>

        <div class="form-grid three" style="margin-top:18px;">
          <article class="metric-card">
            <div class="metric-label">Açık Tahsilat</div>
            <div class="metric-value">${esc(money(receivableTotal))}</div>
            <div class="metric-note">Vadeli cari alacaklar</div>
          </article>
          <article class="metric-card">
            <div class="metric-label">Açık Ödeme</div>
            <div class="metric-value">${esc(money(payableTotal))}</div>
            <div class="metric-note">Vadeli cari borçlar</div>
          </article>
          <article class="metric-card">
            <div class="metric-label">Net Pozisyon</div>
            <div class="metric-value">${esc(money(receivableTotal - payableTotal))}</div>
            <div class="metric-note">Tahsilat eksi ödeme</div>
          </article>
        </div>

        <div class="table-wrap" style="margin-top:18px;">
          <table>
            <thead>
              <tr>
                <th>Ay</th>
                <th>Kayıt</th>
                <th>Borç</th>
                <th>Alacak</th>
                <th>Net</th>
              </tr>
            </thead>
            <tbody>
              ${analytics.monthly.length ? analytics.monthly.map((month) => `
                <tr>
                  <td>${esc(month.month)}</td>
                  <td>${esc(String(month.count))}</td>
                  <td>${esc(money(month.debit))}</td>
                  <td>${esc(money(month.credit))}</td>
                  <td>${esc(money(month.net))}</td>
                </tr>
              `).join("") : `<tr><td colspan="5" class="muted">Bu aralıkta aylık veri bulunamadı.</td></tr>`}
            </tbody>
          </table>
        </div>

        <div class="table-wrap" style="margin-top:18px;">
          <table>
            <thead>
              <tr>
                <th>Modül</th>
                <th>Kayıt</th>
                <th>Borç</th>
                <th>Alacak</th>
                <th>Net</th>
              </tr>
            </thead>
            <tbody>
              ${analytics.modules.length ? analytics.modules.map((item) => `
                <tr>
                  <td>${esc(item.label)}</td>
                  <td>${esc(String(item.count))}</td>
                  <td>${esc(money(item.debit))}</td>
                  <td>${esc(money(item.credit))}</td>
                  <td>${esc(money(item.net))}</td>
                </tr>
              `).join("") : `<tr><td colspan="5" class="muted">Modül kırılımı bulunamadı.</td></tr>`}
            </tbody>
          </table>
        </div>

        <div class="table-wrap" style="margin-top:18px;">
          <table>
            <thead>
              <tr>
                <th>Vade</th>
                <th>Alacak Adet</th>
                <th>Alacak Tutar</th>
                <th>Borç Adet</th>
                <th>Borç Tutar</th>
              </tr>
            </thead>
            <tbody>
              ${analytics.agingLabels.map((label) => {
                const receivable = analytics.aging.receivable.find((bucket) => bucket.label === label) || { count: 0, amount: 0 };
                const payable = analytics.aging.payable.find((bucket) => bucket.label === label) || { count: 0, amount: 0 };
                return `
                  <tr>
                    <td>${esc(label)}</td>
                    <td>${esc(String(receivable.count || 0))}</td>
                    <td>${esc(money(receivable.amount || 0))}</td>
                    <td>${esc(String(payable.count || 0))}</td>
                    <td>${esc(money(payable.amount || 0))}</td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>

        <div class="table-wrap" style="margin-top:18px;">
          <table>
            <thead>
              <tr>
                <th>Proje</th>
                <th>Bütçe Gelir</th>
                <th>Gerçek Gelir</th>
                <th>Gerçek Maliyet</th>
                <th>Kâr</th>
                <th>Marj</th>
              </tr>
            </thead>
            <tbody>
              ${analytics.projects.length ? analytics.projects.map((project) => {
                const profit = project.revenue - project.cost;
                const margin = project.revenue > 0 ? (profit / project.revenue) * 100 : 0;
                return `
                  <tr>
                    <td>${esc(project.code ? `${project.code} - ${project.name}` : project.name)}</td>
                    <td>${esc(money(project.budgetRevenue))}</td>
                    <td>${esc(money(project.revenue))}</td>
                    <td>${esc(money(project.cost))}</td>
                    <td>${esc(money(profit))}</td>
                    <td>${esc(margin.toFixed(1))}%</td>
                  </tr>
                `;
              }).join("") : `<tr><td colspan="6" class="muted">Proje kârlılık verisi bulunamadı.</td></tr>`}
            </tbody>
          </table>
        </div>

        <div class="table-wrap" style="margin-top:18px;">
          <table>
            <thead>
              <tr>
                <th>Cari</th>
                <th>Kayıt</th>
                <th>Borç</th>
                <th>Alacak</th>
                <th>Net</th>
              </tr>
            </thead>
            <tbody>
              ${analytics.partners.length ? analytics.partners.map((partner) => `
                <tr>
                  <td>${esc(partner.partnerName)}</td>
                  <td>${esc(String(partner.count))}</td>
                  <td>${esc(money(partner.debit))}</td>
                  <td>${esc(money(partner.credit))}</td>
                  <td>${esc(money(partner.net))}</td>
                </tr>
              `).join("") : `<tr><td colspan="5" class="muted">Cari yoğunluk verisi bulunamadı.</td></tr>`}
            </tbody>
          </table>
        </div>

        <div class="signature-grid">
          <div class="signature-box">Hazırlayan</div>
          <div class="signature-box">Kontrol</div>
          <div class="signature-box">Onay</div>
        </div>
      </section>

      <section class="table-card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Modül</th>
                <th>Açıklama</th>
                <th>Cari</th>
                <th>Proje</th>
                <th>Borç</th>
                <th>Alacak</th>
              </tr>
            </thead>
            <tbody>
              ${rows.length ? rows.map((row) => `
                <tr>
                  <td>${esc(datePretty(row.date))}</td>
                  <td>${esc(moduleLabel(row.module))}</td>
                  <td>${esc(row.description)}</td>
                  <td>${esc(row.partnerName || "-")}</td>
                  <td>${esc(row.projectName || "-")}</td>
                  <td>${esc(money(row.debit))}</td>
                  <td>${esc(money(row.credit))}</td>
                </tr>
              `).join("") : `<tr><td colspan="7" class="muted">Filtreye uyan kayıt bulunamadı.</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderUsers() {
  if (currentUser?.user?.role !== "admin") {
    return `
      <div class="page-grid">
        <section class="panel">
          <h2 class="section-title">Erişim kısıtlı</h2>
          <p class="section-subtitle">Kullanıcı yönetimi sadece admin rolüne açıktır.</p>
        </section>
      </div>
    `;
  }

  return `
    <div class="page-grid">
      <section class="form-grid three">
        <article class="metric-card">
          <div class="metric-label">Kullanıcı</div>
          <div class="metric-value">${esc(String(users.length))}</div>
          <div class="metric-note">Yetkili hesaplar</div>
        </article>
        <article class="metric-card">
          <div class="metric-label">Admin</div>
          <div class="metric-value">${esc(String((users || []).filter((u) => u.role === "admin").length))}</div>
          <div class="metric-note">Yönetici sayısı</div>
        </article>
        <article class="metric-card">
          <div class="metric-label">Oturum</div>
          <div class="metric-value">Aktif</div>
          <div class="metric-note">${esc(currentUser?.user?.display_name || "-")}</div>
        </article>
      </section>

      <section class="module-card">
        <div class="section-label">Yeni kullanıcı</div>
        <h2 class="section-title">Hesap oluştur</h2>
        <form class="form-grid three" data-form="user-create">
          <div class="field">
            <label>Kullanıcı adı</label>
            <input name="username" type="text" required />
          </div>
          <div class="field">
            <label>Ad Soyad</label>
            <input name="displayName" type="text" required />
          </div>
          <div class="field">
            <label>Rol</label>
            <select name="role" required>
              <option value="staff">staff</option>
              <option value="manager">manager</option>
              <option value="accountant">accountant</option>
              <option value="admin">admin</option>
            </select>
          </div>
          <div class="field">
            <label>Parola</label>
            <input name="password" type="password" required />
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">Kullanıcı Ekle</button>
          </div>
        </form>
      </section>

      <section class="table-card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Kullanıcı</th>
                <th>Ad</th>
                <th>Rol</th>
                <th>İşlem</th>
              </tr>
            </thead>
            <tbody>
              ${(users || [])
                .map(
                  (user) => `
                    <tr>
                      <td>${esc(String(user.id))}</td>
                      <td>${esc(user.username)}</td>
                      <td>${esc(user.display_name)}</td>
                      <td>${esc(user.role)}</td>
                      <td>
                        <div class="stack" style="gap:8px;">
                          <form class="form-grid three" data-form="user-update">
                            <input type="hidden" name="id" value="${esc(String(user.id))}" />
                            <div class="field">
                              <input name="username" type="text" value="${esc(user.username)}" />
                            </div>
                            <div class="field">
                              <input name="displayName" type="text" value="${esc(user.display_name)}" />
                            </div>
                            <div class="field">
                              <select name="role">
                                ${["staff", "manager", "accountant", "admin"]
                                  .map(
                                    (role) => `<option value="${role}" ${role === user.role ? "selected" : ""}>${role}</option>`,
                                  )
                                  .join("")}
                              </select>
                            </div>
                            <div class="field">
                              <button class="ghost-btn" type="submit">Güncelle</button>
                            </div>
                          </form>
                          <form class="form-grid three" data-form="user-password">
                            <input type="hidden" name="id" value="${esc(String(user.id))}" />
                            <div class="field">
                              <input name="password" type="password" placeholder="Yeni parola" required />
                            </div>
                            <div class="field">
                              <button class="ghost-btn" type="submit">Parola</button>
                            </div>
                            <div class="field">
                              <button class="ghost-btn danger-btn" type="button" data-delete-user="${esc(String(user.id))}" ${user.username === "admin" ? "disabled" : ""}>Sil</button>
                            </div>
                          </form>
                        </div>
                      </td>
                    </tr>
                  `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="module-card">
        <div class="section-label">Kendi hesabım</div>
        <h2 class="section-title">Parola değiştir</h2>
        <form class="form-grid three" data-form="self-password">
          <div class="field">
            <label>Mevcut parola</label>
            <input name="currentPassword" type="password" required />
          </div>
          <div class="field">
            <label>Yeni parola</label>
            <input name="nextPassword" type="password" required />
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">Parolayı Güncelle</button>
          </div>
        </form>
      </section>
    </div>
  `;
}

function renderWholePageHtmlForExport() {
  const titleMap = {
    sales: "SatÄ±ÅŸ FaturasÄ± PDF",
    delivery: "Ä°rsaliye PDF",
    progress: "HakediÅŸ PDF",
    reports: "Filtreli Rapor PDF",
  };
  const label = titleMap[state.activeTab] || "ERP PDF";
  return `<div class="pdf-page"><div class="empty-state">${esc(label)} iÃ§in yazdÄ±rÄ±labilir belge bulunamadÄ±.</div></div>`;
}

function getPrintableSectionForExport() {
  const map = {
    sales: "SatÄ±ÅŸ FaturasÄ± PDF",
    delivery: "Ä°rsaliye PDF",
    progress: "HakediÅŸ PDF",
    reports: "Filtreli Rapor PDF",
  };
  if (!map[state.activeTab]) return null;
  const section = document.querySelector(".print-doc");
  if (!section) return null;
  return { title: map[state.activeTab], html: section.outerHTML };
}

function renderProjectRow(project) {
  return `
    <tr>
      <td>${esc(project.name)}</td>
      <td>${esc(money(project.budgetRevenue))} / ${esc(money(project.budgetCost))}</td>
      <td><span class="chip">${esc(project.status)}</span></td>
    </tr>
  `;
}

function moduleLabel(module) {
  const map = {
    ledger: "Genel Muhasebe",
    finance: "Finans",
    sales: "Satış",
    purchasing: "Satınalma",
    warehouse: "Stok",
    bank: "Banka",
    checks: "Çek / Senet",
  };
  return map[module] || module;
}

function accountOptions() {
  return accountCatalog
    .map((account) => `<option value="${esc(account.id)}">${esc(account.code)} - ${esc(account.name)}</option>`)
    .join("");
}

function partnerOptions(type = "") {
  const filtered = type ? state.partners.filter((partner) => partner.type === type) : state.partners;
  return filtered
    .map((partner) => `<option value="${esc(partner.id)}">${esc(partner.name)} (${esc(partner.type)})</option>`)
    .join("");
}

function projectOptions() {
  return state.projects
    .map((project) => `<option value="${esc(project.id)}">${esc(project.code)} - ${esc(project.name)}</option>`)
    .join("");
}

function stockOptions() {
  return state.stockItems
    .map((item) => `<option value="${esc(item.id)}">${esc(item.code)} - ${esc(item.name)}</option>`)
    .join("");
}

function bankOptions() {
  return state.bankAccounts
    .map((account) => `<option value="${esc(account.id)}">${esc(account.code)} - ${esc(account.name)}</option>`)
    .join("");
}

function accountNet(accountId) {
  const account = accountById(accountId);
  if (!account) return 0;
  const balance = journalBalance(accountId);
  return account.normalSide === "debit" ? balance : balance;
}

function projectActuals(projectId) {
  return state.journalEntries.reduce(
    (totals, entry) => {
      if (entry.projectId !== projectId) return totals;
      for (const line of entry.lines) {
        const account = accountById(line.accountId);
        if (!account) continue;
        if (account.type === "income") totals.revenue += line.credit || 0;
        if (account.type === "expense") totals.expense += line.debit || 0;
      }
      return totals;
    },
    { revenue: 0, expense: 0 },
  );
}

function computeNetProfit() {
  const revenue = Math.max(0, accountNet("6000"));
  const expense =
    Math.max(0, accountNet("6210")) +
    Math.max(0, accountNet("6300")) +
    Math.max(0, accountNet("7400")) +
    Math.max(0, accountNet("7700"));
  return revenue - expense;
}
