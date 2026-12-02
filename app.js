import {renderManagement,wireManagement,managementSheets,resetManagementModule} from "./management-module.js";
import {createFirmSession} from "./firm-session.js";
import {buildXlsx} from "./xlsx-export.js";
import {renderHrModule,wireHrModule,hrExport,hrWorkbookSheets,resetHrModule} from "./hr-module.js";
const STORAGE_KEY = "atlas-construction-erp-v1";
const API_URL = "/api/state";
const REPORT_FILTER_KEY = "atlas-report-filters-v1";
const demoPartnerIds = new Set(["cust-ankara", "cust-tek", "sup-cim", "sup-demir"]);
const demoProjectIds = new Set(["prj-001", "prj-002"]);
const demoProjectCodes = new Set(["REN-2026-04"]);
const demoReferences = new Set(["SF-0001", "AF-0001", "HAVALE-001", "EFT-002"]);

const navItems = [
  {id:"management",label:"Mali Denetim",hint:"Birlesik mali kontrol ve mizan"},
  {id:"hr",label:"Personel ve Bordro",hint:"Personel, puantaj, iscilik"},
  { id: "tax", label: "Vergi / SGK", hint: "Beyan ve ödeme takibi" },
  { id: "control", label: "Kontrol Merkezi", hint: "Günlük vade takibi" },
  { id: "finance", label: "Kasa", hint: "Tahsilat / ödeme" },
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
  { id: "security", label: "Veri Güvenliği", hint: "Yedekleme ve doğrulama" },
  { id: "users", label: "Kullanıcılar", hint: "Yetki ve parola" },
];

const navGroups = [
  { label: "Yönetim", items: ["control", "tax", "reports", "management", "pnl"] },
  { label: "Finans", items: ["finance", "bank", "checks", "plans"], nested: true },
  { label: "Ticari İşlemler", items: ["sales", "purchasing", "partners"] },
  { label: "Operasyon", items: ["hr", "warehouse", "projects", "documents", "delivery", "progress"] },
  { label: "Sistem", items: ["users", "security"] },
];

const accountCatalog = [
  { id: "1000", code: "1000", name: "Kasa", type: "asset", normalSide: "debit" },
  { id: "1020", code: "1020", name: "Bankalar", type: "asset", normalSide: "debit" },
  { id: "1200", code: "1200", name: "Ticari Alacaklar", type: "asset", normalSide: "debit" },
  { id: "1530", code: "1530", name: "İnşaat Malzemeleri Stok", type: "asset", normalSide: "debit" },
  { id: "1910", code: "1910", name: "İndirilecek KDV", type: "asset", normalSide: "debit" },
  { id: "1930", code: "1930", name: "Peşin Ödenen Vergi ve Kesintiler", type: "asset", normalSide: "debit" },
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
  activeTab: "reports",
  demoCleaned: true,
  company: {
    name: "ERP PRO",
    currency: "TRY",
    numbering: {
      sales: { prefix: "SF", next: 1, padding: 4 },
      purchasing: { prefix: "AF", next: 1, padding: 4 },
      delivery: { prefix: "IRS", next: 1, padding: 4 },
      progress: { prefix: "HAK", next: 1, padding: 4 },
    },
  },
  partners: [],
  projects: [],
  documents: [],
  invoices: [],
  purchaseBills: [],
  journalEntries: [],
  paymentPlans: [],
  cashTransactions: [],
  cashBoxes: [],
  stockItems: [],
  stockMovements: [],
  bankAccounts: [],
  bankTransactions: [],
  checks: [],
  deliveryNotes: [],
  progressBills: [],
};

let state = clone(baseState);
let currentUser = null;
let users = [];
let appActionsWired = false;
const firmSession=createFirmSession();
let stateRevision = null;
let saveQueue = Promise.resolve();
const workspaceUi = {
  viewByTab: {},
  selectedByTab: {},
  openNavGroups: {},
  editingByTab: {},
  progressFormOpen: false,
  progressExpandedById: {},
  pnlDetailOpen: false,
};

wireActions();
wireManagement({refresh:render,notify:flash});
wireHrModule({getState:()=>state,getRole:()=>currentUser?.user?.role,save:persistState,refresh:render,notify:flash});
void bootstrap().catch(() => {
  flash("Sunucu verileri okunamadı. Veri güvenliği için kayıt durduruldu; bağlantıyı kontrol edip sayfayı yenileyin.", true);
});

async function bootstrap() {
  resetManagementModule();resetHrModule();
  await firmSession.initialize();
  if(firmSession.previewOnly && !document.getElementById("preview-notice")){const notice=document.createElement("div");notice.id="preview-notice";notice.className="preview-notice";notice.setAttribute("role","status");notice.textContent="TEST ORTAMI - Eski panelden bagimsizdir. Gercek mali veri girmeyin; deneme kayitlari kalici degildir.";document.body.prepend(notice);}
  currentUser = await fetchMe();
  if (!currentUser?.authenticated) {
    showAuthScreen();
    return;
  }

  hideAuthScreen();
  state = await loadState();
  users = currentUser?.user?.role === "admin" ? await fetchUsers() : [];
  render();
}

function todayISO() {
  return new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
}

function addDays(dateISO, days) {
  const date = new Date(`${dateISO}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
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
  return normalizeState({ ...clone(baseState), ...remote });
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
  nextState.cashBoxes ??= clone(baseState.cashBoxes || []);
  nextState.stockItems ??= [];
  nextState.stockMovements ??= [];
  nextState.bankAccounts ??= [];
  nextState.bankTransactions ??= [];
  nextState.checks ??= [];
  nextState.deliveryNotes ??= [];
  nextState.progressBills ??= [];
  nextState.activeTab ??= "reports";
  if (nextState.activeTab === "ledger" || nextState.activeTab === "dashboard") nextState.activeTab = "reports";
  nextState.company ??= { name: "ERP PRO", currency: "TRY" };
  nextState.company.numbering ??= {};
  nextState.company.numbering.sales ??= { prefix: "SF", next: 1, padding: 4 };
  nextState.company.numbering.purchasing ??= { prefix: "AF", next: 1, padding: 4 };
  nextState.company.numbering.delivery ??= { prefix: "IRS", next: 1, padding: 4 };
  nextState.company.numbering.progress ??= { prefix: "HAK", next: 1, padding: 4 };
  return nextState;
}

function removeDemoRecords(nextState) {
  const demoInvoiceIds = new Set(
    (nextState.invoices || [])
      .filter((invoice) => demoPartnerIds.has(invoice.customerId) || demoProjectIds.has(invoice.projectId) || demoReferences.has(invoice.number))
      .map((invoice) => invoice.id),
  );
  const demoBillIds = new Set(
    (nextState.purchaseBills || [])
      .filter((bill) => demoPartnerIds.has(bill.supplierId) || demoProjectIds.has(bill.projectId) || demoReferences.has(bill.number))
      .map((bill) => bill.id),
  );

  nextState.partners = (nextState.partners || []).filter((partner) => !demoPartnerIds.has(partner.id));
  nextState.projects = (nextState.projects || []).filter((project) => !demoProjectIds.has(project.id) && !demoProjectCodes.has(project.code));
  nextState.documents = (nextState.documents || []).filter((document) => !demoProjectIds.has(document.relatedId) && document.id !== "doc-001");
  nextState.invoices = (nextState.invoices || []).filter((invoice) => !demoInvoiceIds.has(invoice.id));
  nextState.purchaseBills = (nextState.purchaseBills || []).filter((bill) => !demoBillIds.has(bill.id));
  nextState.journalEntries = (nextState.journalEntries || []).filter(
    (entry) => !demoPartnerIds.has(entry.partnerId) && !demoProjectIds.has(entry.projectId) && !demoReferences.has(entry.reference),
  );
  nextState.paymentPlans = (nextState.paymentPlans || []).filter(
    (plan) => !demoPartnerIds.has(plan.partnerId) && !demoProjectIds.has(plan.projectId) && !demoInvoiceIds.has(plan.sourceId) && !demoBillIds.has(plan.sourceId),
  );
  nextState.cashTransactions = (nextState.cashTransactions || []).filter((tx) => !demoPartnerIds.has(tx.partnerId) && !demoReferences.has(tx.reference));
  nextState.cashBoxes = (nextState.cashBoxes || []).filter((box) => box.id !== "cash-main");
  nextState.bankAccounts = (nextState.bankAccounts || []).filter((account) => account.id !== "bank-1");
  nextState.demoCleaned = true;
}

function persistState() {
  firmSession.markDirty();
  const snapshot = JSON.stringify(state);
  const pending = saveQueue.then(() => saveSnapshot(snapshot));
  saveQueue = pending.catch(() => false);
  return pending;
}

async function saveSnapshot(snapshot) {
  try {
    if(firmSession.enabled)return await firmSession.save(JSON.parse(snapshot));
    localStorage.setItem(STORAGE_KEY, snapshot);
    if (!stateRevision) throw new Error("Sunucu sürümü eksik");
    const response = await fetch(API_URL, {
      method: "PUT",
      headers: { "content-type": "application/json", "If-Match": stateRevision },
      body: snapshot,
    });
    if (response.status === 412) {
      stateRevision = null;
      throw new Error("Başka bir oturum kayıtları değiştirdi");
    }
    if (!response.ok) throw new Error("Sunucu kaydı başarısız: " + response.status);
    stateRevision = response.headers.get("ETag");
  } catch {
    flash("Değişiklikler sunucuya kaydedilemedi. Bu cihazdaki kopya korundu; sayfayı kapatmadan tekrar kaydedin.", true);
    return false;
  }
  return true;
}

async function fetchState() {
  if(firmSession.enabled)return firmSession.read();
  const response = await fetch(API_URL, {cache:"no-store"});
  if (!response.ok) throw new Error("State unavailable");
  const snapshot = await response.json();
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) throw new Error("Invalid snapshot");
  stateRevision = response.headers.get("ETag");
  return snapshot;
}

async function fetchMe() {
  if(firmSession.enabled)return firmSession.me();
  try {
    const response = await fetch("/api/me");
    if (!response.ok) return { authenticated: false };
    return await response.json();
  } catch {
    return { authenticated: false };
  }
}

async function login(username, password) {
  if(firmSession.enabled)return firmSession.login(username,password);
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
  resetManagementModule();resetHrModule();
  if(firmSession.enabled)return firmSession.logout();
  await fetch("/api/logout", { method: "POST" });
}

async function fetchUsers() {
  if(firmSession.enabled)return [];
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
      const totals = entry.partnerId
        ? postingLinesTotalByAccounts(entry.lines, ["1200", "3200"])
        : postingLinesTotal(entry.lines);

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

function selectedOption(value, currentValue) {
  return String(value ?? "") === String(currentValue ?? "") ? " selected" : "";
}

function progressStatusLabel(status) {
  const labels = {
    taslak: "Taslak",
    onay_bekliyor: "Onay Bekliyor",
    onaylandi: "Onaylandı / Faturalaştı",
    onay: "Onaylandı",
    kesildi: "Kesildi",
  };
  return labels[status] || status || "Taslak";
}

function progressByInvoice(invoice) {
  if (!invoice) return null;
  return state.progressBills.find((bill) => bill.id === invoice.sourceId || bill.invoiceId === invoice.id || bill.invoiceNumber === invoice.number) || null;
}

function invoiceSourceLabel(invoice) {
  if (invoice?.sourceType === "progress_bill") return "Hakediş";
  return "Satış";
}

function invoiceDetailSummary(invoice) {
  const progress = progressByInvoice(invoice);
  if (!progress) return invoice?.description || "-";
  return `${progress.number} / ${progressStatusLabel(progress.status)} / Net tahsilat ${money(progress.total)}`;
}

function sameText(a, b) {
  return String(a || "").trim().toLocaleLowerCase("tr-TR") === String(b || "").trim().toLocaleLowerCase("tr-TR");
}

function movementBelongsToPartner(record, partner, idKeys = ["partnerId"], nameKeys = ["partnerName"]) {
  if (!record || !partner) return false;
  if (idKeys.some((key) => record[key] && record[key] === partner.id)) return true;
  return nameKeys.some((key) => record[key] && sameText(record[key], partner.name));
}

function journalEntryBelongsToPartner(entry, partner) {
  if (!entry || !partner) return false;
  if (entry.partnerId && entry.partnerId === partner.id) return true;
  if (entry.reference) {
    const linkedSales = state.invoices.find((invoice) => invoice.number === entry.reference);
    if (linkedSales?.customerId === partner.id) return true;
    const linkedPurchase = state.purchaseBills.find((bill) => bill.number === entry.reference);
    if (linkedPurchase?.supplierId === partner.id) return true;
    const linkedProgress = state.progressBills.find((bill) => bill.number === entry.reference || bill.invoiceNumber === entry.reference);
    if (linkedProgress?.customerId === partner.id) return true;
  }
  return (entry.lines || []).some((line) => {
    if (line.accountId !== "1200" && line.accountId !== "3200") return false;
    return sameText(line.note, partner.name);
  });
}

function partnerMovements(partnerOrId) {
  const partner = typeof partnerOrId === "string" ? partnerById(partnerOrId) : partnerOrId;
  if (!partner) return [];
  const rows = [];
  for (const invoice of state.invoices.filter((item) => movementBelongsToPartner(item, partner, ["customerId", "partnerId"], ["customerName", "partnerName"]))) {
    const linkedPartner = partnerById(invoice.customerId);
    rows.push({
      id: `invoice-${invoice.id}`,
      date: invoice.date,
      type: invoice.sourceType === "progress_bill" ? "Hakediş Faturası" : "Satış Faturası",
      description: invoice.description || invoice.number,
      reference: invoice.number,
      debit: invoice.total || 0,
      credit: 0,
      detail: `${invoiceDetailSummary(invoice)} / Cari: ${linkedPartner?.name || invoice.customerName || partner.name}`,
    });
  }
  for (const bill of state.purchaseBills.filter((item) => movementBelongsToPartner(item, partner, ["supplierId", "partnerId"], ["supplierName", "partnerName"]))) {
    rows.push({
      id: `purchase-${bill.id}`,
      date: bill.date,
      type: "Alış Faturası",
      description: bill.description || bill.number,
      reference: bill.number,
      debit: 0,
      credit: bill.total || 0,
      detail: "Tedarikçi borcu",
    });
  }
  for (const tx of state.cashTransactions.filter((item) => movementBelongsToPartner(item, partner))) {
    rows.push({
      id: `cash-${tx.id}`,
      date: tx.date,
      type: tx.direction === "collection" ? "Tahsilat" : "Ödeme",
      description: tx.note || tx.cashBoxName || "Kasa hareketi",
      reference: tx.reference || "-",
      debit: tx.direction === "payment" ? tx.amount || 0 : 0,
      credit: tx.direction === "collection" ? tx.amount || 0 : 0,
      detail: tx.cashBoxName || tx.cashAccount || "-",
    });
  }
  for (const plan of state.paymentPlans.filter((item) => movementBelongsToPartner(item, partner))) {
    rows.push({
      id: `plan-${plan.id}`,
      date: plan.date,
      type: plan.direction === "receivable" ? "Alacak Planı" : "Borç Planı",
      description: plan.title,
      reference: plan.sourceType || "-",
      debit: plan.direction === "receivable" ? plan.amount || 0 : 0,
      credit: plan.direction === "payable" ? plan.amount || 0 : 0,
      detail: `Açık: ${money(planOpenAmount(plan))}`,
    });
  }
  return rows.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}

function findById(collection, id) {
  return (collection || []).find((item) => item.id === id) || null;
}

function upsertById(collection, item, preferFront = true) {
  const index = collection.findIndex((entry) => entry.id === item.id);
  if (index >= 0) {
    collection[index] = { ...collection[index], ...item };
    return collection[index];
  }
  if (preferFront) collection.unshift(item);
  else collection.push(item);
  return item;
}

function removeById(collection, id) {
  const index = collection.findIndex((entry) => entry.id === id);
  if (index < 0) return null;
  return collection.splice(index, 1)[0];
}

function beginEdit(type, id) {
  workspaceUi.editingByTab[state.activeTab] = { type, id };
}

function clearEdit(tab = state.activeTab) {
  delete workspaceUi.editingByTab[tab];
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

function postingLinesTotalByAccounts(lines, accountIds) {
  const targetAccounts = new Set(accountIds || []);
  return (lines || []).reduce(
    (totals, line) => {
      if (!targetAccounts.has(line.accountId)) return totals;
      totals.debit += line.debit || 0;
      totals.credit += line.credit || 0;
      return totals;
    },
    { debit: 0, credit: 0 },
  );
}

function createJournalEntry({ date, source, module, description, lines, partnerId = null, projectId = null, reference = "" }) {
  const normalizedLines = (lines || [])
    .map((line) => ({
      accountId: line.accountId,
      debit: round2(num(line.debit || 0)),
      credit: round2(num(line.credit || 0)),
      note: line.note || "",
    }))
    .filter((line) => line.accountId && (line.debit > 0 || line.credit > 0));

  if (!normalizedLines.length) return null;

  const debit = round2(normalizedLines.reduce((sum, line) => sum + line.debit, 0));
  const credit = round2(normalizedLines.reduce((sum, line) => sum + line.credit, 0));
  if (Math.abs(debit - credit) > 0.01) {
    console.warn("Dengesiz muhasebe fişi atlandı.", { source, reference, debit, credit });
    return null;
  }

  const entry = {
    id: uid("jnl"),
    date: date || todayISO(),
    source: source || "manual",
    module: module || "ledger",
    description: description || "",
    partnerId: partnerId || "",
    projectId: projectId || "",
    reference: reference || "",
    lines: normalizedLines,
  };

  const existingIndex =
    entry.reference && entry.source
      ? state.journalEntries.findIndex((item) => item.source === entry.source && item.reference === entry.reference)
      : -1;

  if (existingIndex >= 0) {
    entry.id = state.journalEntries[existingIndex].id;
    state.journalEntries[existingIndex] = entry;
  } else {
    state.journalEntries.unshift(entry);
  }

  return entry;
}

function hasJournalEntry(source, reference) {
  return Boolean(source && reference && state.journalEntries.some((entry) => entry.source === source && entry.reference === reference));
}

function syncSalesInvoiceJournal(invoice) {
  if (!invoice?.number) return null;
  const customer = partnerById(invoice.customerId);
  const net = round2(num(invoice.net));
  const vat = round2(num(invoice.vat));
  const total = round2(num(invoice.total || net + vat));
  const deduction = round2(num(invoice.vatWithholdingAmount || 0) + num(invoice.withholdingAmount || 0));

  return createJournalEntry({
    date: invoice.date || todayISO(),
    source: invoice.sourceType === "progress_bill" ? "progress_bill" : "sales_invoice",
    module: "sales",
    description: invoice.description || `Satış faturası ${invoice.number}`,
    partnerId: invoice.customerId || "",
    projectId: invoice.projectId || "",
    reference: invoice.number,
    lines: [
      { accountId: "1200", debit: total, note: customer?.name || invoice.customerName || "" },
      ...(deduction > 0 ? [{ accountId: "1930", debit: deduction, note: "KDV tevkifat / stopaj kesintisi" }] : []),
      { accountId: "6000", credit: net, note: invoice.sourceType === "progress_bill" ? "Hakediş geliri" : "Net satış" },
      { accountId: "3910", credit: vat, note: "KDV" },
    ],
  });
}

function syncPurchaseBillJournal(bill) {
  if (!bill?.number) return null;
  const supplier = partnerById(bill.supplierId);
  const net = round2(num(bill.net));
  const vat = round2(num(bill.vat));
  const total = round2(num(bill.total || net + vat));

  return createJournalEntry({
    date: bill.date || todayISO(),
    source: "purchase_bill",
    module: "purchasing",
    description: bill.description || `Satınalma faturası ${bill.number}`,
    partnerId: bill.supplierId || "",
    projectId: bill.projectId || "",
    reference: bill.number,
    lines: [
      { accountId: bill.expenseAccount || "6210", debit: net, note: bill.description || supplier?.name || "" },
      { accountId: "1910", debit: vat, note: "İndirilecek KDV" },
      { accountId: "3200", credit: total, note: supplier?.name || bill.supplierName || "" },
    ],
  });
}

function syncMissingInvoiceJournals() {
  let changed = false;
  for (const invoice of state.invoices || []) {
    const source = invoice.sourceType === "progress_bill" ? "progress_bill" : "sales_invoice";
    if (invoice.number && !hasJournalEntry(source, invoice.number)) {
      const entry = syncSalesInvoiceJournal(invoice);
      if (entry) changed = true;
    }
  }
  for (const bill of state.purchaseBills || []) {
    if (bill.number && !hasJournalEntry("purchase_bill", bill.number)) {
      const entry = syncPurchaseBillJournal(bill);
      if (entry) changed = true;
    }
  }
  return changed;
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
  if (payload.id) {
    const invoice = findById(state.invoices, payload.id);
    if (!invoice) throw new Error("Fatura bulunamadı.");
    const updatedInvoice = upsertById(state.invoices, {
      ...invoice,
      date: payload.date,
      customerId: customer.id,
      customerName: customer.name,
      projectId: project?.id || "",
      description: payload.description,
      net,
      vatRate,
      vat,
      total,
      dueDate: payload.dueDate,
    });
    syncSalesInvoiceJournal(updatedInvoice);
    return updatedInvoice;
  }
  const invoice = {
    id: uid("inv"),
    date: payload.date,
    number: payload.number || nextSeriesNumber("sales"),
    customerId: customer.id,
    customerName: customer.name,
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

  syncSalesInvoiceJournal(invoice);
  return invoice;
  createJournalEntry({
    date: invoice.date,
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
  if (payload.id) {
    const bill = findById(state.purchaseBills, payload.id);
    if (!bill) throw new Error("Fatura bulunamadı.");
    const updatedBill = upsertById(state.purchaseBills, {
      ...bill,
      date: payload.date,
      supplierId: supplier.id,
      supplierName: supplier.name,
      projectId: project?.id || "",
      description: payload.description,
      expenseAccount,
      net,
      vatRate,
      vat,
      total,
      dueDate: payload.dueDate,
    });
    syncPurchaseBillJournal(updatedBill);
    return updatedBill;
  }

  const bill = {
    id: uid("bill"),
    date: payload.date,
    number: payload.number || nextSeriesNumber("purchasing"),
    supplierId: supplier.id,
    supplierName: supplier.name,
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

  syncPurchaseBillJournal(bill);
  return bill;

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

function addCashBox(payload) {
  upsertById(state.cashBoxes, {
    id: payload.id || uid("cashbox"),
    code: payload.code,
    name: payload.name,
    accountId: payload.accountId || "1000",
    currency: payload.currency || state.company.currency || "TRY",
    openingBalance: num(payload.openingBalance),
  });
}

function addPartner(payload) {
  upsertById(state.partners, {
    id: payload.id || uid("prt"),
    type: payload.type || "customer",
    name: payload.name,
  });
}

function postPayment(payload) {
  const partner = partnerById(payload.partnerId);
  if (!partner) throw new Error("Cari seçimi gerekli.");

  const amount = num(payload.amount);
  const cashBox = payload.cashBoxId ? state.cashBoxes.find((box) => box.id === payload.cashBoxId) : null;
  const cashAccount = cashBox?.accountId || payload.cashAccount;
  const direction = payload.direction;
  const note = payload.note || "";
  if (payload.id) {
    upsertById(state.cashTransactions, {
      id: payload.id,
      date: payload.date,
      direction,
      partnerId: partner.id,
      partnerName: partner.name,
      cashAccount,
      cashBoxId: cashBox?.id || "",
      cashBoxName: cashBox?.name || "",
      amount,
      reference: payload.reference || "",
      note,
      unmatchedAmount: findById(state.cashTransactions, payload.id)?.unmatchedAmount || 0,
    });
    return;
  }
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
    cashBoxId: cashBox?.id || "",
    cashBoxName: cashBox?.name || "",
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
  upsertById(state.projects, {
    id: payload.id || uid("prj"),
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
  if (payload.taxCompany) {
    const company = payload.taxCompany, period = payload.taxPeriod, kind = payload.taxKind, stage = payload.taxStage;
    if (!["BİNYAPI","ETM"].includes(company) || !/^\d{4}-(?:0[1-9]|1[0-2]|Q[1-4]|Y)$/.test(period) ||
        !["KDV","KDV-2","MUHSGK","SGK primi","Geçici vergi","Kurumlar vergisi","Diğer"].includes(kind) ||
        !["Beyanname","Tahakkuk","Ödeme"].includes(stage)) throw new Error("Firma, dönem veya yükümlülük bilgisi geçersiz.");
    const reference = [company,period,kind,stage].join(" | ");
    if (state.documents.some(d=>d.id!==payload.id && ["vergi","sgk"].includes(d.type) && d.relatedId===reference)) throw new Error("Bu yükümlülük görevi zaten kayıtlı.");
    payload = {...payload, relatedId:reference, title:kind+" - "+stage, type:kind==="SGK primi"?"sgk":"vergi"};
  }
  upsertById(state.documents, {
    id: payload.id || uid("doc"),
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

  const existing = findById(state.paymentPlans, payload.id);
  upsertById(state.paymentPlans, {
    id: payload.id || uid("plan"),
    title: payload.title,
    direction: payload.direction,
    partnerId: partner.id,
    partnerName: partner.name,
    projectId: payload.projectId || "",
    sourceType: existing?.sourceType || "manual",
    sourceId: existing?.sourceId || "",
    date: payload.date,
    dueDate: payload.dueDate,
    amount: num(payload.amount),
    paidAmount: existing?.paidAmount || 0,
    allocations: existing?.allocations || [],
    status: existing?.status || "open",
    notes: payload.notes || "",
  });
}

function addStockItem(payload) {
  upsertById(state.stockItems, {
    id: payload.id || uid("stk"),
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
    id: payload.id || uid("mov"),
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

  if (payload.id) {
    upsertById(state.stockMovements, movement);
    return;
  }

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
    const isIncrease = payload.type === "adjust_up" || payload.type === "adjustment_in";
    item.quantity = item.quantity + (isIncrease ? quantity : -quantity);
    createJournalEntry({
      date: payload.date,
      source: "stock_adjustment",
      module: "warehouse",
      description: payload.note || `Stok düzeltme - ${item.name}`,
      projectId: movement.projectId,
      lines: [
        {
          accountId: isIncrease ? "1530" : "7400",
          debit: totalCost,
          note: item.name,
        },
        {
          accountId: isIncrease ? "7400" : "1530",
          credit: totalCost,
          note: "Stok düzeltme",
        },
      ],
    });
  }

  state.stockMovements.unshift(movement);
}

function addBankAccount(payload) {
  upsertById(state.bankAccounts, {
    id: payload.id || uid("bank"),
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
  if (payload.id) {
    upsertById(state.bankTransactions, {
      id: payload.id,
      date: payload.date,
      bankAccountId: bankAccount.id,
      bankAccountName: bankAccount.name,
      direction,
      amount,
      reference: payload.reference || "",
      note: payload.note || "",
      projectId: payload.projectId || "",
    });
    return;
  }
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
  upsertById(state.checks, {
    id: payload.id || uid("chk"),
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
  const vatWithholdingNumerator = num(payload.vatWithholdingNumerator || 4);
  const vatWithholdingDenominator = num(payload.vatWithholdingDenominator || 10) || 10;
  const vatWithholdingRate = vatWithholdingDenominator > 0 ? vatWithholdingNumerator / vatWithholdingDenominator : 0;
  const vatWithholdingAmount = round2(vat * vatWithholdingRate);
  const isMultiYear = payload.isMultiYear === "on" || payload.isMultiYear === "true";
  const withholdingRate = isMultiYear ? num(payload.withholdingRate || 5) : 0;
  const withholdingAmount = round2(amount * (withholdingRate / 100));
  const grossTotal = round2(amount + vat);
  const total = round2(grossTotal - vatWithholdingAmount - withholdingAmount);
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
    vatWithholdingNumerator,
    vatWithholdingDenominator,
    vatWithholdingRate,
    vatWithholdingAmount,
    isMultiYear,
    withholdingRate,
    withholdingAmount,
    grossTotal,
    total,
    status: payload.status || "taslak",
    dueDate: payload.dueDate || payload.date,
    approvedAt: "",
    invoiceId: "",
    invoiceNumber: "",
    note: payload.note || "",
  };

  state.progressBills.unshift(bill);
}

function approveProgressBill(id) {
  const bill = findById(state.progressBills, id);
  if (!bill) throw new Error("Hakediş kaydı bulunamadı.");
  if (bill.invoiceId) throw new Error("Bu hakediş zaten faturaya çevrilmiş.");
  const project = projectById(bill.projectId);
  const customer = partnerById(bill.customerId);
  if (!project) throw new Error("Hakedişin bağlı projesi bulunamadı.");
  if (!customer) throw new Error("Hakedişin bağlı carisi bulunamadı.");

  const invoice = {
    id: uid("inv"),
    date: todayISO(),
    number: nextSeriesNumber("sales"),
    customerId: customer.id,
    customerName: customer.name,
    projectId: project.id,
    description: `Hakediş faturası ${bill.number}`,
    net: bill.amount,
    vatRate: bill.vatRate,
    vat: bill.vat,
    total: bill.total,
    grossTotal: bill.grossTotal || round2(bill.amount + bill.vat),
    vatWithholdingAmount: bill.vatWithholdingAmount || 0,
    withholdingAmount: bill.withholdingAmount || 0,
    dueDate: bill.dueDate || addDays(todayISO(), 30),
    status: "open",
    sourceType: "progress_bill",
    sourceId: bill.id,
  };

  state.invoices.unshift(invoice);

  createJournalEntry({
    date: invoice.date,
    source: "progress_bill",
    module: "sales",
    description: bill.note || `Hakediş - ${project.name}`,
    partnerId: customer.id,
    projectId: project.id,
    reference: invoice.number,
    lines: [
      { accountId: "1200", debit: bill.total, note: customer.name },
      ...((bill.vatWithholdingAmount || 0) || (bill.withholdingAmount || 0)
        ? [{ accountId: "1930", debit: round2((bill.vatWithholdingAmount || 0) + (bill.withholdingAmount || 0)), note: "KDV tevkifat / stopaj kesintisi" }]
        : []),
      { accountId: "6000", credit: bill.amount, note: "Hakediş geliri" },
      { accountId: "3910", credit: bill.vat, note: "KDV" },
    ],
  });

  bill.status = "onaylandi";
  bill.approvedAt = todayISO();
  bill.invoiceId = invoice.id;
  bill.invoiceNumber = invoice.number;
  return invoice;
}

function hydrateSeedCollections() {
  const seedKeys = ["partners", "projects", "documents", "stockItems", "bankAccounts", "checks"];
  for (const key of seedKeys) {
    if (!Array.isArray(baseState[key])) continue;
    if (!Array.isArray(state[key]) || state[key].length === 0) {
      state[key] = clone(baseState[key]);
      continue;
    }
    const existingIds = new Set(state[key].map((item) => item.id).filter(Boolean));
    for (const seedItem of baseState[key]) {
      if (seedItem.id && !existingIds.has(seedItem.id)) {
        state[key].push(clone(seedItem));
      }
    }
  }
}

function seedIfEmpty() {
  if (state.demoCleaned) return;
  if (state.journalEntries.length > 0) return;
  const hasUserTransactions = [
    state.invoices,
    state.purchaseBills,
    state.paymentPlans,
    state.cashTransactions,
    state.stockMovements,
    state.bankTransactions,
    state.progressBills,
  ].some((collection) => Array.isArray(collection) && collection.length > 0);

  if (hasUserTransactions) {
    hydrateSeedCollections();
    return;
  }

  hydrateSeedCollections();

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

  try {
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
  } catch (error) {
    console.warn("Demo veri oluşturma atlandı.", error);
  }

  void saveState();
}

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function wireActions() {
  // Template selection only populates the draft; no record is created until submission.
  if (appActionsWired) return;
  appActionsWired = true;
  document.addEventListener("click", async event=>{
    const button=event.target.closest("[data-audit-load]");
    if(!button || currentUser?.user?.role!=="admin") return;
    const target=document.querySelector("[data-audit-results]");
    if(!target) return;
    button.disabled=true;
    target.textContent="İşlem geçmişi yükleniyor...";
    try{
      const response=await fetch("/api/audit",{credentials:"same-origin",cache:"no-store"});
      if(!response.ok) throw new Error("İşlem geçmişi alınamadı.");
      const data=await response.json();
      const events=Array.isArray(data.events)?data.events:[];
      const labels={"/api/state":"Veri güncelleme","/api/bootstrap":"Başlangıç verisi","/api/reset":"Sıfırlama","/api/users":"Kullanıcı yönetimi","/api/users/password":"Kullanıcı parolası","/api/me/password":"Parola değiştirme","/api/backup":"Yedek indirme"};
      target.innerHTML=`<p>${data.durable?"Dosya tabanlı günlük; kayıt garantisi yoktur.":"Geçici ortam: günlük kalıcı değildir."}</p>
      <div class="form-grid three"><div class="field"><label>Başlangıç tarihi</label><input type="date" data-audit-from></div><div class="field"><label>Bitiş tarihi</label><input type="date" data-audit-to></div>
      <div class="field"><label>Kullanıcı kimliği</label><input data-audit-user></div>
      <div class="field"><label>İşlem</label><select data-audit-path><option value="">Tümü</option>${Object.entries(labels).map(([k,v])=>`<option value="${esc(k)}">${esc(v)}</option>`).join("")}</select></div>
      <div class="field"><label>Sonuç</label><select data-audit-status><option value="">Tümü</option><option value="ok">Başarılı</option><option value="error">Başarısız</option></select></div></div>
      <p data-audit-count role="status"></p><div class="table-wrap"><table><thead><tr><th>Tarih / saat (TSİ)</th><th>Kullanıcı</th><th>Rol</th><th>İşlem</th><th>HTTP</th></tr></thead><tbody data-audit-body></tbody></table></div>`;
      const q=k=>target.querySelector("[data-audit-"+k+"]");
      const date=e=>{const d=new Date(e.at);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"}).format(d):"";};
      const renderRows=()=>{
        const rows=events.filter(e=>{const day=date(e).slice(0,10),ok=e.status>=200&&e.status<300;return (!q("from").value||day>=q("from").value)&&(!q("to").value||day<=q("to").value)&&(!q("user").value||String(e.actor?.id??"").includes(q("user").value.trim()))&&(!q("path").value||e.path===q("path").value)&&(!q("status").value||(q("status").value==="ok"?ok:!ok));});
        q("count").textContent=rows.length+" / "+events.length+" işlem";
        q("body").innerHTML=rows.map(e=>`<tr><td>${esc(date(e)||"-")}</td><td>${esc(e.actor?.id??"-")}</td><td>${esc(e.actor?.role??"-")}</td><td>${esc((labels[e.path]||e.path)+" / "+e.method)}</td><td>${esc(e.status)} · ${e.status>=200&&e.status<300?"Başarılı":"Başarısız"}</td></tr>`).join("")||'<tr><td colspan="5">Kayıt yok.</td></tr>';
      };
      for(const key of ["from","to","user","path","status"]) q(key).addEventListener("input",renderRows);
      renderRows();
    }catch(error){target.textContent=error.message;}finally{button.disabled=false;}
  });

  document.addEventListener("change", async event => {
    if (!event.target.matches("[data-backup-validate]") || currentUser?.user?.role !== "admin") return;
    const input=event.target, file=input.files?.[0], output=document.getElementById("backup-validation-result");
    if (!file || !output) return;
    try {
      if(file.size>50*1024*1024) throw new Error("Dosya 50 MB sınırını aşıyor.");
      const data=JSON.parse(await file.text());
      if(data?.format!=="atlas-erp-state-backup" || data.version!==1 || !data.state || typeof data.state!=="object" || Array.isArray(data.state)) throw new Error("Desteklenen yedek biçimi değil.");
      const keys=Object.keys(baseState).filter(k=>Array.isArray(baseState[k]));
      const invalid=keys.filter(k=>!Array.isArray(data.state[k]));
      if(invalid.length) throw new Error("Eksik veya geçersiz kayıt listeleri: "+invalid.join(", "));
      const response=await fetch("/api/state",{credentials:"same-origin",cache:"no-store"});
      if(!response.ok) throw new Error("Sunucu kayıtları okunamadı.");
      const live=await response.json();
      const lines=["Yedek tarihi: "+String(data.createdAt||"Belirsiz"),"Mevcut / Yedek / Fark"];
      const warnings=[];
      for(const k of keys){
        if(!Array.isArray(live[k])) throw new Error("Sunucu kayıt listesi eksik: "+k);
        const rows=data.state[k], ids=new Set();
        for(const row of rows){
          if(!row || typeof row!=="object" || Array.isArray(row)){warnings.push(k+": geçersiz kayıt");continue;}
          if(row.id===undefined || row.id===null || row.id===""){warnings.push(k+": kimliksiz kayıt");continue;}
          const id=String(row.id);
          if(ids.has(id)) warnings.push(k+": mükerrer kimlik");
          ids.add(id);
        }
        const diff=rows.length-live[k].length;
        lines.push(k+": "+live[k].length+" / "+rows.length+" / "+(diff>0?"+":"")+diff);
      }
      const audit = auditBackupFinancialState(data.state);
      lines.push("Mali kontrol bulgusu: "+audit.length);
      warnings.push(...audit);
      if(data.state.company?.name!==live.company?.name) warnings.push("Firma adı farklı veya eksik.");
      if(data.state.company?.currency!==live.company?.currency) warnings.push("Para birimi farklı veya eksik.");
      output.textContent=(warnings.length?"Uyarılar mevcut.":"Yapısal karşılaştırma tamamlandı.")+"\n"+lines.join("\n")+"\n"+warnings.slice(0,30).join("\n")+"\nMuhasebe bütünlüğü doğrulanmadı; hiçbir kayıt değiştirilmedi.";

    } catch(error) { output.textContent="Ön kontrol başarısız: "+error.message; }
  });

  document.addEventListener("change", event => {
    const select = event.target.closest("[data-tax-template]");
    if (!select || state.activeTab !== "tax" || !select.value) return;
    const record = state.documents.find(d=>d.id===select.value);
    const form = document.querySelector('#content form[data-form="document"]');
    if (!record || !form) return;
    const [company,period,kind,stage] = (record.relatedId||"").split(" | ");
    if (!company || !period || !kind || !stage) return;
    form.elements.taxCompany.value=company;
    form.elements.taxKind.value=kind;
    form.elements.taxStage.value=stage;
    form.elements.taxPeriod.value="";
    form.elements.dueDate.value="";
    form.elements.status.value="bekliyor";
    form.elements.notes.value="";
    form.elements.owner.value=record.owner||"Muhasebe";
    select.value="";
    form.elements.taxPeriod.focus();
  });


  document.getElementById("nav").addEventListener("click", async (event) => {
    const groupToggle = event.target.closest("[data-nav-group]");
    if (groupToggle) {
      const key = groupToggle.dataset.navGroup;
      const isOpen = groupToggle.getAttribute("aria-expanded") === "true";
      workspaceUi.openNavGroups[key] = !isOpen;
      renderNav();
      return;
    }

    const button = event.target.closest("button[data-tab]");
    if (!button) return;
    state.activeTab = button.dataset.tab;
    const group = navGroups.find((item) => item.items.includes(state.activeTab));
    if (group) workspaceUi.openNavGroups[group.label] = true;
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
        const submitButton = form.querySelector("button[type='submit']");
        const authError = form.querySelector("[data-auth-error]");
        if (authError) authError.textContent = "";
        if (submitButton) {
          submitButton.disabled = true;
          submitButton.textContent = "Giriş yapılıyor...";
        }
        await login(data.username, data.password);
        currentUser = await fetchMe();
        hideAuthScreen();
        await bootstrap();
        return;
      }
      if (action === "sales") postSalesInvoice(data);
      if (action === "purchase") postPurchaseBill(data);
      if (action === "payment") postPayment(data);
      if (action === "cash-box") addCashBox(data);
      if (action === "project") addProject(data);
      if (action === "partner") addPartner(data);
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
      const wasEdit = Boolean(data.id);
      if (action === "progress-bill") workspaceUi.progressFormOpen = false;
      if (wasEdit) clearEdit();
      if (!(await persistState())) { render(); return; }
      render();
      form.reset();
      flash(
        action === "report-filter"
          ? "Rapor filtreleri uygulandı."
          : action === "series-config"
            ? "Belge serileri güncellendi."
            : wasEdit
              ? "Kayıt başarıyla güncellendi."
              : "Kayıt başarıyla eklendi.",
      );
    } catch (error) {
      if (action === "login") {
        const submitButton = form.querySelector("button[type='submit']");
        const authError = form.querySelector("[data-auth-error]");
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.textContent = "Giriş Yap";
        }
        if (authError) authError.textContent = error.message || "Giriş yapılamadı.";
      }
      flash(error.message || "Bir hata oluştu.", true);
    }
  });

  document.addEventListener("click", async (event) => {
    const systemButton = event.target.closest("[data-system-action]");
    if (systemButton) {
      const action = systemButton.dataset.systemAction;
      if (action === "seed") {
        flash("Mali kayit guvenligi icin demo sifirlama kapatildi.", true);
        return;
      }
      if (action === "export") {
        exportState();
        return;
      }
      if (action === "excel") {
        exportExcel();
        return;
      }
      if (action === "pdf") {
        exportPdf();
        return;
      }
      if (action === "guide") {
        window.location.assign("/kullanim-rehberi.html");
        return;
      }
      if (action === "print") {
        window.print();
        return;
      }
      if (action === "logout") {
        await logout();
        currentUser = null;
        users = [];
        showAuthScreen();
        return;
      }
    }

    const workspaceButton = event.target.closest("[data-workspace-action]");
    if (workspaceButton) {
      const action = workspaceButton.dataset.workspaceAction;
      if (action === "reports") {
        workspaceUi.viewByTab[state.activeTab] = "reports";
        clearEdit();
        render();
        return;
      }
      showWorkspaceDrawer(action);
      if (action === "crud") {
        const listTarget = document.querySelector("#content .table-card, #content .table-wrap");
        if (listTarget) listTarget.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        focusWorkspaceSection(action);
      }
      return;
    }

    const drawerGo = event.target.closest("[data-drawer-go]");
    if (drawerGo) {
      const action = drawerGo.dataset.drawerGo;
      if (action === "crud") {
        const listTarget = document.querySelector("#content .table-card, #content .table-wrap");
        if (listTarget) listTarget.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        focusWorkspaceSection(action);
      }
      hideWorkspaceDrawer();
      return;
    }

    const drawerClose = event.target.closest("[data-drawer-close]");
    if (drawerClose) {
      hideWorkspaceDrawer();
      return;
    }

    const moduleView = event.target.closest("[data-module-view]");
    if (moduleView) {
      const nextView = moduleView.dataset.moduleView;
      workspaceUi.viewByTab[state.activeTab] = workspaceUi.viewByTab[state.activeTab] === nextView ? "" : nextView;
      clearEdit();
      render();
      return;
    }

    const pnlToggle = event.target.closest("[data-pnl-detail]");
    if (pnlToggle) {
      workspaceUi.pnlDetailOpen = workspaceUi.pnlDetailOpen === pnlToggle.dataset.pnlDetail ? "" : pnlToggle.dataset.pnlDetail;
      render();
      return;
    }

    const progressFormToggle = event.target.closest("[data-progress-toggle-form]");
    if (progressFormToggle) {
      workspaceUi.progressFormOpen = !workspaceUi.progressFormOpen;
      render();
      return;
    }

    const progressRowToggle = event.target.closest("[data-progress-toggle-row]");
    if (progressRowToggle) {
      const id = progressRowToggle.dataset.progressToggleRow;
      workspaceUi.progressExpandedById[id] = !workspaceUi.progressExpandedById[id];
      render();
      return;
    }

    const cardSelect = event.target.closest("[data-card-select]");
    if (cardSelect) {
      workspaceUi.selectedByTab[state.activeTab] = cardSelect.dataset.cardSelect;
      workspaceUi.viewByTab[state.activeTab] = cardSelect.dataset.nextView || "movements";
      clearEdit();
      render();
      return;
    }

    const cardExport = event.target.closest("[data-card-export]");
    if (cardExport) {
      exportSelectedCardReport(cardExport.dataset.cardExport);
      return;
    }

    const editCancel = event.target.closest("[data-edit-cancel]");
    if (editCancel) {
      clearEdit();
      render();
      return;
    }

    const cardEdit = event.target.closest("[data-card-edit]");
    if (cardEdit) {
      workspaceUi.viewByTab[state.activeTab] = "cards";
      workspaceUi.selectedByTab[state.activeTab] = cardEdit.dataset.cardEdit;
      beginEdit("card", cardEdit.dataset.cardEdit);
      render();
      return;
    }

    const movementEdit = event.target.closest("[data-movement-edit]");
    if (movementEdit) {
      workspaceUi.viewByTab[state.activeTab] = "movements";
      beginEdit("movement", movementEdit.dataset.movementEdit);
      render();
      return;
    }

    const cardDelete = event.target.closest("[data-card-delete]");
    if (cardDelete) {
      const config = enterpriseModuleConfig(state.activeTab);
      if (!config?.deleteCard) return;
      if (!confirm("Bu kart silinsin mi? Bu işlem geri alınamaz.")) return;
      config.deleteCard(cardDelete.dataset.cardDelete);
      clearEdit();
      if (!(await persistState())) { render(); return; }
      render();
      flash("Kart silindi.");
      return;
    }

    const movementDelete = event.target.closest("[data-movement-delete]");
    if (movementDelete) {
      const config = enterpriseModuleConfig(state.activeTab);
      if (!config?.deleteMovement) return;
      if (!confirm("Bu hareket silinsin mi? Bu işlem geri alınamaz.")) return;
      config.deleteMovement(movementDelete.dataset.movementDelete);
      clearEdit();
      if (!(await persistState())) { render(); return; }
      render();
      flash("Hareket silindi.");
      return;
    }

    const cardRow = event.target.closest("[data-card-row]");
    if (cardRow) {
      workspaceUi.selectedByTab[state.activeTab] = cardRow.dataset.cardRow;
      workspaceUi.viewByTab[state.activeTab] = cardRow.dataset.nextView || "movements";
      clearEdit();
      render();
      return;
    }

    const progressApprove = event.target.closest("[data-progress-approve]");
    if (progressApprove) {
      try {
        const invoice = approveProgressBill(progressApprove.dataset.progressApprove);
        if (!(await persistState())) { render(); return; }
        render();
        flash(`Hakediş onaylandı ve ${invoice.number} numaralı satış faturasına çevrildi.`);
      } catch (error) {
        flash(error.message || "Hakediş onaylanamadı.", true);
      }
      return;
    }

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
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      hideWorkspaceDrawer();
    }
    if ((event.key === "Enter" || event.key === " ") && event.target?.matches?.("[data-card-row]")) {
      event.preventDefault();
      workspaceUi.selectedByTab[state.activeTab] = event.target.dataset.cardRow;
      workspaceUi.viewByTab[state.activeTab] = "movements";
      clearEdit();
      render();
    }
  });

  document.addEventListener("dblclick", (event) => {
    const cardRow = event.target.closest("[data-card-row]");
    if (!cardRow) return;
    workspaceUi.selectedByTab[state.activeTab] = cardRow.dataset.cardRow;
    workspaceUi.viewByTab[state.activeTab] = "reports";
    clearEdit();
    render();
  });

  document.addEventListener("contextmenu", (event) => {
    const cardRow = event.target.closest("[data-card-row]");
    if (!cardRow) return;
    event.preventDefault();
    workspaceUi.selectedByTab[state.activeTab] = cardRow.dataset.cardRow;
    workspaceUi.viewByTab[state.activeTab] = "reports";
    clearEdit();
    render();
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
            <div class="brand-name">ERP PRO</div>
              <div class="brand-subtitle">Operasyon ve finans odaklı giriş</div>
          </div>
        </div>
        <h2>Oturum aç</h2>
        <p>Kullanici adi ve yoneticinizin belirledigi parola ile oturum acin.</p>
        <form class="stack" data-form="login">
          <div class="field">
            <label>Kullanıcı adı</label>
            <input name="username" type="text" value="admin" autocomplete="username" required />
          </div>
          <div class="field">
            <label>Parola</label>
            <input name="password" type="password" autocomplete="current-password" placeholder="Parolanızı girin" required />
          </div>
          <div class="auth-error" data-auth-error role="alert"></div>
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
  node.setAttribute("role",isError?"alert":"status");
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
  const raw = String(value ?? "");
  const text = typeof value === "string" && /^[\s]*[=+@-]/.test(raw) ? "'" + raw : raw;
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
  if(state.activeTab==="management"){const {sheets}=managementSheets(state,{today:todayISO(),chart:accountCatalog});return {filename:"mali-denetim.xlsx",headers:sheets[0].headers,rows:sheets[0].rows};}
  if(state.activeTab==="hr")return hrExport(state);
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
    case "sales":
      return {
        filename: `${state.company.name.replaceAll(" ", "_").toLowerCase()}-satis-${stamp}.csv`,
        headers: ["Tarih", "Numara", "Kaynak", "Müşteri", "Proje", "Açıklama", "Hakediş", "KDV Tevkifat", "Stopaj", "Net", "KDV", "Brüt Toplam", "Net Tahsilat", "Vade", "Durum"],
        rows: state.invoices.map((invoice) => [
          datePretty(invoice.date),
          invoice.number,
          invoiceSourceLabel(invoice),
          partnerById(invoice.customerId)?.name || "-",
          projectById(invoice.projectId)?.name || "-",
          invoice.description || "-",
          progressByInvoice(invoice)?.number || "-",
          invoice.vatWithholdingAmount || 0,
          invoice.withholdingAmount || 0,
          invoice.net,
          invoice.vat,
          invoice.grossTotal || round2((invoice.net || 0) + (invoice.vat || 0)),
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
        headers: ["Tarih", "Numara", "Proje", "Cari", "Durum", "Satış Faturası", "Yüzde", "Tutar", "KDV", "KDV Tevkifat", "Stopaj", "Brüt Toplam", "Net Tahsilat", "Not"],
        rows: state.progressBills.map((bill) => [
          datePretty(bill.date),
          bill.number,
          bill.projectName || "-",
          bill.customerName || "-",
          progressStatusLabel(bill.status),
          bill.invoiceNumber || "-",
          bill.percentage,
          bill.amount,
          bill.vat,
          bill.vatWithholdingAmount || 0,
          bill.withholdingAmount || 0,
          bill.grossTotal || bill.total,
          bill.total,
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

function selectedEnterpriseCardContext() {
  const config = enterpriseModuleConfig(state.activeTab);
  if (!config) return null;
  const cards = config.cards();
  const selectedId = workspaceUi.selectedByTab[state.activeTab] || cards[0]?.id || "";
  const selected = cards.find((card) => card.id === selectedId) || null;
  if (!selected) return null;
  return { config, selected, movements: config.movements(selected) || [], report: config.report(selected) || [] };
}

function safeFilePart(value) {
  return String(value || "rapor")
    .toLocaleLowerCase("tr-TR")
    .replaceAll("ı", "i")
    .replaceAll("ğ", "g")
    .replaceAll("ü", "u")
    .replaceAll("ş", "s")
    .replaceAll("ö", "o")
    .replaceAll("ç", "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "rapor";
}

function buildSelectedCardExcelExport() {
  const context = selectedEnterpriseCardContext();
  if (!context) return null;
  const { config, selected, movements, report } = context;
  const stamp = todayISO().replaceAll("-", "");
  const movementHeaders = config.movementColumns.map((column) => column.label);
  const cardRows = config.cardColumns.map((column) => [column.label, column.value(selected)]);
  const reportRows = report.map((item) => [item.label, item.value, item.note || ""]);
  const movementRows = movements.map((movement) => config.movementColumns.map((column) => column.value(movement)));

  return {
    filename: `${safeFilePart(state.company.name)}-${safeFilePart(config.title)}-${safeFilePart(selected.title)}-${stamp}.csv`,
    headers: ["Bölüm", "Alan 1", "Alan 2", "Alan 3", ...movementHeaders],
    rows: [
      ["Kart", selected.title, selected.subtitle || "", ""],
      ...cardRows.map((row) => ["Kart Bilgisi", row[0], row[1], ""]),
      ...reportRows.map((row) => ["Rapor Özeti", row[0], row[1], row[2]]),
      ["Hareketler", ...movementHeaders],
      ...movementRows.map((row) => ["Hareket", ...row]),
    ],
  };
}

function renderSelectedCardReportHtml(context) {
  const { config, selected, movements, report } = context;
  return `
    <section class="report-card report-panel selected-card-report">
      <div class="report-section-title">
        <div class="report-section-icon">R</div>
        <div>
          <div class="section-label">${esc(config.title)} raporu</div>
          <h2 class="section-title">${esc(selected.title)}</h2>
          <p class="section-subtitle">${esc(selected.subtitle || "Kart, hareket ve raporlama özeti")}</p>
        </div>
        <div class="report-section-line"></div>
      </div>
      <div class="report-summary-grid">
        ${report
          .map(
            (item) => `
              <article>
                <span>${esc(item.label)}</span>
                <strong>${esc(item.value)}</strong>
                <small>${esc(item.note || "")}</small>
              </article>
            `,
          )
          .join("")}
      </div>
      <div class="table-wrap report-table-wrap">
        <table>
          <thead>
            <tr><th>Kart Alanı</th><th>Değer</th></tr>
          </thead>
          <tbody>
            ${config.cardColumns.map((column) => `<tr><td>${esc(column.label)}</td><td>${esc(column.value(selected))}</td></tr>`).join("")}
          </tbody>
        </table>
      </div>
      <div class="table-wrap report-table-wrap">
        <table>
          <thead>
            <tr>${config.movementColumns.map((column) => `<th>${esc(column.label)}</th>`).join("")}</tr>
          </thead>
          <tbody>
            ${movements.length
              ? movements
                  .map((movement) => `<tr>${config.movementColumns.map((column) => `<td>${esc(column.value(movement))}</td>`).join("")}</tr>`)
                  .join("")
              : `<tr><td colspan="${config.movementColumns.length}" class="muted">Seçili karta ait hareket bulunamadı.</td></tr>`}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function buildSelectedCardPrintable() {
  const context = selectedEnterpriseCardContext();
  if (!context) return null;
  return {
    title: `${context.config.title} - ${context.selected.title}`,
    html: renderSelectedCardReportHtml(context),
  };
}

function exportSelectedCardReport(format) {
  const context = selectedEnterpriseCardContext();
  if (!context) {
    flash("Rapor almak için önce bir kart seçin.", true);
    return;
  }
  workspaceUi.viewByTab[state.activeTab] = "reports";
  if (format === "pdf") {
    exportPdf(true);
  } else {
    exportExcel(true);
  }
}

function exportExcel(cardOnly = false) {
  const exportData = cardOnly ? buildSelectedCardExcelExport() : buildSelectedCardExcelExport() || buildExcelExport();
  if (!exportData) {
    flash("Excel çıktısı için önce bir kart seçin.", true);
    return;
  }
  const sheets = state.activeTab === "management" ? managementSheets(state,{today:todayISO(),chart:accountCatalog}).sheets : state.activeTab === "hr" ? hrWorkbookSheets(state) : [{name:"Rapor",headers:exportData.headers,rows:exportData.rows}];
  const workbook = buildXlsx(sheets);
  downloadTextFile(exportData.filename.replace(/\.csv$/i,".xlsx"), workbook, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  flash("Excel dosyasi indirildi.");
}

function exportPdf(cardOnly = false) {
  const printable = cardOnly ? buildSelectedCardPrintable() : buildSelectedCardPrintable() || getPrintableSectionForExport();
  if (!printable && cardOnly) {
    flash("PDF çıktısı için önce bir kart seçin.", true);
    return;
  }
  const title = printable?.title || "ERP PRO";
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
              <p>ERP PRO - operasyon merkezli belge çıktısı</p>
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
  content.innerHTML = decorateWorkspace(state.activeTab, renderTab(state.activeTab));
}

function renderNav() {
  const nav = document.getElementById("nav");
  const visibleItems = navItems.filter(item=>!firmSession.enabled || !["users","security"].includes(item.id)).filter(item => (item.id !== "hr" || ["admin","accountant"].includes(currentUser?.user?.role))).filter(item => item.id !== "security" || currentUser?.user?.role === "admin");
  const byId = new Map(visibleItems.map((item) => [item.id, item]));
  nav.innerHTML = navGroups
    .map((group, index) => {
      const groupItems = group.items.map((id) => byId.get(id)).filter(Boolean);
      if (!groupItems.length) return "";
      const key = group.label;
      const hasActive = groupItems.some((item) => item.id === state.activeTab);
      const isOpen = workspaceUi.openNavGroups[key] ?? hasActive;
      return `
        <section class="nav-group ${isOpen ? "open" : ""}">
          <button type="button" class="nav-group-toggle ${group.nested ? "nav-parent-title" : ""}" data-nav-group="${esc(key)}" aria-expanded="${isOpen ? "true" : "false"}">
            <span>${esc(group.label)}</span>
            <span class="nav-group-caret">${isOpen ? "−" : "+"}</span>
          </button>
          <div class="nav-group-items ${group.nested ? "nav-submenu" : ""}">
          ${groupItems
            .map(
              (item) => `
                <button type="button" data-tab="${item.id}" class="${state.activeTab === item.id ? "active" : ""} ${group.nested ? "subnav-button" : ""}">
                  <span class="nav-item-text">
                    <strong>${esc(item.label)}</strong>
                    <small>${esc(item.hint)}</small>
                  </span>
                  <span class="nav-arrow">›</span>
                </button>
              `,
            )
            .join("")}
          </div>
        </section>
      `;
    })
    .join("");
}

function renderTopbarUser() {
  const topbar = document.querySelector(".topbar");
  if (!topbar) return;

  let userBadge = topbar.querySelector(".user-badge");
  if (!userBadge) {
    userBadge = document.createElement("div");
    userBadge.className = "user-badge";
    topbar.appendChild(userBadge);
  }

  userBadge.innerHTML = currentUser?.user
    ? `<span class="pill">Aktif kullanıcı: ${esc(currentUser.user.display_name)} (${esc(currentUser.user.role)})</span>`
    : "";
  if(firmSession.enabled)userBadge.innerHTML+=`<label>Firma <select data-firm-switch>${firmSession.workspaces.map(w=>`<option value="${esc(w.id)}" ${w.id===firmSession.activeId?"selected":""}>${esc(w.id)} (${esc(w.role)})</option>`).join("")}</select></label><button type="button" class="workspace-action" data-system-action="logout">Cikis</button>`;
}

document.addEventListener("input",event=>{if(event.target.closest("form[data-hr-form],form[data-form]:not([data-form=login]):not([data-form=report-filter])"))firmSession.markDirty();});
document.addEventListener("change",async event=>{
  if(!event.target.matches("[data-firm-switch]"))return;
  const select=event.target;select.disabled=true;
  try {await saveQueue;const next=await firmSession.select(select.value);state=normalizeState({...clone(baseState),...next.state});currentUser.user.role=next.role;workspaceUi.selectedByTab={};workspaceUi.editingByTab={};resetHrModule();resetManagementModule();render();}
  catch(error){select.value=firmSession.activeId;flash(error.message,true);}
  finally{select.disabled=false;}
});

function workspaceMeta(tab) {
  const map = {
    finance: { title: "Kasa Çalışma Alanı", subtitle: "Nakit tahsilat, ödeme ve kasa hareketleri.", cardLabel: "Kart Ekle", entryLabel: "Hareket Ekle" },
    warehouse: { title: "Stok Çalışma Alanı", subtitle: "Malzeme kartları ve depo hareketleri.", cardLabel: "Kart Ekle", entryLabel: "Hareket Ekle" },
    bank: { title: "Banka Çalışma Alanı", subtitle: "Hesaplar ve banka hareketleri.", cardLabel: "Kart Ekle", entryLabel: "Hareket Ekle" },
    checks: { title: "Çek / Senet Çalışma Alanı", subtitle: "Portföy kartları ve vadeli takip.", cardLabel: "Kart Ekle", entryLabel: "Hareket Ekle" },
    sales: { title: "Satış Çalışma Alanı", subtitle: "Müşteri kartı, satış faturası ve tahsilat akışı.", cardLabel: "Kart Ekle", entryLabel: "Hareket Ekle" },
    purchasing: { title: "Satınalma Çalışma Alanı", subtitle: "Tedarikçi kartı, fatura girişi ve ödeme planı.", cardLabel: "Kart Ekle", entryLabel: "Hareket Ekle" },
    partners: { title: "Cari Hesap Çalışma Alanı", subtitle: "Müşteri ve tedarikçi kartları ile açık bakiyeler.", cardLabel: "Kart Ekle", entryLabel: "Hareket Ekle" },
    projects: { title: "İş Takibi Çalışma Alanı", subtitle: "Proje kartları ve şantiye akışı.", cardLabel: "Kart Ekle", entryLabel: "Hareket Ekle" },
    documents: { title: "Evrak Çalışma Alanı", subtitle: "Dosya kartları ve takip kayıtları.", cardLabel: "Kart Ekle", entryLabel: "Hareket Ekle" },
    delivery: { title: "İrsaliye Çalışma Alanı", subtitle: "Sevkiyat kartları ve irsaliye girişi.", cardLabel: "Kart Ekle", entryLabel: "Hareket Ekle" },
    progress: { title: "Hakediş Çalışma Alanı", subtitle: "Hakediş kartları ve tahakkuk girişi.", cardLabel: "Kart Ekle", entryLabel: "Hareket Ekle" },
    pnl: { title: "Kar Zarar Merkezi", subtitle: "Gelir, gider ve marj analizleri.", cardLabel: "Kart Ekle", entryLabel: "Hareket Ekle" },
    plans: { title: "Ödeme Planı Merkezi", subtitle: "Vade kartları ve plan girişleri.", cardLabel: "Kart Ekle", entryLabel: "Hareket Ekle" },
    reports: { title: "Raporlama Merkezi", subtitle: "Filtreli özetler, analizler ve dışa aktarma.", cardLabel: "Kart Ekle", entryLabel: "Hareket Ekle" },
    users: { title: "Sistem Modülü", subtitle: "Kullanıcı, rol ve sistem işlemleri.", cardLabel: "Kart Ekle", entryLabel: "Hareket Ekle" },
  };
  return map[tab] || map.reports;
}

function decorateWorkspace(tab, html) {
  if (tab === "control" || tab === "tax" || tab === "security" || tab === "hr" || tab === "management") return `<section class="workspace-shell"><div class="workspace-body">${html}</div></section>`;
  const meta = workspaceMeta(tab);
  return `
    <section class="workspace-shell">
      <header class="workspace-head">
        <div>
          <div class="section-label">Çalışma Alanı</div>
          <h2 class="section-title">${esc(meta.title)}</h2>
          <p class="section-subtitle">${esc(meta.subtitle)}</p>
        </div>
        <div class="workspace-actions">
          <button type="button" class="workspace-action" data-workspace-action="card">${esc(meta.cardLabel)}</button>
          <button type="button" class="workspace-action primary" data-workspace-action="entry">${esc(meta.entryLabel)}</button>
          <button type="button" class="workspace-action ghost" data-workspace-action="crud">CRUD</button>
          <button type="button" class="workspace-action ghost" data-workspace-action="reports">Raporlama</button>
        </div>
      </header>
      <div class="workspace-body">${html}</div>
    </section>
  `;
}

function focusWorkspaceSection(action) {
  const content = document.getElementById("content");
  if (!content) return;
  const forms = Array.from(content.querySelectorAll("form"));
  const target = action === "entry" ? forms[1] || forms[0] || null : forms[0] || null;
  if (target) {
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    const focusable = target.querySelector("input, select, textarea, button");
    if (focusable) focusable.focus({ preventScroll: true });
    return;
  }
  const table = content.querySelector(".table-card, .table-wrap");
  if (table) table.scrollIntoView({ behavior: "smooth", block: "start" });
}

function showWorkspaceDrawer(action) {
  const drawer = document.getElementById("workspace-drawer");
  if (!drawer) return;
  const meta = workspaceMeta(state.activeTab);
  const title = action === "entry" ? meta.entryLabel : action === "card" ? meta.cardLabel : "CRUD";
  const note =
    action === "entry"
      ? "Bu alan hareket kaydı oluşturma için ayrılmıştır."
      : action === "card"
        ? "Bu alan kart, master data ve ana kayıtlar için ayrılmıştır."
        : "Bu alan mevcut kayıtları görüntüleme, güncelleme ve silme işlemleri içindir.";

  drawer.innerHTML = `
    <div class="drawer-head">
      <div>
        <div class="section-label">${esc(meta.title)}</div>
        <h2 class="section-title">${esc(title)}</h2>
        <p class="section-subtitle">${esc(note)}</p>
      </div>
      <button type="button" class="drawer-close" data-drawer-close>Kapat</button>
    </div>
    <div class="drawer-panel">
      <div class="drawer-card">
        <h3>Hızlı Geçiş</h3>
        <p>İlgili giriş alanına gidip işlem yapabilirsin. Kart, hareket ve CRUD akışı bu panel üzerinden ayrıştırıldı.</p>
      </div>
      <div class="drawer-actions">
        <button type="button" class="workspace-action primary drawer-action" data-drawer-go="entry">Hareket girişine git</button>
        <button type="button" class="workspace-action drawer-action" data-drawer-go="card">Kart alanına git</button>
        <button type="button" class="workspace-action ghost drawer-action" data-drawer-go="crud">CRUD alanına git</button>
      </div>
    </div>
  `;
  drawer.classList.remove("hidden");
  drawer.classList.add("open");
  drawer.setAttribute("aria-hidden", "false");

  let dim = document.getElementById("workspace-dim");
  if (!dim) {
    dim = document.createElement("div");
    dim.id = "workspace-dim";
    dim.className = "workspace-dim";
    document.body.appendChild(dim);
  }
  dim.classList.add("open");
  dim.addEventListener(
    "click",
    () => {
      hideWorkspaceDrawer();
    },
    { once: true },
  );
}

function hideWorkspaceDrawer() {
  const drawer = document.getElementById("workspace-drawer");
  if (drawer) {
    drawer.classList.remove("open");
    drawer.classList.add("hidden");
    drawer.setAttribute("aria-hidden", "true");
  }
  const dim = document.getElementById("workspace-dim");
  if (dim) {
    dim.classList.remove("open");
    dim.remove();
  }
}

function renderMetrics() {
  const metricsNode = document.getElementById("metrics");
  if (!metricsNode) return;
  metricsNode.innerHTML = "";
}

function renderControlCalendar(today, plans) {
  const validDate = value => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;
    const date = new Date(value + "T00:00:00Z");
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
  };
  const events = [
    ...plans.map(p => ({date:p.dueDate,title:p.title || "-",kind:p.direction === "receivable" ? "Tahsilat" : "Ödeme",owner:p.partnerName || "-",amount:money(planOpenAmount(p))})),
    ...state.documents.filter(d => d.status !== "tamam").map(d => ({date:d.dueDate,title:d.title || "-",kind:"Evrak",owner:d.owner || "-",amount:"—"}))
  ];
  const buckets = [
    {label:"Gecikmiş",match:n=>n<0},
    {label:"Bugün",match:n=>n===0},
    {label:"1–5 gün",match:n=>n>=1&&n<=5},
    {label:"6–7 gün",match:n=>n>=6&&n<=7},
    {label:"8–30 gün",match:n=>n>=8&&n<=30}
  ];
  const dated = events.filter(e=>validDate(e.date)).map(e=>({...e,days:Math.round((Date.parse(e.date)-Date.parse(today))/86400000)})).sort((a,b)=>a.days-b.days);
  return `<section class="panel" style="padding:16px;margin-top:14px">
    <div class="section-label">İş takvimi</div>
    <h3 class="section-title">Vade ve evrak hatırlatmaları</h3>
    <p class="section-subtitle">Açık ödeme planları ve tamamlanmamış evraklar. Uyarılar ekran açıldığında hesaplanır; otomatik bildirim gönderilmez.</p>
    <div class="report-summary-grid">${buckets.map(b=>`<article><span>${esc(b.label)}</span><strong>${dated.filter(e=>b.match(e.days)).length}</strong></article>`).join("")}<article><span>Geçersiz / eksik tarih</span><strong>${events.length-dated.length}</strong></article></div>
    ${buckets.map(b=>{
      const list=dated.filter(e=>b.match(e.days));
      return `<details ${b.label==="Gecikmiş"||b.label==="Bugün"?"open":""} style="margin:10px 0"><summary style="cursor:pointer;font-weight:700">${esc(b.label)} · ${list.length} kayıt</summary><div class="table-wrap" style="margin-top:8px"><table><thead><tr><th>Tarih</th><th>İş</th><th>Tür</th><th>Cari / sorumlu</th><th>Açık tutar</th></tr></thead><tbody>${list.length?list.map(e=>`<tr><td>${esc(e.date)}</td><td>${esc(e.title)}</td><td>${esc(e.kind)}</td><td>${esc(e.owner)}</td><td>${esc(e.amount)}</td></tr>`).join(""):'<tr><td colspan="5">Kayıt yok.</td></tr>'}</tbody></table></div></details>`;
    }).join("")}
  </section>`;
}

function renderCashProjection(today, plans) {
  const valid = value => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;
    const d = new Date(value + "T00:00:00Z");
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === value;
  };
  const end = new Date(Date.parse(today) + 29 * 86400000).toISOString().slice(0,10);
  const eligible = plans.filter(p => valid(p.dueDate) && p.dueDate >= today && p.dueDate <= end);
  const buckets = Array.from({length:30},(_,i)=>({date:new Date(Date.parse(today)+i*86400000).toISOString().slice(0,10),incoming:0,outgoing:0}));
  const byDate = new Map(buckets.map(d=>[d.date,d]));
  for (const p of eligible) {
    const row=byDate.get(p.dueDate);
    const amount=Math.round(planOpenAmount(p)*100);
    if(p.direction==="receivable") row.incoming+=amount;
    else row.outgoing+=amount;
  }
  let cumulative=0, minimum=0;
  const rows=buckets.map(d=>{
    const net=d.incoming-d.outgoing;
    cumulative+=net;
    minimum=Math.min(minimum,cumulative);
    return {...d,net,cumulative};
  });
  const incoming=rows.reduce((n,d)=>n+d.incoming,0), outgoing=rows.reduce((n,d)=>n+d.outgoing,0);
  const fmt=n=>money(n/100);
  return `<section class="panel" style="padding:16px;margin-top:14px">
    <div class="section-label">Finansal öngörü</div><h3 class="section-title">30 günlük planlanan nakit akışı</h3>
    <p class="section-subtitle">${esc(today)} – ${esc(end)} · Açılış bakiyesi dahil değildir. Gecikmiş ve geçersiz vadeler kapsam dışıdır. Tahsilatların vadesinde gerçekleştiği varsayılır.</p>
    <div class="report-summary-grid">
    ${[["Beklenen tahsilat",incoming],["Planlanan ödeme",outgoing],["Net plan farkı",incoming-outgoing],["En yüksek birikimli plan açığı",-minimum]].map(([label,value])=>`<article><span>${esc(label)}</span><strong>${esc(fmt(value))}</strong></article>`).join("")}
    </div>
    <p class="section-subtitle">${minimum<0?"Uyarı: Planlanan ödemeler bazı günlerde birikimli tahsilatları aşıyor. Mevcut banka ve kasa bakiyeleri ayrıca kontrol edilmeli.":"Planlanan akışta birikimli negatif fark görünmüyor; bu ödeme gücü garantisi değildir."}</p>
    <div class="table-wrap"><table><thead><tr><th>Tarih</th><th>Tahsilat</th><th>Ödeme</th><th>Net fark</th><th>Birikimli plan farkı</th></tr></thead><tbody>
    ${rows.map(d=>`<tr><td>${esc(d.date)}</td><td>${esc(fmt(d.incoming))}</td><td>${esc(fmt(d.outgoing))}</td><td>${esc(fmt(d.net))}</td><td>${esc(fmt(d.cumulative))}</td></tr>`).join("")}
    </tbody></table></div></section>`;
}

function renderTaxCenter() {
  const today = new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const types = ["KDV","KDV-2","MUHSGK","SGK primi","Geçici vergi","Kurumlar vergisi","Diğer"];
  const records = state.documents.filter(d=>["vergi","sgk"].includes(d.type));
  const open = records.filter(d=>d.status!=="tamam");
  const overdue = open.filter(d=>d.dueDate && d.dueDate<today);
  return `<section class="panel" style="padding:16px">
    <div class="section-label">Mali yükümlülükler</div><h2 class="section-title">Vergi ve SGK Merkezi</h2>
    <p class="section-subtitle">Beyanname, tahakkuk ve ödeme için ayrı görev oluşturun. Son tarihleri resmi takvimden doğrulayarak girin. Bu ekran beyanname göndermez ve muhasebe fişi oluşturmaz.</p>
    <div class="report-summary-grid">${[["Açık görev",open.length],["Geciken",overdue.length],["Bugün",open.filter(d=>d.dueDate===today).length],["Tamamlanan",records.length-open.length]].map(([l,v])=>`<article><span>${esc(l)}</span><strong>${v}</strong></article>`).join("")}</div>
    <h3 class="section-title">Yeni yükümlülük görevi</h3>
    <form class="form-grid three" data-form="document">
      <input type="hidden" name="relatedType" value="internal">
      <div class="field"><label>Firma</label><select name="taxCompany" required><option value="BİNYAPI">BİNYAPI</option><option value="ETM">ETM</option></select></div>
      <div class="field"><label>Dönem</label><input name="taxPeriod" required placeholder="2026-11 / 2026-Q4 / 2026-Y" pattern="[0-9]{4}-(0[1-9]|1[0-2]|Q[1-4]|Y)"></div>
      <div class="field"><label>Yükümlülük</label><select name="taxKind">${types.map(t=>`<option>${esc(t)}</option>`).join("")}</select></div>
      <div class="field"><label>Aşama</label><select name="taxStage"><option>Beyanname</option><option>Tahakkuk</option><option>Ödeme</option></select></div>
      <div class="field"><label>Son tarih (doğrulanmış)</label><input type="date" name="dueDate" required></div>
      <div class="field"><label>Sorumlu</label><input name="owner" required value="Muhasebe"></div>
      <div class="field"><label>Durum</label><select name="status"><option value="bekliyor">Bekliyor</option><option value="islemde">İşlemde</option><option value="tamam">Tamam</option></select></div>
      <div class="field"><label>Not / resmi kaynak</label><input name="notes"></div>
      <button class="primary-btn" type="submit">Görev ekle</button>
    </form>
    <h3 class="section-title">Önceki dönem görev şablonları</h3>
    <p class="section-subtitle">Bir görevi seçerek giriş formuna firma, yükümlülük ve aşama bilgilerini aktarın. Yeni dönem ve doğrulanmış son tarih ayrıca girilmelidir.</p>
    <div class="field"><label>Mevcut görevden şablon seç</label><select data-tax-template><option value="">Şablon seçin</option>${records.filter(d=>(d.relatedId||"").split(" | ").length===4).map(d=>`<option value="${esc(d.id)}">${esc(d.relatedId)}</option>`).join("")}</select></div>
    <h3 class="section-title">Firma / dönem kontrol matrisi</h3>
    <p class="section-subtitle">Yalnızca yapılandırılmış görevler. Oluşturulmamış aşamalar yükümlülüğün zorunlu olduğu anlamına gelmez.</p>
    ${["BİNYAPI","ETM"].map(company=>{
      const structured=records.map(d=>({d,parts:(d.relatedId||"").split(" | ")})).filter(e=>e.parts.length===4&&e.parts[0]===company);
      const periods=[...new Set(structured.map(e=>e.parts[1]))].sort().reverse();
      return `<details open style="margin:12px 0"><summary style="font-weight:700;cursor:pointer">${esc(company)}</summary>${periods.length?periods.map(period=>{
        const entries=structured.filter(e=>e.parts[1]===period);
        const done=entries.filter(e=>e.d.status==="tamam").length;
        return `<h4>${esc(period)} · ${done}/${entries.length} görev tamamlandı</h4><div class="table-wrap"><table><thead><tr><th>Yükümlülük</th><th>Beyanname</th><th>Tahakkuk</th><th>Ödeme</th></tr></thead><tbody>${types.map(kind=>`<tr><td>${esc(kind)}</td>${["Beyanname","Tahakkuk","Ödeme"].map(stage=>{
          const matches=entries.filter(e=>e.parts[2]===kind&&e.parts[3]===stage);
          const d=matches[0]?.d;
          const status=matches.length>1?"Mükerrer":!d?"Oluşturulmadı":d.status==="tamam"?"Tamamlandı":d.dueDate&&d.dueDate<today?"Gecikmiş":d.status==="islemde"?"İşlemde":"Bekliyor";
          return `<td>${esc(status)}${d&&d.dueDate?`<small style="display:block">${esc(d.dueDate)}</small>`:""}</td>`;
        }).join("")}</tr>`).join("")}</tbody></table></div>`;
      }).join(""):"<p>Henüz yapılandırılmış görev yok.</p>"}</details>`;
    }).join("")}
    <h3 class="section-title">Yükümlülük listesi</h3><p class="section-subtitle">Mevcut görevleri düzenlemek ve tamamlamak için Evrak Takibi modülünü kullanın.</p>
    <div class="table-wrap"><table><thead><tr><th>Son tarih</th><th>Görev</th><th>Dönem / referans</th><th>Sorumlu</th><th>Durum</th></tr></thead><tbody>${records.slice().sort((a,b)=>(a.dueDate||"").localeCompare(b.dueDate||"")).map(d=>`<tr><td>${esc(d.dueDate||"-")}</td><td>${esc(d.title)}</td><td>${esc(d.relatedId||"-")}</td><td>${esc(d.owner||"-")}</td><td>${esc(d.status==="tamam"?"Tamamlandı":d.dueDate&&d.dueDate<today?"Gecikmiş":d.status==="islemde"?"İşlemde":"Bekliyor")}</td></tr>`).join("")||'<tr><td colspan="5">Henüz görev yok.</td></tr>'}</tbody></table></div></section>`;
}

function renderControlCenter() {
  const today = new Intl.DateTimeFormat("sv-SE", {timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const end = new Date(Date.parse(today) + 7 * 86400000).toISOString().slice(0,10);
  const plans = state.paymentPlans.filter(p => ["receivable","payable"].includes(p.direction) && planOpenAmount(p) > 0);
  const dated = plans.filter(p => /^\d{4}-\d{2}-\d{2}$/.test(p.dueDate || ""));
  const overdue = dated.filter(p => p.dueDate < today);
  const upcoming = dated.filter(p => p.dueDate >= today && p.dueDate <= end);
  const undated = plans.length - dated.length;
  const sum = (list, direction) => list.filter(p => p.direction === direction).reduce((n,p) => n + planOpenAmount(p),0);
  const metrics = [
    ["Geciken tahsilat",sum(overdue,"receivable")],
    ["Geciken ödeme",sum(overdue,"payable")],
    ["Bugün + 7 gün tahsilat",sum(upcoming,"receivable")],
    ["Bugün + 7 gün ödeme",sum(upcoming,"payable")]
  ];
  const due = [...overdue,...upcoming].sort((a,b) => a.dueDate.localeCompare(b.dueDate));
  return `
    <section class="panel" style="padding:16px">
      <div class="section-label">Mali İşler</div>
      <h2 class="section-title">Kontrol Merkezi</h2>
      <p class="section-subtitle">${esc(today)} · Açık ödeme planları · Türkiye saati</p>
      <div class="report-summary-grid">
        ${metrics.map(([label,value]) => `<article><span>${esc(label)}</span><strong>${esc(money(value))}</strong></article>`).join("")}
        <article><span>Vadesi geciken plan</span><strong>${overdue.length}</strong></article>
        <article><span>Vadesi eksik / biçimi geçersiz plan</span><strong>${undated}</strong></article>
      </div>
      <h3 class="section-title">Öncelikli vadeler</h3>
      <p class="section-subtitle">Gecikmiş ve bugün dahil önümüzdeki 7 gün içindeki açık planlar. Tutarlar gerçekleşmiş nakit hareketi değildir.</p>
      <div class="table-wrap"><table><thead><tr><th>Vade</th><th>Plan</th><th>Cari</th><th>Yön</th><th>Açık tutar</th><th>Durum</th></tr></thead><tbody>
      ${due.length ? due.map(p => `<tr><td>${esc(p.dueDate)}</td><td>${esc(p.title || "-")}</td><td>${esc(p.partnerName || "-")}</td><td>${p.direction === "receivable" ? "Tahsilat" : "Ödeme"}</td><td>${esc(money(planOpenAmount(p)))}</td><td>${p.dueDate < today ? "Gecikmiş" : p.dueDate === today ? "Bugün" : "Yaklaşıyor"}</td></tr>`).join("") : '<tr><td colspan="6">Bu aralıkta açık vade yok.</td></tr>'}
      </tbody></table></div>
    </section>${renderControlCalendar(today, plans)}${renderCashProjection(today, plans)}`;
}

function renderTab(tab) {
  if(tab==="management")return renderManagement(state,{today:todayISO(),chart:accountCatalog});
  if (tab === "hr") return renderHrModule(state,currentUser?.user?.role);
  if (tab === "control") return renderControlCenter();
  if (tab === "tax") return renderTaxCenter();
  if (tab === "security") return renderSecurityCenter();
  const enterpriseModule = renderEnterpriseModule(tab);
  if (enterpriseModule) return enterpriseModule;

  switch (tab) {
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
      return renderReportsV2();
  }
}

function renderEnterpriseModule(tab) {
  const config = enterpriseModuleConfig(tab);
  if (!config) return "";
  const view = workspaceUi.viewByTab[tab] || "";
  const cards = config.cards();
  const selectedId = workspaceUi.selectedByTab[tab] || cards[0]?.id || "";
  const selected = cards.find((card) => card.id === selectedId) || cards[0] || null;
  if (selected) workspaceUi.selectedByTab[tab] = selected.id;
  const sectionLabels = {
    cards: config.sections?.cards || "Kartlar",
    movements: config.sections?.movements || "Hareketler",
    reports: config.sections?.reports || "Raporlama",
  };

  return `
    <div class="enterprise-module">
      <div class="module-accordion" aria-label="${esc(config.title)} bölümleri">
        ${[
          ["cards", sectionLabels.cards],
          ["movements", sectionLabels.movements],
          ["reports", sectionLabels.reports],
        ]
          .map(
            ([id, label]) => `
              <section class="module-accordion-section ${view === id ? "open" : ""}">
                <button type="button" class="module-accordion-title ${view === id ? "active" : ""}" data-module-view="${id}" aria-expanded="${view === id ? "true" : "false"}">
                  <span>${esc(label)}</span>
                  <span>${view === id ? "−" : "+"}</span>
                </button>
                <div class="module-accordion-body">
                  ${id === "cards" && view === id ? renderModuleCards(config, cards, selected) : ""}
                  ${id === "movements" && view === id ? renderModuleMovements(config, selected) : ""}
                  ${id === "reports" && view === id ? renderModuleReports(config, selected) : ""}
                </div>
              </section>
            `,
          )
          .join("")}
      </div>
    </div>
  `;
}

function renderModuleCards(config, cards, selected) {
  const editing = workspaceUi.editingByTab[state.activeTab];
  const editingCard = editing?.type === "card" ? cards.find((card) => card.id === editing.id) : null;
  return `
    <div class="module-grid">
      <section class="module-card">
        <div class="section-head">
          <div>
            <div class="section-label">${esc(config.cardLabel || "Kartlar")}</div>
            <h2 class="section-title">${esc(config.cardTitle)}</h2>
            <p class="section-subtitle">${esc(config.cardSubtitle)}</p>
          </div>
          <span class="pill">${esc(String(cards.length))} kart</span>
        </div>
        ${editingCard ? `<div class="edit-banner"><strong>Düzenleme modu</strong><span>${esc(editingCard.title)}</span><button type="button" class="link-btn" data-edit-cancel>Vazgeç</button></div>` : ""}
        ${config.cardForm ? config.cardForm(editingCard?.raw || null) : ""}
      </section>
      <section class="table-card">
        <div class="section-head">
          <div>
            <div class="section-label">Liste</div>
            <h2 class="section-title">Tanımlı kartlar</h2>
          </div>
          ${selected ? `<span class="pill">Seçili: ${esc(selected.title)}</span>` : ""}
        </div>
        ${renderCardListTable(config, cards)}
      </section>
    </div>
  `;
}

function renderCardListTable(config, cards) {
  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Seç</th>
            ${config.cardColumns.map((column) => `<th>${esc(column.label)}</th>`).join("")}
            <th>İşlem</th>
          </tr>
        </thead>
        <tbody>
          ${cards.length
            ? cards
                .map(
                  (card) => `
                    <tr class="selectable-card-row ${workspaceUi.selectedByTab[state.activeTab] === card.id ? "selected-row" : ""}" data-card-row="${esc(card.id)}" data-next-view="movements" tabindex="0" title="Kartı seçmek için tıklayın, rapor için sağ tıklayın veya çift tıklayın.">
                      <td><span class="select-dot" aria-label="${workspaceUi.selectedByTab[state.activeTab] === card.id ? "Seçili" : "Seç"}"></span></td>
                      ${config.cardColumns.map((column) => `<td>${esc(column.value(card))}</td>`).join("")}
                      <td>
                        <div class="row-actions">
                          <button type="button" class="link-btn" data-card-select="${esc(card.id)}" data-next-view="movements">A?</button>
                          <button type="button" class="link-btn" data-card-select="${esc(card.id)}" data-next-view="reports">Rapor</button>
                          ${config.cardForm ? `<button type="button" class="link-btn" data-card-edit="${esc(card.id)}">D?zenle</button>` : ""}
                          ${config.deleteCard ? `<button type="button" class="link-btn danger-link" data-card-delete="${esc(card.id)}">Sil</button>` : ""}
                        </div>
                      </td>
                    </tr>
                  `,
                )
                .join("")
            : `<tr><td colspan="${config.cardColumns.length + 2}" class="muted">Tanımlı kart yok.</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
}

function renderModuleMovements(config, selected) {
  const movements = selected ? config.movements(selected) : [];
  const editing = workspaceUi.editingByTab[state.activeTab];
  const editingMovement = editing?.type === "movement" ? movements.find((movement) => movement.id === editing.id) : null;
  return `
    <div class="module-grid">
      <section class="module-card">
        ${renderSelectedCardSummary(config, selected)}
        ${editingMovement ? `<div class="edit-banner"><strong>Hareket düzenleniyor</strong><span>${esc(config.movementTitle?.(editingMovement) || editingMovement.reference || editingMovement.number || editingMovement.id)}</span><button type="button" class="link-btn" data-edit-cancel>Vazgeç</button></div>` : ""}
        ${selected && config.movementForm ? config.movementForm(selected, editingMovement || null) : ""}
      </section>
      <section class="table-card">
        <div class="section-head">
          <div>
            <div class="section-label">Hareketler</div>
            <h2 class="section-title">${esc(selected ? `${selected.title} hareketleri` : "Kart seçiniz")}</h2>
          </div>
          <span class="pill">${esc(String(movements.length))} kayıt</span>
        </div>
        ${renderMovementTable(config, movements)}
      </section>
    </div>
  `;
}

function renderSelectedCardSummary(config, selected) {
  if (!selected) {
    return `
      <div class="empty-state">Hareketleri görmek için önce Kartlar sekmesinden bir kayıt seçin.</div>
    `;
  }
  return `
    <div class="section-head">
      <div>
        <div class="section-label">Seçili kart</div>
        <h2 class="section-title">${esc(selected.title)}</h2>
        <p class="section-subtitle">${esc(selected.subtitle || "")}</p>
      </div>
      <div class="row-actions">
        <button type="button" class="ghost-btn" data-card-export="excel">Excel</button>
        <button type="button" class="ghost-btn" data-card-export="pdf">PDF</button>
        <button type="button" class="ghost-btn" data-module-view="reports">Rapor</button>
        <button type="button" class="ghost-btn" data-module-view="cards">${esc(config.sections?.cards || "Kartlara")} dön</button>
      </div>
    </div>
    <div class="card-kpis">
      ${(config.kpis ? config.kpis(selected) : [])
        .map(
          (kpi) => `
            <div>
              <span>${esc(kpi.label)}</span>
              <strong>${esc(kpi.value)}</strong>
            </div>
          `,
        )
        .join("")}
    </div>
  `;
}

function renderMovementTable(config, movements) {
  const hasActions = Boolean(config.editMovement || config.deleteMovement);
  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>${config.movementColumns.map((column) => `<th>${esc(column.label)}</th>`).join("")}${hasActions ? "<th>İşlem</th>" : ""}</tr>
        </thead>
        <tbody>
          ${movements.length
            ? movements
                .map(
                  (movement) => `
                    <tr>
                      ${config.movementColumns.map((column) => `<td>${esc(column.value(movement))}</td>`).join("")}
                      ${
                        hasActions
                          ? `<td>
                              <div class="row-actions">
                                ${config.editMovement ? `<button type="button" class="link-btn" data-movement-edit="${esc(movement.id)}">Düzenle</button>` : ""}
                                ${config.deleteMovement ? `<button type="button" class="link-btn danger-link" data-movement-delete="${esc(movement.id)}">Sil</button>` : ""}
                              </div>
                            </td>`
                          : ""
                      }
                    </tr>
                  `,
                )
                .join("")
            : `<tr><td colspan="${config.movementColumns.length + (hasActions ? 1 : 0)}" class="muted">Seçili karta ait hareket bulunamadı.</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
}

function renderModuleReports(config, selected) {
  if (!selected) return `<div class="empty-state">Raporlama için önce bir kart seçin.</div>`;
  const report = config.report(selected);
  return `
    <section class="report-card">
      <div class="section-head">
        <div>
          <div class="section-label">Raporlama</div>
          <h2 class="section-title">${esc(selected.title)} raporu</h2>
          <p class="section-subtitle">Kart bazlı özet, risk ve son hareket bilgileri.</p>
        </div>
        <div class="row-actions">
          <button type="button" class="ghost-btn" data-card-export="excel">Excel</button>
          <button type="button" class="ghost-btn" data-card-export="pdf">PDF</button>
          <button type="button" class="ghost-btn" data-module-view="movements">Hareketler</button>
          <button type="button" class="ghost-btn" data-module-view="cards">${esc(config.sections?.cards || "Kart")} değiştir</button>
        </div>
      </div>
      <div class="report-summary-grid">
        ${report
          .map(
            (item) => `
              <article>
                <span>${esc(item.label)}</span>
                <strong>${esc(item.value)}</strong>
                <small>${esc(item.note || "")}</small>
              </article>
            `,
          )
          .join("")}
      </div>
    </section>
  `;
}

function enterpriseModuleConfig(tab) {
  const configs = {
    finance: () => cashModuleConfig(),
    bank: () => bankModuleConfig(),
    warehouse: () => stockModuleConfig(),
    partners: () => partnerModuleConfig(),
    projects: () => projectModuleConfig(),
    checks: () => checkModuleConfig(),
    plans: () => planModuleConfig(),
    sales: () => invoiceModuleConfig("sales"),
    purchasing: () => invoiceModuleConfig("purchasing"),
  };
  return configs[tab]?.() || null;
}

function cashModuleConfig() {
  return {
    title: "Kasa",
    cardCollection: "cashBoxes",
    movementCollection: "cashTransactions",
    cardLabel: "Kasa kartları",
    cardTitle: "Kasa tanımları",
    cardSubtitle: "Tanımlanan kasalar listelenir; hareket ve raporlar seçili kasa üzerinden izlenir.",
    cards: () =>
      (state.cashBoxes || []).map((box) => ({
        id: box.id,
        title: box.name,
        subtitle: `${box.code} / ${box.currency}`,
        raw: box,
      })),
    cardColumns: [
      { label: "Kod", value: (card) => card.raw.code },
      { label: "Kasa", value: (card) => card.raw.name },
      { label: "Hesap", value: (card) => card.raw.accountId },
      { label: "Açılış", value: (card) => money(card.raw.openingBalance || 0) },
    ],
    cardForm: (item = null) => `
      <form class="form-grid three" data-form="cash-box">
        ${item ? `<input name="id" type="hidden" value="${esc(item.id)}" />` : ""}
        <div class="field"><label>Kasa Kodu</label><input name="code" type="text" value="${esc(item?.code || "1000-02")}" required /></div>
        <div class="field"><label>Kasa Adı</label><input name="name" type="text" value="${esc(item?.name || "")}" required /></div>
        <div class="field"><label>Bağlı Hesap</label><select name="accountId"><option value="1000">1000 - Kasa</option></select></div>
        <div class="field"><label>Para Birimi</label><input name="currency" type="text" value="${esc(item?.currency || state.company.currency || "TRY")}" /></div>
        <div class="field"><label>Açılış Bakiyesi</label><input name="openingBalance" type="number" step="0.01" value="${esc(String(item?.openingBalance ?? 0))}" /></div>
        <div class="field"><label>&nbsp;</label><button class="primary-btn" type="submit">${item ? "Kasa Kartını Güncelle" : "Kasa Kartı Aç"}</button></div>
      </form>
    `,
    movements: (card) =>
      state.cashTransactions.filter((tx) => (tx.cashBoxId ? tx.cashBoxId === card.id : card.raw.accountId === tx.cashAccount)),
    editMovement: true,
    deleteMovement: (id) => removeById(state.cashTransactions, id),
    deleteCard: (id) => {
      removeById(state.cashBoxes, id);
      state.cashTransactions = state.cashTransactions.filter((tx) => tx.cashBoxId !== id);
      if (workspaceUi.selectedByTab.finance === id) delete workspaceUi.selectedByTab.finance;
    },
    movementColumns: [
      { label: "Tarih", value: (tx) => datePretty(tx.date) },
      { label: "Yön", value: (tx) => (tx.direction === "collection" ? "Tahsilat" : "Ödeme") },
      { label: "Cari", value: (tx) => tx.partnerName || "-" },
      { label: "Tutar", value: (tx) => money(tx.amount) },
      { label: "Referans", value: (tx) => tx.reference || "-" },
    ],
    movementForm: (card, item = null) => `
      <form class="form-grid three" data-form="payment">
        ${item ? `<input name="id" type="hidden" value="${esc(item.id)}" />` : ""}
        <input name="cashBoxId" type="hidden" value="${esc(card.id)}" />
        <input name="cashAccount" type="hidden" value="${esc(card.raw.accountId)}" />
        <div class="field"><label>Tarih</label><input name="date" type="date" value="${esc(item?.date || todayISO())}" required /></div>
        <div class="field"><label>Cari</label><select name="partnerId" required>${partnerOptions("", item?.partnerId)}</select></div>
        <div class="field"><label>İşlem</label><select name="direction"><option value="collection"${selectedOption("collection", item?.direction)}>Tahsilat</option><option value="payment"${selectedOption("payment", item?.direction)}>Ödeme</option></select></div>
        <div class="field"><label>Tutar</label><input name="amount" type="number" min="0" step="0.01" value="${esc(String(item?.amount ?? ""))}" required /></div>
        <div class="field"><label>Referans</label><input name="reference" type="text" value="${esc(item?.reference || "")}" /></div>
        <div class="field"><label>Açıklama</label><input name="note" type="text" value="${esc(item?.note || "")}" /></div>
        <input name="method" type="hidden" value="${esc(card.raw.name)}" />
        <div class="field"><label>&nbsp;</label><button class="primary-btn" type="submit">${item ? "Kasa Hareketini Güncelle" : "Kasa Hareketi İşle"}</button></div>
      </form>
    `,
    kpis: (card) => {
      const movements = state.cashTransactions.filter((tx) => (tx.cashBoxId ? tx.cashBoxId === card.id : card.raw.accountId === tx.cashAccount));
      const inTotal = movements.filter((tx) => tx.direction === "collection").reduce((sum, tx) => sum + tx.amount, 0);
      const outTotal = movements.filter((tx) => tx.direction === "payment").reduce((sum, tx) => sum + tx.amount, 0);
      return [
        { label: "Giriş", value: money(inTotal) },
        { label: "Çıkış", value: money(outTotal) },
        { label: "Net", value: money((card.raw.openingBalance || 0) + inTotal - outTotal) },
      ];
    },
    report: (card) => {
      const kpis = cashModuleConfig().kpis(card);
      return [
        ...kpis.map((kpi) => ({ ...kpi, note: "Seçili kasa bazında" })),
        { label: "Hareket Adedi", value: String(cashModuleConfig().movements(card).length), note: "Kasa fişi" },
      ];
    },
  };
}

function bankModuleConfig() {
  return {
    title: "Banka",
    cardCollection: "bankAccounts",
    movementCollection: "bankTransactions",
    cardLabel: "Banka kartları",
    cardTitle: "Banka hesap kartları",
    cardSubtitle: "Banka hesabı seçildiğinde sadece o hesaba ait hareketler ve raporlar gösterilir.",
    cards: () => state.bankAccounts.map((account) => ({ id: account.id, title: account.name, subtitle: account.iban || account.code, raw: account })),
    cardColumns: [
      { label: "Kod", value: (card) => card.raw.code },
      { label: "Hesap", value: (card) => card.raw.name },
      { label: "IBAN", value: (card) => card.raw.iban || "-" },
      { label: "Bakiye", value: (card) => money(card.raw.balance) },
    ],
    cardForm: (item = null) => `
      <form class="form-grid three" data-form="bank-account">
        ${item ? `<input name="id" type="hidden" value="${esc(item.id)}" />` : ""}
        <div class="field"><label>Hesap Kodu</label><input name="code" type="text" value="${esc(item?.code || "1020-02")}" required /></div>
        <div class="field"><label>Hesap Adı</label><input name="name" type="text" value="${esc(item?.name || "")}" required /></div>
        <div class="field"><label>IBAN</label><input name="iban" type="text" value="${esc(item?.iban || "")}" /></div>
        <div class="field"><label>Başlangıç Bakiyesi</label><input name="balance" type="number" min="0" step="0.01" value="${esc(String(item?.balance ?? 0))}" /></div>
        <div class="field"><label>&nbsp;</label><button class="primary-btn" type="submit">${item ? "Banka Kartını Güncelle" : "Banka Kartı Aç"}</button></div>
      </form>
    `,
    movements: (card) => state.bankTransactions.filter((tx) => tx.bankAccountId === card.id),
    editMovement: true,
    deleteMovement: (id) => removeById(state.bankTransactions, id),
    deleteCard: (id) => {
      removeById(state.bankAccounts, id);
      state.bankTransactions = state.bankTransactions.filter((tx) => tx.bankAccountId !== id);
      if (workspaceUi.selectedByTab.bank === id) delete workspaceUi.selectedByTab.bank;
    },
    movementColumns: [
      { label: "Tarih", value: (tx) => datePretty(tx.date) },
      { label: "Yön", value: (tx) => (tx.direction === "in" ? "Giriş" : "Çıkış") },
      { label: "Tutar", value: (tx) => money(tx.amount) },
      { label: "Referans", value: (tx) => tx.reference || "-" },
      { label: "Not", value: (tx) => tx.note || "-" },
    ],
    movementForm: (card, item = null) => `
      <form class="form-grid three" data-form="bank-transaction">
        ${item ? `<input name="id" type="hidden" value="${esc(item.id)}" />` : ""}
        <input name="bankAccountId" type="hidden" value="${esc(card.id)}" />
        <div class="field"><label>Tarih</label><input name="date" type="date" value="${esc(item?.date || todayISO())}" required /></div>
        <div class="field"><label>Yön</label><select name="direction"><option value="in"${selectedOption("in", item?.direction)}>Giriş</option><option value="out"${selectedOption("out", item?.direction)}>Çıkış</option></select></div>
        <div class="field"><label>Tutar</label><input name="amount" type="number" min="0" step="0.01" value="${esc(String(item?.amount ?? ""))}" required /></div>
        <div class="field"><label>Referans</label><input name="reference" type="text" value="${esc(item?.reference || "")}" /></div>
        <div class="field"><label>Proje</label><select name="projectId"><option value="">Bağlama yok</option>${projectOptions(item?.projectId || "")}</select></div>
        <div class="field"><label>Açıklama</label><input name="note" type="text" value="${esc(item?.note || "")}" /></div>
        <div class="field"><label>&nbsp;</label><button class="primary-btn" type="submit">${item ? "Banka Hareketini Güncelle" : "Banka Hareketi İşle"}</button></div>
      </form>
    `,
    kpis: (card) => [{ label: "Bakiye", value: money(card.raw.balance) }, { label: "Hareket", value: String(bankModuleConfig().movements(card).length) }],
    report: (card) => bankModuleConfig().kpis(card).map((kpi) => ({ ...kpi, note: "Seçili banka hesabı" })),
  };
}

function stockModuleConfig() {
  return simpleModuleConfig({
    title: "Stok",
    cardCollection: "stockItems",
    movementCollection: "stockMovements",
    cardLabel: "Stok kartları",
    cardTitle: "Malzeme kartları",
    cardSubtitle: "Stok hareketleri seçili malzeme kartına göre listelenir.",
    cards: state.stockItems.map((item) => ({ id: item.id, title: item.name, subtitle: item.code, raw: item })),
    cardColumns: [
      { label: "Kod", value: (c) => c.raw.code },
      { label: "Malzeme", value: (c) => c.raw.name },
      { label: "Stok", value: (c) => `${c.raw.quantity} ${c.raw.unit}` },
      { label: "Birim Maliyet", value: (c) => money(c.raw.cost) },
    ],
    movements: (card) => state.stockMovements.filter((move) => move.itemId === card.id),
    movementColumns: [
      { label: "Tarih", value: (m) => datePretty(m.date) },
      { label: "Tip", value: (m) => m.type },
      { label: "Miktar", value: (m) => String(m.quantity) },
      { label: "Tutar", value: (m) => money(m.totalCost) },
    ],
    cardForm: (item) => renderWarehouseCardFormOnly(item),
    movementForm: (card, item) => renderWarehouseMovementFormOnly(item || { itemId: card.id }),
  });
}

function partnerModuleConfig() {
  return simpleModuleConfig({
    title: "Cari",
    cardCollection: "partners",
    sections: { cards: "Cariler", movements: "Cari Hareketler", reports: "Cari Raporlama" },
    cardLabel: "Cari kartlar",
    cardTitle: "Müşteri / tedarikçi kartları",
    cardSubtitle: "Cari seçildiğinde açık planlar ve tahsilat/ödeme hareketleri kart bazında görülür.",
    cards: state.partners.map((p) => ({ id: p.id, title: p.name, subtitle: p.type, raw: p })),
    cardColumns: [
      { label: "Cari", value: (c) => c.raw.name },
      { label: "Tür", value: (c) => c.raw.type },
      { label: "Bakiye", value: (c) => money(partnerBalance(c.id)) },
    ],
    movements: (card) => partnerMovements(card.raw),
    movementColumns: [
      { label: "Tarih", value: (m) => datePretty(m.date) },
      { label: "Hareket", value: (m) => m.type },
      { label: "Açıklama", value: (m) => m.description },
      { label: "Referans", value: (m) => m.reference || "-" },
      { label: "Borç", value: (m) => money(m.debit || 0) },
      { label: "Alacak", value: (m) => money(m.credit || 0) },
      { label: "Detay", value: (m) => m.detail || "-" },
    ],
    cardForm: (item) => renderPartnersCardFormOnly(item),
    movementForm: () => `<div class="empty-state">Cari hareketler satış, satınalma, kasa ve banka fişlerinden oluşur.</div>`,
  });
}

function projectModuleConfig() {
  return simpleModuleConfig({
    title: "Proje",
    cardCollection: "projects",
    cardLabel: "Proje kartları",
    cardTitle: "İş / proje kartları",
    cardSubtitle: "Seçili projeye bağlı fişler, evraklar, irsaliyeler ve kârlılık raporu izlenir.",
    cards: state.projects.map((p) => ({ id: p.id, title: p.name, subtitle: p.code, raw: p })),
    cardColumns: [
      { label: "Kod", value: (c) => c.raw.code },
      { label: "Proje", value: (c) => c.raw.name },
      { label: "Durum", value: (c) => c.raw.status },
      { label: "Bütçe", value: (c) => `${money(c.raw.budgetRevenue)} / ${money(c.raw.budgetCost)}` },
    ],
    movements: (card) => state.journalEntries.filter((entry) => entry.projectId === card.id),
    movementColumns: [
      { label: "Tarih", value: (m) => datePretty(m.date) },
      { label: "Modül", value: (m) => moduleLabel(m.module) },
      { label: "Açıklama", value: (m) => m.description },
      { label: "Referans", value: (m) => m.reference || "-" },
    ],
    cardForm: (item) => renderProjectsCardFormOnly(item),
    movementForm: () => `<div class="empty-state">Proje hareketleri bağlı modüllerden otomatik oluşur.</div>`,
  });
}

function checkModuleConfig() {
  return simpleModuleConfig({
    title: "Çek / Senet",
    cardCollection: "checks",
    cardLabel: "Portföy kartları",
    cardTitle: "Çek ve senet kartları",
    cardSubtitle: "Her kıymetli evrak ayrı kart olarak izlenir; durum ve vade raporu kart bazındadır.",
    cards: state.checks.map((c) => ({ id: c.id, title: c.serial, subtitle: `${c.type} / ${c.partnerName}`, raw: c })),
    cardColumns: [
      { label: "Seri", value: (c) => c.raw.serial },
      { label: "Tip", value: (c) => c.raw.type },
      { label: "Cari", value: (c) => c.raw.partnerName },
      { label: "Tutar", value: (c) => money(c.raw.amount) },
      { label: "Vade", value: (c) => datePretty(c.raw.dueDate) },
    ],
    movements: (card) => [card.raw],
    movementColumns: [
      { label: "Keşide", value: (m) => datePretty(m.issueDate) },
      { label: "Vade", value: (m) => datePretty(m.dueDate) },
      { label: "Durum", value: (m) => m.status },
      { label: "Not", value: (m) => m.note || "-" },
    ],
    cardForm: (item) => renderChecksCardFormOnly(item),
    movementForm: () => `<div class="empty-state">Çek/Senet tahsil, ciro ve ödeme hareketleri durum güncellemesiyle izlenir.</div>`,
  });
}

function planModuleConfig() {
  return simpleModuleConfig({
    title: "Ödeme Planı",
    cardCollection: "paymentPlans",
    cardLabel: "Plan kartları",
    cardTitle: "Vadeli plan kartları",
    cardSubtitle: "Her plan satırı karttır; tahsilat ve ödeme hareketleri planı kapatır.",
    cards: state.paymentPlans.map((p) => ({ id: p.id, title: p.title, subtitle: p.partnerName, raw: p })),
    cardColumns: [
      { label: "Plan", value: (c) => c.raw.title },
      { label: "Cari", value: (c) => c.raw.partnerName },
      { label: "Vade", value: (c) => datePretty(c.raw.dueDate) },
      { label: "Açık", value: (c) => money(planOpenAmount(c.raw)) },
    ],
    movements: (card) => card.raw.allocations || [],
    movementColumns: [
      { label: "Tarih", value: (m) => datePretty(m.date) },
      { label: "Tutar", value: (m) => money(m.amount) },
      { label: "Referans", value: (m) => m.reference || "-" },
      { label: "Not", value: (m) => m.note || "-" },
    ],
    cardForm: (item) => renderPlansCardFormOnly(item),
    movementForm: () => `<div class="empty-state">Plan hareketleri kasa/banka tahsilat ve ödeme fişleri ile işlenir.</div>`,
  });
}

function invoiceModuleConfig(kind) {
  const isSales = kind === "sales";
  const list = isSales ? state.invoices : state.purchaseBills;
  return simpleModuleConfig({
    title: isSales ? "Satış" : "Satınalma",
    cardCollection: isSales ? "invoices" : "purchaseBills",
    cardLabel: isSales ? "Fatura kartları" : "Alış fatura kartları",
    cardTitle: isSales ? "Satış faturaları" : "Satınalma faturaları",
    cardSubtitle: "Fatura seçildiğinde bağlı ödeme planı hareketleri gösterilir.",
    cards: list.map((item) => ({ id: item.id, title: item.number, subtitle: item.description || "", raw: item })),
    cardColumns: [
      { label: "No", value: (c) => c.raw.number },
      ...(isSales ? [{ label: "Kaynak", value: (c) => invoiceSourceLabel(c.raw) }] : []),
      { label: "Tarih", value: (c) => datePretty(c.raw.date) },
      ...(isSales ? [{ label: "Cari", value: (c) => partnerById(c.raw.customerId)?.name || "-" }] : []),
      { label: "Tutar", value: (c) => money(c.raw.total) },
      ...(isSales ? [{ label: "Detay", value: (c) => invoiceDetailSummary(c.raw) }] : []),
      { label: "Durum", value: (c) => c.raw.status },
    ],
    movements: (card) => state.journalEntries.filter((entry) => entry.reference === card.raw.number),
    movementColumns: [
      { label: "Tarih", value: (m) => datePretty(m.date) },
      { label: "Açıklama", value: (m) => m.description },
      { label: "Modül", value: (m) => moduleLabel(m.module) },
      ...(isSales ? [{ label: "Cari", value: (m) => (m.partnerId ? partnerById(m.partnerId)?.name || "-" : "-") }] : []),
      ...(isSales ? [{ label: "Proje", value: (m) => (m.projectId ? projectById(m.projectId)?.name || "-" : "-") }] : []),
      { label: "Referans", value: (m) => m.reference || "-" },
    ],
    cardForm: (item) => (isSales ? renderSalesCardFormOnly(item) : renderPurchasingCardFormOnly(item)),
    movementForm: () => `<div class="empty-state">Fatura hareketleri ödeme planı üzerinden oluşur.</div>`,
    report: isSales
      ? (card) => {
          const invoice = card.raw;
          const progress = progressByInvoice(invoice);
          const partnerName = partnerById(invoice.customerId)?.name || "-";
          return [
            { label: "Kaynak", value: invoiceSourceLabel(invoice), note: progress ? `Hakediş ${progress.number}` : "Manuel satış faturası" },
            { label: "Cari", value: partnerName, note: `Cari bakiye: ${money(partnerBalance(invoice.customerId))}` },
            { label: "Kar/Zarar Kaydı", value: money(invoice.net || 0), note: "6000 Satış Gelirleri hesabına işlenir" },
            { label: "Net Tahsilat", value: money(invoice.total || 0), note: "Tahsilat planına aktarılan tutar" },
            { label: "KDV Tevkifat", value: money(invoice.vatWithholdingAmount || 0), note: "Hakedişten gelen kesinti" },
            { label: "Stopaj", value: money(invoice.withholdingAmount || 0), note: "Yıllara sari iş kesintisi" },
          ];
        }
      : undefined,
  });
}

function simpleModuleConfig(config) {
  return {
    ...config,
    cards: () => config.cards,
    deleteCard:
      config.deleteCard ||
      (config.cardCollection
        ? (id) => {
            removeById(state[config.cardCollection], id);
            if (workspaceUi.selectedByTab[state.activeTab] === id) delete workspaceUi.selectedByTab[state.activeTab];
          }
        : null),
    editMovement: Boolean(config.movementCollection),
    deleteMovement:
      config.deleteMovement ||
      (config.movementCollection
        ? (id) => {
            removeById(state[config.movementCollection], id);
          }
        : null),
    kpis: (card) => [
      { label: "Hareket", value: String(config.movements(card).length) },
      { label: "Kart", value: card.title },
    ],
    report:
      config.report ||
      ((card) => [
        { label: "Kart", value: card.title, note: card.subtitle || "" },
        { label: "Hareket Adedi", value: String(config.movements(card).length), note: "Seçili kart bazında" },
        { label: "Son Durum", value: config.cardColumns.at(-1)?.value(card) || "-", note: "Kart özeti" },
      ]),
  };
}

function partnerBalance(partnerId) {
  const partner = partnerById(partnerId);
  if (!partner) return 0;
  const receivableOpen = state.paymentPlans
    .filter((plan) => plan.partnerId === partner.id && plan.direction === "receivable")
    .reduce((sum, plan) => sum + planOpenAmount(plan), 0);
  const payableOpen = state.paymentPlans
    .filter((plan) => plan.partnerId === partner.id && plan.direction === "payable")
    .reduce((sum, plan) => sum + planOpenAmount(plan), 0);
  return round2(receivableOpen - payableOpen);
}

function renderWarehouseCardFormOnly(item = null) {
  return `
    <form class="form-grid three" data-form="stock-item">
      ${item ? `<input name="id" type="hidden" value="${esc(item.id)}" />` : ""}
      <div class="field"><label>Kod</label><input name="code" type="text" value="${esc(item?.code || "")}" required /></div>
      <div class="field"><label>Malzeme Adı</label><input name="name" type="text" value="${esc(item?.name || "")}" required /></div>
      <div class="field"><label>Birim</label><input name="unit" type="text" value="${esc(item?.unit || "adet")}" required /></div>
      <div class="field"><label>Kategori</label><input name="category" type="text" value="${esc(item?.category || "")}" /></div>
      <div class="field"><label>Min. Seviye</label><input name="minLevel" type="number" value="${esc(String(item?.minLevel ?? 0))}" /></div>
      <div class="field"><label>Başlangıç Miktarı</label><input name="quantity" type="number" value="${esc(String(item?.quantity ?? 0))}" /></div>
      <div class="field"><label>Birim Maliyet</label><input name="cost" type="number" step="0.01" value="${esc(String(item?.cost ?? 0))}" /></div>
      <div class="field"><label>Proje</label><select name="projectId"><option value="">Bağlama yok</option>${projectOptions(item?.projectId || "")}</select></div>
      <div class="field"><label>&nbsp;</label><button class="primary-btn" type="submit">${item ? "Stok Kartını Güncelle" : "Stok Kartı Aç"}</button></div>
    </form>
  `;
}

function renderWarehouseMovementFormOnly(item = null) {
  return `
    <form class="form-grid three" data-form="stock-movement">
      ${item?.id ? `<input name="id" type="hidden" value="${esc(item.id)}" />` : ""}
      <div class="field"><label>Tarih</label><input name="date" type="date" value="${esc(item?.date || todayISO())}" required /></div>
      <div class="field"><label>Stok Kartı</label><select name="itemId" required>${stockOptions(item?.itemId || "")}</select></div>
      <div class="field"><label>Hareket Tipi</label><select name="type"><option value="in"${selectedOption("in", item?.type)}>Giriş</option><option value="out"${selectedOption("out", item?.type)}>Çıkış</option><option value="adjustment_in"${selectedOption("adjustment_in", item?.type)}>Artırma Düzeltme</option><option value="adjustment_out"${selectedOption("adjustment_out", item?.type)}>Azaltma Düzeltme</option></select></div>
      <div class="field"><label>Miktar</label><input name="quantity" type="number" min="0" step="0.01" value="${esc(String(item?.quantity ?? ""))}" required /></div>
      <div class="field"><label>Birim Maliyet</label><input name="unitCost" type="number" min="0" step="0.01" value="${esc(String(item?.unitCost ?? ""))}" required /></div>
      <div class="field"><label>Proje</label><select name="projectId"><option value="">Bağlama yok</option>${projectOptions(item?.projectId || "")}</select></div>
      <div class="field"><label>Açıklama</label><input name="note" type="text" value="${esc(item?.note || "")}" /></div>
      <div class="field"><label>&nbsp;</label><button class="primary-btn" type="submit">${item?.id ? "Stok Hareketini Güncelle" : "Stok Hareketi İşle"}</button></div>
    </form>
  `;
}

function renderPartnersCardFormOnly(item = null) {
  return `
    <form class="form-grid three" data-form="partner">
      ${item ? `<input name="id" type="hidden" value="${esc(item.id)}" />` : ""}
      <div class="field"><label>Cari Ünvan</label><input name="name" type="text" value="${esc(item?.name || "")}" required /></div>
      <div class="field"><label>Tür</label><select name="type"><option value="customer"${selectedOption("customer", item?.type)}>Müşteri</option><option value="supplier"${selectedOption("supplier", item?.type)}>Tedarikçi</option></select></div>
      <div class="field"><label>&nbsp;</label><button class="primary-btn" type="submit">${item ? "Cari Kartı Güncelle" : "Cari Kart Aç"}</button></div>
    </form>
  `;
}

function renderProjectsCardFormOnly(item = null) {
  return `
    <form class="form-grid three" data-form="project">
      ${item ? `<input name="id" type="hidden" value="${esc(item.id)}" />` : ""}
      <div class="field"><label>Kod</label><input name="code" type="text" value="${esc(item?.code || "")}" required /></div>
      <div class="field"><label>Proje Adı</label><input name="name" type="text" value="${esc(item?.name || "")}" required /></div>
      <div class="field"><label>Durum</label><select name="status"><option value="plan"${selectedOption("plan", item?.status)}>Plan</option><option value="devam"${selectedOption("devam", item?.status)}>Devam</option><option value="kapali"${selectedOption("kapali", item?.status)}>Kapalı</option></select></div>
      <div class="field"><label>Bütçe Gelir</label><input name="budgetRevenue" type="number" step="0.01" value="${esc(String(item?.budgetRevenue ?? ""))}" /></div>
      <div class="field"><label>Bütçe Maliyet</label><input name="budgetCost" type="number" step="0.01" value="${esc(String(item?.budgetCost ?? ""))}" /></div>
      <div class="field"><label>Başlangıç</label><input name="startDate" type="date" value="${esc(item?.startDate || todayISO())}" /></div>
      <div class="field"><label>Bitiş</label><input name="endDate" type="date" value="${esc(item?.endDate || addDays(todayISO(), 90))}" /></div>
      <div class="field"><label>&nbsp;</label><button class="primary-btn" type="submit">${item ? "Proje Kartını Güncelle" : "Proje Kartı Aç"}</button></div>
    </form>
  `;
}

function renderChecksCardFormOnly(item = null) {
  return `
    <form class="form-grid three" data-form="check">
      ${item ? `<input name="id" type="hidden" value="${esc(item.id)}" />` : ""}
      <div class="field"><label>Tip</label><select name="type"><option value="cek"${selectedOption("cek", item?.type)}>Çek</option><option value="senet"${selectedOption("senet", item?.type)}>Senet</option></select></div>
      <div class="field"><label>Taraf</label><select name="partyType"><option value="incoming"${selectedOption("incoming", item?.partyType)}>Alınan</option><option value="outgoing"${selectedOption("outgoing", item?.partyType)}>Verilen</option></select></div>
      <div class="field"><label>Cari</label><select name="partnerId" required>${partnerOptions("", item?.partnerId)}</select></div>
      <div class="field"><label>Seri / No</label><input name="serial" type="text" value="${esc(item?.serial || "")}" required /></div>
      <div class="field"><label>Banka Adı</label><input name="bankName" type="text" value="${esc(item?.bankName || "")}" /></div>
      <div class="field"><label>Tutar</label><input name="amount" type="number" step="0.01" value="${esc(String(item?.amount ?? ""))}" required /></div>
      <div class="field"><label>Keşide</label><input name="issueDate" type="date" value="${esc(item?.issueDate || todayISO())}" /></div>
      <div class="field"><label>Vade</label><input name="dueDate" type="date" value="${esc(item?.dueDate || addDays(todayISO(), 30))}" /></div>
      <div class="field"><label>Durum</label><select name="status"><option value="portfoy"${selectedOption("portfoy", item?.status)}>Portföy</option><option value="tahsil"${selectedOption("tahsil", item?.status)}>Tahsil</option><option value="odendi"${selectedOption("odendi", item?.status)}>Ödendi</option></select></div>
      <div class="field"><label>Not</label><input name="note" type="text" value="${esc(item?.note || "")}" /></div>
      <div class="field"><label>&nbsp;</label><button class="primary-btn" type="submit">${item ? "Portföy Kartını Güncelle" : "Portföy Kartı Aç"}</button></div>
    </form>
  `;
}

function renderPlansCardFormOnly(item = null) {
  return `
    <form class="form-grid three" data-form="plan">
      ${item ? `<input name="id" type="hidden" value="${esc(item.id)}" />` : ""}
      <div class="field"><label>Başlık</label><input name="title" type="text" value="${esc(item?.title || "")}" required /></div>
      <div class="field"><label>Yön</label><select name="direction"><option value="receivable"${selectedOption("receivable", item?.direction)}>Alacak</option><option value="payable"${selectedOption("payable", item?.direction)}>Borç</option></select></div>
      <div class="field"><label>Cari</label><select name="partnerId" required>${partnerOptions("", item?.partnerId)}</select></div>
      <div class="field"><label>Proje</label><select name="projectId"><option value="">Bağlama yok</option>${projectOptions(item?.projectId || "")}</select></div>
      <div class="field"><label>Tarih</label><input name="date" type="date" value="${esc(item?.date || todayISO())}" /></div>
      <div class="field"><label>Vade</label><input name="dueDate" type="date" value="${esc(item?.dueDate || addDays(todayISO(), 30))}" /></div>
      <div class="field"><label>Tutar</label><input name="amount" type="number" step="0.01" value="${esc(String(item?.amount ?? ""))}" required /></div>
      <div class="field"><label>Not</label><input name="notes" type="text" value="${esc(item?.notes || "")}" /></div>
      <div class="field"><label>&nbsp;</label><button class="primary-btn" type="submit">${item ? "Plan Kartını Güncelle" : "Plan Kartı Aç"}</button></div>
    </form>
  `;
}

function renderSalesCardFormOnly(item = null) {
  return `
    <form class="form-grid three" data-form="sales">
      ${item ? `<input name="id" type="hidden" value="${esc(item.id)}" />` : ""}
      <div class="field"><label>Tarih</label><input name="date" type="date" value="${esc(item?.date || todayISO())}" /></div>
      <div class="field"><label>Müşteri</label><select name="customerId" required>${partnerOptions("customer", item?.customerId)}</select></div>
      <div class="field"><label>Proje</label><select name="projectId"><option value="">Bağlama yok</option>${projectOptions(item?.projectId || "")}</select></div>
      <div class="field"><label>Net Tutar</label><input name="netAmount" type="number" step="0.01" value="${esc(String(item?.net ?? ""))}" required /></div>
      <div class="field"><label>KDV %</label><input name="vatRate" type="number" value="${esc(String(item?.vatRate ?? 20))}" /></div>
      <div class="field"><label>Vade</label><input name="dueDate" type="date" value="${esc(item?.dueDate || addDays(todayISO(), 30))}" /></div>
      <div class="field"><label>Açıklama</label><input name="description" type="text" value="${esc(item?.description || "")}" /></div>
      <div class="field"><label>&nbsp;</label><button class="primary-btn" type="submit">${item ? "Satış Faturasını Güncelle" : "Satış Faturası Aç"}</button></div>
    </form>
  `;
}

function renderPurchasingCardFormOnly(item = null) {
  return `
    <form class="form-grid three" data-form="purchase">
      ${item ? `<input name="id" type="hidden" value="${esc(item.id)}" />` : ""}
      <div class="field"><label>Tarih</label><input name="date" type="date" value="${esc(item?.date || todayISO())}" /></div>
      <div class="field"><label>Tedarikçi</label><select name="supplierId" required>${partnerOptions("supplier", item?.supplierId)}</select></div>
      <div class="field"><label>Proje</label><select name="projectId"><option value="">Bağlama yok</option>${projectOptions(item?.projectId || "")}</select></div>
      <div class="field"><label>Gider Hesabı</label><select name="expenseAccount"><option value="6210"${selectedOption("6210", item?.expenseAccount)}>6210 - Satılan Hizmet Maliyeti</option><option value="7400"${selectedOption("7400", item?.expenseAccount)}>7400 - Genel Yönetim Giderleri</option></select></div>
      <div class="field"><label>Net Tutar</label><input name="netAmount" type="number" step="0.01" value="${esc(String(item?.net ?? ""))}" required /></div>
      <div class="field"><label>KDV %</label><input name="vatRate" type="number" value="${esc(String(item?.vatRate ?? 20))}" /></div>
      <div class="field"><label>Vade</label><input name="dueDate" type="date" value="${esc(item?.dueDate || addDays(todayISO(), 30))}" /></div>
      <div class="field"><label>Açıklama</label><input name="description" type="text" value="${esc(item?.description || "")}" /></div>
      <div class="field"><label>&nbsp;</label><button class="primary-btn" type="submit">${item ? "Alış Faturasını Güncelle" : "Alış Faturası Aç"}</button></div>
    </form>
  `;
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
                Tüm operasyonlar finans ve süreç akışlarıyla birlikte izlenir.
              </p>
            </div>
            <span class="pill">Operasyon omurgası aktif</span>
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
                  <tr><td>İşlem adedi</td><td>${esc(String(state.cashTransactions.length + state.invoices.length + state.purchaseBills.length))}</td><td class="muted">Finans ve ticari hareketler</td></tr>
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
          İnşaat firması için stok hareketi, satınalma ve şantiye tüketimi tek akışta izlenir.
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
          Banka hesapları üzerinden tüm giriş ve çıkış hareketleri tek ekranda izlenir.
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
            <div><span class="muted">Kaynak</span><strong>${esc(invoiceSourceLabel(latestInvoice))}</strong></div>
            <div><span class="muted">Hakediş</span><strong>${esc(progressByInvoice(latestInvoice)?.number || "-")}</strong></div>
            <div><span class="muted">Net</span><strong>${esc(money(latestInvoice.net))}</strong></div>
            <div><span class="muted">KDV</span><strong>${esc(money(latestInvoice.vat))}</strong></div>
            <div><span class="muted">KDV Tevkifatı</span><strong>${esc(money(latestInvoice.vatWithholdingAmount || 0))}</strong></div>
            <div><span class="muted">Stopaj</span><strong>${esc(money(latestInvoice.withholdingAmount || 0))}</strong></div>
            <div><span class="muted">Brüt Toplam</span><strong>${esc(money(latestInvoice.grossTotal || round2((latestInvoice.net || 0) + (latestInvoice.vat || 0))))}</strong></div>
            <div><span class="muted">Net Tahsilat</span><strong>${esc(money(latestInvoice.total))}</strong></div>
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
                <th>Kaynak</th>
                <th>Müşteri</th>
                <th>Proje</th>
                <th>Hakediş Detayı</th>
                <th>Net</th>
                <th>KDV</th>
                <th>KDV Tevkifat</th>
                <th>Stopaj</th>
                <th>Net Tahsilat</th>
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
                      <td><span class="pill">${esc(invoiceSourceLabel(invoice))}</span></td>
                      <td>${esc(partnerById(invoice.customerId)?.name || "-")}</td>
                      <td>${esc(projectById(invoice.projectId)?.name || "-")}</td>
                      <td>${esc(invoiceDetailSummary(invoice))}</td>
                      <td>${esc(money(invoice.net))}</td>
                      <td>${esc(money(invoice.vat))}</td>
                      <td>${esc(money(invoice.vatWithholdingAmount || 0))}</td>
                      <td>${esc(money(invoice.withholdingAmount || 0))}</td>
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
    const total = partnerBalance(partner.id);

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
          Cari bakiyeler satış/satınalma ve tahsilat/ödeme planları üzerinden otomatik güncellenir.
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
                <th>Bakiye</th>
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
                      <td class="${partner.balance >= 0 ? "success" : "danger"}">${esc(money(partner.balance))}</td>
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
              <option value="sgk">SGK</option>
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
  const totalGross = state.progressBills.reduce((sum, bill) => sum + (bill.grossTotal || bill.total || 0), 0);
  const totalNet = state.progressBills.reduce((sum, bill) => sum + (bill.total || 0), 0);
  const totalVatWithholding = state.progressBills.reduce((sum, bill) => sum + (bill.vatWithholdingAmount || 0), 0);
  const totalWithholding = state.progressBills.reduce((sum, bill) => sum + (bill.withholdingAmount || 0), 0);
  const averageProgress = state.progressBills.length
    ? state.progressBills.reduce((sum, bill) => sum + bill.percentage, 0) / state.progressBills.length
    : 0;
  const latestProgress = state.progressBills[0] || null;
  const progressFormOpen = Boolean(workspaceUi.progressFormOpen);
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
          <div class="metric-note">Brüt KDV dahil hakediş hacmi</div>
        </article>
        <article class="metric-card">
          <div class="metric-label">Kesintiler</div>
          <div class="metric-value">${esc(money(totalVatWithholding + totalWithholding))}</div>
          <div class="metric-note">KDV tevkifatı ve stopaj</div>
        </article>
        <article class="metric-card">
          <div class="metric-label">Net Tahsilat</div>
          <div class="metric-value">${esc(money(totalNet))}</div>
          <div class="metric-note">Tahsilat planına yansıyan tutar</div>
        </article>
      </section>

      <section class="module-card">
        <div class="section-label">Hakediş</div>
        <h2 class="section-title">İş bazlı tahakkuk</h2>
        <p class="section-subtitle">
          Proje ilerleme yüzdesine göre hakediş kaydı oluşturur; onaylanınca satış faturası oluşturulur.
        </p>
        <button type="button" class="ghost-btn" data-progress-toggle-form>
          ${progressFormOpen ? "Tahakkuk girişini gizle" : "Tahakkuk girişi aç"}
        </button>

        ${progressFormOpen ? `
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
            <label>KDV Tevkifatı</label>
            <div class="inline-fields">
              <input name="vatWithholdingNumerator" type="number" min="0" step="1" value="4" aria-label="Tevkifat payı" />
              <span>/</span>
              <input name="vatWithholdingDenominator" type="number" min="1" step="1" value="10" aria-label="Tevkifat paydası" />
            </div>
          </div>
          <div class="field checkbox-field">
            <label>Yıllara sari iş</label>
            <label class="check-row"><input name="isMultiYear" type="checkbox" /> <span>%5 stopaj uygula</span></label>
          </div>
          <div class="field">
            <label>Stopaj Oranı (%)</label>
            <input name="withholdingRate" type="number" min="0" step="0.01" value="5" />
          </div>
          <div class="field">
            <label>Vade Tarihi</label>
            <input name="dueDate" type="date" value="${addDays(todayISO(), 30)}" />
          </div>
          <div class="field">
            <label>Durum</label>
            <select name="status">
              <option value="taslak">Taslak</option>
              <option value="onay_bekliyor">Onay Bekliyor</option>
            </select>
          </div>
          <div class="field" style="grid-column: 1 / -1;">
            <label>Not</label>
            <input name="note" type="text" placeholder="Hakediş açıklaması" />
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <button class="primary-btn" type="submit">Hakediş Kaydet</button>
          </div>
        </form>
        ` : `<div class="empty-state">Tahakkuk giriş ekranı gizli. Açmak için yukarıdaki butonu kullanın.</div>`}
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
            <div><span class="muted">Durum</span><strong>${esc(progressStatusLabel(latestProgress.status))}</strong></div>
            <div><span class="muted">Satış Faturası</span><strong>${esc(latestProgress.invoiceNumber || "-")}</strong></div>
            <div><span class="muted">İlerleme</span><strong>${esc(String(latestProgress.percentage))}%</strong></div>
            <div><span class="muted">Tutar</span><strong>${esc(money(latestProgress.amount))}</strong></div>
            <div><span class="muted">KDV</span><strong>${esc(money(latestProgress.vat))}</strong></div>
            <div><span class="muted">KDV Tevkifatı</span><strong>${esc(money(latestProgress.vatWithholdingAmount || 0))}</strong></div>
            <div><span class="muted">Stopaj</span><strong>${esc(money(latestProgress.withholdingAmount || 0))}</strong></div>
            <div><span class="muted">Brüt Toplam</span><strong>${esc(money(latestProgress.grossTotal || latestProgress.total))}</strong></div>
            <div><span class="muted">Net Tahsilat</span><strong>${esc(money(latestProgress.total))}</strong></div>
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
                <th>Durum</th>
                <th>Satış Faturası</th>
                <th>İlerleme</th>
                <th>Tutar</th>
                <th>KDV</th>
                <th>KDV Tevkifat</th>
                <th>Stopaj</th>
                <th>Net Tahsilat</th>
                <th>İşlem</th>
              </tr>
            </thead>
            <tbody>
              ${state.progressBills
                .map(
                  (bill) => {
                    const expanded = Boolean(workspaceUi.progressExpandedById[bill.id]);
                    return `
                    <tr>
                      <td><button type="button" class="link-btn" data-progress-toggle-row="${esc(bill.id)}">${expanded ? "▾" : "▸"} ${esc(datePretty(bill.date))}</button></td>
                      <td>${esc(bill.number)}</td>
                      <td>${esc(bill.projectName)}</td>
                      <td>${esc(bill.customerName)}</td>
                      <td><span class="pill">${esc(progressStatusLabel(bill.status))}</span></td>
                      <td>${esc(bill.invoiceNumber || "-")}</td>
                      <td>${esc(String(bill.percentage))}%</td>
                      <td>${esc(money(bill.amount))}</td>
                      <td>${esc(money(bill.vat))}</td>
                      <td>${esc(money(bill.vatWithholdingAmount || 0))}</td>
                      <td>${esc(money(bill.withholdingAmount || 0))}</td>
                      <td>${esc(money(bill.total))}</td>
                      <td>
                        ${
                          bill.invoiceId
                            ? `<span class="muted">Faturalaştı</span>`
                            : `<button type="button" class="link-btn" data-progress-approve="${esc(bill.id)}">Onayla / Faturaya Çevir</button>`
                        }
                      </td>
                    </tr>
                    ${
                      expanded
                        ? `<tr>
                            <td colspan="13" class="muted">
                              <strong>Detay:</strong> Not: ${esc(bill.note || "-")} | Vade: ${esc(bill.dueDate ? datePretty(bill.dueDate) : "-")} | Brüt: ${esc(money(bill.grossTotal || (bill.amount + bill.vat)))} | Onay: ${esc(bill.approvedAt ? datePretty(bill.approvedAt) : "-")}
                            </td>
                          </tr>`
                        : ""
                    }
                  `;
                  },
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
  return renderPnlFromInvoices();
}

function renderPnlFromInvoices() {
  const salesRows = getPnlSalesRows();
  const revenue = round2(salesRows.reduce((sum, row) => sum + row.net, 0));
  const expense = Math.max(0, accountNet("6210")) + Math.max(0, accountNet("6300")) + Math.max(0, accountNet("7400")) + Math.max(0, accountNet("7700"));
  const gross = revenue - expense;
  const salesDetailOpen = workspaceUi.pnlDetailOpen === "sales";
  const rows = [
    { id: "sales", label: "Satış Gelirleri", value: revenue, count: salesRows.length },
    { label: "Satılan Hizmet Maliyeti", value: accountNet("6210") },
    { label: "Direkt İşçilik", value: accountNet("6300") },
    { label: "Genel Yönetim Giderleri", value: accountNet("7400") },
    { label: "Finansman Giderleri", value: accountNet("7700") },
  ];

  return `
    <div class="page-grid financial-report-shell">
      <section class="financial-report-hero">
        <div class="financial-report-brand">
          <div class="financial-report-logo">AE</div>
          <div>
            <h2>ERP PRO</h2>
            <p>Mali İşler Yönetim Raporu</p>
          </div>
        </div>
        <div class="financial-report-meta">
          <strong>Kar / Zarar Performans Raporu</strong>
          <div>
            <span>Canlı veri</span>
            <span>${esc(datePretty(todayISO()))}</span>
            <span>Fatura bazlı gelir</span>
          </div>
        </div>
      </section>

      <section class="report-card report-panel">
        <div class="report-section-title">
          <div class="report-section-icon">₺</div>
          <div>
            <div class="section-label">Kar / zarar</div>
            <h2 class="section-title">İşletme sonucu</h2>
            <p class="section-subtitle">
              Satış geliri doğrudan satış faturalarının KDV hariç net tutarlarından hesaplanır; KDV, tevkifat ve stopaj ayrı izlenir.
            </p>
          </div>
          <div class="report-section-line"></div>
        </div>

        <div class="form-grid three kpi-hero">
          <div class="metric-card kpi-card positive">
            <div class="metric-label">Gelir</div>
            <div class="metric-value">${esc(money(revenue))}</div>
            <div class="metric-note">${esc(String(salesRows.length))} satış faturası net toplamı</div>
          </div>
          <div class="metric-card kpi-card negative">
            <div class="metric-label">Gider</div>
            <div class="metric-value">${esc(money(expense))}</div>
            <div class="metric-note">Maliyet ve operasyon giderleri</div>
          </div>
          <div class="metric-card kpi-card ${gross >= 0 ? "positive" : "negative"}">
            <div class="metric-label">Net Kar</div>
            <div class="metric-value ${gross >= 0 ? "success" : "danger"}">${esc(money(gross))}</div>
            <div class="metric-note">Fatura gelirleri - giderler</div>
          </div>
        </div>
      </section>

      <section class="report-card report-panel">
        <div class="report-section-title compact">
          <div class="report-section-icon">%</div>
          <div>
            <div class="section-label">Dağılım</div>
            <h2 class="section-title">Gelir ve gider barları</h2>
          </div>
          <div class="report-section-line"></div>
        </div>
        <div class="report-bars">
          ${rows
            .map((row) => {
              const magnitude = Math.abs(row.value);
              const max = Math.max(1, ...rows.map((item) => Math.abs(item.value)));
              const percent = Math.max(8, (magnitude / max) * 100);
              const content = `
                  <div><strong>${esc(row.label)}</strong>${row.count !== undefined ? `<small>${esc(String(row.count))} fatura</small>` : ""}</div>
                  <div class="bar-track">
                    <div class="bar-fill" style="width:${percent}%;"></div>
                  </div>
                  <div class="${row.value >= 0 ? "success" : "danger"}">${esc(money(row.value))}</div>
              `;
              return row.id === "sales"
                ? `<button type="button" class="bar-row bar-row-button ${salesDetailOpen ? "active" : ""}" data-pnl-detail="sales" aria-expanded="${salesDetailOpen ? "true" : "false"}">${content}</button>`
                : `<div class="bar-row">${content}</div>`;
            })
            .join("")}
        </div>
      </section>

      ${salesDetailOpen ? renderPnlSalesDetails(salesRows) : ""}
    </div>
  `;
}

function getPnlSalesRows() {
  return (state.invoices || [])
    .map((invoice) => {
      const progress = progressByInvoice(invoice);
      const net = round2(num(invoice.net ?? invoice.amount ?? 0));
      const vat = round2(num(invoice.vat || 0));
      const gross = round2(num(invoice.grossTotal || net + vat));
      const deductions = round2(num(invoice.vatWithholdingAmount || 0) + num(invoice.withholdingAmount || 0));
      const collectable = round2(num(invoice.total || gross - deductions));
      const partner = partnerById(invoice.customerId);
      const project = projectById(invoice.projectId);
      return {
        id: invoice.id,
        date: invoice.date || "",
        number: invoice.number || "-",
        source: invoice.sourceType === "progress_bill" ? "Hakediş Faturası" : "Satış Faturası",
        description: invoice.description || progress?.note || "-",
        customerName: partner?.name || invoice.customerName || "-",
        projectName: project?.name || progress?.projectName || "-",
        net,
        vat,
        gross,
        deductions,
        collectable,
        status: invoice.status || "open",
      };
    })
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}

function renderPnlSalesDetails(rows) {
  const totals = rows.reduce(
    (sum, row) => {
      sum.net += row.net;
      sum.vat += row.vat;
      sum.gross += row.gross;
      sum.deductions += row.deductions;
      sum.collectable += row.collectable;
      return sum;
    },
    { net: 0, vat: 0, gross: 0, deductions: 0, collectable: 0 },
  );

  return `
    <section class="report-card report-panel">
      <div class="section-head">
        <div>
          <div class="section-label">Ayrıntı</div>
          <h2 class="section-title">Kar-zarara giren satış faturaları</h2>
          <p class="section-subtitle">Gelir kolonunda sadece KDV hariç net fatura tutarı dikkate alınır.</p>
        </div>
        <span class="pill">${esc(String(rows.length))} fatura</span>
      </div>
      <div class="report-summary-grid">
        <article><span>Net Satış</span><strong>${esc(money(totals.net))}</strong></article>
        <article><span>KDV</span><strong>${esc(money(totals.vat))}</strong></article>
        <article><span>Tevkifat / Stopaj</span><strong>${esc(money(totals.deductions))}</strong></article>
        <article><span>Brüt</span><strong>${esc(money(totals.gross))}</strong></article>
        <article><span>Net Tahsilat</span><strong>${esc(money(totals.collectable))}</strong></article>
      </div>
      <div class="table-wrap report-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Tarih</th>
              <th>Fatura</th>
              <th>Kaynak</th>
              <th>Cari</th>
              <th>Proje</th>
              <th>Açıklama</th>
              <th>Net Satış</th>
              <th>KDV</th>
              <th>Kesinti</th>
              <th>Net Tahsilat</th>
            </tr>
          </thead>
          <tbody>
            ${rows.length
              ? rows
                  .map(
                    (row) => `
                      <tr>
                        <td>${esc(datePretty(row.date))}</td>
                        <td>${esc(row.number)}</td>
                        <td>${esc(row.source)}</td>
                        <td>${esc(row.customerName)}</td>
                        <td>${esc(row.projectName)}</td>
                        <td>${esc(row.description)}</td>
                        <td>${esc(money(row.net))}</td>
                        <td>${esc(money(row.vat))}</td>
                        <td>${esc(money(row.deductions))}</td>
                        <td>${esc(money(row.collectable))}</td>
                      </tr>
                    `,
                  )
                  .join("")
              : `<tr><td colspan="10" class="muted">Kar-zarara aktarılacak satış faturası yok.</td></tr>`}
          </tbody>
        </table>
      </div>
    </section>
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
        <h2 class="section-title">Filtreli operasyon raporu</h2>
        <p class="section-subtitle">
          Tarih aralığına göre satış, satınalma, tahsilat ve proje hareketlerini tek raporda toplayın.
        </p>
        <div class="workspace-actions">
          <button type="button" class="workspace-action" data-system-action="excel">Excel</button>
          <button type="button" class="workspace-action" data-system-action="pdf">PDF</button>
        </div>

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
              ${["finance", "sales", "purchasing", "warehouse", "bank"].map((module) => `<option value="${module}" ${filters.module === module ? "selected" : ""}>${esc(moduleLabel(module))}</option>`).join("")}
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
        <h2 class="section-title">Filtreli operasyon raporu</h2>
        <p class="section-subtitle">
          Tarih aralığına göre satış, satınalma, tahsilat ve proje hareketlerini tek raporda toplayın.
        </p>
        <div class="workspace-actions">
          <button type="button" class="workspace-action" data-system-action="excel">Excel</button>
          <button type="button" class="workspace-action" data-system-action="pdf">PDF</button>
        </div>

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
              ${["finance", "sales", "purchasing", "warehouse", "bank"].map((module) => `<option value="${module}" ${filters.module === module ? "selected" : ""}>${esc(moduleLabel(module))}</option>`).join("")}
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

function auditBackupFinancialState(snapshot) {
  const issues=[];
  const validRow=r=>r && typeof r==="object" && !Array.isArray(r);
  const cents=v=>{
    if(typeof v!=="number" && (typeof v!=="string" || !/^-?\d+(?:\.\d+)?$/.test(v))) return null;
    const n=Number(v), c=Math.round(n*100);
    return Number.isFinite(n)&&Number.isSafeInteger(c)?c:null;
  };
  const partners=new Set(snapshot.partners.filter(validRow).map(r=>String(r.id)));
  for(const [key,field] of [["invoices","customerId"],["purchaseBills","supplierId"]]){
    const seen=new Set();
    for(const row of snapshot[key].filter(validRow)){
      const label=key+" / "+String(row.number||row.id||"?");
      if(!row[field] || !partners.has(String(row[field]))) issues.push(label+": cari bağlantısı eksik");
      const number=String(row.number||"").trim().toLocaleUpperCase("tr-TR");
      const identity=key==="purchaseBills"?String(row[field])+"|"+number:number;
      if(!number) issues.push(label+": fatura numarası eksik");
      else if(seen.has(identity)) issues.push(label+": mükerrer fatura numarası");
      seen.add(identity);
      for(const field of ["net","vat","total"]) if(cents(row[field])===null) issues.push(label+": geçersiz "+field);
    }
  }
  for(const entry of snapshot.journalEntries.filter(validRow)){
    const label="Fiş "+String(entry.reference||entry.id||"?");
    if(!Array.isArray(entry.lines)||!entry.lines.length){issues.push(label+": fiş satırı eksik");continue;}
    let debit=0,credit=0,valid=true;
    for(const line of entry.lines){
      if(!validRow(line)){valid=false;break;}
      const d=cents(line.debit??0),c=cents(line.credit??0);
      if(d===null||c===null||d<0||c<0){valid=false;break;}
      debit+=d;credit+=c;
    }
    if(!valid||!Number.isSafeInteger(debit)||!Number.isSafeInteger(credit)) issues.push(label+": geçersiz borç/alacak");
    else if(debit!==credit) issues.push(label+": borç/alacak farkı "+((debit-credit)/100).toFixed(2));
    if(entry.partnerId&&!partners.has(String(entry.partnerId))) issues.push(label+": cari bağlantısı eksik");
  }
  return issues;
}

function renderSecurityCenter() {
  if (currentUser?.user?.role !== "admin") return '<section class="panel">Yönetici yetkisi gerekli.</section>';
  return `<section class="panel" style="padding:16px"><h2 class="section-title">Veri Güvenliği Merkezi</h2>
  <p>ERP veri yedeği kullanıcı parolalarını ve oturumları içermez. Dosyayı güvenli bir konumda saklayın.</p>
  <a class="workspace-action primary" href="/api/backup" download>Sunucu veri yedeğini indir</a>
  <h3>Yedek dosyası ön kontrolü</h3><p>Dosya yalnızca tarayıcıda incelenir; sunucuya gönderilmez ve kayıtlar değiştirilmez.</p>
  <label for="backup-file">JSON yedek dosyası</label><input id="backup-file" type="file" accept=".json,application/json" data-backup-validate>
  <pre id="backup-validation-result" role="status" style="white-space:pre-wrap"></pre>
  <p>Geri yükleme ve otomatik yedekleme henüz etkin değildir.</p>
  <h3>İşlem geçmişi</h3><button type="button" class="workspace-action" data-audit-load>Son 200 işlemi getir</button>
  <div data-audit-results role="region" aria-label="İşlem geçmişi"></div></section>`;
}

function renderUsers() {
  const systemTools = `
    <section class="module-card">
      <div class="section-label">Sistem</div>
      <h2 class="section-title">Sistem işlemleri</h2>
      <p class="section-subtitle">JSON, Excel, PDF, rehber, yazdırma ve oturum işlemleri bu modülden yönetilir.</p>
      <div class="workspace-actions">
        <button class="workspace-action" type="button" data-system-action="export">JSON indir</button>
        <button class="workspace-action" type="button" data-system-action="excel">Excel</button>
        <button class="workspace-action" type="button" data-system-action="pdf">PDF</button>
        <button class="workspace-action" type="button" data-system-action="guide">Rehber</button>
        <button class="workspace-action" type="button" data-system-action="print">Yazdır</button>
        <button class="workspace-action danger-btn" type="button" data-system-action="logout">Çıkış</button>
      </div>
    </section>
  `;

  if (currentUser?.user?.role !== "admin") {
    return `
      <div class="page-grid">
        ${systemTools}
        <section class="panel">
          <h2 class="section-title">Erişim kısıtlı</h2>
          <p class="section-subtitle">Kullanıcı yönetimi sadece admin rolüne açıktır.</p>
        </section>
      </div>
    `;
  }

  return `
    <div class="page-grid">
      ${systemTools}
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
    sales: "Satış Faturası PDF",
    delivery: "İrsaliye PDF",
    progress: "Hakediş PDF",
    reports: "Filtreli Rapor PDF",
  };
  const label = titleMap[state.activeTab] || "ERP PDF";
  return `<div class="pdf-page"><div class="empty-state">${esc(label)} için yazdırılabilir belge bulunamadı.</div></div>`;
}

function getPrintableSectionForExport() {
  const existing=document.querySelector(".print-doc");
  if(!existing || state.activeTab==="hr"){
    const data=buildExcelExport();
    if(data){
      const sheets=state.activeTab==="management"?managementSheets(state,{today:todayISO(),chart:accountCatalog}).sheets:state.activeTab==="hr"?hrWorkbookSheets(state):[{name:navItems.find(n=>n.id===state.activeTab)?.label||"Rapor",headers:data.headers,rows:data.rows}];
      const html=sheets.map(sheet=>`<section><h2>${esc(sheet.name)}</h2><table><thead><tr>${sheet.headers.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${sheet.rows.map(row=>`<tr>${row.map(cell=>`<td>${esc(typeof cell==="number"?cell.toLocaleString("tr-TR",{maximumFractionDigits:2}):cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></section>`).join("");
      return {title:state.company.name,html};
    }
  }
  const map = {
    sales: "Satış Faturası PDF",
    delivery: "İrsaliye PDF",
    progress: "Hakediş PDF",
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
    finance: "Kasa",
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

function partnerOptions(type = "", selectedId = "") {
  const filtered = type ? state.partners.filter((partner) => partner.type === type) : state.partners;
  return filtered
    .map((partner) => `<option value="${esc(partner.id)}"${selectedOption(partner.id, selectedId)}>${esc(partner.name)} (${esc(partner.type)})</option>`)
    .join("");
}

function projectOptions(selectedId = "") {
  return state.projects
    .map((project) => `<option value="${esc(project.id)}"${selectedOption(project.id, selectedId)}>${esc(project.code)} - ${esc(project.name)}</option>`)
    .join("");
}

function stockOptions(selectedId = "") {
  return state.stockItems
    .map((item) => `<option value="${esc(item.id)}"${selectedOption(item.id, selectedId)}>${esc(item.code)} - ${esc(item.name)}</option>`)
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
  return account.normalSide === "debit" ? balance : -balance;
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
