import { icon } from "./icons.js";
import { initHeroStage } from "./hero_stage.js";
import { renderGuideView, initGuideStage } from "./guide_stage.js";
import { animateCount } from "./stageshow.js";
import { PRESENT_SLIDES, renderPresentOverlay, disposePresentCharts } from "./present_view.js";
import {
  renderWorkOverview,
  renderRecruitingWorkView,
  renderErWorkView,
  renderPayWorkView,
  renderOrgTalentOverviewPanel,
  disposeWorkCharts,
} from "./work_dashboards.js";
import {
  esc,
  MODULE_BOARDS,
  TOOL_META,
  MOD_HEADER_INFO,
  renderWorkspaceContext,
  bindPeriodPickers,
  formatPeriodLabel,
  renderDemoWalkthrough,
  renderHomeView,
  renderHqExecutiveView,
  renderHqDbStatusView,
  renderBusinessModuleView,
  renderFullDashboardView,
  renderToolsDirectoryView,
  renderCentralDbView,
  renderFlowStudioView,
  renderToolDetailDrawer,
  renderNodeDetailDrawer,
  renderEmployee360View,
  renderEmbeddedToolView,
} from "./views.js";
import {
  renderExecutiveOverviewView,
  renderTalentArchiveModuleView,
  renderTalentPeopleDrawer,
  renderEmployeeDossierDrawer,
  computeTalentStats,
  normalizeManageLevel,
  getManageGroup,
  exportOrgTreePng,
} from "./talent_view.js";

const state = {
  boot: null,
  period: "",
  workSlice: "all",
  theme: localStorage.getItem("hr_platform_theme") || "light",
  railCollapsed: localStorage.getItem("hr_platform_rail") === "1",
  showOnboarding: localStorage.getItem("hr_platform_onboard_hide") !== "1",
  railScope: "modules",
  lastModuleHash: "#/",
  lastDbHash: "#/db-home",
  exec: {
    scopeMode: "all",
    dimTab: "",
    loading: false,
    loadedKey: "",
    data: null,
  },
  boardDemoMode: false,
  route: { page: "home", param: "" },
  modState: { filter: "all", q: "" },
  toolState: { modFilter: "all", q: "" },
  flow: { mod: "all", preset: "all", q: "", pinnedCode: null },
  db: {
    mode: "table",
    layer: "all",
    mod: "all",
    catQ: "",
    activeCode: "S03",
    rowQ: "",
    page: 1,
    masked: false,
    appendMode: false,
    precheckBeforeImport: true,
    pendingFile: null,
    pendingSheet: "",
    precheck: null,
    batchQueue: [],
    showAddForm: false,
    editRow: null,
    editCode: "",
    detail: null,
    lastReceipt: null,
    globalQ: "",
    globalRes: null,
    showGuidePanel: false,
    showAutoFolderEdit: false,
    showAutoFolderFiles: false,
    autoFolderScanning: false,
  },
  emp360: {
    q: "",
    list: null,
    activeId: "",
    profile: null,
    tab: "overview",
    loading: false,
    error: "",
  },
  talent: {
    tab: "overview",
    bu: "",
    level: "",
    grid9Bu: "",
    grid9Level: "",
    spanMode: "group",
    orgExpanded: false,
    masked: false,
    demoPreview: false,
    showImportPanel: false,
    checking: false,
    importError: "",
    pendingFile: null,
    precheck: null,
    q: "",
    rosterBu: "",
    rosterLevel: "",
    rosterPerf: "",
    rosterPot: "",
    sortKey: "",
    sortDir: "asc",
    page: 1,
    pageSize: 20,
    loading: false,
    loadedKey: "",
    data: null,
    lastDrawerList: null,
    pendingEmpId: "",
  },
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function getActivePeriod() {
  return state.period || state.boot?.periods?.active || new Date().toISOString().slice(0, 7);
}

function getWritePeriod() {
  const period = getActivePeriod();
  if (period !== "all" && !/^\d{4}-ALL$/i.test(period)) return period;
  showToast("请先选择一个具体月份账期再写入数据。");
  return "";
}

function showToast(msg) {
  let box = $("#platform-toast");
  if (!box) {
    box = document.createElement("div");
    box.id = "platform-toast";
    box.style.cssText = "position:fixed;bottom:24px;right:24px;z-index:99;padding:11px 18px;border-radius:12px;background:var(--teal);color:#fff;font-size:13px;font-weight:600;box-shadow:var(--shadow-lift);transition:opacity 200ms ease;pointer-events:none";
    document.body.appendChild(box);
  }
  box.textContent = msg;
  box.style.opacity = "1";
  clearTimeout(showToast._tid);
  showToast._tid = setTimeout(() => { box.style.opacity = "0"; }, 3200);
}

async function copyTextSafe(text) {
  if (!text) return;
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch (_) {}
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.cssText = "position:fixed;left:-9999px;top:0";
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand("copy"); } catch (_) {}
  ta.remove();
}

let bootstrapRequest = 0;
let requestedPeriod = null;

async function loadBootstrap(periodOverride = null) {
  const targetPeriod = periodOverride ?? requestedPeriod ?? state.period;
  const qs = targetPeriod ? `?period=${encodeURIComponent(targetPeriod)}` : "";
  const request = ++bootstrapRequest;
  requestedPeriod = targetPeriod;
  try {
    const response = await fetch(`/api/platform/bootstrap${qs}`);
    const data = await response.json();
    if (request !== bootstrapRequest) return false;
    if (response.status === 401) location.replace("/login");
    if (!response.ok || data.error) throw new Error(data.error || "加载目录失败");
    if (data.periods?.active && data.periods.active !== state.period) {
      state.period = data.periods.active;
      state.db.page = 1;
      resetSinglePrecheck();
      state.db.batchQueue = [];
      batchPrecheckRequest++;
      state.db.showAddForm = false;
      state.db.editRow = null;
      state.db.editCode = "";
      state.db.lastReceipt = null;
      state.talent.loadedKey = "";
      state.talent.data = null;
      state.talent.precheck = null;
      state.talent.pendingFile = null;
      state.exec.loadedKey = "";
      state.exec.data = null;
    }
    state.boot = data;
    return true;
  } catch (error) {
    if (request !== bootstrapRequest) return false;
    throw error;
  } finally {
    if (request === bootstrapRequest) requestedPeriod = null;
  }
}

async function fetchNodeDetail(code, q = "", page = 1, masked = false) {
  const qs = new URLSearchParams({
    code,
    q,
    page: String(page),
    size: "50",
    period: getActivePeriod(),
  });
  if (masked) qs.set("masked", "1");
  const r = await fetch(`/api/platform/node?${qs.toString()}`);
  const data = await r.json();
  if (!r.ok || data.error) throw new Error(data.error || "读取中央数据库表失败");
  return data;
}

async function fetchGlobalDbSearch(q = "", masked = false) {
  const qs = new URLSearchParams({ q, period: getActivePeriod() });
  if (masked) qs.set("masked", "1");
  const r = await fetch(`/api/platform/db-search?${qs.toString()}`);
  const data = await r.json();
  if (!r.ok || data.error) throw new Error(data.error || "跨表搜索失败");
  return data;
}

async function fetchEmployee360List(q = "", masked = false, center = "all") {
  const qs = new URLSearchParams({ q, limit: "60" });
  if (masked) qs.set("masked", "1");
  if (center && center !== "all") qs.set("center", center);
  const r = await fetch(`/api/platform/employee-search?${qs.toString()}`);
  const data = await r.json();
  if (!r.ok || data.error) throw new Error(data.error || "检索员工列表失败");
  return data;
}

async function fetchEmployee360Profile(empId, masked = false, empCity = "") {
  const qs = new URLSearchParams({ emp_id: empId });
  if (masked) qs.set("masked", "1");
  if (empCity) qs.set("emp_city", empCity);
  const r = await fetch(`/api/platform/employee-360?${qs.toString()}`);
  const data = await r.json();
  if (!r.ok || data.error) throw new Error(data.error || "加载员工360档案失败");
  return data;
}

function findModByBoard(boardId) {
  for (const [m, list] of Object.entries(MODULE_BOARDS)) {
    if (list.some(b => b.id === boardId)) return m;
  }
  return "rec";
}

/* ── 账期切换绑定（全局顶部栏、数据库页、看板页与演示模式共用） ── */
async function switchActivePeriod(nextP) {
  if (!nextP || nextP === (requestedPeriod ?? state.period)) return false;
  try {
    if (!await loadBootstrap(nextP)) return false;
    closeDrawer();
    await renderCurrentRoute();
    if (state.period === nextP) showToast(`已切换至账期：${formatPeriodLabel(nextP)}`);
    return true;
  } catch (error) {
    const month = $("#inp-period-ym");
    if (month) month.value = state.period || "";
    const ctxSel = $("#ctx-period-select");
    if (ctxSel) ctxSel.value = state.period || "";
    showToast(`切换账期失败：${error.message}`);
    return false;
  }
}

function bindPeriodControls() {
  bindPeriodPickers($("#viewport"), state.boot, ym => switchActivePeriod(ym));
  $("#inp-period-ym")?.addEventListener("change", e => {
    if (e.target.value) switchActivePeriod(e.target.value);
  });

  $$("[data-switch-period]").forEach(btn => {
    btn.addEventListener("click", () => switchActivePeriod(btn.dataset.switchPeriod));
  });
}

/* ── 侧边栏：双视角（业务模块 vs 中央数据库）各自独立分类归档 + 模块主题色注入 ── */
function routeAllowed(hash) {
  const access = state.boot?.access;
  const [route, query] = hash.replace(/^#\/?/, "").split("?");
  const [page, id] = route.split("/");
  if (page === "walkthrough") return access?.demo === true;
  if (page === "db-home" || page === "db-employee" || page === "tool") return true;
  if (!access || access.role === "hrbp") return true;
  const params = new URLSearchParams(query);
  if (page === "module") return id === access.role || id === "tools";
  if (page === "board") return Object.hasOwn(state.boot.board_live, id);
  if (page === "db" || page === "flow") {
    const code = params.get("code");
    const mod = params.get("mod");
    return (!code || state.boot.nodes.some(node => node.code === code.toUpperCase()))
      && (!mod || mod === "all" || mod === access.role);
  }
  return false;
}

function applyAccess(root) {
  const access = state.boot?.access;
  if (!access || !root) return;
  const hrbp = access.role === "hrbp";
  $$('a[href^="#"]', root).forEach(link => {
    const href = link.getAttribute("href");
    if (href === "#/" && !hrbp) link.href = `#/module/${access.role}`;
    else if (!routeAllowed(href)) link.hidden = true;
  });
  $$("[data-open-node],[data-open-tool]", root).forEach(button => {
    if (button.dataset.openNode && !state.boot.nodes.some(node => node.code === button.dataset.openNode)) button.hidden = true;
    if (button.dataset.openTool && !state.boot.tools.some(tool => tool.id === button.dataset.openTool)) button.hidden = true;
  });
  const admin = ['a[href^="/api/platform/backup-db"]', '#btn-pick-restore-db', '#btn-seed-demo',
    '#btn-seed-demo-empty', '#btn-clear-all-db', '[data-seed-and-rerun]', '#btn-seed-org-compare'];
  const write = ['#db-upload-dropzone', '#btn-batch-import', '#btn-toggle-inline-add',
    '#btn-clear-node-data', '#btn-restore-snapshot', '[data-review-emp]', '.roster-review-fields',
    '[data-edit-row]', '[data-del-row]', '#btn-guide-seed-top', '#btn-guide-seed-card'];
  $$("[data-launch-local]", root).forEach(button => { button.hidden = true; });
  if (!hrbp) $$('a[href^="/legacy"], [data-side-mod], [data-side-tool-mod], [data-db-mod], [data-tool-mod], [data-flow-mod]', root).forEach(el => {
    const mod = el.dataset.sideMod || el.dataset.sideToolMod || el.dataset.dbMod || el.dataset.toolMod || el.dataset.flowMod;
    if (!mod || !["all", access.role].includes(mod)) el.hidden = true;
  });
  if (!hrbp || !access.can_write) $$(admin.join(","), root).forEach(el => { el.hidden = true; });
  if (!access.demo) $$([
    "#btn-seed-demo", "#btn-seed-demo-empty", "#btn-guide-seed-top", "#btn-guide-seed-card",
    "[data-seed-and-rerun]", "#btn-seed-org-compare", "#btn-clear-all-db",
  ].join(","), root).forEach(el => { el.hidden = true; });
  if (!access.can_write) $$(write.join(","), root).forEach(el => { el.hidden = true; });
  if (access.can_export_data === false) $$('a[href^="/api/platform/export-"],a[href^="/api/export"]', root).forEach(link => {
    const url = new URL(link.href);
    if (url.searchParams.get("template") !== "1" && url.pathname !== "/api/platform/export-all-templates") link.hidden = true;
  });
}

function renderAccount() {
  const access = state.boot?.access;
  if (!access) return;
  $("#account-controls").innerHTML = `
    ${access.cities.length > 1
      ? `<select id="select-city" class="snapshot-select" aria-label="查看地区">
          ${access.cities.map(city => `<option value="${esc(city.id)}" ${city.id === access.city ? "selected" : ""}>${esc(city.label)}</option>`).join("")}
        </select>`
      : `<span>${esc(access.city_label)}</span>`}
    <span title="${esc(access.username)}">${esc(access.role_label)}${access.can_write ? "" : " · 只读"}</span>
    ${access.can_manage_accounts ? '<a href="/admin" class="btn">账号与记录</a>' : ""}
    <button type="button" id="logout-account" class="btn">退出</button>`;
  $("#select-city")?.addEventListener("change", event => {
    const url = new URL(location.href);
    url.searchParams.set("city", event.target.value);
    location.assign(url);
  });
  $("#logout-account").addEventListener("click", async () => {
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (response.ok) location.replace("/login");
    else showToast("退出失败，请重试。");
  });
}

function syncChrome() {
  document.documentElement.setAttribute("data-theme", state.theme);
  $("#btn-theme-toggle").innerHTML = state.theme === "dark" ? icon("sun") : icon("moon");
  const shellEl = $("#app-shell");
  shellEl.classList.toggle("rail-collapsed", state.railCollapsed);

  const curScopeMod = state.route.page === "module" && ["rec", "er", "pay"].includes(state.route.param)
    ? state.route.param
    : state.route.page === "board"
      ? findModByBoard(state.route.param)
      : "";
  if (curScopeMod) shellEl.setAttribute("data-mod-scope", curScopeMod);
  else shellEl.removeAttribute("data-mod-scope");

  const isDbScope = state.railScope === "db";
  $("#rail-widgets").innerHTML = `
    <div class="mode-switch-pill" role="tablist" aria-label="侧栏目录切换">
      <button type="button" class="mode-switch-btn ${!isDbScope ? "is-active" : ""}" data-rail-scope="modules">业务模块</button>
      <button type="button" class="mode-switch-btn ${isDbScope ? "is-active" : ""}" data-rail-scope="db">中央数据库</button>
    </div>
  `;

  if (!state.boot) return;

  const impCnt = state.boot.storage?.imported_tables || 0;
  const derivedCnt = state.boot.storage?.derived_tables || 0;

  if (!isDbScope) {
    const activeMod = state.route.page === "module"
      ? state.route.param
      : state.route.page === "board"
        ? findModByBoard(state.route.param)
        : state.route.page;

    const renderModSubTree = modKey => {
      if (!["rec", "er", "pay"].includes(modKey) || activeMod !== modKey) return "";
      const isBoardsActive = state.route.page === "board"
        || (state.route.page === "module" && state.modState.filter === "boards");
      const isToolsActive = state.route.page === "module" && state.modState.filter === "tools";
      return `
        <div class="nav-sub-tree">
          <button type="button" class="nav-sub-btn ${isBoardsActive ? "is-sub-active" : ""}" data-side-mod-tab="boards" data-side-mod="${modKey}">看板</button>
          <button type="button" class="nav-sub-btn ${isToolsActive ? "is-sub-active" : ""}" data-side-mod-tab="tools" data-side-mod="${modKey}">工具</button>
        </div>
      `;
    };

    const renderToolsSubTree = () => {
      if (activeMod !== "tools") return "";
      return `
        <div class="nav-sub-tree">
          ${[
            ["all", `全部工具 (${state.boot.tools.length})`],
            ["er", "员工关系"],
            ["pay", "薪酬模块"],
            ["rec", "招聘模块"],
            ["att", "考勤模块"],
            ["common", "全职能通用"],
          ].map(([k, lbl]) => `
            <button type="button" class="nav-sub-btn ${(state.toolState.modFilter || "all") === k ? "is-sub-active" : ""}" data-side-tool-mod="${k}">${lbl}</button>
          `).join("")}
        </div>
      `;
    };

    const renderTalentSubTree = () => {
      if (activeMod !== "talent") return "";
      return `
        <div class="nav-sub-tree">
          ${[
            ["overview", "组织与人才总览"],
            ["structure", "组织架构树"],
            ["span", "管理配比分析"],
            ["roster", "详细人才档案"],
          ].map(([k, lbl]) => `
            <a href="${k === "overview" ? "#/module/talent" : `#/module/talent?tab=${k}`}" class="nav-sub-btn ${(state.talent.tab || "overview") === k ? "is-sub-active" : ""}">${lbl}</a>
          `).join("")}
        </div>
      `;
    };

    const talentNavCount = state.boot.talent_summary?.has_data
      ? `${state.boot.talent_summary.count}人`
      : "";

    const quickTools = [
      { id: "T06", label: "红黄绿风险监控", tag: "ER" },
      { id: "T05", label: "三期管理系统", tag: "ER" },
      { id: "T11", label: "内推结算工作台", tag: "招聘" },
      { id: "T18", label: "班次&考勤校验", tag: "薪酬" },
      { id: "T19", label: "薪酬核算工具", tag: "薪酬" },
    ].filter(qt => (state.boot.tools || []).some(t => t.id === qt.id && t.embedded));

    const totalNodesB = state.boot.nodes.length;
    const readyNodesB = state.boot.nodes.filter(n => n.has_data || (n.row_count || 0) > 0).length;
    const dashNodesB = state.boot.nodes.filter(n => n.for_dashboard);
    const dashReadyB = dashNodesB.filter(n => n.has_data || (n.row_count || 0) > 0).length;
    const dashTotalB = dashNodesB.length || 17;
    const readyPctB = dashTotalB ? Math.round((dashReadyB / dashTotalB) * 100) : 0;
    const activePeriodB = state.boot.periods?.active || state.period || "2026-08";
    const cityLblB = state.boot.access?.city_label || "成都职场";

    $("#rail-nav").innerHTML = `
      <div class="nav-group">
        <div class="nav-group-title">全局总览</div>
        <a href="#/" class="nav-item ${activeMod === "home" ? "is-active" : ""}">
          <span class="nav-item-left">${icon("board")}<span class="nav-label">人力看板总览</span></span>
        </a>
      </div>

      <div class="nav-group">
        <div class="nav-group-title">业务模块</div>
        ${[
          { key: "rec", href: "#/module/rec", icon: "rec", label: "招聘模块", count: "" },
          { key: "er", href: "#/module/er", icon: "er", label: "员工关系模块", count: "" },
          { key: "pay", href: "#/module/pay", icon: "pay", label: "薪酬模块", count: "" },
          { key: "talent", href: "#/module/talent", icon: "talent", label: "组织与人才发展", count: talentNavCount },
        ].map(it => `
          <a href="${it.href}" class="nav-item ${activeMod === it.key ? "is-active" : ""}">
            <span class="nav-item-left">${icon(it.icon)}<span class="nav-label">${esc(it.label)}</span></span>
            ${it.count ? `<span class="nav-count">${esc(it.count)}</span>` : ""}
          </a>
        `).join("")}
      </div>

      <div class="nav-group">
        <div class="nav-group-title">日常工具</div>
        <a href="#/module/tools" class="nav-item ${activeMod === "tools" ? "is-active" : ""}">
          <span class="nav-item-left">${icon("tools")}<span class="nav-label">小工具汇总中心</span></span>
          <span class="nav-count">${state.boot.tools.length}款</span>
        </a>
        ${renderToolsSubTree()}
      </div>

      ${quickTools.length ? `
        <div class="nav-group">
          <div class="nav-group-title">高频内置工具</div>
          ${quickTools.map(qt => `
            <a href="#/tool/${qt.id}" class="nav-item ${state.route.page === "tool" && state.route.id === qt.id ? "is-active" : ""}">
              <span class="nav-item-left">${icon("play")}<span class="nav-label">${esc(qt.label)}</span></span>
              <span class="nav-count">${esc(qt.tag)}</span>
            </a>
          `).join("")}
        </div>
      ` : ""}
    `;

    $("#rail-foot").innerHTML = `
      ${state.boot.access?.demo ? `
        <a href="#/walkthrough" class="nav-item ${activeMod === "walkthrough" ? "is-active" : ""}" title="演示导览">
          <span class="nav-item-left">${icon("play")}<span class="nav-label">演示导览</span></span>
          <span class="nav-count">切角色</span>
        </a>
      ` : ""}
      <div class="rail-status-card">
        <div class="rail-status-top">
          <span class="rail-status-city"><span class="rail-live-dot"></span>${esc(cityLblB)} · ${esc(activePeriodB)}</span>
          <span class="rail-status-pct">${readyPctB}%</span>
        </div>
        <a href="#/db?mode=table&layer=dashboard&mod=all" class="rail-progress-wrap is-link" title="点击查看全部看板用核心数据表">
          <div class="rail-progress-track"><div class="rail-progress-fill" style="width:${readyPctB}%"></div></div>
          <div class="rail-progress-meta">
            <span>看板用 ${dashReadyB}/${dashTotalB} 张</span>
            <span class="rail-missing-link">待补 ${Math.max(0, dashTotalB - dashReadyB)} 张 →</span>
          </div>
        </a>
        <div class="rail-foot-acts">
          <a href="#/db-employee" class="rail-foot-btn">员工 360°</a>
          <a href="#/flow" class="rail-foot-btn">数据流向图</a>
        </div>
      </div>
    `;
  } else {
    const p = state.route.page;
    const m = state.db.mode || "table";
    const lay = state.db.layer || "all";
    const dmod = state.db.mod || "all";

    const isDbHome = p === "db-home";
    const isAllTable = p === "db" && m === "table" && lay === "all" && dmod === "all";
    const isGlobal = p === "db" && m === "global";
    const isEmp360 = p === "db-employee";
    const isFlow = p === "flow";
    const isLayer = target => p === "db" && m === "table" && dmod === "all" && lay === target;
    const isDbMod = target => p === "db" && m === "table" && dmod === target;
    const readyNodeCnt = state.boot.nodes.filter(n => n.has_data || (n.row_count || 0) > 0).length;
    const totalNodeCnt = state.boot.nodes.length;
    const srcCnt = state.boot.nodes.filter(n => n.layer === "源表").length;
    const aggCnt = state.boot.nodes.filter(n => n.layer === "汇总表").length;
    const outCnt = state.boot.nodes.filter(n => n.layer === "产出").length;

    const modCounts = {
      rec: state.boot.nodes.filter(n => n.module === "rec" || (n.extra_modules || []).includes("rec")).length,
      er: state.boot.nodes.filter(n => n.module === "er" || (n.extra_modules || []).includes("er")).length,
      pay: state.boot.nodes.filter(n => n.module === "pay" || (n.extra_modules || []).includes("pay")).length,
    };

    const isHqView = !!(state.boot.access?.is_hq_view || state.boot.access?.city === "beijing");
    const dashNodeCnt = state.boot.nodes.filter(n => n.for_dashboard).length;
    const missingCnt = Math.max(0, totalNodeCnt - readyNodeCnt);
    if (isHqView) {
      $("#rail-nav").innerHTML = `
        <div class="nav-group">
          <div class="nav-group-title">三地数据库视图</div>
          <a href="#/db-employee" class="nav-item nav-item-featured ${isEmp360 ? "is-active" : ""}">
            <span class="nav-item-left">${icon("users")}<span class="nav-label">员工 360° 档案</span></span>
            <span class="nav-count nav-count-accent">三地全景</span>
          </a>
          <a href="#/flow" class="nav-item ${isFlow ? "is-active" : ""}">
            <span class="nav-item-left">${icon("flow")}<span class="nav-label">数据流向图</span></span>
            <span class="nav-count">全链路</span>
          </a>
        </div>
        <div class="nav-group">
          <div class="nav-group-title">三地入库状态</div>
          <a href="#/db?mode=table&layer=dashboard&mod=all" class="nav-item ${isLayer("dashboard") ? "is-active" : ""}">
            <span class="nav-item-left">${icon("board")}<span class="nav-label">看板用核心表</span></span>
            <span class="nav-count nav-count-accent">${dashNodeCnt}张</span>
          </a>
          <a href="#/db?mode=table&layer=imported&mod=all" class="nav-item ${isLayer("imported") ? "is-active" : ""}">
            <span class="nav-item-left">${icon("check")}<span class="nav-label">已导入数据表</span></span>
            <span class="nav-count">${readyNodeCnt}张</span>
          </a>
          <a href="#/db?mode=table&layer=missing&mod=all" class="nav-item ${isLayer("missing") ? "is-active" : ""}">
            <span class="nav-item-left">${icon("table")}<span class="nav-label">未导入数据表</span></span>
            <span class="nav-count">${missingCnt}张</span>
          </a>
        </div>
      `;
    } else {
    $("#rail-nav").innerHTML = `
      <div class="nav-group">
        <div class="nav-group-title">数据库工作台</div>
        <a href="#/db-employee" class="nav-item nav-item-featured ${isEmp360 ? "is-active" : ""}">
          <span class="nav-item-left">${icon("users")}<span class="nav-label">员工 360° 档案</span></span>
          <span class="nav-count nav-count-accent">全景</span>
        </a>
        <a href="#/db?mode=table&layer=dashboard&mod=all" class="nav-item ${isLayer("dashboard") ? "is-active" : ""}">
          <span class="nav-item-left">${icon("board")}<span class="nav-label">看板用核心表</span></span>
          <span class="nav-count nav-count-accent">${dashNodeCnt}张</span>
        </a>
        <a href="#/db-home" class="nav-item ${isDbHome ? "is-active" : ""}">
          <span class="nav-item-left">${icon("map")}<span class="nav-label">中央数据库首页</span></span>
          <span class="nav-count">${readyNodeCnt}/${totalNodeCnt}</span>
        </a>
        <a href="#/db?mode=table&layer=all&mod=all" class="nav-item ${isAllTable ? "is-active" : ""}">
          <span class="nav-item-left">${icon("db")}<span class="nav-label">按表导入与查询</span></span>
          <span class="nav-count">${totalNodeCnt}张</span>
        </a>
        <a href="#/db?mode=global" class="nav-item ${isGlobal ? "is-active" : ""}">
          <span class="nav-item-left">${icon("search")}<span class="nav-label">跨表搜索</span></span>
        </a>
        <a href="#/flow" class="nav-item ${isFlow ? "is-active" : ""}">
          <span class="nav-item-left">${icon("flow")}<span class="nav-label">数据流向图</span></span>
          <span class="nav-count">全链路</span>
        </a>
      </div>

      <div class="nav-group">
        <div class="nav-group-title">按报表层级归类</div>
        <a href="#/db?mode=table&layer=源表&mod=all" class="nav-item ${isLayer("源表") ? "is-active" : ""}">
          <span class="nav-item-left">${icon("upload")}<span class="nav-label">数据来源</span></span>
          <span class="nav-count">${srcCnt}张</span>
        </a>
        <a href="#/db?mode=table&layer=汇总表&mod=all" class="nav-item ${isLayer("汇总表") ? "is-active" : ""}">
          <span class="nav-item-left">${icon("table")}<span class="nav-label">报表汇总</span></span>
          <span class="nav-count">${aggCnt}张</span>
        </a>
        <a href="#/db?mode=table&layer=产出&mod=all" class="nav-item ${isLayer("产出") ? "is-active" : ""}">
          <span class="nav-item-left">${icon("package")}<span class="nav-label">项目需求</span></span>
          <span class="nav-count">${outCnt}项</span>
        </a>
        <a href="#/db?mode=table&layer=imported&mod=all" class="nav-item ${isLayer("imported") ? "is-active" : ""}">
          <span class="nav-item-left">${icon("check")}<span class="nav-label">已导入数据表</span></span>
          <span class="nav-count">${impCnt}张</span>
        </a>
        <a href="#/db?mode=table&layer=missing&mod=all" class="nav-item ${isLayer("missing") ? "is-active" : ""}">
          <span class="nav-item-left">${icon("alert")}<span class="nav-label">未导入数据表</span></span>
          <span class="nav-count ${totalNodeCnt - readyNodeCnt > 0 ? "nav-count-warn" : ""}">${Math.max(0, totalNodeCnt - readyNodeCnt)}张</span>
        </a>
      </div>

      <div class="nav-group">
        <div class="nav-group-title">按归属模块筛表</div>
        <a href="#/db?mode=table&layer=all&mod=rec" class="nav-item ${isDbMod("rec") ? "is-active" : ""}">
          <span class="nav-item-left">${icon("rec")}<span class="nav-label">招聘模块报表</span></span>
          <span class="nav-count">${modCounts.rec}张</span>
        </a>
        <a href="#/db?mode=table&layer=all&mod=er" class="nav-item ${isDbMod("er") ? "is-active" : ""}">
          <span class="nav-item-left">${icon("er")}<span class="nav-label">员工关系报表</span></span>
          <span class="nav-count">${modCounts.er}张</span>
        </a>
        <a href="#/db?mode=table&layer=all&mod=pay" class="nav-item ${isDbMod("pay") ? "is-active" : ""}">
          <span class="nav-item-left">${icon("pay")}<span class="nav-label">薪酬考勤报表</span></span>
          <span class="nav-count">${modCounts.pay}张</span>
        </a>
      </div>
    `;
    }

    const readyPctD = totalNodeCnt ? Math.round((readyNodeCnt / totalNodeCnt) * 100) : 0;
    const activePeriodD = state.boot.periods?.active || state.period || "2026-08";
    const cityLblD = state.boot.access?.city_label || "成都职场";

    $("#rail-foot").innerHTML = `
      ${state.boot.access?.demo ? `
        <a href="#/walkthrough" class="nav-item ${p === "walkthrough" ? "is-active" : ""}" title="演示导览">
          <span class="nav-item-left">${icon("play")}<span class="nav-label">演示导览</span></span>
          <span class="nav-count">切角色</span>
        </a>
      ` : ""}
      <div class="rail-status-card">
        <div class="rail-status-top">
          <span class="rail-status-city"><span class="rail-live-dot"></span>${esc(cityLblD)} · ${esc(activePeriodD)}</span>
          <span class="rail-status-pct">${readyPctD}%</span>
        </div>
        <a href="#/db?mode=table&layer=missing&mod=all" class="rail-progress-wrap is-link" title="点击查看当前账期所有未导入/待补充的表格">
          <div class="rail-progress-track"><div class="rail-progress-fill" style="width:${readyPctD}%"></div></div>
          <div class="rail-progress-meta">
            <span>已点亮 ${readyNodeCnt}/${totalNodeCnt} 张</span>
            <span class="rail-missing-link">待补 ${Math.max(0, totalNodeCnt - readyNodeCnt)} 张 →</span>
          </div>
        </a>
        <div class="rail-foot-acts">
          <a href="#/" class="rail-foot-btn">人力看板</a>
          <a href="#/module/tools" class="rail-foot-btn">工具中心</a>
        </div>
      </div>
    `;
  }
}

function updateBreadcrumb() {
  const el = $("#topbar-crumb");
  const p = state.route.page;

  if (p === "home") {
    el.innerHTML = `<strong>人力看板总览</strong>`;
  } else if (p === "db-home") {
    el.innerHTML = `<strong>中央数据库首页</strong>`;
  } else if (p === "walkthrough") {
    el.innerHTML = `<strong>演示导览</strong>`;
  } else if (p === "guide") {
    el.innerHTML = `<a href="#/">人力看板总览</a><span class="sep">/</span><strong>新手演示教程</strong>`;
  } else if (p === "db") {
    el.innerHTML = `<a href="#/db-home">中央数据库首页</a><span class="sep">/</span><strong>按表导入与查询</strong>`;
  } else if (p === "db-employee") {
    el.innerHTML = `<a href="#/db-home">中央数据库首页</a><span class="sep">/</span><strong>员工 360° 全景档案</strong>`;
  } else if (p === "tool") {
    const t = state.boot?.tools?.find(x => x.id === state.route.param);
    el.innerHTML = `<a href="#/module/tools">日常小工具</a><span class="sep">/</span><strong>${esc(t ? t.name : state.route.param)}</strong>`;
  } else if (p === "flow") {
    el.innerHTML = `<a href="#/db-home">中央数据库首页</a><span class="sep">/</span><strong>数据流向图</strong>`;
  } else if (p === "module") {
    const title = MOD_HEADER_INFO[state.route.param]?.name || state.route.param;
    el.innerHTML = `<a href="#/">人力看板总览</a><span class="sep">/</span><strong>${esc(title)}</strong>`;
  } else if (p === "board") {
    const mid = findModByBoard(state.route.param);
    const mTitle = MOD_HEADER_INFO[mid]?.name || "";
    const bObj = (MODULE_BOARDS[mid] || []).find(b => b.id === state.route.param);
    el.innerHTML = `<a href="#/">人力看板总览</a><span class="sep">/</span><a href="#/module/${mid}">${esc(mTitle)}</a><span class="sep">/</span><strong>${esc(bObj ? bObj.name : "专属看板")}</strong>`;
  }
}

/* ── 路由解析与页面渲染 ── */
function parseHash() {
  let rawHash = location.hash || "#/";
  if (!routeAllowed(rawHash)) {
    const role = state.boot.access.role;
    rawHash = role === "hrbp" ? "#/" : `#/module/${role}`;
    history.replaceState(null, "", rawHash);
  }
  const raw = rawHash.slice(1);
  const [pathPart, qsPart] = raw.split("?");
  const segs = pathPart.split("/").filter(Boolean);
  const params = new URLSearchParams(qsPart || "");

  if (!segs.length) {
    state.route = { page: "home", param: "" };
    state.railScope = "modules";
    state.lastModuleHash = "#/";
  } else if (segs[0] === "walkthrough") {
    state.route = { page: "walkthrough", param: "" };
    state.railScope = "modules";
    state.lastModuleHash = "#/walkthrough";
  } else if (segs[0] === "guide") {
    state.db.showGuidePanel = true;
    state.route = { page: "db-home", param: "" };
    state.railScope = "db";
    state.lastDbHash = "#/db-home";
    history.replaceState(null, "", "#/db-home");
  } else if (segs[0] === "db-home") {
    state.route = { page: "db-home", param: "" };
    state.railScope = "db";
    state.lastDbHash = "#/db-home";
  } else if (segs[0] === "db-employee") {
    state.route = { page: "db-employee", param: segs[1] || params.get("emp_id") || "" };
    state.railScope = "db";
    state.lastDbHash = rawHash;
    if (state.route.param) state.emp360.activeId = state.route.param.toUpperCase();
  } else if (segs[0] === "tool") {
    state.route = { page: "tool", param: (segs[1] || "").toUpperCase() };
    state.railScope = "modules";
    state.lastModuleHash = rawHash;
  } else if (segs[0] === "db") {
    state.route = { page: "db", param: "" };
    state.railScope = "db";
    state.lastDbHash = rawHash;
    if (params.get("code")) {
      state.db.activeCode = params.get("code").toUpperCase();
      state.db.mode = "table";
      state.db.layer = "all";
      state.db.mod = "all";
      state.db.catQ = "";
      state.db.rowQ = "";
      state.db.page = 1;
      resetSinglePrecheck();
      state.db.showAddForm = false;
      state.db.editRow = null;
      state.db.editCode = "";
    } else {
      if (params.has("mode")) state.db.mode = params.get("mode") || "table";
      if (params.has("layer")) state.db.layer = params.get("layer") || "all";
      if (params.has("mod")) state.db.mod = params.get("mod") || "all";
    }
  } else if (segs[0] === "flow") {
    state.route = { page: "flow", param: "" };
    state.railScope = "db";
    state.lastDbHash = rawHash;
    if (params.get("mod")) state.flow.mod = params.get("mod");
    if (params.get("preset")) state.flow.preset = params.get("preset");
  } else if (segs[0] === "board" && segs[1]) {
    state.boardDemoMode = false;
    state.route = { page: "board", param: segs[1], drill: params.get("drill") || "" };
    state.railScope = "modules";
    state.lastModuleHash = rawHash;
  } else if (segs[0] === "module" && segs[1]) {
    const targetMod = segs[1] === "board" ? "er" : segs[1];
    const tab = params.get("tab");
    if (targetMod === "talent") {
      const isNt = state.boot?.access?.city === "nantong";
      const allowed = isNt ? ["overview", "structure", "span", "cost", "roster"] : ["overview", "structure", "span", "roster"];
      state.talent.tab = allowed.includes(tab) ? tab : (isNt ? "structure" : "overview");
    } else {
      const filter = ["boards", "tools", "demands", "reports"].includes(tab) ? tab : "all";
      if (state.route.param !== targetMod || state.route.page !== "module" || state.modState.filter !== filter) {
        state.modState = { filter, q: "" };
      }
    }
    state.route = { page: "module", param: targetMod };
    state.railScope = "modules";
    state.lastModuleHash = rawHash;
  } else {
    state.route = { page: "home", param: "" };
    state.railScope = "modules";
    state.lastModuleHash = "#/";
  }
}

function nodeMatchesDbFilter(n) {
  const layerFilter = state.db.layer || "all";
  const modFilter = state.db.mod || "all";
  const catKw = (state.db.catQ || "").trim().toLowerCase();
  if (layerFilter === "dashboard" && !n.for_dashboard) return false;
  if (layerFilter === "master" && n.governance?.tier !== "master_data") return false;
  if (layerFilter === "imported" && !(n.has_data && !n.is_derived)) return false;
  if (layerFilter === "missing" && (n.has_data || (n.row_count || 0) > 0)) return false;
  if (layerFilter === "derived" && !n.is_derived) return false;
  if (!["all", "dashboard", "master", "imported", "missing", "derived"].includes(layerFilter) && n.layer !== layerFilter) return false;
  if (modFilter !== "all" && n.module !== modFilter && !(n.extra_modules || []).includes(modFilter)) return false;
  if (catKw && !(n.name.toLowerCase().includes(catKw) || n.code.toLowerCase().includes(catKw) || n.subgroup.toLowerCase().includes(catKw))) return false;
  return true;
}

async function refreshCentralDbActiveData() {
  if (state.db.mode !== "table") {
    return { globalRes: await fetchGlobalDbSearch(state.db.globalQ, state.db.masked) };
  }
  const filteredList = state.boot.nodes.filter(nodeMatchesDbFilter);
  const activeNode = filteredList.find(node => node.code === state.db.activeCode)
    || filteredList[0] || state.boot.nodes.find(node => node.code === state.db.activeCode) || state.boot.nodes[0];
  const page = state.db.activeCode === activeNode.code ? state.db.page : 1;
  const detail = activeNode.has_data || activeNode.code === "S03"
    ? await fetchNodeDetail(activeNode.code, state.db.rowQ, page, state.db.masked)
    : null;
  return { activeCode: activeNode.code, page: detail?.page ?? page, detail };
}

let activeHeroStage = null;
let activeGuideStage = null;

async function seedDemoAndOpenDb() {
  try {
    showToast("正在装入双账期测试数据…");
    const r = await fetch("/api/platform/seed-demo", { method: "POST" });
    const res = await r.json();
    if (!r.ok || res.error) throw new Error(res.error || "装入失败");
    await loadBootstrap("");
    showToast(`已装入 ${res.tables_seeded} 张示例表（含 ${res.periods?.join(" / ")} 双账期），随时可一键清空`);
    location.hash = "#/db?mode=global";
  } catch (err) {
    showToast(`装入失败：${err.message}`);
  }
}

async function postDemoAction(path, payload, fallback) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok || result.error) throw new Error(result.error || fallback);
  return result;
}

function bindDemoWalkthrough() {
  $("#demo-role-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const { city, role } = Object.fromEntries(new FormData(event.currentTarget));
    const button = $("button", event.currentTarget);
    const message = $("#demo-role-error");
    button.disabled = true;
    message.hidden = true;
    try {
      await postDemoAction("/api/auth/demo-switch", { city, role }, "切换演示账号失败。");
      const url = new URL("/", location.origin);
      url.searchParams.set("city", city);
      url.hash = "#/walkthrough";
      location.assign(url);
    } catch (error) {
      message.textContent = error.message;
      message.hidden = false;
      button.disabled = false;
    }
  });

  const sampleButtons = $$("[data-demo-seed]");
  for (const button of sampleButtons) {
    button.addEventListener("click", async () => {
      const message = $("#demo-seed-message");
      const scenario = button.dataset.demoSeed;
      sampleButtons.forEach(item => { item.disabled = true; });
      message.textContent = "正在载入样例…";
      message.hidden = false;
      try {
        await postDemoAction("/api/platform/seed-demo", { scenario }, "载入样例失败。");
        await loadBootstrap("");
        state.db.detail = null;
        state.exec.loadedKey = "";
        state.talent.loadedKey = "";
        await renderCurrentRoute();
        const status = $("#demo-seed-message");
        if (status) {
          status.textContent = scenario === "resolved" ? "已载入已确认样例。" : "已载入待处理样例。";
          status.hidden = false;
        }
      } catch (error) {
        message.textContent = error.message;
        sampleButtons.forEach(item => { item.disabled = false; });
      }
    });
  }
}

function syncWorkspaceContext(viewport) {
  let scope = $("#workspace-context-host");
  if (!scope) {
    scope = document.createElement("div");
    scope.id = "workspace-context-host";
    viewport.before(scope);
  }
  scope.innerHTML = renderWorkspaceContext(state.boot, {
    sampleBaseline: (state.route.page === "board" && state.boardDemoMode)
      || (state.route.page === "module" && state.route.param === "talent" && state.talent.demoPreview),
  });
  bindPeriodPickers(scope, state.boot, ym => switchActivePeriod(ym));
}

async function fetchWorkDashboard(section) {
  const qs = new URLSearchParams({
    section,
    city_slice: state.workSlice || "all",
  });
  if (state.period) qs.set("period", state.period);
  const r = await fetch(`/api/platform/work-dashboard?${qs.toString()}`);
  const data = await r.json();
  if (!r.ok || data.error) throw new Error(data.error || "看板数据加载失败");
  return data;
}

let routeRender = 0;

async function renderCurrentRoute() {
  if (!state.boot) return;
  const render = ++routeRender;
  const boot = state.boot;
  disposeWorkCharts();
  if (activeHeroStage) {
    activeHeroStage.destroy();
    activeHeroStage = null;
  }
  if (activeGuideStage) {
    activeGuideStage.destroy();
    activeGuideStage = null;
  }
  syncChrome();
  updateBreadcrumb();
  $("#rail").classList.remove("mobile-open");

  const vp = $("#viewport");
  const p = state.route.page;
  syncWorkspaceContext(vp);

  if (p === "home") {
    vp.innerHTML = `<div class="white-card" style="padding:36px;text-align:center;color:var(--fg-muted)">正在加载人力看板总览…</div>`;
    try {
      const data = await fetchWorkDashboard("overview");
      if (render !== routeRender || boot !== state.boot) return;
      renderWorkOverview(vp, state.boot, data, nextSlice => {
        state.workSlice = nextSlice || "all";
        renderCurrentRoute();
      });
    } catch (err) {
      if (render !== routeRender || boot !== state.boot) return;
      vp.innerHTML = `<div class="precheck-panel" role="alert"><p>${esc(err.message || "总览加载失败")}</p></div>`;
    }
    return;
  } else if (p === "db-home") {
    if (state.boot.access?.is_hq_view || state.boot.access?.city === "beijing") {
      location.hash = "#/db?mode=table&layer=imported&mod=all";
      return;
    }
    vp.innerHTML = renderHomeView(state.boot, state.showOnboarding, state.db.showGuidePanel);
    activeHeroStage = initHeroStage();
    if (state.db.showGuidePanel) activeGuideStage = initGuideStage(seedDemoAndOpenDb);
    bindHomeMapMotion();
  } else if (p === "walkthrough") {
    vp.innerHTML = renderDemoWalkthrough(state.boot);
    bindDemoWalkthrough();
  } else if (p === "guide") {
    vp.innerHTML = renderGuideView();
    activeGuideStage = initGuideStage(seedDemoAndOpenDb);
  } else if (p === "db") {
    if (state.boot.access?.is_hq_view || state.boot.access?.city === "beijing") {
      const paintHqDb = () => {
        vp.innerHTML = renderHqDbStatusView(state.boot, state.db);
        $$("[data-hq-db-layer]", vp).forEach(btn => {
          btn.addEventListener("click", () => {
            state.db.layer = btn.dataset.hqDbLayer;
            paintHqDb();
          });
        });
        $$("[data-hq-db-mod]", vp).forEach(btn => {
          btn.addEventListener("click", () => {
            state.db.mod = btn.dataset.hqDbMod;
            paintHqDb();
          });
        });
        $("#hq-db-search", vp)?.addEventListener("input", e => {
          state.db.q = e.target.value || "";
          paintHqDb();
          const inp = $("#hq-db-search", vp);
          if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
        });
      };
      paintHqDb();
      return;
    }
    try {
      const data = await refreshCentralDbActiveData();
      if (render !== routeRender || boot !== state.boot) return;
      Object.assign(state.db, data);
    } catch (error) {
      if (render !== routeRender || boot !== state.boot) return;
      state.db.detail = null;
      state.db.globalRes = null;
      vp.innerHTML = `<div class="precheck-panel" role="alert"><p>${esc(error.message)}</p><button type="button" class="btn" id="retry-db-read">重试</button></div>`;
      $("#retry-db-read")?.addEventListener("click", renderCurrentRoute);
      return;
    }
    vp.innerHTML = renderCentralDbView(state.boot, state.db);
    if (state.db.showGuidePanel) activeGuideStage = initGuideStage(seedDemoAndOpenDb);
    bindCentralDbEvents();
  } else if (p === "db-employee") {
    state.emp360.masked = !!state.db.masked;
    state.emp360.loading = true;
    state.emp360.error = "";
    vp.innerHTML = renderEmployee360View(state.boot, state.emp360);
    try {
      const list = await fetchEmployee360List(state.emp360.q, state.db.masked, state.emp360.center || "all");
      if (render !== routeRender || boot !== state.boot) return;
      state.emp360.list = list;
      const firstItem = list.items?.[0] || null;
      const targetId = state.emp360.activeId || firstItem?.emp_id || "";
      const matchedItem = (list.items || []).find(it => it.emp_id === targetId) || firstItem;
      state.emp360.activeId = targetId;
      state.emp360.activeCity = matchedItem?.city || state.emp360.activeCity || "";
      state.emp360.profile = targetId ? await fetchEmployee360Profile(targetId, state.db.masked, state.emp360.activeCity) : null;
      if (render !== routeRender || boot !== state.boot) return;
    } catch (error) {
      if (render !== routeRender || boot !== state.boot) return;
      state.emp360.error = error.message || "加载员工360档案失败";
      state.emp360.profile = null;
    } finally {
      state.emp360.loading = false;
    }
    const paintEmp360 = () => {
      vp.innerHTML = renderEmployee360View(state.boot, state.emp360);
      $$("[data-emp360-center]", vp).forEach(btn => {
        btn.addEventListener("click", () => {
          state.emp360.center = btn.dataset.emp360Center || "all";
          state.emp360.activeId = "";
          state.emp360.activeCity = "";
          state.emp360.tab = "overview";
          renderCurrentRoute();
        });
      });
      $("#form-emp360-search")?.addEventListener("submit", e => {
        e.preventDefault();
        state.emp360.q = ($("#emp360-search-input")?.value || "").trim();
        state.emp360.activeId = "";
        state.emp360.activeCity = "";
        state.emp360.tab = "overview";
        renderCurrentRoute();
      });
      $("#btn-emp360-clear-q")?.addEventListener("click", () => {
        state.emp360.q = "";
        state.emp360.activeId = "";
        state.emp360.activeCity = "";
        state.emp360.tab = "overview";
        renderCurrentRoute();
      });
      $$("[data-select-emp360]").forEach(btn => {
        btn.addEventListener("click", () => {
          state.emp360.activeId = btn.dataset.selectEmp360;
          state.emp360.activeCity = btn.dataset.selectEmp360City || "";
          state.emp360.tlCat = "all";
          renderCurrentRoute();
        });
      });
      $$("[data-emp360-tab]").forEach(btn => {
        btn.addEventListener("click", () => {
          state.emp360.tab = btn.dataset.emp360Tab || "overview";
          paintEmp360();
        });
      });
      $$("[data-emp360-tl-cat]").forEach(btn => {
        btn.addEventListener("click", () => {
          state.emp360.tlCat = btn.dataset.emp360TlCat || "all";
          paintEmp360();
        });
      });
      const tlTrack = $("#emp360-timeline-track");
      if (tlTrack) {
        $("#btn-emp360-tl-left")?.addEventListener("click", () => tlTrack.scrollBy({ left: -340, behavior: "smooth" }));
        $("#btn-emp360-tl-right")?.addEventListener("click", () => tlTrack.scrollBy({ left: 340, behavior: "smooth" }));
      }
    };
    paintEmp360();
  } else if (p === "tool") {
    closeDrawer();
    const tid = state.route.param;
    const tool = state.boot.tools.find(x => x.id === tid) || { id: tid, name: tid };
    vp.innerHTML = renderEmbeddedToolView(tool, { loading: true });
    try {
      const r = await fetch(`/api/platform/embedded-tool?id=${encodeURIComponent(tid)}`);
      const data = await r.json();
      if (render !== routeRender || boot !== state.boot) return;
      if (!r.ok || data.error) throw new Error(data.error || "内置工具启动失败");
      vp.innerHTML = renderEmbeddedToolView(tool, {
        loading: false,
        url: data.url,
        name: data.name,
        period: getActivePeriod(),
        masked: !!state.db.masked,
      });
      $("#btn-reload-embedded-iframe")?.addEventListener("click", () => {
        const ifr = $("#embedded-tool-iframe");
        if (ifr) ifr.src = ifr.src;
      });
      $("#btn-tool-bridge-sync")?.addEventListener("click", async e => {
        const btn = e.currentTarget;
        const origHtml = btn.innerHTML;
        btn.disabled = true;
        btn.textContent = "正在同步数据…";
        try {
          const sr = await fetch("/api/platform/tool-bridge-sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ tool_id: tid }),
          });
          const sdata = await sr.json();
          if (!sr.ok || sdata.error) throw new Error(sdata.error || "同步失败");
          showToast(sdata.summary || "同步完成");
          if (sdata.direction === "tool_to_central") {
            await loadBootstrap(getActivePeriod());
          }
          const ifr = $("#embedded-tool-iframe");
          if (ifr) ifr.src = ifr.src;
        } catch (err) {
          showToast(err.message || "同步失败");
        } finally {
          btn.disabled = false;
          btn.innerHTML = origHtml;
        }
      });
    } catch (error) {
      if (render !== routeRender || boot !== state.boot) return;
      vp.innerHTML = renderEmbeddedToolView(tool, { loading: false, error: error.message || "内置工具启动失败" });
      $("#btn-retry-embedded-tool")?.addEventListener("click", renderCurrentRoute);
    }
  } else if (p === "board") {
    if (state.route.param === "BD_ER_1" && !state.boardDemoMode) {
      const city = state.boot.access?.city || "chengdu";
      const cityLabel = state.boot.access?.city_label || "成都";
      const t06Tool = (state.boot.tools || []).find(t => t.id === "T06") || {
        id: "T06", name: `${cityLabel}红黄绿风险看板`, embedded: true,
        bridge: { direction: "central_to_tool", sync_label: `同步${cityLabel}中央库至红黄绿`, bundle_label: "下载红黄绿底表包" },
      };
      vp.innerHTML = renderEmbeddedToolView(
        { ...t06Tool, name: `${cityLabel} · 红黄绿风险看板（与红黄绿项目同源）` },
        { loading: true },
      );
      try {
        const [bootResp, syncResp] = await Promise.all([
          fetch("/api/platform/embedded-tool?id=T06", { headers: { "X-HR-Request": "1" } }),
          fetch("/api/platform/tool-bridge-sync", {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-HR-Request": "1" },
            body: JSON.stringify({ tool_id: "T06" }),
          }).catch(() => null),
        ]);
        const bootInfo = await bootResp.json();
        if (!bootResp.ok || bootInfo.error) throw new Error(bootInfo.error || "红黄绿看板启动失败");
        let syncNote = "";
        if (syncResp && syncResp.ok) {
          const sd = await syncResp.json().catch(() => ({}));
          if (sd.summary) syncNote = sd.summary;
        }
        if (render !== routeRender || boot !== state.boot) return;
        const baseOrigin = new URL(bootInfo.url || "http://127.0.0.1:8896/").origin;
        const t06Center = city === "beijing" ? "admin" : city;
        const autoUrl = `${baseOrigin}/api/auth/auto-login?center=${encodeURIComponent(t06Center)}&_ts=${Date.now()}`;
        vp.innerHTML = renderEmbeddedToolView(
          {
            ...t06Tool,
            name: `${cityLabel} · 红黄绿风险看板`,
            bridge: {
              direction: "central_to_tool",
              sync_label: `同步${cityLabel}中央库数据`,
              bundle_label: "下载红黄绿底表包",
            },
          },
          { loading: false, url: autoUrl, statusText: syncNote || `已桥通${cityLabel}中央库` },
        );
        // 替换左上角返回链接指向员工关系模块
        const backBtn = $(".tool-embed-bar a.btn", vp);
        if (backBtn) {
          backBtn.href = "#/module/er";
          backBtn.textContent = "← 返回员工关系";
        }
        $("#btn-refresh-embedded-tool")?.addEventListener("click", () => {
          const ifr = $("#embedded-tool-iframe");
          if (ifr) ifr.src = `${baseOrigin}/api/auth/auto-login?center=${encodeURIComponent(city)}&_ts=${Date.now()}`;
        });
        $("#btn-bridge-sync-tool")?.addEventListener("click", async () => {
          const btn = $("#btn-bridge-sync-tool");
          if (!btn || btn.disabled) return;
          const origHtml = btn.innerHTML;
          btn.disabled = true;
          btn.textContent = "同步中…";
          try {
            const sr = await fetch("/api/platform/tool-bridge-sync", {
              method: "POST",
              headers: { "Content-Type": "application/json", "X-HR-Request": "1" },
              body: JSON.stringify({ tool_id: "T06" }),
            });
            const sdata = await sr.json();
            if (!sr.ok || sdata.error) throw new Error(sdata.error || "同步失败");
            showToast(sdata.summary || "同步完成");
            const ifr = $("#embedded-tool-iframe");
            if (ifr) ifr.src = `${baseOrigin}/api/auth/auto-login?center=${encodeURIComponent(city)}&_ts=${Date.now()}`;
          } catch (err) {
            showToast(err.message || "同步失败");
          } finally {
            btn.disabled = false;
            btn.innerHTML = origHtml;
          }
        });
      } catch (err) {
        if (render !== routeRender || boot !== state.boot) return;
        vp.innerHTML = renderFullDashboardView(state.boot, state.route.param, state.boardDemoMode);
        bindBoardEvents();
      }
      return;
    }
    if ((state.route.param === "BD_PAY_1" || state.route.param === "BD_REC_4") && !state.boardDemoMode) {
      const isPayBoard = state.route.param === "BD_PAY_1";
      const cityLabel = state.boot.access?.city_label || "成都";
      const hashQs = new URLSearchParams((window.location.hash.split("?")[1] || ""));
      const tabDefs = isPayBoard
        ? [
            { key: "cost", label: "人力成本分析" },
            { key: "forecast", label: "人力成本预估" },
          ]
        : [
            { key: "hc", label: "人力 HC 预估" },
            { key: "recruit", label: "招聘周期预估" },
          ];
      let activeTab = hashQs.get("tab") || tabDefs[0].key;
      if (!tabDefs.some(t => t.key === activeTab)) activeTab = tabDefs[0].key;
      const t08Tool = (state.boot.tools || []).find(t => t.id === "T08") || {
        id: "T08", name: "HR Workforce", embedded: true,
        bridge: { bundle_label: "下载成本分析源表包 (S15/S16/S41/S45)" },
      };
      const boardTitle = isPayBoard
        ? `${cityLabel} · 人力成本分析与预估`
        : `${cityLabel} · 灵活用工 HC 与招聘周期预估`;
      const backHref = isPayBoard ? "#/module/pay" : "#/module/rec";
      const backLabel = isPayBoard ? "← 返回薪酬核算" : "← 返回招聘交付";
      const buildTabs = (cur) => tabDefs.map(t => ({ ...t, active: t.key === cur }));
      vp.innerHTML = renderEmbeddedToolView(
        { ...t08Tool, id: state.route.param, name: boardTitle },
        { loading: true, backHref, backLabel, tabs: buildTabs(activeTab), fullToolHref: "#/tool/T08" },
      );
      try {
        const bootResp = await fetch("/api/platform/embedded-tool?id=T08", { headers: { "X-HR-Request": "1" } });
        const bootInfo = await bootResp.json();
        if (!bootResp.ok || bootInfo.error) throw new Error(bootInfo.error || "HR Workforce 启动失败");
        if (render !== routeRender || boot !== state.boot) return;
        const baseOrigin = (bootInfo.url || "http://127.0.0.1:8897/").replace(/\/+$/, "");
        const embedUrl = `${baseOrigin}/?embed=1&page=${encodeURIComponent(activeTab)}&_ts=${Date.now()}`;
        vp.innerHTML = renderEmbeddedToolView(
          { ...t08Tool, id: state.route.param, name: boardTitle },
          {
            loading: false,
            url: embedUrl,
            period: state.period || "",
            masked: state.masked,
            backHref,
            backLabel,
            tabs: buildTabs(activeTab),
            fullToolHref: "#/tool/T08",
            statusText: "直连 HR Workforce 实盘",
            seamless: true,
          },
        );
        // 切换双 Tab：直接通过 postMessage 零刷新切换子视图
        $$("#embedded-board-tabs [data-embed-tab]", vp).forEach((btn) => {
          btn.addEventListener("click", () => {
            const nextKey = btn.dataset.embedTab;
            if (!nextKey || nextKey === activeTab) return;
            activeTab = nextKey;
            $$("#embedded-board-tabs [data-embed-tab]", vp).forEach(b => b.classList.toggle("is-active", b === btn));
            const ifr = $("#embedded-tool-iframe", vp);
            if (ifr && ifr.contentWindow) {
              ifr.contentWindow.postMessage({ type: "t08-show-page", page: activeTab }, "*");
            }
          });
        });
        $("#btn-reload-embedded-iframe", vp)?.addEventListener("click", () => {
          const ifr = $("#embedded-tool-iframe", vp);
          if (ifr) ifr.src = `${baseOrigin}/?embed=1&page=${encodeURIComponent(activeTab)}&_ts=${Date.now()}`;
        });
      } catch (err) {
        if (render !== routeRender || boot !== state.boot) return;
        vp.innerHTML = renderFullDashboardView(state.boot, state.route.param, state.boardDemoMode);
        bindBoardEvents();
      }
      return;
    }
    vp.innerHTML = renderFullDashboardView(state.boot, state.route.param, state.boardDemoMode);
    bindBoardEvents();
    const drill = state.route.drill;
    if (drill) {
      state.route.drill = "";
      if (!state.boardDemoMode && state.boot.board_live?.[state.route.param]?.drills?.[drill]) {
        openBoardDrillDrawer(drill);
      }
    }
  } else if (p === "module") {
    if (state.route.param === "tools") {
      vp.innerHTML = renderToolsDirectoryView(state.boot, state.toolState);
      bindToolsDirectoryEvents();
    } else if (state.route.param === "talent") {
      if ((state.talent.tab || "overview") === "overview") {
        vp.innerHTML = `<div class="white-card" style="padding:36px;text-align:center;color:var(--fg-muted)">正在加载组织与人才发展总览…</div>`;
        try {
          const data = await fetchWorkDashboard("talent");
          if (render !== routeRender || boot !== state.boot) return;
          renderOrgTalentOverviewPanel(
            vp,
            data,
            () => { location.hash = "#/module/talent?tab=roster"; },
            () => { location.hash = "#/module/talent?tab=structure"; },
            nextSlice => {
              state.workSlice = nextSlice || "all";
              renderCurrentRoute();
            },
          );
        } catch (err) {
          if (render !== routeRender || boot !== state.boot) return;
          vp.innerHTML = `<div class="precheck-panel" role="alert"><p>${esc(err.message || "组织与人才总览加载失败")}</p></div>`;
        }
      } else {
        await ensureTalentArchiveLoaded(render, boot, vp);
      }
    } else if (["rec", "er", "pay"].includes(state.route.param) && state.modState.filter !== "tools") {
      const modId = state.route.param;
      const modTools = (state.boot.tools || []).filter(t => t.module === modId || (t.extra_modules || []).includes(modId));
      vp.innerHTML = `<div class="white-card" style="padding:36px;text-align:center;color:var(--fg-muted)">正在加载模块看板…</div>`;
      try {
        const data = await fetchWorkDashboard(modId);
        if (render !== routeRender || boot !== state.boot) return;
        const onSlice = nextSlice => {
          state.workSlice = nextSlice || "all";
          renderCurrentRoute();
        };
        const onOpenTool = tid => openToolDrawer(tid);
        if (modId === "rec") renderRecruitingWorkView(vp, state.boot, data, modTools, onOpenTool, onSlice);
        else if (modId === "er") renderErWorkView(vp, state.boot, data, modTools, onOpenTool, onSlice);
        else if (modId === "pay") renderPayWorkView(vp, state.boot, data, modTools, onOpenTool, onSlice);
      } catch (err) {
        if (render !== routeRender || boot !== state.boot) return;
        vp.innerHTML = `<div class="precheck-panel" role="alert"><p>${esc(err.message || "模块看板加载失败")}</p></div>`;
      }
    } else {
      let tStats = state.talent.employees?.length
        ? computeTalentStats(state.talent.employees, state.talent.refDate)
        : null;
      vp.innerHTML = renderBusinessModuleView(state.boot, state.route.param, state.modState, tStats);
      bindBusinessModuleEvents();
    }
  } else if (p === "flow") {
    vp.innerHTML = renderFlowStudioView(state.boot, state.flow);
    bindFlowEvents();
    requestAnimationFrame(() => drawFlowSvgLines(state.flow.pinnedCode));
  }
}

/* ── 中央数据库（#/db）：单文件多 Sheet 预检、多文件批量智能匹配、整库备份恢复与行级编辑 ── */
let singlePrecheckRequest = 0;
let batchPrecheckRequest = 0;

function resetSinglePrecheck() {
  singlePrecheckRequest++;
  state.db.pendingFile = null;
  state.db.pendingSheet = "";
  state.db.precheck = null;
  state.db.checkingSingle = false;
}

async function handleSelectOrDropFile(code, file, sheetName = "") {
  if (!file || state.db.activeCode !== code) return;
  const writeYm = getWritePeriod();
  if (!writeYm) return;
  const request = ++singlePrecheckRequest;
  if (state.db.precheckBeforeImport) {
    const isCurrent = () => request === singlePrecheckRequest
      && state.route.page === "db" && state.db.activeCode === code && getActivePeriod() === writeYm;
    state.db.checkingSingle = true;
    const confirmButton = $("#btn-confirm-precheck");
    if (confirmButton) confirmButton.disabled = true;
    try {
      showToast(`正在检查《${file.name}》表头与数据质量…`);
      const buf = await file.arrayBuffer();
      const headers = {
        "Content-Type": "application/octet-stream",
        "X-Node-Code": code,
        "X-Filename": encodeURIComponent(file.name),
        "X-Period-Ym": writeYm,
      };
      if (sheetName) headers["X-Sheet-Name"] = encodeURIComponent(sheetName);
      const r = await fetch("/api/platform/precheck-node", {
        method: "POST",
        headers,
        body: buf,
      });
      const res = await r.json();
      if (!r.ok || res.error) throw new Error(res.error || "预检失败");
      if (!isCurrent()) return;
      state.db.pendingFile = file;
      state.db.pendingSheet = res.sheet || sheetName;
      state.db.precheck = res;
    } catch (err) {
      if (isCurrent()) {
        if (state.db.pendingFile !== file) resetSinglePrecheck();
        showToast(`预检失败：${err.message}`);
      }
    } finally {
      if (request === singlePrecheckRequest) {
        state.db.checkingSingle = false;
        if (isCurrent()) await renderCurrentRoute();
      } else if (!state.db.checkingSingle && state.route.page === "db" && state.db.activeCode === code) {
        await renderCurrentRoute();
      }
    }
  } else {
    await handleUploadExcelFile(code, file, sheetName);
  }
}

async function submitTableImport(headers, body) {
  const upload = async (extra = {}) => {
    const response = await fetch("/api/platform/upload-node", {
      method: "POST", headers: { ...headers, ...extra }, body,
    });
    return { response, result: await response.json() };
  };
  let { response, result } = await upload();
  if (result.code === "MASS_LEAVE") {
    if (!confirm(`${result.error}\n\n确认按完整花名册导入？`)) throw new Error("已取消异常减员导入");
    ({ response, result } = await upload({ "X-Confirm-Full": "1" }));
  }
  if (!response.ok || result.error) throw new Error(result.error || "导入失败");
  return result;
}

async function handleUploadExcelFile(code, file, sheetName = "") {
  if (!file) return;
  const writeYm = getWritePeriod();
  if (!writeYm || state.db.uploadingSingle || state.db.uploadingBatch) return;
  const preview = singlePrecheckRequest;
  const appendMode = state.db.appendMode;
  state.db.uploadingSingle = true;
  const button = $("#btn-confirm-precheck");
  if (button) button.disabled = true;
  try {
    showToast(`正在将《${file.name}》写入账期 ${writeYm}…`);
    const buf = await file.arrayBuffer();
    const headers = {
      "Content-Type": "application/octet-stream",
      "X-Node-Code": code,
      "X-Filename": encodeURIComponent(file.name),
      "X-Period-Ym": writeYm,
      "X-Append-Mode": appendMode ? "1" : "0",
    };
    if (sheetName) headers["X-Sheet-Name"] = encodeURIComponent(sheetName);
    const res = await submitTableImport(headers, buf);
    if (singlePrecheckRequest === preview) resetSinglePrecheck();
    if (state.db.activeCode === code && getActivePeriod() === writeYm) {
      state.db.lastReceipt = res;
      state.db.page = 1;
    }
    await loadBootstrap();
    await renderCurrentRoute();
    showToast(res.mode === "historical_snapshot"
      ? `已补录 ${res.snapshot_day} 的快照（${res.rows_imported} 人）`
      : `导入成功：已写入 ${res.rows_imported} 条记录至账期 ${writeYm}`);
  } catch (err) {
    showToast(`导入失败：${err.message}`);
  } finally {
    state.db.uploadingSingle = false;
    const currentButton = $("#btn-confirm-precheck");
    const pre = state.db.precheck;
    if (currentButton && pre) {
      currentButton.disabled = state.db.checkingSingle || !!pre.roster_issue || pre.period !== getActivePeriod();
    }
  }
}

async function handleBatchFiles(fileList) {
  const files = Array.from(fileList || []).filter(f => /\.(xlsx|xlsm|csv)$/i.test(f.name));
  if (!files.length) {
    showToast("请选择 .xlsx、.xlsm 或 .csv 格式的数据表");
    return;
  }
  const writeYm = getWritePeriod();
  if (!writeYm || state.db.uploadingBatch || state.db.uploadingSingle) return;
  const request = ++batchPrecheckRequest;
  state.db.batchQueue = [];
  const previousConfirm = $("#btn-confirm-batch-import");
  if (previousConfirm) previousConfirm.disabled = true;
  showToast(`正在自动识别 ${files.length} 个文件的目标表与工作表…`);
  const queue = [];
  for (const file of files) {
    try {
      const buf = await file.arrayBuffer();
      const r = await fetch("/api/platform/precheck-auto", {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-Filename": encodeURIComponent(file.name),
          "X-Period-Ym": writeYm,
        },
        body: buf,
      });
      const pre = await r.json();
      if (!r.ok || pre.error) {
        queue.push({ file, targetCode: "S03", targetSheet: "", pre: null, error: pre.error || "识别失败" });
      } else {
        queue.push({
          file,
          targetCode: pre.guessed_code,
          targetSheet: pre.sheet,
          pre,
          error: "",
        });
      }
    } catch (err) {
      queue.push({ file, targetCode: "S03", targetSheet: "", pre: null, error: err.message });
    }
  }
  if (request !== batchPrecheckRequest || getActivePeriod() !== writeYm) return;
  state.db.batchQueue = queue;
  resetSinglePrecheck();
  await renderCurrentRoute();
}

function bindCentralDbEvents() {
  bindPeriodControls();

  $$("[data-db-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.db.mode = btn.dataset.dbMode;
      renderCurrentRoute();
    });
  });

  $("#btn-db-mask-toggle")?.addEventListener("click", () => {
    state.db.masked = !state.db.masked;
    state.db.page = 1;
    state.db.editRow = null;
    state.db.editCode = "";
    renderCurrentRoute();
  });

  const handleSeedDemo = async () => {
    try {
      showToast("正在写入双账期示例体验数据…");
      const r = await fetch("/api/platform/seed-demo", { method: "POST" });
      const res = await r.json();
      if (!r.ok || res.error) throw new Error(res.error || "载入示例数据失败");
      await loadBootstrap("");
      await renderCurrentRoute();
      showToast(`已载入 ${res.tables_seeded} 张源表示例数据（含 ${res.periods?.join(" / ")} 双账期），可随时一键清空`);
    } catch (err) {
      showToast(`载入失败：${err.message}`);
    }
  };
  $("#btn-seed-demo")?.addEventListener("click", handleSeedDemo);
  $("#btn-seed-demo-empty")?.addEventListener("click", handleSeedDemo);

  $("#btn-clear-all-db")?.addEventListener("click", async () => {
    if (!confirm("确定要清空中央数据库全部账期的已导数据，恢复空白状态吗？")) return;
    try {
      const r = await fetch("/api/platform/clear-all", { method: "POST" });
      const res = await r.json();
      if (!r.ok || res.error) throw new Error(res.error || "清空失败");
      state.db.lastReceipt = null;
      state.db.editRow = null;
      state.db.editCode = "";
      state.db.showAddForm = false;
      state.db.batchQueue = [];
      await loadBootstrap("");
      await renderCurrentRoute();
      showToast("已清空全部数据，恢复空白状态");
    } catch (err) {
      showToast(`清空失败：${err.message}`);
    }
  });

  // 整库 .db 恢复导入
  const restoreDbInput = $("#db-restore-file");
  $("#btn-pick-restore-db")?.addEventListener("click", () => restoreDbInput?.click());
  restoreDbInput?.addEventListener("change", async () => {
    const f = restoreDbInput.files?.[0];
    if (!f) return;
    if (!confirm(`确定要用《${f.name}》恢复整库吗？恢复前系统会自动将当前数据库备份至 db/备份/ 目录。`)) {
      restoreDbInput.value = "";
      return;
    }
    try {
      showToast("正在校验并恢复数据库备份…");
      const buf = await f.arrayBuffer();
      const r = await fetch("/api/platform/restore-db", {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: buf,
      });
      const res = await r.json();
      if (!r.ok || res.error) throw new Error(res.error || "恢复失败");
      await loadBootstrap("");
      await renderCurrentRoute();
      showToast(`已成功恢复备份库（共包含 ${res.restored_tables} 张已导数据表）`);
    } catch (err) {
      showToast(`恢复失败：${err.message}`);
    }
  });

  // 多文件批量导入
  const batchInput = $("#db-batch-input");
  $("#btn-batch-import")?.addEventListener("click", () => batchInput?.click());
  batchInput?.addEventListener("change", () => {
    if (batchInput.files?.length) handleBatchFiles(batchInput.files);
  });

  $("#btn-cancel-batch")?.addEventListener("click", () => {
    if (state.db.uploadingBatch) return;
    batchPrecheckRequest++;
    state.db.batchQueue = [];
    renderCurrentRoute();
  });

  $$("[data-batch-remove]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (state.db.uploadingBatch) return;
      const idx = Number(btn.dataset.batchRemove);
      state.db.batchQueue.splice(idx, 1);
      renderCurrentRoute();
    });
  });

  const recheckBatchItem = async (item, targetCode, targetSheet = "") => {
    const period = getWritePeriod();
    if (!item || !period || state.db.uploadingBatch) return;
    const request = {};
    item.recheck = request;
    item.targetCode = targetCode;
    item.targetSheet = targetSheet;
    item.error = "";
    item.uploadError = "";
    const button = $("#btn-confirm-batch-import");
    if (button) button.disabled = true;
    try {
      const headers = {
        "Content-Type": "application/octet-stream",
        "X-Node-Code": targetCode,
        "X-Filename": encodeURIComponent(item.file.name),
        "X-Period-Ym": period,
      };
      if (targetSheet) headers["X-Sheet-Name"] = encodeURIComponent(targetSheet);
      const response = await fetch("/api/platform/precheck-node", {
        method: "POST", headers, body: await item.file.arrayBuffer(),
      });
      const pre = await response.json();
      if (item.recheck !== request) return;
      if (!response.ok || pre.error) throw new Error(pre.error || "预检失败");
      item.pre = pre;
      item.targetSheet = pre.sheet;
    } catch (error) {
      if (item.recheck !== request) return;
      item.error = error.message;
    } finally {
      if (item.recheck === request) {
        item.recheck = null;
        if (state.db.batchQueue.includes(item)) await renderCurrentRoute();
      }
    }
  };

  $$("[data-batch-code-idx]").forEach(select => {
    select.addEventListener("change", () => recheckBatchItem(state.db.batchQueue[select.dataset.batchCodeIdx], select.value));
  });
  $$("[data-batch-sheet-idx]").forEach(select => {
    select.addEventListener("change", () => {
      const item = state.db.batchQueue[select.dataset.batchSheetIdx];
      return recheckBatchItem(item, item?.targetCode, select.value);
    });
  });

  $("#btn-confirm-batch-import")?.addEventListener("click", async () => {
    if (state.db.uploadingBatch || state.db.uploadingSingle || state.db.batchQueue.some(item => item.recheck)) return;
    const queue = state.db.batchQueue.filter(item => !item.error && !item.pre?.roster_issue);
    if (!queue.length) return;
    const writeYm = getWritePeriod();
    if (!writeYm) return;
    if (queue.some(item => item.pre?.period !== writeYm || item.pre.node_code !== item.targetCode || item.pre.sheet !== item.targetSheet)) {
      showToast("当前账期已变化，请重新预检文件。");
      return;
    }
    const appendMode = state.db.appendMode;
    if (!appendMode && new Set(queue.map(item => item.targetCode)).size !== queue.length) {
      showToast("覆盖导入时，一张目标表只能选择一个文件。请移除重复目标。");
      return;
    }
    let okTables = 0;
    let totalRows = 0;
    const completed = new Set();
    state.db.uploadingBatch = true;
    const button = $("#btn-confirm-batch-import");
    if (button) button.disabled = true;
    showToast(`正在批量导入 ${queue.length} 张表至账期 ${writeYm}…`);
    for (const item of queue) {
      try {
        const headers = {
          "Content-Type": "application/octet-stream",
          "X-Node-Code": item.targetCode,
          "X-Filename": encodeURIComponent(item.file.name),
          "X-Period-Ym": writeYm,
          "X-Append-Mode": appendMode ? "1" : "0",
        };
        if (item.targetSheet) headers["X-Sheet-Name"] = encodeURIComponent(item.targetSheet);
        const res = await submitTableImport(headers, await item.file.arrayBuffer());
        okTables += 1;
        totalRows += res.rows_imported || 0;
        completed.add(item);
      } catch (error) {
        item.uploadError = error.message;
      }
    }
    state.db.batchQueue = state.db.batchQueue.filter(item => !completed.has(item));
    state.db.uploadingBatch = false;
    try {
      await loadBootstrap();
      await renderCurrentRoute();
      showToast(`导入 ${okTables} 个文件，共 ${totalRows} 条。${queue.length - okTables} 个文件导入失败。`);
    } catch (error) {
      if (button) button.disabled = false;
      showToast(`已导入 ${okTables} 个文件，刷新失败：${error.message}`);
    }
  });

  $$("[data-db-layer]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.db.layer = btn.dataset.dbLayer;
      renderCurrentRoute();
    });
  });

  $$("[data-db-mod]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.db.mod = btn.dataset.dbMod;
      renderCurrentRoute();
    });
  });

  const catIn = $("#db-cat-search");
  if (catIn) {
    catIn.addEventListener("input", () => {
      state.db.catQ = catIn.value;
      renderCurrentRoute().then(() => {
        const ni = $("#db-cat-search");
        if (ni) {
          ni.focus();
          ni.setSelectionRange(ni.value.length, ni.value.length);
        }
      });
    });
  }

  $$("[data-select-db-node]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.db.activeCode = btn.dataset.selectDbNode;
      state.db.rowQ = "";
      state.db.page = 1;
      resetSinglePrecheck();
      state.db.showAddForm = false;
      state.db.editRow = null;
      state.db.editCode = "";
      renderCurrentRoute();
    });
  });

  $("#chk-precheck-mode")?.addEventListener("change", e => {
    state.db.precheckBeforeImport = e.target.checked;
  });

  $("#chk-append-mode")?.addEventListener("change", e => {
    state.db.appendMode = e.target.checked;
  });

  // 单表预检切换工作表 (Sheet)
  $("#sel-precheck-sheet")?.addEventListener("change", e => {
    if (state.db.pendingFile && e.target.value) {
      handleSelectOrDropFile(state.db.activeCode, state.db.pendingFile, e.target.value);
    }
  });

  $("#btn-cancel-precheck")?.addEventListener("click", () => {
    resetSinglePrecheck();
    renderCurrentRoute();
  });

  $("#btn-confirm-precheck")?.addEventListener("click", () => {
    if (state.db.checkingSingle || state.db.uploadingSingle) return;
    if (state.db.pendingFile && state.db.precheck?.period === getActivePeriod()
      && state.db.precheck.node_code === state.db.activeCode && !state.db.precheck.roster_issue) {
      handleUploadExcelFile(state.db.activeCode, state.db.pendingFile, state.db.pendingSheet);
    } else {
      showToast("请在当前账期重新预检文件。");
    }
  });

  const restoreBtn = $("#btn-restore-snapshot");
  if (restoreBtn) {
    restoreBtn.addEventListener("click", async () => {
      const snapId = Number($("#sel-snapshot-id")?.value || 0);
      if (!snapId) return;
      const period = getActivePeriod();
      const batch = state.db.detail?.snapshots?.find(item => item.snap_id === snapId);
      if (!batch || period === "all" || !confirm(`将 ${period} 的 ${restoreBtn.dataset.restoreCode} 恢复为选中批次的 ${batch.row_count} 条记录。确认回退？`)) return;
      try {
        const r = await fetch("/api/platform/restore-snapshot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: restoreBtn.dataset.restoreCode, snap_id: snapId, period }),
        });
        const res = await r.json();
        if (!r.ok || res.error) throw new Error(res.error || "回退失败");
        await loadBootstrap();
        await renderCurrentRoute();
        showToast(`已成功回退至历史批次（共恢复 ${res.restored_rows} 条记录）`);
      } catch (err) {
        showToast(`回退失败：${err.message}`);
      }
    });
  }

  const fileInput = $("#db-file-input");
  const dropzone = $("#db-upload-dropzone");
  $("#btn-pick-excel")?.addEventListener("click", () => fileInput?.click());
  fileInput?.addEventListener("change", () => {
    if (fileInput.files?.length > 1) {
      handleBatchFiles(fileInput.files);
    } else if (fileInput.files?.[0]) {
      handleSelectOrDropFile(dropzone.dataset.uploadCode, fileInput.files[0]);
    }
  });

  if (dropzone) {
    dropzone.addEventListener("dragover", e => {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
    dropzone.addEventListener("drop", e => {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
      const fl = e.dataTransfer?.files;
      if (fl?.length > 1) {
        handleBatchFiles(fl);
      } else if (fl?.[0]) {
        handleSelectOrDropFile(dropzone.dataset.uploadCode, fl[0]);
      }
    });
  }

  $("#btn-toggle-inline-add")?.addEventListener("click", () => {
    if (!getWritePeriod()) return;
    state.db.editRow = null;
    state.db.editCode = "";
    state.db.showAddForm = !state.db.showAddForm;
    renderCurrentRoute();
  });
  $("#btn-cancel-inline-add")?.addEventListener("click", () => {
    state.db.showAddForm = false;
    state.db.editRow = null;
    state.db.editCode = "";
    renderCurrentRoute();
  });

  $$("[data-edit-row]").forEach(btn => {
    btn.addEventListener("click", async () => {
      const rowId = Number(btn.dataset.editRow);
      const code = btn.dataset.editCode;
      if (state.db.masked) return;
      const hit = state.db.detail?.rows?.find(r => Number(r._row_id) === rowId);
      if (!hit) return;
      state.db.editRow = hit;
      state.db.editCode = code;
      state.db.showAddForm = false;
      await renderCurrentRoute();
      $("#form-inline-add-row")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  });

  const addForm = $("#form-inline-add-row");
  if (addForm) {
    addForm.addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(addForm);
      const rowObj = {};
      for (const [k, v] of fd.entries()) rowObj[k] = String(v).trim();
      const editRowId = addForm.dataset.editRowId ? Number(addForm.dataset.editRowId) : 0;
      const writeYm = (editRowId && addForm.dataset.rowPeriod) || getWritePeriod();
      if (!writeYm) return;
      const payload = editRowId
        ? { code: addForm.dataset.addCode, action: "update", row_id: editRowId, row: rowObj, period: writeYm }
        : { code: addForm.dataset.addCode, action: "add", row: rowObj, period: writeYm };
      try {
        const r = await fetch("/api/platform/manual-row", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const res = await r.json();
        if (!r.ok || res.error) throw new Error(res.error || "保存失败");
        state.db.showAddForm = false;
        state.db.editRow = null;
        state.db.editCode = "";
        await loadBootstrap();
        await renderCurrentRoute();
        showToast(editRowId ? "已保存记录修改" : `已新增记录至账期 ${writeYm}`);
      } catch (err) {
        showToast(`保存失败：${err.message}`);
      }
    });
  }

  $$("[data-del-row]").forEach(btn => {
    btn.addEventListener("click", async () => {
      const delId = Number(btn.dataset.delRow);
      const period = btn.dataset.rowPeriod || getWritePeriod();
      if (!period) return;
      try {
        const r = await fetch("/api/platform/manual-row", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: btn.dataset.delCode, action: "delete", row_id: delId, period }),
        });
        const res = await r.json();
        if (!r.ok || res.error) throw new Error(res.error || "删除失败");
        if (state.db.editRow && Number(state.db.editRow._row_id) === delId) {
          state.db.editRow = null;
          state.db.editCode = "";
        }
        await loadBootstrap();
        await renderCurrentRoute();
        showToast("已删除该条记录");
      } catch (err) {
        showToast(`删除失败：${err.message}`);
      }
    });
  });

  const clearBtn = $("#btn-clear-node-data");
  if (clearBtn) {
    clearBtn.addEventListener("click", async () => {
      const curP = getActivePeriod();
      const scopeText = curP === "all" ? "全部账期" : `账期 ${curP}`;
      if (!confirm(`确定要清空《${clearBtn.dataset.clearCode}》在${scopeText}的已导记录吗？`)) return;
      try {
        const r = await fetch("/api/platform/clear-node", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: clearBtn.dataset.clearCode, period: curP }),
        });
        const res = await r.json();
        if (!r.ok || res.error) throw new Error(res.error || "清空失败");
        state.db.lastReceipt = null;
        state.db.editRow = null;
        state.db.editCode = "";
        await loadBootstrap();
        await renderCurrentRoute();
        showToast(`已清空本表${scopeText}数据`);
      } catch (err) {
        showToast(`清空失败：${err.message}`);
      }
    });
  }

  const rowSearch = $("#db-row-search");
  if (rowSearch) {
    let timer = null;
    rowSearch.addEventListener("input", () => {
      const exportLink = $("#db-export-filtered");
      exportLink?.removeAttribute("href");
      exportLink?.setAttribute("aria-disabled", "true");
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!rowSearch.isConnected || state.route.page !== "db") return;
        state.db.rowQ = rowSearch.value;
        state.db.page = 1;
        renderCurrentRoute().then(() => {
          const ni = $("#db-row-search");
          if (ni) {
            ni.focus();
            ni.setSelectionRange(ni.value.length, ni.value.length);
          }
        });
      }, 180);
    });
  }

  $$("[data-db-page]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.db.page = Number(btn.dataset.dbPage) || 1;
      renderCurrentRoute();
    });
  });

  const globalForm = $("#form-global-db-search");
  if (globalForm) {
    globalForm.addEventListener("submit", e => {
      e.preventDefault();
      state.db.globalQ = $("#global-db-q")?.value || "";
      renderCurrentRoute();
    });
  }

  $$("[data-jump-db-table]").forEach(btn => {
    btn.addEventListener("click", () => {
      resetSinglePrecheck();
      state.db.activeCode = btn.dataset.jumpDbTable;
      state.db.catQ = "";
      state.db.rowQ = state.db.globalQ || "";
      state.db.page = 1;
      state.db.editRow = null;
      state.db.editCode = "";
      state.db.showAddForm = false;
      state.db.mode = "table";
      state.db.layer = "all";
      state.db.mod = "all";
      renderCurrentRoute();
    });
  });
}

/* ── 柱顶读数与原位选中反馈（首页与 12 张业务看板通用） ── */
function bindEditorialBarEvents() {
  $$("[data-ed-chart-group]").forEach(groupEl => {
    const bars = $$(".ed-bar-item", groupEl);
    const hintEl = $("[data-ed-selected-hint]", groupEl);
    bars.forEach(bar => {
      bar.addEventListener("click", () => {
        bars.forEach(b => b.classList.toggle("is-selected", b === bar));
        if (hintEl && bar.dataset.barLabel) {
          hintEl.textContent = `${bar.dataset.barLabel} · ${bar.dataset.barVal || ""}`;
        }
        const homeMod = bar.dataset.homeBarMod;
        if (homeMod) {
          $$("[data-home-pipe-col]").forEach(col => {
            const match = homeMod === "tools" || col.dataset.homePipeCol === homeMod;
            col.classList.toggle("is-highlight", col.dataset.homePipeCol === homeMod);
            col.classList.toggle("is-dim", homeMod !== "tools" && !match);
          });
        }
      });
    });
  });
}

/* ── 主页交互 ── */
function bindHomeMapMotion() {
  bindPeriodControls();
  bindEditorialBarEvents();

  const filterBtns = $$("[data-home-pipe-filter]");
  filterBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.homePipeFilter || "all";
      filterBtns.forEach(b => b.classList.toggle("is-active", b === btn));
      $$("[data-home-pipe-col]").forEach(col => {
        if (target === "all") {
          col.classList.remove("is-highlight", "is-dim");
        } else {
          const hit = col.dataset.homePipeCol === target;
          col.classList.toggle("is-highlight", hit);
          col.classList.toggle("is-dim", !hit);
        }
      });
    });
  });
}

/* ── 专属看板交互（账期切换 + 图表点击下钻抽屉 + 比例与预算滑块测算） ── */
function openBoardDrillDrawer(drillKey, initialQuery = "", initialPage = 1) {
  const boardId = state.route.param;
  const liveInfo = state.boot?.board_live?.[boardId];
  const drill = liveInfo?.drills?.[drillKey];
  if (!drill) {
    showToast("当前账期无此下钻明细");
    return;
  }
  const period = liveInfo.period || getActivePeriod();

  const head = `
    <div>
      <h2>${esc(drill.title || "下钻明细")}</h2>
      <span class="mint-pill" style="margin-top:6px">账期 ${esc(period === "all" ? "全部账期" : period)}</span>
    </div>
    <button type="button" class="icon-btn" id="btn-close-sheet" aria-label="关闭">${icon("close")}</button>
  `;

  const body = `
    <section id="board-drill-content" data-board-id="${esc(boardId)}" data-drill-key="${esc(drillKey)}" data-period="${esc(period)}">
      <form id="drill-filter" class="board-drill-toolbar" role="search">
        <input type="search" class="search-box" id="drill-kw-input" aria-label="搜索全部明细" placeholder="搜索全部明细…" value="${esc(initialQuery)}">
        <button type="button" class="btn" id="drill-mask"></button>
        <span id="drill-export"></span>
      </form>
      <p id="drill-status" class="board-drill-status" role="status"></p>
      <div class="data-grid-wrap" id="drill-grid" hidden>
        <table class="data-grid-table">
          <thead id="drill-thead"></thead>
          <tbody id="drill-tbody"></tbody>
        </table>
      </div>
      <div class="board-drill-toolbar board-drill-pager" id="drill-pager" hidden>
        <button type="button" class="btn" id="drill-prev">上一页</button>
        <span id="drill-page"></span>
        <button type="button" class="btn" id="drill-next">下一页</button>
      </div>
    </section>
  `;

  openDrawerContent(head, body);
  const content = $("#board-drill-content");
  const input = $("#drill-kw-input", content);
  const maskButton = $("#drill-mask", content);
  const exportSlot = $("#drill-export", content);
  const status = $("#drill-status", content);
  const grid = $("#drill-grid", content);
  const tableHead = $("#drill-thead", content);
  const tableBody = $("#drill-tbody", content);
  const pager = $("#drill-pager", content);
  const prev = $("#drill-prev", content);
  const next = $("#drill-next", content);
  let pendingRequest;
  let debounce;
  let result;

  const current = () => content.isConnected && state.route.page === "board" &&
    state.route.param === boardId && getActivePeriod() === period;

  function clearResults() {
    result = null;
    grid.hidden = true;
    pager.hidden = true;
    tableHead.textContent = "";
    tableBody.textContent = "";
    exportSlot.textContent = "";
  }

  function renderResults(data, query) {
    result = data;
    const columns = data.columns;
    const reviews = data.review_options || [];
    const riskAction = data.risk_review && data.period !== "all" &&
      (drillKey === "risk_review" ? "confirm" : drillKey === "risk_red" ? "return" : "");
    const actionTitle = riskAction ? "人工处置" : reviews.length ? "离册核验" : "";
    status.textContent = query ? `匹配 ${data.matched} 条 / 共 ${data.total} 条` : `共 ${data.total} 条记录`;

    tableHead.innerHTML = `<tr>${columns.map(c => `<th scope="col">${esc(c)}</th>`).join("")}
      ${actionTitle ? `<th scope="col">${actionTitle}</th>` : ""}</tr>`;
    tableBody.innerHTML = data.rows.length ? data.rows.map((row, index) => `
      <tr>
        ${columns.map(c => `<td>${esc(row[c] ?? "")}</td>`).join("")}
        ${reviews.length ? `<td><div class="roster-review-fields">
          <select aria-label="核验结论">
            <option value="">选择结论</option>
            ${reviews.map(option => `<option ${option === row["核验结论"] ? "selected" : ""}>${esc(option)}</option>`).join("")}
          </select>
          <input type="text" maxlength="500" placeholder="备注（选填）" aria-label="核验备注" value="${esc(row["核验备注"] || "")}">
          <button type="button" class="btn" data-drill-action="roster" data-drill-index="${index}">保存</button>
        </div></td>` : ""}
        ${riskAction ? `<td>${row._risk_evidence ? `<div class="roster-review-fields">
          <input type="text" maxlength="500" required
            placeholder="${riskAction === "confirm" ? "会签依据" : "退回原因"}"
            aria-label="${riskAction === "confirm" ? "会签依据" : "退回原因"}">
          <button type="button" class="btn" data-drill-action="${riskAction}" data-drill-index="${index}">
            ${riskAction === "confirm" ? "ER 与法务已确认" : "退回复核"}
          </button>
        </div>` : "—"}</td>` : ""}
      </tr>`).join("") : `
      <tr><td colspan="${Math.max(1, columns.length + Number(Boolean(actionTitle)))}" class="board-drill-empty">
        ${query ? "没有匹配记录" : "当前分类暂无记录"}
      </td></tr>`;
    grid.hidden = false;
    pager.hidden = data.pages <= 1;
    prev.disabled = data.page <= 1;
    next.disabled = data.page >= data.pages;
    $("#drill-page", content).textContent = `第 ${data.page} / ${data.pages} 页`;
  }

  async function refresh(page = 1) {
    clearTimeout(debounce);
    pendingRequest?.abort();
    const request = new AbortController();
    pendingRequest = request;
    clearResults();
    const query = input.value.trim();
    const masked = state.db.masked;
    maskButton.classList.toggle("btn-primary", masked);
    maskButton.setAttribute("aria-pressed", String(masked));
    maskButton.innerHTML = `${icon(masked ? "eyeOff" : "eye")}${masked ? "已开启脱敏" : "开启脱敏"}`;
    status.textContent = "正在读取下钻明细…";
    const filters = new URLSearchParams({ board: boardId, key: drillKey, period, q: query });
    if (masked) filters.set("masked", "1");
    const params = new URLSearchParams(filters);
    params.set("page", String(page));
    try {
      const response = await fetch(`/api/platform/board-drill?${params}`, { signal: request.signal });
      const data = await response.json();
      if (!response.ok || data.error) throw new Error(data.error || "读取下钻明细失败");
      if (!request.signal.aborted && current()) {
        renderResults(data, query);
        if (state.boot.access?.can_export_data !== false && data.matched) {
          exportSlot.innerHTML = `<a href="/api/platform/export-board-drill?${esc(filters.toString())}" class="btn">
            ${icon("download")}导出${query ? "匹配记录" : "全部明细"}
          </a>`;
        }
      }
    } catch (err) {
      if (!request.signal.aborted && current()) status.textContent = err.message;
    }
  }

  $("#drill-filter", content).addEventListener("submit", event => {
    event.preventDefault();
    refresh();
  });
  input.addEventListener("input", () => {
    clearTimeout(debounce);
    pendingRequest?.abort();
    clearResults();
    status.textContent = "正在筛选明细…";
    debounce = setTimeout(refresh, 180);
  });
  maskButton.addEventListener("click", () => {
    state.db.masked = !state.db.masked;
    refresh(result?.page || 1);
  });
  prev.addEventListener("click", () => result && refresh(result.page - 1));
  next.addEventListener("click", () => result && refresh(result.page + 1));

  tableBody.addEventListener("click", async event => {
    const button = event.target.closest("[data-drill-action]");
    const row = result?.rows[Number(button?.dataset.drillIndex)];
    if (!button || !row) return;

    const action = button.dataset.drillAction;
    const fields = button.closest(".roster-review-fields");
    const note = $("input", fields).value.trim();
    const outcome = $("select", fields)?.value;
    if (action === "roster" && !outcome) return showToast("请选择核验结论");
    if (action !== "roster" && !note) return showToast(action === "confirm" ? "请填写会签依据" : "请填写退回原因");

    const payload = action === "roster"
      ? { emp_id: row["工号"], off_day: row["发现离册日期"], result: outcome, note }
      : {
          period, emp_id: row["工号"], evidence: row._risk_evidence, review_id: row._risk_review_id,
          action, note,
        };
    const endpoint = action === "roster" ? "roster-review" : "risk-review";
    button.disabled = true;
    try {
      const response = await fetch(`/api/platform/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok || data.error) throw new Error(data.error || "保存失败");
      if (current()) {
        const query = input.value;
        const page = result?.page || 1;
        await loadBootstrap();
        if (current()) {
          await renderCurrentRoute();
          if (state.route.page === "board" && state.route.param === boardId && getActivePeriod() === period) {
            openBoardDrillDrawer(drillKey, query, page);
          }
        }
      }
      showToast(action === "roster" ? "核验结论已保存" : action === "confirm" ? "会签已确认" : "已退回复核");
    } catch (err) {
      showToast(err.message);
      button.disabled = false;
    }
  });

  refresh(initialPage);
}

function bindBoardEvents() {
  bindPeriodControls();
  bindEditorialBarEvents();

  $("#monthly-report-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const version = Number(form.dataset.version);
    const action = version ? "revise" : "confirm";
    const submit = form.querySelector("button[type=submit]");
    const period = form.dataset.month;
    submit.disabled = true;
    try {
      const response = await fetch("/api/platform/monthly-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          period, action, expected_version: version, token: form.dataset.token,
          reason: form.elements.namedItem("reason")?.value || "",
        }),
      });
      const result = await response.json();
      if (response.status === 409 && getActivePeriod() === period) {
        await loadBootstrap();
        await renderCurrentRoute();
      }
      if (!response.ok) throw new Error(result.error || "月报确认失败");
      if (getActivePeriod() === period) {
        await loadBootstrap();
        await renderCurrentRoute();
      }
      showToast(`已锁定 ${period} 月报第 ${result.version} 版`);
    } catch (error) {
      showToast(error.message);
    } finally {
      submit.disabled = false;
    }
  });

  $$(".live-kpi-val").forEach(el => {
    const raw = (el.textContent || "").trim();
    const m = raw.match(/^(\d[\d,]*)(.*)$/);
    if (m) {
      const targetNum = Number(m[1].replace(/,/g, ""));
      if (targetNum > 0) {
        animateCount(el, targetNum, { from: 0, suffix: m[2] || "", duration: 480 });
      }
    }
  });

  $("#btn-board-demo-toggle")?.addEventListener("click", () => {
    state.boardDemoMode = !state.boardDemoMode;
    renderCurrentRoute();
  });

  $$("[data-board-drill]").forEach(el => {
    el.addEventListener("click", e => {
      if (e.target.closest("a")) return;
      openBoardDrillDrawer(el.dataset.boardDrill);
    });
  });

  const sOwn = $("#slider-flex-own");
  const sOut = $("#slider-flex-out");
  const flexCard = $("#flex-sandbox-card");
  if (!sOwn || !sOut) return;

  const totalHc = Number(flexCard?.dataset.totalHc) || 100;
  const ownAvg = Number(flexCard?.dataset.ownAvg) || 10500;
  const outAvg = Number(flexCard?.dataset.outAvg) || 6800;

  const syncMix = () => {
    let own = Number(sOwn.value);
    let out = Number(sOut.value);
    if (own + out > 100) {
      out = 100 - own;
      sOut.value = String(out);
    }
    const pt = Math.max(0, 100 - own - out);
    $("#lbl-own-pct").textContent = `${own}%`;
    $("#lbl-out-pct").textContent = `${out}%`;
    $("#lbl-pt-pct").textContent = `${pt}%`;

    const segOwn = $("#seg-flex-own");
    const segOut = $("#seg-flex-out");
    const segPt = $("#seg-flex-pt");
    if (segOwn) {
      segOwn.style.width = `${own}%`;
      segOwn.textContent = own >= 16 ? `自有 ${own}%` : "";
    }
    if (segOut) {
      segOut.style.width = `${out}%`;
      segOut.textContent = out >= 16 ? `外包 ${out}%` : "";
    }
    if (segPt) {
      segPt.style.width = `${pt}%`;
      segPt.textContent = pt >= 16 ? `兼职 ${pt}%` : "";
    }
    const legOwn = $("#mix-leg-own");
    const legOut = $("#mix-leg-out");
    const legPt = $("#mix-leg-pt");
    if (legOwn) legOwn.textContent = `自有员工 ${own}%`;
    if (legOut) legOut.textContent = `外包人员 ${out}%`;
    if (legPt) legPt.textContent = `兼职人员 ${pt}%`;

    const leadDays = Math.round(own * 0.35 + out * 0.22 + 4);
    const leadEl = $("#lbl-flex-lead");
    if (leadEl) leadEl.textContent = `核心岗位建议提前约 ${leadDays} 天启动招聘`;

    const estBudget = Math.round(totalHc * (own / 100 * ownAvg + out / 100 * outAvg + pt / 100 * 3200));
    const budEl = $("#lbl-flex-budget");
    if (budEl) budEl.textContent = `按 ${totalHc} 人规模估算约 ¥${estBudget.toLocaleString("zh-CN")} / 月`;
  };

  sOwn.addEventListener("input", syncMix);
  sOut.addEventListener("input", syncMix);
}

/* ── 业务模块与小工具汇总中心事件 ── */
function openModuleTab(module, tab) {
  const hash = `#/module/${module}${tab === "all" ? "" : `?tab=${tab}`}`;
  if (location.hash !== hash) location.hash = hash;
}

function bindBusinessModuleEvents() {
  $$("[data-mod-filter]").forEach(btn => {
    btn.addEventListener("click", () => {
      openModuleTab(state.route.param, btn.dataset.modFilter);
    });
  });

  const kwIn = $("#mod-kw-input");
  if (kwIn) {
    kwIn.addEventListener("input", () => {
      state.modState.q = kwIn.value;
      renderCurrentRoute().then(() => {
        const ni = $("#mod-kw-input");
        if (ni) {
          ni.focus();
          ni.setSelectionRange(ni.value.length, ni.value.length);
        }
      });
    });
  }
}

function bindToolsDirectoryEvents() {
  $$("[data-tool-mod]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.toolState.modFilter = btn.dataset.toolMod;
      renderCurrentRoute();
    });
  });

  const kwIn = $("#tools-kw-input");
  if (kwIn) {
    kwIn.addEventListener("input", () => {
      state.toolState.q = kwIn.value;
      renderCurrentRoute().then(() => {
        const ni = $("#tools-kw-input");
        if (ni) {
          ni.focus();
          ni.setSelectionRange(ni.value.length, ni.value.length);
        }
      });
    });
  }
}

/* ── 中央数据库全链路：动态贝塞尔连线与点击锁定高亮 ── */
function drawFlowSvgLines(focusCode = null) {
  const wrap = $("#flow-canvas-wrap");
  const svg = $("#flow-svg-overlay");
  if (!wrap || !svg || !state.boot) return;
  if (window.innerWidth <= 1180) {
    svg.innerHTML = "";
    return;
  }

  const wrapRect = wrap.getBoundingClientRect();
  svg.setAttribute("viewBox", `0 0 ${wrapRect.width} ${wrapRect.height}`);

  const domNodes = new Map();
  $$("[data-flow-node]", wrap).forEach(el => {
    domNodes.set(el.dataset.flowNode, el.getBoundingClientRect());
  });

  const upEdges = new Set();
  const downEdges = new Set();
  const chainCodes = new Set();

  if (focusCode) {
    chainCodes.add(focusCode);
    const edges = state.boot.edges;
    const walkUp = cur => {
      edges.forEach(e => {
        if (e.target === cur) {
          const k = `${e.source}->${e.target}`;
          if (!upEdges.has(k)) {
            upEdges.add(k);
            chainCodes.add(e.source);
            walkUp(e.source);
          }
        }
      });
    };
    const walkDown = cur => {
      edges.forEach(e => {
        if (e.source === cur) {
          const k = `${e.source}->${e.target}`;
          if (!downEdges.has(k)) {
            downEdges.add(k);
            chainCodes.add(e.target);
            walkDown(e.target);
          }
        }
      });
    };
    walkUp(focusCode);
    walkDown(focusCode);
  }

  $$("[data-flow-node]", wrap).forEach(el => {
    const c = el.dataset.flowNode;
    el.classList.toggle("is-focus", c === focusCode);
    el.classList.toggle("is-linked", Boolean(focusCode && c !== focusCode && chainCodes.has(c)));
    el.classList.toggle("is-dim", Boolean(focusCode && !chainCodes.has(c)));
  });

  const paths = [];
  state.boot.edges.forEach(e => {
    const r1 = domNodes.get(e.source);
    const r2 = domNodes.get(e.target);
    if (!r1 || !r2) return;

    const x1 = (r1.left <= r2.left ? r1.right : r1.left) - wrapRect.left;
    const y1 = r1.top + r1.height / 2 - wrapRect.top;
    const x2 = (r1.left <= r2.left ? r2.left : r2.right) - wrapRect.left;
    const y2 = r2.top + r2.height / 2 - wrapRect.top;
    const dx = Math.max(38, Math.abs(x2 - x1) * 0.45);
    const c1x = r1.left <= r2.left ? x1 + dx : x1 - dx;
    const c2x = r1.left <= r2.left ? x2 - dx : x2 + dx;

    const k = `${e.source}->${e.target}`;
    let cls = "flow-line";
    if (focusCode) {
      if (upEdges.has(k)) cls += " is-up";
      else if (downEdges.has(k)) cls += " is-down";
      else cls += " is-muted";
    }
    paths.push(`<path class="${cls}" d="M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${c1x.toFixed(1)} ${y1.toFixed(1)}, ${c2x.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}"/>`);
  });

  svg.innerHTML = paths.join("");
}

let activeFlowResizeObs = null;
let flowPopoverHideTimer = null;

function renderFlowLineagePopover(code, anchorEl, { pinned = false } = {}) {
  const pop = $("#flow-lineage-popover");
  if (!pop || !state.boot) return;
  if (!code) {
    pop.hidden = true;
    return;
  }
  const nodeMap = new Map(state.boot.nodes.map(n => [n.code, n]));
  const cur = nodeMap.get(code);
  if (!cur) {
    pop.hidden = true;
    return;
  }
  const directUps = [];
  const directDowns = [];
  const seenUp = new Set();
  const seenDown = new Set();
  (state.boot.edges || []).forEach(e => {
    if (e.target === code && !seenUp.has(e.source) && nodeMap.has(e.source)) {
      seenUp.add(e.source);
      directUps.push(nodeMap.get(e.source));
    }
    if (e.source === code && !seenDown.has(e.target) && nodeMap.has(e.target)) {
      seenDown.add(e.target);
      directDowns.push(nodeMap.get(e.target));
    }
  });

  const renderChip = n => {
    const cnt = Number(n.row_count || 0);
    const hasData = cnt > 0;
    return `
      <button type="button" class="flow-pop-chip ${hasData ? "is-lit" : ""}" data-flow-jump="${esc(n.code)}" title="点击定位并聚焦 ${esc(n.name)}">
        <span class="flow-pop-code">${esc(n.code)}</span>
        <span class="flow-pop-name">${esc(n.name)}</span>
        <span class="flow-pop-cnt">${hasData ? `${cnt}行` : "空"}</span>
      </button>
    `;
  };

  const curCnt = Number(cur.row_count || 0);
  const statusText = curCnt > 0 ? `${cur.is_derived ? "已汇总" : "已入库"} · ${curCnt} 行` : "暂无数据";

  pop.innerHTML = `
    <div class="flow-pop-head">
      <div class="flow-pop-title-wrap">
        <span class="flow-pop-badge">${esc(cur.code)}</span>
        <div>
          <div class="flow-pop-title">${esc(cur.name)}</div>
          <div class="flow-pop-sub">${esc(cur.layer || "")} · ${esc(cur.subgroup || cur.team || "")} · <strong class="${curCnt > 0 ? "is-lit" : ""}">${statusText}</strong></div>
        </div>
      </div>
      <div class="flow-pop-head-acts">
        <button type="button" class="flow-pop-icon-btn ${pinned ? "is-active" : ""}" data-flow-pin="${esc(cur.code)}" title="${pinned ? "取消固定" : "固定悬浮框"}">${pinned ? "已固定" : "固定"}</button>
        <button type="button" class="flow-pop-close" data-flow-pop-close title="关闭">×</button>
      </div>
    </div>
    <div class="flow-pop-body">
      <div class="flow-pop-sec">
        <div class="flow-pop-sec-title is-up">↑ 上游来源表（${directUps.length}）</div>
        <div class="flow-pop-chips">
          ${directUps.length ? directUps.map(renderChip).join("") : `<span class="flow-pop-empty">源头输入表（无上游）</span>`}
        </div>
      </div>
      <div class="flow-pop-sec">
        <div class="flow-pop-sec-title is-down">↓ 下游去向表（${directDowns.length}）</div>
        <div class="flow-pop-chips">
          ${directDowns.length ? directDowns.map(renderChip).join("") : `<span class="flow-pop-empty">终端交付表（无下游）</span>`}
        </div>
      </div>
    </div>
    <div class="flow-pop-foot">
      <span class="flow-pop-hint">点击上方任意关联表可快速跳转定位</span>
      <button type="button" class="flow-pop-open" data-flow-open-detail="${esc(cur.code)}">查看表数据 →</button>
    </div>
  `;

  pop.hidden = false;

  // 智能定位：贴近当前节点左右两侧，不遮挡当前节点且不超出视口
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pw = Math.min(340, vw - 24);
  const ph = pop.offsetHeight || 240;
  let left = vw - pw - 20;
  let top = 84;
  if (anchorEl) {
    const r = anchorEl.getBoundingClientRect();
    const spaceLeft = r.left - 16;
    const spaceRight = vw - r.right - 16;
    if (spaceRight >= pw + 12) {
      left = r.right + 12;
    } else if (spaceLeft >= pw + 12) {
      left = r.left - pw - 12;
    } else {
      left = Math.max(12, Math.min(vw - pw - 12, r.left + r.width / 2 - pw / 2));
    }
    top = Math.max(66, Math.min(vh - ph - 16, r.top - 12));
  }
  pop.style.left = `${Math.round(left)}px`;
  pop.style.top = `${Math.round(top)}px`;
}

function bindFlowEvents() {
  if (activeFlowResizeObs) {
    activeFlowResizeObs.disconnect();
    activeFlowResizeObs = null;
  }
  const wrap = $("#flow-canvas-wrap");
  const pop = $("#flow-lineage-popover");
  if (wrap && typeof ResizeObserver !== "undefined") {
    activeFlowResizeObs = new ResizeObserver(() => {
      if (state.route.page === "flow") drawFlowSvgLines(state.flow.pinnedCode);
    });
    activeFlowResizeObs.observe(wrap);
  }

  $$("[data-flow-mod]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.flow.mod = btn.dataset.flowMod;
      state.flow.pinnedCode = null;
      renderCurrentRoute();
    });
  });
  $$("[data-flow-preset]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.flow.preset = btn.dataset.flowPreset;
      state.flow.pinnedCode = null;
      renderCurrentRoute();
    });
  });
  const sIn = $("#flow-search-input");
  if (sIn) {
    sIn.addEventListener("input", () => {
      state.flow.q = sIn.value;
      state.flow.pinnedCode = null;
      renderCurrentRoute().then(() => {
        const ni = $("#flow-search-input");
        if (ni) {
          ni.focus();
          ni.setSelectionRange(ni.value.length, ni.value.length);
        }
      });
    });
  }

  const scheduleHidePopover = () => {
    clearTimeout(flowPopoverHideTimer);
    flowPopoverHideTimer = setTimeout(() => {
      if (state.flow.pinnedCode) {
        const pinnedEl = $(`[data-flow-node="${CSS.escape(state.flow.pinnedCode)}"]`, wrap);
        drawFlowSvgLines(state.flow.pinnedCode);
        renderFlowLineagePopover(state.flow.pinnedCode, pinnedEl, { pinned: true });
      } else {
        drawFlowSvgLines(null);
        renderFlowLineagePopover(null);
      }
    }, 220);
  };

  $$("[data-flow-node]", wrap).forEach(el => {
    el.addEventListener("mouseenter", () => {
      clearTimeout(flowPopoverHideTimer);
      const c = el.dataset.flowNode;
      drawFlowSvgLines(c);
      renderFlowLineagePopover(c, el, { pinned: state.flow.pinnedCode === c });
    });
    el.addEventListener("mouseleave", scheduleHidePopover);
  });

  if (pop) {
    pop.addEventListener("mouseenter", () => clearTimeout(flowPopoverHideTimer));
    pop.addEventListener("mouseleave", scheduleHidePopover);
    pop.addEventListener("click", e => {
      const closeBtn = e.target.closest("[data-flow-pop-close]");
      if (closeBtn) {
        state.flow.pinnedCode = null;
        drawFlowSvgLines(null);
        renderFlowLineagePopover(null);
        return;
      }
      const pinBtn = e.target.closest("[data-flow-pin]");
      if (pinBtn) {
        const c = pinBtn.dataset.flowPin;
        state.flow.pinnedCode = state.flow.pinnedCode === c ? null : c;
        const targetEl = $(`[data-flow-node="${CSS.escape(c)}"]`, wrap);
        drawFlowSvgLines(state.flow.pinnedCode || c);
        renderFlowLineagePopover(c, targetEl, { pinned: state.flow.pinnedCode === c });
        return;
      }
      const jumpBtn = e.target.closest("[data-flow-jump]");
      if (jumpBtn) {
        const targetCode = jumpBtn.dataset.flowJump;
        let targetEl = $(`[data-flow-node="${CSS.escape(targetCode)}"]`, wrap);
        if (!targetEl && (state.flow.mod !== "all" || state.flow.q)) {
          state.flow.mod = "all";
          state.flow.q = "";
          state.flow.pinnedCode = targetCode;
          renderCurrentRoute().then(() => {
            const el2 = $(`[data-flow-node="${CSS.escape(targetCode)}"]`);
            if (el2) {
              el2.scrollIntoView({ behavior: "smooth", block: "center" });
              setTimeout(() => {
                drawFlowSvgLines(targetCode);
                renderFlowLineagePopover(targetCode, el2, { pinned: true });
              }, 260);
            }
          });
          return;
        }
        if (targetEl) {
          state.flow.pinnedCode = targetCode;
          targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
          setTimeout(() => {
            drawFlowSvgLines(targetCode);
            renderFlowLineagePopover(targetCode, targetEl, { pinned: true });
          }, 220);
        }
        return;
      }
      const openBtn = e.target.closest("[data-flow-open-detail]");
      if (openBtn) {
        openNodeDrawer(openBtn.dataset.flowOpenDetail);
      }
    });
  }
}

/* ── 并排挤压式右侧详情抽屉 + 右侧常驻手柄 ── */
function syncSheetHandle(isOpen) {
  const handle = $("#btn-sheet-handle");
  const lbl = $("#lbl-sheet-handle");
  if (!handle) return;
  if (state.hasSheetHistory) handle.hidden = false;
  if (lbl) lbl.textContent = isOpen ? "收起" : "详情";
}

function openDrawerContent(headHtml, bodyHtml, opts = {}) {
  state.hasSheetHistory = true;
  state.lastSheetWide = Boolean(opts.wide);
  $("#detail-sheet-head").innerHTML = headHtml;
  const bodyEl = $("#detail-sheet-body");
  bodyEl.innerHTML = bodyHtml;
  bodyEl.scrollTop = 0;
  const shellEl = $("#app-shell");
  shellEl.classList.add("sheet-open");
  shellEl.classList.toggle("sheet-wide", state.lastSheetWide);
  $("#sheet-scrim").classList.add("is-open");
  $("#detail-sheet").classList.add("is-open");
  $("#detail-sheet").setAttribute("aria-hidden", "false");
  syncSheetHandle(true);
  $("#btn-close-sheet")?.addEventListener("click", closeDrawer);
}

function reopenLastDrawer() {
  if (!state.hasSheetHistory) return;
  const drill = $("#board-drill-content");
  if (drill) {
    if (state.route.page === "board" && state.route.param === drill.dataset.boardId && getActivePeriod() === drill.dataset.period) {
      openBoardDrillDrawer(drill.dataset.drillKey, $("#drill-kw-input", drill)?.value || "");
    }
    return;
  }
  const shellEl = $("#app-shell");
  shellEl.classList.add("sheet-open");
  shellEl.classList.toggle("sheet-wide", Boolean(state.lastSheetWide));
  $("#sheet-scrim").classList.add("is-open");
  $("#detail-sheet").classList.add("is-open");
  $("#detail-sheet").setAttribute("aria-hidden", "false");
  syncSheetHandle(true);
}

function closeDrawer() {
  const shellEl = $("#app-shell");
  shellEl.classList.remove("sheet-open", "sheet-wide");
  $("#sheet-scrim").classList.remove("is-open");
  $("#detail-sheet").classList.remove("is-open");
  $("#detail-sheet").setAttribute("aria-hidden", "true");
  syncSheetHandle(false);
  if (state.flow.pinnedCode) {
    state.flow.pinnedCode = null;
    if (state.route.page === "flow") drawFlowSvgLines(null);
  }
}

/* ── T13 宣传海报 Canvas 高清渲染器 ── */
function wrapCanvasLines(ctx, text, maxWidth) {
  const chars = Array.from(String(text || ""));
  const lines = [];
  let cur = "";
  for (const ch of chars) {
    if (ch === "\n") {
      lines.push(cur);
      cur = "";
      continue;
    }
    const next = cur + ch;
    if (ctx.measureText(next).width > maxWidth && cur) {
      lines.push(cur);
      cur = ch;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function downloadPosterPng(fields) {
  const palettes = {
    teal: { c1: "#0B6863", c2: "#053B38", accent: "#085854" },
    cobalt: { c1: "#184D9E", c2: "#0C2B5C", accent: "#15438C" },
    indigo: { c1: "#3B3899", c2: "#1F1C59", accent: "#322F84" },
  };
  const pal = palettes[fields.tone] || palettes.teal;
  const W = 720;
  const H = 980;
  const canvas = document.createElement("canvas");
  canvas.width = W * 2;
  canvas.height = H * 2;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, pal.c1);
  grad.addColorStop(1, pal.c2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W - 70, 90, 150, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(60, H - 80, 120, 0, Math.PI * 2);
  ctx.stroke();

  const fontStack = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

  ctx.font = `700 22px ${fontStack}`;
  const badgeText = fields.badge || "内部竞聘热招";
  const badgeW = Math.min(W - 96, ctx.measureText(badgeText).width + 44);
  drawRoundedRect(ctx, 48, 52, badgeW, 46, 23);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.fillStyle = pal.accent;
  ctx.textBaseline = "middle";
  ctx.fillText(badgeText, 70, 75);

  ctx.fillStyle = "#FFFFFF";
  ctx.textBaseline = "top";
  ctx.font = `800 44px ${fontStack}`;
  const titleLines = wrapCanvasLines(ctx, fields.title || "热招岗位", W - 96).slice(0, 2);
  let y = 126;
  for (const ln of titleLines) {
    ctx.fillText(ln, 48, y);
    y += 58;
  }

  ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
  ctx.font = `500 24px ${fontStack}`;
  const deptLines = wrapCanvasLines(ctx, fields.dept || "", W - 96).slice(0, 2);
  for (const ln of deptLines) {
    ctx.fillText(ln, 48, y + 6);
    y += 36;
  }

  const cardY = Math.max(296, y + 28);
  const cardH = H - cardY - 130;
  drawRoundedRect(ctx, 48, cardY, W - 96, cardH, 24);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();

  let cy = cardY + 38;
  ctx.fillStyle = pal.accent;
  ctx.font = `700 24px ${fontStack}`;
  ctx.fillText("岗位亮点", 84, cy);
  cy += 40;

  ctx.fillStyle = "#102A29";
  ctx.font = `500 23px ${fontStack}`;
  const perkLines = wrapCanvasLines(ctx, fields.perks || "", W - 168).slice(0, 4);
  for (const ln of perkLines) {
    ctx.fillText(ln, 84, cy);
    cy += 36;
  }

  cy += 26;
  ctx.strokeStyle = "rgba(16, 42, 41, 0.1)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(84, cy);
  ctx.lineTo(W - 84, cy);
  ctx.stroke();

  cy += 28;
  ctx.fillStyle = pal.accent;
  ctx.font = `700 24px ${fontStack}`;
  ctx.fillText("报名条件与任职要求", 84, cy);
  cy += 40;

  ctx.fillStyle = "#102A29";
  ctx.font = `500 23px ${fontStack}`;
  const reqLines = wrapCanvasLines(ctx, fields.req || "", W - 168).slice(0, 5);
  for (const ln of reqLines) {
    ctx.fillText(ln, 84, cy);
    cy += 36;
  }

  const footY = H - 92;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(48, footY - 16);
  ctx.lineTo(W - 48, footY - 16);
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 23px ${fontStack}`;
  const applyLines = wrapCanvasLines(ctx, fields.apply || "", W - 96).slice(0, 2);
  let fy = footY;
  for (const ln of applyLines) {
    ctx.fillText(ln, 48, fy);
    fy += 32;
  }

  canvas.toBlob(blob => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeName = (fields.title || "招聘海报").replace(/[\\/:*?"<>|]/g, "_").slice(0, 30);
    a.href = url;
    a.download = `宣传海报_${safeName}.png`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("已生成并下载高清宣传海报 (.png)");
  }, "image/png");
}

function bindToolDrawerEvents(tool) {
  const outBox = $("#tool-runner-output");

  $("#btn-open-embedded-tool")?.addEventListener("click", e => {
    e.preventDefault();
    closeDrawer();
    const targetHash = `#/tool/${tool.id}`;
    if (location.hash === targetHash) {
      parseHash();
      renderCurrentRoute();
    } else {
      location.hash = targetHash;
    }
  });

  const runOnlineToolById = async toolId => {
    if (!outBox || !toolId) return;
    try {
      outBox.innerHTML = `<div style="font-size:12.5px;color:var(--fg-muted)">正在读取中央数据库并执行核算…</div>`;
      const r = await fetch("/api/platform/run-tool", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tool_id: toolId, masked: state.db.masked, period: getActivePeriod() }),
      });
      const res = await r.json();
      if (!r.ok || res.error) throw new Error(res.error || "执行失败");
      const cols = (res.columns || []).filter(c => c !== "_row_id" && c !== "_period_ym");
      const rows = res.rows || [];
      const hints = res.hint_codes || [];

      outBox.innerHTML = `
        <div style="margin-top:6px;padding:12px 14px;border-radius:var(--radius-sm);background:var(--surface);border:1px solid var(--border);display:flex;flex-direction:column;gap:10px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <strong style="font-size:13.5px;color:var(--teal-ink)">${esc(res.title || "核算结果")}</strong>
            ${res.total_rows ? `<span class="tag-soft">共 ${res.total_rows} 条</span>` : ""}
          </div>
          <div style="font-size:12.5px;color:var(--fg-secondary);line-height:1.55">${esc(res.summary || "")}</div>
          ${hints.length ? `
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
              ${hints.map(hc => `<a href="#/db?code=${esc(hc)}" class="btn" style="height:28px;padding:0 10px;font-size:12px" data-close-drawer="1">${icon("upload")}去导入 ${esc(hc)}</a>`).join("")}
              <button type="button" class="btn btn-primary" style="height:28px;padding:0 11px;font-size:12px" data-seed-and-rerun="${esc(toolId)}">${icon("plus")}载入示例数据并立即试跑</button>
            </div>
          ` : ""}
          ${res.copy_text ? `
            <div style="padding:10px 12px;border-radius:var(--radius-sm);background:var(--surface-subtle);border:1px solid var(--border)">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">
                <strong style="font-size:12px;color:var(--fg)">可直接复制的汇报摘要</strong>
                <button type="button" class="btn" style="height:26px;padding:0 9px;font-size:11.5px" data-copy-text="${esc(res.copy_text)}">${icon("copy")}复制全文</button>
              </div>
              <pre style="margin:0;white-space:pre-wrap;font-family:var(--font-sans);font-size:12px;color:var(--fg-secondary);line-height:1.55">${esc(res.copy_text)}</pre>
            </div>
          ` : ""}
          ${cols.length && rows.length ? `
            <div class="data-grid-wrap" style="max-height:280px;overflow:auto">
              <table class="data-grid-table">
                <thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead>
                <tbody>
                  ${rows.map(row => `<tr>${cols.map(c => `<td>${esc(row[c] ?? "")}</td>`).join("")}</tr>`).join("")}
                </tbody>
              </table>
            </div>
          ` : ""}
        </div>
      `;

      outBox.querySelector("[data-seed-and-rerun]")?.addEventListener("click", async e => {
        const tid = e.currentTarget.dataset.seedAndRerun;
        const sr = await fetch("/api/platform/seed-demo", { method: "POST" });
        const sdata = await sr.json();
        if (sr.ok && !sdata.error) {
          await loadBootstrap("");
          syncChrome();
          showToast("已载入示例体验数据，正在重新核算…");
          await runOnlineToolById(tid);
        }
      });
    } catch (err) {
      outBox.innerHTML = `<div style="font-size:12.5px;color:var(--amber)">${esc(err.message)}</div>`;
    }
  };

  $$("[data-run-online-tool]", $("#detail-sheet")).forEach(btn => {
    btn.addEventListener("click", () => runOnlineToolById(btn.dataset.runOnlineTool));
  });

  if (tool?.id === "T13") {
    const pBadge = $("#poster-badge");
    const pTheme = $("#poster-theme");
    const pTitle = $("#poster-title");
    const pDept = $("#poster-dept");
    const pPerks = $("#poster-perks");
    const pReq = $("#poster-req");
    const pApply = $("#poster-apply");
    const cardEl = $("#poster-live-preview");
    let userTouchedPoster = false;

    const getPosterFields = () => ({
      badge: pBadge?.value || "内部竞聘热招",
      tone: pTheme?.value || "teal",
      title: pTitle?.value || "",
      dept: pDept?.value || "",
      perks: pPerks?.value || "",
      req: pReq?.value || "",
      apply: pApply?.value || "",
    });

    const syncPosterPreview = () => {
      const f = getPosterFields();
      if (cardEl) cardEl.setAttribute("data-poster-tone", f.tone);
      const setTxt = (id, v) => { const el = $(id); if (el) el.textContent = v; };
      setTxt("#prev-p-badge", f.badge);
      setTxt("#prev-p-title", f.title);
      setTxt("#prev-p-dept", f.dept);
      setTxt("#prev-p-perks", f.perks);
      setTxt("#prev-p-req", f.req);
      setTxt("#prev-p-apply", f.apply);
    };

    [pBadge, pTheme, pTitle, pDept, pPerks, pReq, pApply].forEach(inp => {
      inp?.addEventListener("input", () => { userTouchedPoster = true; syncPosterPreview(); });
      inp?.addEventListener("change", () => { userTouchedPoster = true; syncPosterPreview(); });
    });

    const s54Node = state.boot?.nodes?.find(n => n.code === "S54");
    const s51Node = state.boot?.nodes?.find(n => n.code === "S51");
    const preloadCode = s54Node?.has_data ? "S54" : (s51Node?.has_data ? "S51" : "");
    if (preloadCode) {
      fetchNodeDetail(preloadCode, "", 1, false).then(det => {
        if (userTouchedPoster || !det?.rows?.length) return;
        const r = det.rows[0];
        if (preloadCode === "S54") {
          if (pBadge) pBadge.value = "内部竞聘热招";
          if (pTitle && r["竞聘岗位名称"]) pTitle.value = `${r["竞聘岗位名称"]}${r["开放HC数"] ? `（${r["开放HC数"]}名）` : ""}`;
          if (pDept) pDept.value = [r["招募部门"], r["目标队列"]].filter(Boolean).join(" · ") || pDept.value;
          if (pReq && r["报名职级与司龄要求"]) pReq.value = String(r["报名职级与司龄要求"]);
          if (pApply) pApply.value = `飞书联系招聘 HR ${r["负责HR"] || "谢维"}报名${r["报名截止日期"] ? ` · 截止 ${r["报名截止日期"]}` : ""}`;
        } else {
          if (pBadge) pBadge.value = "外部社招急聘";
          if (pTitle && r["招聘岗位"]) pTitle.value = `${r["招聘岗位"]}${r["需求HC人数"] ? `（${r["需求HC人数"]}名）` : ""}`;
          if (pDept) pDept.value = [r["需求部门"], r["业务队列"], r["排班职场"]].filter(Boolean).join(" · ") || pDept.value;
          if (pApply) pApply.value = `联系招聘 HR ${r["负责招聘HR"] || "谢维"}投递简历${r["期望到岗日期"] ? ` · 期望到岗 ${r["期望到岗日期"]}` : ""}`;
        }
        syncPosterPreview();
      }).catch(() => {});
    }

    $("#btn-download-poster")?.addEventListener("click", () => {
      downloadPosterPng(getPosterFields());
    });
  }

  // T04 在线扫描敏感列
  $("#btn-run-des-scan")?.addEventListener("click", async () => {
    const f = $("#tool-des-file")?.files?.[0];
    if (!f) { showToast("请先选择待扫描的 Excel 文件"); return; }
    try {
      outBox.innerHTML = `<div style="font-size:12.5px;color:var(--fg-muted)">正在扫描敏感字段…</div>`;
      const buf = await f.arrayBuffer();
      const r = await fetch("/api/platform/desensitize", {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-Filename": encodeURIComponent(f.name),
          "X-Money-Mode": $("#tool-des-money")?.value || "keep",
          "X-Scan-Only": "1",
        },
        body: buf,
      });
      const res = await r.json();
      if (!r.ok || res.error) throw new Error(res.error || "扫描失败");
      const items = res.columns || [];
      outBox.innerHTML = items.length ? `
        <div class="data-grid-wrap" style="margin-top:6px">
          <table class="data-grid-table">
            <thead><tr><th>工作表</th><th>识别列名</th><th>脱敏策略</th><th>非空行数</th></tr></thead>
            <tbody>${items.map(x => `<tr><td>${esc(x.sheet)}</td><td><strong>${esc(x.column)}</strong></td><td>${esc(x.strategy)}</td><td>${x.non_empty}</td></tr>`).join("")}</tbody>
          </table>
        </div>
      ` : `<div style="font-size:12.5px;color:var(--fg-secondary)">未检测到需脱敏的姓名/工号/手机/薪资敏感列。</div>`;
    } catch (err) {
      outBox.innerHTML = `<div style="color:#A6281B;font-size:12.5px">${esc(err.message)}</div>`;
    }
  });

  // T04 一键脱敏并下载
  $("#btn-run-des-download")?.addEventListener("click", async () => {
    const f = $("#tool-des-file")?.files?.[0];
    if (!f) { showToast("请先选择待脱敏的 Excel 文件"); return; }
    try {
      showToast("正在生成一致性脱敏工作簿…");
      const buf = await f.arrayBuffer();
      const r = await fetch("/api/platform/desensitize", {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-Filename": encodeURIComponent(f.name),
          "X-Money-Mode": $("#tool-des-money")?.value || "keep",
          "X-Scan-Only": "0",
        },
        body: buf,
      });
      if (!r.ok) {
        const err = await r.json();
        throw new Error(err.error || "脱敏失败");
      }
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = f.name.replace(/(\.xlsx|\.xlsm)$/i, "_已脱敏$1");
      a.click();
      URL.revokeObjectURL(url);
      showToast("已生成并下载脱敏文件");
    } catch (err) {
      showToast(err.message);
    }
  });

  // T05 在线运行花名册 vs 人员明细架构主管比对
  const runOrgCompare = async () => {
    try {
      outBox.innerHTML = `<div style="font-size:12.5px;color:var(--fg-muted)">正在比对中央数据库 S03 与 S02…</div>`;
      const r = await fetch("/api/platform/compare-nodes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code_a: "S03", code_b: "S02", period: getActivePeriod() }),
      });
      const res = await r.json();
      if (!r.ok || res.error) {
        outBox.innerHTML = `
          <div style="margin-top:6px;padding:12px 14px;border-radius:var(--radius-sm);background:var(--surface);border:1px solid var(--border);display:flex;flex-direction:column;gap:8px">
            <div style="font-size:12.5px;color:var(--fg-secondary)">${esc(res.error || "比对前需先导入 S03 与 S02")}</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <a href="#/db?code=S03" class="btn" style="height:28px;padding:0 10px;font-size:12px" data-close-drawer="1">${icon("upload")}去导入 S03 花名册</a>
              <a href="#/db?code=S02" class="btn" style="height:28px;padding:0 10px;font-size:12px" data-close-drawer="1">${icon("upload")}去导入 S02 人员明细</a>
              <button type="button" class="btn btn-primary" style="height:28px;padding:0 11px;font-size:12px" id="btn-seed-org-compare">${icon("plus")}载入示例数据并立即比对</button>
            </div>
          </div>
        `;
        $("#btn-seed-org-compare", outBox)?.addEventListener("click", async () => {
          const sr = await fetch("/api/platform/seed-demo", { method: "POST" });
          const sdata = await sr.json();
          if (sr.ok && !sdata.error) {
            await loadBootstrap("");
            syncChrome();
            showToast("已载入示例体验数据，正在执行比对…");
            await runOrgCompare();
          }
        });
        return;
      }
      outBox.innerHTML = `
        <div style="font-size:12.5px;font-weight:650;color:var(--teal-ink);margin:6px 0">
          账期 ${esc(res.period)} 比对完成：公共工号 ${res.common_count} 人 · 仅花名册有 ${res.only_a_count} 人 · 仅明细有 ${res.only_b_count} 人 · 差异 ${res.diff_count} 处
        </div>
        ${res.diffs.length ? `
          <div class="data-grid-wrap">
            <table class="data-grid-table">
              <thead><tr><th>工号</th><th>姓名</th><th>比对维度</th><th>花名册(S03)</th><th>人员明细(S02)</th></tr></thead>
              <tbody>${res.diffs.slice(0, 20).map(d => `<tr><td>${esc(d["工号"])}</td><td>${esc(d["姓名"])}</td><td>${esc(d["比对维度"])}</td><td>${esc(d["S03值"])}</td><td>${esc(d["S02值"])}</td></tr>`).join("")}</tbody>
            </table>
          </div>
        ` : `<div style="font-size:12px;color:var(--fg-secondary)">两表公共人员的部门、队列与主管完全一致！</div>`}
      `;
    } catch (err) {
      outBox.innerHTML = `<div style="font-size:12.5px;color:var(--amber)">${esc(err.message)}</div>`;
    }
  };
  $("#btn-run-org-compare")?.addEventListener("click", runOrgCompare);

  // 通用在线 A/B 逐人逐列自动对数器
  $("#btn-run-ab-reconcile")?.addEventListener("click", async () => {
    const code = $("#tool-rec-code")?.value;
    const f = $("#tool-rec-file")?.files?.[0];
    if (!code || !f) { showToast("请选择目标表并上传待核对的手工 Excel"); return; }
    try {
      outBox.innerHTML = `<div style="font-size:12.5px;color:var(--fg-muted)">正在执行逐人逐列对数…</div>`;
      const buf = await f.arrayBuffer();
      const r = await fetch("/api/platform/reconcile", {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-Node-Code": code,
          "X-Period-Ym": getActivePeriod(),
        },
        body: buf,
      });
      const res = await r.json();
      if (!r.ok || res.error) throw new Error(res.error || "对数失败");
      outBox.innerHTML = `
        <div style="font-size:12.5px;font-weight:650;color:var(--teal-ink);margin:6px 0">
          对数一致率：<strong>${res.pass_rate}%</strong>（共匹配主键 ${res.common_count} 条，差异 ${res.diff_count} 处，仅库内有 ${res.only_in_sys_count} 条，仅手工表有 ${res.only_in_man_count} 条）
        </div>
        ${res.diffs.length ? `
          <div class="data-grid-wrap">
            <table class="data-grid-table">
              <thead><tr><th>主键</th><th>姓名</th><th>字段</th><th>中央数据库值</th><th>上传手工表值</th></tr></thead>
              <tbody>${res.diffs.slice(0, 20).map(d => `<tr><td>${esc(d["主键"])}</td><td>${esc(d["姓名"])}</td><td>${esc(d["对比字段"])}</td><td>${esc(d["数据仓结果"])}</td><td>${esc(d["手工表结果"])}</td></tr>`).join("")}</tbody>
            </table>
          </div>
        ` : ""}
      `;
    } catch (err) {
      outBox.innerHTML = `<div style="font-size:12.5px;color:var(--amber)">${esc(err.message)}</div>`;
    }
  });
}

function openToolDrawer(toolId) {
  if (!state.boot) return;
  const tool = state.boot.tools.find(t => t.id === toolId);
  if (!tool) return;
  if (tool.internal_route === "talent" || tool.internal_route === "talent_nantong") {
    location.hash = "#/module/talent?tab=structure";
    return;
  }
  const nodeMap = Object.fromEntries(state.boot.nodes.map(n => [n.code, n]));
  const { head, body } = renderToolDetailDrawer(tool, nodeMap);
  openDrawerContent(head, body, { wide: tool.id === "T13" });
  bindToolDrawerEvents(tool);
}

function openNodeDrawer(code) {
  if (!state.boot) return;
  const nodeMap = Object.fromEntries(state.boot.nodes.map(n => [n.code, n]));
  const node = nodeMap[code];
  if (!node) return;
  if (state.route.page === "flow") {
    state.flow.pinnedCode = code;
    drawFlowSvgLines(code);
  }
  const { head, body } = renderNodeDetailDrawer(node, nodeMap, state.boot.tools, state.boot, state.db.masked);
  openDrawerContent(head, body);
}

/* ── 首页：人力看板总览（大人力看板）与独立模块：人才档案看板 ── */
let execLoadSeq = 0;

async function ensureExecutiveOverviewLoaded(renderSeq, bootSnap, vp) {
  const period = getActivePeriod();
  const city = state.boot?.access?.city || "local";
  const scopeMode = state.exec.scopeMode || "all";
  const cacheKey = `${city}|${period}|${scopeMode}`;

  if (state.exec.loadedKey !== cacheKey || !state.exec.data) {
    const req = ++execLoadSeq;
    state.exec.loading = true;
    vp.innerHTML = renderExecutiveOverviewView(state.boot, state.exec);
    try {
      const qs = new URLSearchParams({ period, scope: scopeMode });
      const r = await fetch(`/api/platform/executive-overview?${qs.toString()}`);
      const res = await r.json();
      if (req !== execLoadSeq || renderSeq !== routeRender || bootSnap !== state.boot) return;
      if (!r.ok || res.error) throw new Error(res.error || "加载大人力看板失败");
      state.exec.data = res;
      state.exec.loadedKey = cacheKey;
      state.exec.loading = false;
    } catch (err) {
      if (req !== execLoadSeq || renderSeq !== routeRender || bootSnap !== state.boot) return;
      state.exec.loading = false;
      vp.innerHTML = `<div class="precheck-panel" role="alert"><p>${esc(err.message)}</p><button type="button" class="btn" id="btn-retry-exec">重试</button></div>`;
      $("#btn-retry-exec")?.addEventListener("click", () => {
        state.exec.loadedKey = "";
        renderCurrentRoute();
      });
      return;
    }
  }

  vp.innerHTML = renderExecutiveOverviewView(state.boot, state.exec);
  syncWorkspaceContext(vp);
  bindPeriodControls();
  bindEditorialBarEvents();
  bindExecutiveOverviewEvents(vp);
}

function bindExecutiveOverviewEvents(vp) {
  $$("[data-exec-scope]", vp).forEach(btn => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.execScope || "all";
      if (next === state.exec.scopeMode) return;
      state.exec.scopeMode = next;
      state.exec.dimTab = next === "city" ? "bu" : "city";
      state.exec.loadedKey = "";
      renderCurrentRoute();
    });
  });

  $$("[data-exec-dim]", vp).forEach(btn => {
    btn.addEventListener("click", () => {
      state.exec.dimTab = btn.dataset.execDim || "city";
      renderCurrentRoute();
    });
  });

  $$("[data-exec-switch-city]", vp).forEach(btn => {
    btn.addEventListener("click", () => {
      const targetCity = btn.dataset.execSwitchCity;
      if (!targetCity) return;
      const url = new URL(location.href);
      url.searchParams.set("city", targetCity);
      url.hash = "#/module/talent";
      location.assign(url);
    });
  });
}

let talentLoadSeq = 0;

async function ensureTalentArchiveLoaded(renderSeq, bootSnap, vp) {
  const period = getActivePeriod();
  const city = state.boot?.access?.city || "local";
  const cacheKey = `${city}|${period}|${state.talent.masked ? 1 : 0}|${state.talent.demoPreview ? 1 : 0}`;

  if (state.talent.loadedKey !== cacheKey || !state.talent.data) {
    const req = ++talentLoadSeq;
    state.talent.loading = true;
    vp.innerHTML = renderTalentArchiveModuleView(state.boot, state.talent);
    try {
      const qs = new URLSearchParams({ period });
      if (state.talent.masked) qs.set("masked", "1");
      if (state.talent.demoPreview) qs.set("demo", "1");
      const r = await fetch(`/api/platform/talent-archive?${qs.toString()}`);
      const res = await r.json();
      if (req !== talentLoadSeq || renderSeq !== routeRender || bootSnap !== state.boot) return;
      if (!r.ok || res.error) throw new Error(res.error || "加载人才档案看板失败");
      state.talent.data = res;
      state.talent.loadedKey = cacheKey;
      state.talent.loading = false;
    } catch (err) {
      if (req !== talentLoadSeq || renderSeq !== routeRender || bootSnap !== state.boot) return;
      state.talent.loading = false;
      vp.innerHTML = `<div class="precheck-panel" role="alert"><p>${esc(err.message)}</p><button type="button" class="btn" id="btn-retry-talent">重试</button></div>`;
      $("#btn-retry-talent")?.addEventListener("click", () => {
        state.talent.loadedKey = "";
        renderCurrentRoute();
      });
      return;
    }
  }

  vp.innerHTML = renderTalentArchiveModuleView(state.boot, state.talent);
  syncWorkspaceContext(vp);
  bindPeriodControls();
  bindTalentModuleEvents();

  if (state.talent.pendingEmpId) {
    const targetId = state.talent.pendingEmpId;
    state.talent.pendingEmpId = "";
    openTalentEmployeeDrawer(targetId, false);
  }
}

function openTalentPeopleListDrawer(title, subtitle, people, metaNode = null) {
  state.talent.lastDrawerList = { title, subtitle, people, metaNode };
  const { head, body } = renderTalentPeopleDrawer(title, subtitle, people, metaNode);
  openDrawerContent(head, body, { wide: true });

  const bodyEl = $("#detail-sheet-body");
  $("#inp-talent-drawer-q", bodyEl)?.addEventListener("input", e => {
    const kw = (e.target.value || "").trim().toLowerCase();
    $$("#tbl-talent-drawer-list tbody tr", bodyEl).forEach(tr => {
      tr.hidden = Boolean(kw && !(tr.dataset.drawerSearch || "").includes(kw));
    });
  });

  $$("[data-drawer-open-emp]", bodyEl).forEach(btn => {
    btn.addEventListener("click", () => openTalentEmployeeDrawer(btn.dataset.drawerOpenEmp, true));
  });
}

function openTalentEmployeeDrawer(empId, hasBackList = false) {
  const all = state.talent.data?.employees || [];
  const person = all.find(p => p.empId === empId);
  if (!person) return;
  const { head, body } = renderEmployeeDossierDrawer(person, hasBackList && Boolean(state.talent.lastDrawerList));
  openDrawerContent(head, body, { wide: true });

  $("#btn-talent-back-list")?.addEventListener("click", () => {
    const prev = state.talent.lastDrawerList;
    if (prev) openTalentPeopleListDrawer(prev.title, prev.subtitle, prev.people, prev.metaNode);
  });
}

function bindTalentModuleEvents() {
  const vp = $("#viewport");
  const allEmployees = state.talent.data?.employees || [];
  const orgNodes = state.talent.data?.org_nodes || [];
  const filteredEmployees = allEmployees.filter(e => {
    if (state.talent.bu && e.businessUnit !== state.talent.bu) return false;
    if (state.talent.level && normalizeManageLevel(e.level) !== state.talent.level) return false;
    return true;
  });
  const refDate = state.boot?.calendar?.today || "";
  const stats = computeTalentStats(filteredEmployees, refDate, state.talent.data?.period_cost_history || []);
  const grid9Filtered = filteredEmployees.filter(e => {
    if (state.talent.grid9Bu && e.businessUnit !== state.talent.grid9Bu) return false;
    if (state.talent.grid9Level && normalizeManageLevel(e.level) !== state.talent.grid9Level) return false;
    return true;
  });
  const grid9Stats = (state.talent.grid9Bu || state.talent.grid9Level)
    ? computeTalentStats(grid9Filtered, refDate)
    : stats;

  // 演示预览开关
  $("#btn-preview-talent-demo", vp)?.addEventListener("click", () => {
    state.talent.demoPreview = true;
    state.talent.loadedKey = "";
    renderCurrentRoute();
  });
  $("#btn-exit-talent-demo", vp)?.addEventListener("click", () => {
    state.talent.demoPreview = false;
    state.talent.loadedKey = "";
    renderCurrentRoute();
  });

  // 脱敏开关
  $("#btn-talent-mask", vp)?.addEventListener("click", () => {
    state.talent.masked = !state.talent.masked;
    state.talent.loadedKey = "";
    closeDrawer();
    renderCurrentRoute();
  });

  // 顶部页签切换
  $$("[data-talent-tab]", vp).forEach(btn => {
    btn.addEventListener("click", () => {
      const nextTab = btn.dataset.talentTab;
      location.hash = nextTab === "overview" ? "#/module/talent" : `#/module/talent?tab=${nextTab}`;
    });
  });

  // 全局筛选
  $("#sel-talent-bu", vp)?.addEventListener("change", e => {
    state.talent.bu = e.target.value;
    renderCurrentRoute();
  });
  $("#sel-talent-level", vp)?.addEventListener("change", e => {
    state.talent.level = e.target.value;
    renderCurrentRoute();
  });
  $("#btn-reset-talent-filter", vp)?.addEventListener("click", () => {
    state.talent.bu = "";
    state.talent.level = "";
    renderCurrentRoute();
  });

  // 九宫格独立筛选
  $("#sel-grid9-bu", vp)?.addEventListener("change", e => {
    state.talent.grid9Bu = e.target.value;
    renderCurrentRoute();
  });
  $("#sel-grid9-level", vp)?.addEventListener("change", e => {
    state.talent.grid9Level = e.target.value;
    renderCurrentRoute();
  });

  // 管理配比口径切换
  $$("[data-span-mode]", vp).forEach(btn => {
    btn.addEventListener("click", () => {
      state.talent.spanMode = btn.dataset.spanMode || "group";
      renderCurrentRoute();
    });
  });

  // 组织架构展开与导出 PNG
  $("#btn-toggle-org-tree", vp)?.addEventListener("click", () => {
    state.talent.orgExpanded = !state.talent.orgExpanded;
    renderCurrentRoute();
  });
  $("#btn-export-org-png", vp)?.addEventListener("click", () => {
    const cityLbl = state.boot?.access?.city_label || "本城";
    if (exportOrgTreePng(orgNodes, cityLbl, state.talent.data?.period || "")) {
      showToast("正在生成高清组织架构图 PNG…");
    }
  });

  // 点击组织架构节点下钻
  $$("[data-org-node]", vp).forEach(el => {
    el.addEventListener("click", () => {
      const nodeId = el.dataset.orgNode;
      const node = orgNodes.find(n => n.id === nodeId);
      if (!node) return;
      const memSet = new Set(node.members || []);
      let people = allEmployees.filter(p => memSet.has(p.name));
      if (!people.length) {
        const cleanName = node.name.replace(/板块$/, "");
        people = allEmployees.filter(p => p.deptL5 === cleanName || p.deptL4 === cleanName || p.businessUnit === cleanName);
      }
      openTalentPeopleListDrawer(node.name, "组织架构节点关联人员（点击姓名查看 93 列完整人才档案）", people, node);
    });
  });

  // 各类统计与图表下钻
  $$("[data-talent-drill]", vp).forEach(el => {
    el.addEventListener("click", () => {
      const spec = el.dataset.talentDrill || "";
      const parts = spec.split(":");
      const kind = parts[0];
      if (kind === "kpi") {
        if (parts[1] === "backbone") openTalentPeopleListDrawer("核心骨干名单", "关键岗位 + S/A 绩效人员", stats.coreBackbone);
        else if (parts[1] === "highpot") openTalentPeopleListDrawer("高潜人才名单", "S/A 绩效 + 高潜力人员", stats.highPotential);
        else if (parts[1] === "highrisk") openTalentPeopleListDrawer("高风险关注名单", "C/D 绩效或高离职风险关注人员", stats.highRisk);
      } else if (kind === "edu") {
        const hit = stats.educationDist.find(d => d.name === parts[1]);
        if (hit) openTalentPeopleListDrawer(`学历分布 · ${hit.name}`, "点击姓名打开个人档案", hit.people);
      } else if (kind === "tenure") {
        const hit = stats.tenureDist.find(d => d.name === parts[1]);
        if (hit) openTalentPeopleListDrawer(`司龄阶梯 · ${hit.name}`, "点击姓名打开个人档案", hit.people);
      } else if (kind === "gender") {
        const hit = stats.genderDist.find(d => d.name === parts[1]);
        if (hit) openTalentPeopleListDrawer(`性别分布 · ${hit.name}`, "点击姓名打开个人档案", hit.people);
      } else if (kind === "age") {
        const hit = stats.ageDist.find(d => d.name === parts[1]);
        if (hit) openTalentPeopleListDrawer(`年龄梯队 · ${hit.name}`, "点击姓名打开个人档案", hit.people);
      } else if (kind === "l3") {
        const hit = (stats.deptL3Ratio || []).find(d => d.name === parts[1]);
        if (hit) openTalentPeopleListDrawer(`${hit.name} · 在册人员名单`, "点击姓名打开个人档案", hit.people);
      } else if (kind === "city") {
        const hit = (stats.cityRatio || []).find(d => d.name === parts[1]);
        if (hit) openTalentPeopleListDrawer(`${hit.name} · 在册人员名单`, "点击姓名打开个人档案", hit.people);
      } else if (kind === "bu") {
        const hit = stats.deptRatio.find(d => d.name === parts[1]);
        if (hit) openTalentPeopleListDrawer(`${hit.name} · 在册人员名单`, "点击姓名打开个人档案", hit.people);
      } else if (kind === "grid9") {
        const r = Number(parts[1]);
        const c = Number(parts[2]);
        const cell = grid9Stats.grid9?.[r]?.[c];
        const name = grid9Stats.grid9Names?.[r]?.[c] || "九宫格落位";
        if (cell) openTalentPeopleListDrawer(`九宫格落位 · ${name}`, "点击姓名打开个人全息档案", cell.people);
      } else if (kind === "span") {
        const [, , bu, group, lvLabel] = parts;
        let list = filteredEmployees.filter(e => (e.businessUnit || "支撑运营") === bu);
        if (group) list = list.filter(e => getManageGroup(e) === group);
        if (lvLabel === "管理者") {
          list = list.filter(e => ["经理", "大主管", "主管"].includes(normalizeManageLevel(e.level)));
        } else {
          list = list.filter(e => normalizeManageLevel(e.level) === lvLabel);
        }
        openTalentPeopleListDrawer(`${group ? `${bu} · ${group}` : bu} · ${lvLabel}`, "管理配比单元人员明细", list);
      }
    });
  });

  // 名册筛选、搜索、排序与分页
  const qInp = $("#inp-talent-q", vp);
  if (qInp) {
    qInp.addEventListener("input", () => {
      state.talent.q = qInp.value;
      state.talent.page = 1;
      renderCurrentRoute().then(() => {
        const nextInp = $("#inp-talent-q");
        if (nextInp) {
          nextInp.focus();
          nextInp.setSelectionRange(nextInp.value.length, nextInp.value.length);
        }
      });
    });
  }
  $("#sel-roster-bu", vp)?.addEventListener("change", e => { state.talent.rosterBu = e.target.value; state.talent.page = 1; renderCurrentRoute(); });
  $("#sel-roster-lv", vp)?.addEventListener("change", e => { state.talent.rosterLevel = e.target.value; state.talent.page = 1; renderCurrentRoute(); });
  $("#sel-roster-perf", vp)?.addEventListener("change", e => { state.talent.rosterPerf = e.target.value; state.talent.page = 1; renderCurrentRoute(); });
  $("#sel-roster-pot", vp)?.addEventListener("change", e => { state.talent.rosterPot = e.target.value; state.talent.page = 1; renderCurrentRoute(); });
  $("#sel-talent-pagesize", vp)?.addEventListener("change", e => { state.talent.pageSize = Number(e.target.value) || 20; state.talent.page = 1; renderCurrentRoute(); });

  $$("[data-talent-sort]", vp).forEach(th => {
    th.addEventListener("click", () => {
      const k = th.dataset.talentSort;
      if (state.talent.sortKey === k) {
        state.talent.sortDir = state.talent.sortDir === "asc" ? "desc" : "asc";
      } else {
        state.talent.sortKey = k;
        state.talent.sortDir = "asc";
      }
      renderCurrentRoute();
    });
  });

  $$("[data-talent-page]", vp).forEach(btn => {
    btn.addEventListener("click", () => {
      state.talent.page = Number(btn.dataset.talentPage) || 1;
      renderCurrentRoute();
    });
  });

  $$("[data-open-talent-emp]", vp).forEach(btn => {
    btn.addEventListener("click", () => openTalentEmployeeDrawer(btn.dataset.openTalentEmp, false));
  });

  // 宽表导入面板与中央库同步
  const openImp = () => {
    state.talent.showImportPanel = true;
    state.talent.importError = "";
    renderCurrentRoute();
  };
  $("#btn-open-talent-import", vp)?.addEventListener("click", openImp);
  $("#btn-empty-open-import", vp)?.addEventListener("click", openImp);
  $("#btn-close-talent-import", vp)?.addEventListener("click", () => {
    state.talent.showImportPanel = false;
    state.talent.precheck = null;
    state.talent.pendingFile = null;
    state.talent.importError = "";
    renderCurrentRoute();
  });

  const dz = $("#talent-upload-dropzone", vp);
  const fInp = $("#inp-talent-file", vp);
  const runPrecheck = async file => {
    if (!file) return;
    state.talent.checking = true;
    state.talent.importError = "";
    state.talent.precheck = null;
    renderCurrentRoute();
    try {
      const buf = await file.arrayBuffer();
      const r = await fetch("/api/platform/precheck-talent-archive", {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-Filename": encodeURIComponent(file.name),
        },
        body: buf,
      });
      const res = await r.json();
      if (!r.ok || res.error) throw new Error(res.error || "解析宽表失败");
      state.talent.pendingFile = file;
      state.talent.precheck = res;
    } catch (err) {
      state.talent.importError = err.message;
      state.talent.pendingFile = null;
      state.talent.precheck = null;
    } finally {
      state.talent.checking = false;
      renderCurrentRoute();
    }
  };

  if (dz && fInp) {
    dz.addEventListener("click", () => fInp.click());
    dz.addEventListener("dragover", e => { e.preventDefault(); dz.classList.add("is-dragover"); });
    dz.addEventListener("dragleave", () => dz.classList.remove("is-dragover"));
    dz.addEventListener("drop", e => {
      e.preventDefault();
      dz.classList.remove("is-dragover");
      if (e.dataTransfer?.files?.length) runPrecheck(e.dataTransfer.files[0]);
    });
    fInp.addEventListener("change", e => {
      if (e.target.files?.length) runPrecheck(e.target.files[0]);
    });
  }

  $("#btn-confirm-talent-upload", vp)?.addEventListener("click", async () => {
    const file = state.talent.pendingFile;
    const writeYm = getWritePeriod();
    if (!file || !writeYm) return;
    try {
      showToast(`正在导入《${file.name}》至 ${writeYm}…`);
      const buf = await file.arrayBuffer();
      const r = await fetch("/api/platform/upload-talent-archive", {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-Filename": encodeURIComponent(file.name),
          "X-Period-Ym": writeYm,
        },
        body: buf,
      });
      const res = await r.json();
      if (!r.ok || res.error) throw new Error(res.error || "导入失败");
      state.talent.showImportPanel = false;
      state.talent.precheck = null;
      state.talent.pendingFile = null;
      state.talent.demoPreview = false;
      state.talent.loadedKey = "";
      await loadBootstrap(writeYm);
      await renderCurrentRoute();
      showToast(`已成功导入 ${res.imported_count} 人档案及 ${res.org_node_count} 个架构节点`);
    } catch (err) {
      showToast(`导入失败：${err.message}`);
    }
  });

  const runSyncCentral = async () => {
    const writeYm = getWritePeriod();
    if (!writeYm) return;
    try {
      showToast(`正在从 ${writeYm} 中央数据库同步生成人才档案…`);
      const r = await fetch("/api/platform/sync-talent-archive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ period: writeYm }),
      });
      const res = await r.json();
      if (!r.ok || res.error) throw new Error(res.error || "同步失败");
      state.talent.showImportPanel = false;
      state.talent.demoPreview = false;
      state.talent.loadedKey = "";
      await loadBootstrap(writeYm);
      await renderCurrentRoute();
      showToast(`已从中央库同步 ${res.imported_count} 人至人才档案看板`);
    } catch (err) {
      showToast(`同步失败：${err.message}`);
    }
  };
  $("#btn-sync-talent-central", vp)?.addEventListener("click", runSyncCentral);
  $("#btn-empty-sync-central", vp)?.addEventListener("click", runSyncCentral);
  $("#btn-panel-sync-central", vp)?.addEventListener("click", runSyncCentral);

  $("#btn-clear-talent-period", vp)?.addEventListener("click", async () => {
    const ym = state.talent.data?.period || getActivePeriod();
    if (!confirm(`确认清空当前账期（${ym}）已导入的人才档案看板数据吗？（不会影响中央数据库 114 张标准表）`)) return;
    try {
      const r = await fetch("/api/platform/clear-talent-archive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ period: ym }),
      });
      const res = await r.json();
      if (!r.ok || res.error) throw new Error(res.error || "清空失败");
      closeDrawer();
      state.talent.loadedKey = "";
      await loadBootstrap(ym);
      await renderCurrentRoute();
      showToast(`已清空 ${ym} 账期人才档案看板数据`);
    } catch (err) {
      showToast(`清空失败：${err.message}`);
    }
  });
}

/* ── ⌘K 命令检索 ── */
function openCmdPalette() {
  const bd = $("#cmd-backdrop");
  bd.classList.add("is-open");
  bd.setAttribute("aria-hidden", "false");
  const inp = $("#cmd-input");
  inp.value = "";
  renderCmdResults("");
  setTimeout(() => inp.focus(), 40);
}

function closeCmdPalette() {
  const bd = $("#cmd-backdrop");
  bd.classList.remove("is-open");
  bd.setAttribute("aria-hidden", "true");
}

function renderCmdResults(q) {
  if (!state.boot) return;
  const kw = (q || "").trim().toLowerCase();
  const items = [];

  if ((!state.boot.access || state.boot.access.role === "hrbp") && (!kw || "人力看板总览 老板 大人力看板 首页 总览".includes(kw))) {
    items.push({ title: "人力看板总览（四地全盘规模 · 成本 · 招聘 · 九宫格 · 风控）", kind: "首页", act: () => { location.hash = "#/"; } });
  }

  if (state.boot.access?.demo && (!kw || "演示导览 角色 切换 权限 重置 样例".includes(kw))) {
    items.push({ title: "演示导览（切换四地与角色权限 · 重置待处理/已确认样例）", kind: "演示控制台", act: () => { location.hash = "#/walkthrough"; } });
  }

  if (!kw || "中央数据库 首页 模板 导入 查询 备份 新手演示教程 教程 怎么用".includes(kw)) {
    items.push({ title: "中央数据库首页（114 张表就绪度与三层流转主干）", kind: "中央数据库", act: () => { location.hash = "#/db-home"; } });
    items.push({ title: "中央数据库 · 按表导入与查询", kind: "中央数据库", act: () => { location.hash = "#/db?mode=table&layer=all&mod=all"; } });
    items.push({
      title: "中央数据库 · 新手演示教程（4 步快速上手辅助工具）",
      kind: "中央数据库 · 辅助功能",
      act: () => {
        state.db.showGuidePanel = true;
        if (state.route.page === "db-home" || state.route.page === "db") renderCurrentRoute();
        else location.hash = "#/db-home";
      },
    });
    items.push({ title: "中央数据库 · 跨表搜索", kind: "中央数据库", act: () => { location.hash = "#/db?mode=global"; } });
    items.push({ title: "中央数据库 · 数据流向图", kind: "中央数据库", act: () => { location.hash = "#/flow"; } });
  }

  [
    ["rec", "招聘模块"],
    ["er", "员工关系模块"],
    ["pay", "薪酬模块"],
    ["talent", "组织与人才发展（人才盘点 / 窗口期 / 架构树 / 详细人才档案）"],
    ["tools", "小工具汇总中心"],
  ].forEach(([id, name]) => {
    if (routeAllowed(`#/module/${id}`) && (!kw || name.toLowerCase().includes(kw))) {
      items.push({ title: name, kind: "模块", act: () => { location.hash = `#/module/${id}`; } });
    }
  });

  if (kw && routeAllowed("#/module/talent") && state.talent.data?.employees?.length) {
    state.talent.data.employees
      .filter(p => (p.name || "").toLowerCase().includes(kw) || (p.empId || "").toLowerCase().includes(kw))
      .slice(0, 6)
      .forEach(p => {
        items.push({
          title: `${p.name}（${p.empId} · ${p.businessUnit} · ${p.level}）`,
          kind: "人才档案",
          act: () => {
            state.talent.pendingEmpId = p.empId;
            if (state.route.page === "module" && state.route.param === "talent") {
              openTalentEmployeeDrawer(p.empId, false);
            } else {
              location.hash = "#/module/talent?tab=roster";
            }
          },
        });
      });
  }

  Object.entries(MODULE_BOARDS).forEach(([mid, list]) => {
    const mLabel = { rec: "招聘看板", er: "员工关系看板", pay: "薪酬看板" }[mid];
    list.forEach(b => {
      if (routeAllowed(`#/board/${b.id}`) && (!kw || b.name.toLowerCase().includes(kw) || b.desc.toLowerCase().includes(kw))) {
        items.push({ title: b.name, kind: mLabel, act: () => { location.hash = `#/board/${b.id}`; } });
      }
    });
  });

  state.boot.tools.forEach(t => {
    const tm = TOOL_META[t.id] || {};
    if (!kw || t.name.toLowerCase().includes(kw) || (tm.oneLiner || "").toLowerCase().includes(kw)) {
      items.push({ title: t.name, kind: `小工具 · ${tm.modTag || t.func_label}`, act: () => openToolDrawer(t.id) });
    }
  });

  state.boot.nodes.forEach(n => {
    if (!kw || n.name.toLowerCase().includes(kw) || n.code.toLowerCase().includes(kw)) {
      items.push({ title: `${n.code} · ${n.name}`, kind: `中央数据库 · ${n.layer}`, act: () => { location.hash = `#/db?code=${n.code}`; } });
    }
  });

  const box = $("#cmd-results");
  box.innerHTML = items.slice(0, 24).map((it, idx) => `
    <button type="button" class="cmd-item" data-cmd-idx="${idx}">
      <strong>${esc(it.title)}</strong>
      <span class="tag-soft">${esc(it.kind)}</span>
    </button>
  `).join("") || `<div style="padding:18px;text-align:center;color:var(--fg-muted)">未找到匹配项</div>`;

  $$("[data-cmd-idx]", box).forEach(btn => {
    btn.addEventListener("click", () => {
      const target = items[Number(btn.dataset.cmdIdx)];
      closeCmdPalette();
      target?.act();
    });
  });
}

/* ── 全局事件委托 ── */
function bindGlobalEvents() {
  document.addEventListener("click", async e => {
    const toggleGuideBtn = e.target.closest("[data-toggle-db-guide]");
    if (toggleGuideBtn) {
      e.preventDefault();
      state.db.showGuidePanel = !state.db.showGuidePanel;
      renderCurrentRoute();
      return;
    }

    const scopeBtn = e.target.closest("[data-rail-scope]");
    if (scopeBtn) {
      e.preventDefault();
      const nextScope = scopeBtn.dataset.railScope;
      state.railScope = nextScope;
      const inDbRoute = state.route.page === "db" || state.route.page === "flow" || state.route.page === "db-home";
      if (nextScope === "db" && !inDbRoute) {
        location.hash = state.lastDbHash || "#/db-home";
      } else if (nextScope === "modules" && inDbRoute) {
        location.hash = state.lastModuleHash || "#/";
      } else {
        syncChrome();
      }
      return;
    }

    const sideToolBtn = e.target.closest("[data-side-tool-mod]");
    if (sideToolBtn) {
      e.preventDefault();
      state.toolState.modFilter = sideToolBtn.dataset.sideToolMod;
      if (state.route.page !== "module" || state.route.param !== "tools") {
        location.hash = "#/module/tools";
      } else {
        renderCurrentRoute();
      }
      return;
    }

    const copyBtn = e.target.closest("[data-copy-text]");
    if (copyBtn) {
      e.preventDefault();
      await copyTextSafe(copyBtn.dataset.copyText || "");
      const labelTxt = copyBtn.textContent || "";
      if (labelTxt.includes("邮件")) showToast("已复制邮件正文至剪贴板");
      else if (labelTxt.includes("全文") || labelTxt.includes("摘要")) showToast("已复制汇报内容至剪贴板");
      else showToast("已复制路径至剪贴板");
      return;
    }

    const closeDrw = e.target.closest("[data-close-drawer]");
    if (closeDrw) {
      closeDrawer();
      return;
    }

    const launchBtn = e.target.closest("[data-launch-local]");
    if (launchBtn) {
      e.preventDefault();
      try {
        const r = await fetch("/api/platform/launch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ target_type: launchBtn.dataset.launchLocal }),
        });
        const res = await r.json();
        if (!r.ok || res.error) throw new Error(res.error || "打开目录失败");
        showToast(res.msg || "已在 Finder 中打开");
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const copyFolderBtn = e.target.closest("[data-auto-folder-copy]");
    if (copyFolderBtn) {
      e.preventDefault();
      const p = copyFolderBtn.dataset.autoFolderCopy || "";
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(p).then(
          () => showToast(`已复制文件夹路径：${p}`),
          () => showToast(`路径：${p}`)
        );
      } else {
        showToast(`路径：${p}`);
      }
      return;
    }

    if (e.target.closest("[data-auto-folder-toggle-edit]")) {
      e.preventDefault();
      state.db.showAutoFolderEdit = !state.db.showAutoFolderEdit;
      await renderCurrentRoute();
      return;
    }

    if (e.target.closest("[data-auto-folder-toggle-files]")) {
      e.preventDefault();
      state.db.showAutoFolderFiles = !state.db.showAutoFolderFiles;
      await renderCurrentRoute();
      return;
    }

    if (e.target.closest("[data-auto-folder-scan]")) {
      e.preventDefault();
      if (state.db.autoFolderScanning) return;
      state.db.autoFolderScanning = true;
      await renderCurrentRoute();
      try {
        const r = await fetch("/api/platform/auto-folder-scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
        const res = await r.json();
        if (!r.ok || res.error) throw new Error(res.error || "自动读数扫描失败");
        await loadBootstrap();
        showToast(`扫描完成：当前关联 ${res.total_files || 0} 个表格（共 ${res.total_rows || 0} 行）`);
      } catch (err) {
        showToast(`扫描失败：${err.message}`);
      } finally {
        state.db.autoFolderScanning = false;
        await renderCurrentRoute();
      }
      return;
    }

    if (e.target.closest("#btn-save-auto-folder-root") || e.target.closest("#btn-reset-auto-folder-root")) {
      e.preventDefault();
      const isReset = !!e.target.closest("#btn-reset-auto-folder-root");
      const inp = $("#auto-folder-root-input");
      const newRoot = isReset ? "" : (inp ? inp.value.trim() : "");
      try {
        const r = await fetch("/api/platform/auto-folder-config", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ watch_root: newRoot }),
        });
        const res = await r.json();
        if (!r.ok || res.error) throw new Error(res.error || "更新路径失败");
        state.db.showAutoFolderEdit = false;
        await loadBootstrap();
        await renderCurrentRoute();
        showToast(isReset ? `已恢复默认自动读数路径：${res.watch_root}` : `已切换并同步自动读数路径：${res.watch_root}`);
      } catch (err) {
        showToast(`保存失败：${err.message}`);
      }
      return;
    }

    const sideTabBtn = e.target.closest("[data-side-mod-tab]");
    if (sideTabBtn) {
      e.preventDefault();
      const targetMod = sideTabBtn.dataset.sideMod;
      const targetTab = sideTabBtn.dataset.sideModTab;
      openModuleTab(targetMod, targetTab);
      return;
    }

    const toolBtn = e.target.closest("[data-open-tool]");
    if (toolBtn) {
      e.preventDefault();
      openToolDrawer(toolBtn.dataset.openTool);
      return;
    }

    const nodeBtn = e.target.closest("[data-open-node]");
    if (nodeBtn) {
      e.preventDefault();
      openNodeDrawer(nodeBtn.dataset.openNode);
      return;
    }
  });

  $("#sheet-scrim")?.addEventListener("click", closeDrawer);

  $("#btn-sheet-handle")?.addEventListener("click", () => {
    const isOpen = $("#app-shell")?.classList.contains("sheet-open");
    if (isOpen) closeDrawer();
    else reopenLastDrawer();
  });

  $("#btn-rail-toggle")?.addEventListener("click", () => {
    state.railCollapsed = !state.railCollapsed;
    localStorage.setItem("hr_platform_rail", state.railCollapsed ? "1" : "0");
    syncChrome();
    if (state.route.page === "flow") setTimeout(() => drawFlowSvgLines(state.flow.pinnedCode), 260);
  });

  $("#btn-mobile-menu")?.addEventListener("click", () => {
    $("#rail").classList.toggle("mobile-open");
  });

  $("#btn-theme-toggle")?.addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    localStorage.setItem("hr_platform_theme", state.theme);
    syncChrome();
  });

  $("#btn-cmdk")?.addEventListener("click", openCmdPalette);
  $("#cmd-backdrop")?.addEventListener("click", e => {
    if (e.target.id === "cmd-backdrop") closeCmdPalette();
  });
  $("#cmd-input")?.addEventListener("input", e => renderCmdResults(e.target.value));

  document.addEventListener("keydown", e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openCmdPalette();
    } else if (e.key === "Escape") {
      closeCmdPalette();
      closeDrawer();
    }
  });

  window.addEventListener("resize", () => {
    if (state.route.page === "flow") drawFlowSvgLines(state.flow.pinnedCode);
  });

  window.addEventListener("hashchange", () => {
    const prevPage = state.route.page;
    const prevParam = state.route.param;
    closeDrawer();
    parseHash();
    if (prevPage !== state.route.page || prevParam !== state.route.param) {
      window.scrollTo(0, 0);
    }
    renderCurrentRoute();
  });
}

/* ── 管理汇报模式（日常工作 ↔ 5 幕深蓝全屏汇报驾驶舱） ── */
const presentState = { active: false, slide: "overview", data: null };

function syncModeSwitchUI() {
  $$("#view-mode-switch [data-set-view-mode]").forEach(btn => {
    const m = btn.dataset.setViewMode;
    btn.classList.toggle("is-active", (presentState.active && m === "present") || (!presentState.active && m === "work"));
  });
}

function exitPresentMode() {
  presentState.active = false;
  disposePresentCharts();
  const ov = $("#present-overlay");
  if (ov) {
    ov.hidden = true;
    ov.innerHTML = "";
  }
  document.body.removeAttribute("data-view-mode");
  if (document.fullscreenElement) {
    document.exitFullscreen?.().catch(() => {});
  }
  syncModeSwitchUI();
}

function paintPresentOverlay() {
  const ov = $("#present-overlay");
  if (!ov || !presentState.active) return;
  renderPresentOverlay(ov, presentState.data, presentState.slide, {
    boot: state.boot,
    onSlide: (nextKey) => {
      presentState.slide = nextKey;
      paintPresentOverlay();
    },
    onPeriod: async (nextP) => {
      if (!nextP || nextP === state.period) return;
      const ok = await switchActivePeriod(nextP);
      if (ok && presentState.active) {
        presentState.data = null;
        await enterPresentMode(presentState.slide);
      }
    },
    onExit: exitPresentMode,
  });
}

async function enterPresentMode(initialSlide = "") {
  const ov = $("#present-overlay");
  if (!ov) return;
  presentState.active = true;
  if (initialSlide) presentState.slide = initialSlide;
  document.body.setAttribute("data-view-mode", "present");
  ov.hidden = false;
  syncModeSwitchUI();

  paintPresentOverlay();
  try {
    const qs = new URLSearchParams();
    if (state.period) qs.set("period", state.period);
    const r = await fetch(`/api/platform/present-data?${qs.toString()}`);
    const d = await r.json();
    if (!presentState.active) return;
    if (!r.ok || d.error) throw new Error(d.error || "加载演示数据失败");
    presentState.data = d;
    paintPresentOverlay();
  } catch (err) {
    if (!presentState.active) return;
    ov.innerHTML = `<div style="padding:60px;text-align:center;color:#FCA5A5">${esc(err.message || "加载演示数据失败")} <button type="button" class="pr-btn" style="margin-left:12px" id="pr-err-close">返回日常模式</button></div>`;
    $("#pr-err-close", ov)?.addEventListener("click", exitPresentMode);
  }
}

function bindPresentModeEvents() {
  $$("#view-mode-switch [data-set-view-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const m = btn.dataset.setViewMode;
      if (m === "present") {
        // 根据当前所在模块智能定位首幕
        const p = state.route.page;
        const param = state.route.param;
        let startSlide = "overview";
        if (p === "module" && param === "rec") startSlide = "recruiting";
        else if (p === "module" && param === "er") startSlide = "er";
        else if (p === "module" && param === "talent") startSlide = "talent_dev";
        else if (p === "module" && param === "pay") startSlide = "cost";
        enterPresentMode(startSlide);
      } else {
        exitPresentMode();
      }
    });
  });

  window.addEventListener("keydown", (e) => {
    if (!presentState.active) return;
    if (e.key === "Escape") {
      e.preventDefault();
      exitPresentMode();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      const idx = PRESENT_SLIDES.findIndex(s => s.key === presentState.slide);
      presentState.slide = PRESENT_SLIDES[(idx + 1) % PRESENT_SLIDES.length].key;
      if (presentState.data) paintPresentOverlay();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const idx = PRESENT_SLIDES.findIndex(s => s.key === presentState.slide);
      presentState.slide = PRESENT_SLIDES[(idx - 1 + PRESENT_SLIDES.length) % PRESENT_SLIDES.length].key;
      if (presentState.data) paintPresentOverlay();
    }
  });
}

async function init() {
  bindGlobalEvents();
  bindPresentModeEvents();
  syncChrome();
  try {
    await loadBootstrap();
    renderAccount();
    const observer = new MutationObserver(records => {
      if (records.some(record => record.addedNodes.length)) applyAccess(document);
    });
    observer.observe(document.body, { subtree: true, childList: true });
    parseHash();
    await renderCurrentRoute();
    applyAccess(document);
  } catch (err) {
    $("#viewport").innerHTML = `<div style="padding:48px;text-align:center;color:var(--fg-muted)">${esc(err.message)} <a href="/">返回账号所属地区</a></div>`;
  }
}

init();
