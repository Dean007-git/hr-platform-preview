import { icon } from "./icons.js";
import { renderHeroStageHtml } from "./hero_stage.js";
import { renderDbGuideInlinePanel } from "./guide_stage.js";

export function esc(v) {
  if (v === null || v === undefined) return "";
  return String(v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const DEMO_ROLES = [
  ["hrbp", "HRBP"], ["rec", "招聘"], ["er", "员工关系"], ["pay", "薪酬"],
];
const DEMO_CITIES = [
  ["beijing", "北京"], ["chengdu", "成都"], ["nantong", "南通"], ["wuhan", "武汉"],
];
const WALKTHROUGHS = [
  {
    role: "rec", title: "招聘 HC 到岗核对", board: "BD_REC_1",
    description: "先确认本期需求，再核对实际到岗名单和团队缺口。",
    steps: [
      ["核对开放 HC", "req", "对照外聘 S51 和内聘 S54 的岗位与需求人数。"],
      ["查看 Offer 明细", "offer", "核对 S04 的 Offer 记录和预计入职日期。", ["S04"]],
      ["核对实际到岗", "join", "查看 S53 对应的到岗记录。"],
    ],
  },
  {
    role: "er", title: "员工离册到核验", board: "BD_ER_2",
    description: "查看跨快照发现的离册记录，核实原因后保存结论。",
    steps: [
      ["打开发现的离册记录", "er2_unverified", "对照发现日期及花名册，选择核验结论并填写备注。"],
      ["查看已确认离职", "er2_sep", "核对已确认的人员和最后工作日。"],
    ],
  },
  {
    role: "pay", title: "薪酬差异到送审拦截", board: "BD_PAY_3",
    description: "对照核定金额和三薪预估，验证 P14 下载正式送审包的条件。",
    steps: [
      ["查看 H19 对账差异", "gate_h19", "按供应商和费用中心核对核定账单。"],
      ["查看 H20 预估明细", "gate_h20", "检查三薪折算及预估金额。"],
      ["查看 P14 送审校验", "", "检查缺项与拦截原因，下载当前状态允许的交付包。"],
    ],
  },
];

export function formatPeriodLabel(p) {
  if (!p) return "未选账期";
  if (p === "all") return "全部账期合并";
  const m = /^(\d{4})-ALL$/i.exec(String(p));
  if (m) return `${m[1]}年全年`;
  return String(p);
}

export function buildPeriodOptions(boot) {
  const pObj = boot?.periods || {};
  const activeP = pObj.active || new Date().toISOString().slice(0, 7);
  const stored = Array.isArray(pObj.stored) ? pObj.stored : [];
  const options = Array.isArray(pObj.options) ? pObj.options : [];
  const ymSet = new Set();
  for (const ym of [...options, ...stored]) {
    if (typeof ym === "string" && /^\d{4}-\d{2}$/.test(ym)) ymSet.add(ym);
  }
  if (/^\d{4}-\d{2}$/.test(activeP)) ymSet.add(activeP);
  const baseYear = /^\d{4}/.test(activeP) ? Number(activeP.slice(0, 4)) : new Date().getFullYear();
  const yearsSet = new Set([baseYear]);
  for (const ym of ymSet) yearsSet.add(Number(ym.slice(0, 4)));
  const years = Array.from(yearsSet).sort((a, b) => b - a);
  const sorted = Array.from(ymSet).sort((a, b) => b.localeCompare(a));
  return { activeP, stored: new Set(stored), sorted, years, activeYear: baseYear };
}

export function renderPeriodGridCells(year, activeP, storedSet) {
  const cells = [];
  for (let m = 1; m <= 12; m++) {
    const ym = `${year}-${String(m).padStart(2, "0")}`;
    const hasData = storedSet.has(ym);
    const isActive = activeP === ym;
    const cls = ["period-cell", hasData ? "has-data" : "is-empty", isActive ? "is-active" : ""].filter(Boolean).join(" ");
    cells.push(`<button type="button" class="${cls}" data-pick-ym="${ym}" title="${ym}${hasData ? "（已有数据）" : "（无底表）"}">${m}月</button>`);
  }
  return cells.join("");
}

export function renderPeriodPickerHtml(boot, opts = {}) {
  const { activeP, stored, activeYear } = buildPeriodOptions(boot);
  const label = formatPeriodLabel(activeP);
  const yearAllVal = `${activeYear}-ALL`;
  const darkCls = opts.dark ? " is-dark" : "";
  const idAttr = opts.id ? ` id="${esc(opts.id)}"` : "";
  const alignCls = opts.align === "right" ? " is-align-right" : "";
  return `
    <div class="period-picker${darkCls}${alignCls}"${idAttr} data-period-picker data-view-year="${activeYear}" data-active-period="${esc(activeP)}">
      <button type="button" class="period-trigger" data-period-trigger aria-haspopup="dialog" aria-expanded="false">
        <span class="period-trigger-val">${esc(label)}</span>
        <span class="period-trigger-caret" aria-hidden="true">▾</span>
      </button>
      <div class="period-pop" data-period-pop hidden role="dialog" aria-label="按年按月选择账期">
        <div class="period-pop-head">
          <button type="button" class="period-yr-btn" data-period-yr="-1" title="上一年" aria-label="上一年">‹</button>
          <span class="period-yr-label" data-period-yr-label>${activeYear} 年</span>
          <button type="button" class="period-yr-btn" data-period-yr="1" title="下一年" aria-label="下一年">›</button>
        </div>
        <div class="period-grid" data-period-grid>
          ${renderPeriodGridCells(activeYear, activeP, stored)}
        </div>
        <div class="period-pop-foot">
          <button type="button" class="period-all-btn ${activeP === yearAllVal ? "is-active" : ""}" data-period-year-all data-pick-ym="${yearAllVal}">${activeYear}年全年</button>
          <span class="period-legend"><i class="period-swatch is-empty"></i>无底表</span>
        </div>
      </div>
    </div>
  `;
}

let _periodDocBound = false;
function _ensurePeriodDocClose() {
  if (_periodDocBound) return;
  _periodDocBound = true;
  document.addEventListener("click", (e) => {
    if (e.target.closest?.("[data-period-picker]")) return;
    document.querySelectorAll("[data-period-pop]:not([hidden])").forEach(pop => {
      pop.hidden = true;
      pop.closest("[data-period-picker]")?.querySelector("[data-period-trigger]")?.setAttribute("aria-expanded", "false");
    });
  });
}

export function bindPeriodPickers(root, boot, onSelect) {
  if (!root) return;
  _ensurePeriodDocClose();
  const { activeP, stored } = buildPeriodOptions(boot);
  root.querySelectorAll("[data-period-picker]").forEach(picker => {
    if (picker.dataset.pickerBound === "1") return;
    picker.dataset.pickerBound = "1";
    const trigger = picker.querySelector("[data-period-trigger]");
    const pop = picker.querySelector("[data-period-pop]");
    const yrLabel = picker.querySelector("[data-period-yr-label]");
    const grid = picker.querySelector("[data-period-grid]");
    if (!trigger || !pop || !grid) return;

    const closePop = () => {
      pop.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
    };

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = pop.hidden;
      document.querySelectorAll("[data-period-pop]:not([hidden])").forEach(other => {
        if (other !== pop) {
          other.hidden = true;
          other.closest("[data-period-picker]")?.querySelector("[data-period-trigger]")?.setAttribute("aria-expanded", "false");
        }
      });
      pop.hidden = !willOpen;
      trigger.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });

    picker.querySelectorAll("[data-period-yr]").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const delta = Number(btn.dataset.periodYr || 0);
        const curY = Number(picker.dataset.viewYear || new Date().getFullYear());
        const nextY = Math.max(2020, Math.min(2035, curY + delta));
        picker.dataset.viewYear = String(nextY);
        if (yrLabel) yrLabel.textContent = `${nextY} 年`;
        grid.innerHTML = renderPeriodGridCells(nextY, activeP, stored);
        const yrAllBtn = picker.querySelector("[data-period-year-all]");
        if (yrAllBtn) {
          const nextAll = `${nextY}-ALL`;
          yrAllBtn.textContent = `${nextY}年全年`;
          yrAllBtn.dataset.pickYm = nextAll;
          yrAllBtn.classList.toggle("is-active", activeP === nextAll);
        }
      });
    });

    pop.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-pick-ym]");
      if (!btn) return;
      e.stopPropagation();
      const ym = btn.dataset.pickYm;
      closePop();
      if (ym && onSelect) onSelect(ym);
    });
  });
}

export function renderWorkspaceContext(boot, view = {}) {
  const { access } = boot;
  if (!access) return "";
  const classes = access.demo ? "workspace-context is-sample" : "workspace-context";
  return `
    <section class="${classes}" aria-label="当前工作范围">
      <div class="workspace-context-meta">
        <strong class="workspace-context-source">${access.demo ? "样例账套" : "业务账套"}</strong>
        <span>城市 <strong>${esc(access.city_label)}</strong></span>
        <span>角色 <strong>${esc(access.role_label)}</strong></span>
        <span class="ctx-period-wrap" style="display:inline-flex;align-items:center;gap:6px">
          <span>账期</span>
          ${renderPeriodPickerHtml(boot, { id: "ctx-period-picker" })}
        </span>
        <span class="workspace-status" data-tone="${access.can_write ? "neutral" : "warn"}">${access.can_write ? "可编辑" : "只读"}</span>
        ${view.sampleBaseline ? '<span class="workspace-status" data-tone="sample">静态参考样例</span>' : ""}
      </div>
      ${access.demo ? '<a href="#/walkthrough" class="workspace-context-link">演示导览 →</a>' : ""}
    </section>`;
}

export function renderDemoWalkthrough(boot) {
  const { access } = boot;
  if (!access?.demo) return "";
  const canSeed = access.can_write && (access.role === "hrbp" || access.demo_presenter);
  const scenarios = WALKTHROUGHS.filter(flow => access.role === "hrbp" || flow.role === access.role);
  const nodeMap = new Map(boot.nodes.map(node => [node.code, node]));
  return `
    <header class="ed-header demo-header">
      <div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <h1>演示导览</h1>
          <span class="mint-pill">演示控制台</span>
        </div>
      </div>
      <a class="btn" href="${access.role === "hrbp" ? "#/" : `#/module/${esc(access.role)}`}">← 返回工作台</a>
    </header>

    <section class="demo-purpose-grid anim-in" style="--i:0.3">
      <div class="white-card demo-purpose-card">
        <span class="tag-soft">01 · 权限体验</span>
        <h3>切换四地 × 四角色身份</h3>
      </div>
      <div class="white-card demo-purpose-card">
        <span class="tag-soft">02 · 场景造数</span>
        <h3>重置两套演示数据状态</h3>
      </div>
      <div class="white-card demo-purpose-card">
        <span class="tag-soft">03 · 闭环验收</span>
        <h3>核心业务链路直达走查</h3>
      </div>
    </section>

    ${access.demo_presenter ? `
      <section class="white-card demo-controls" aria-labelledby="demo-account-title">
        <div>
          <h2 id="demo-account-title">1. 切换演示账号（城市 × 角色）</h2>
        </div>
        <form id="demo-role-form" class="demo-role-form">
          <label>账号所属城市
            <select name="city" class="snapshot-select">
              ${DEMO_CITIES.map(([id, label]) => `<option value="${id}" ${id === access.home_city ? "selected" : ""}>${label}</option>`).join("")}
            </select>
          </label>
          <label>角色
            <select name="role" class="snapshot-select">
              ${DEMO_ROLES.map(([id, label]) => `<option value="${id}" ${id === access.role ? "selected" : ""}>${label}</option>`).join("")}
            </select>
          </label>
          <button type="submit" class="btn btn-primary">切换演示账号</button>
        </form>
        <p id="demo-role-error" role="alert" hidden></p>
      </section>` : ""}
    ${canSeed ? `
      <section class="white-card demo-controls" aria-labelledby="demo-sample-title">
        <div>
          <h2 id="demo-sample-title">2. 重置当前城市（${esc(access.city_label)}）测试样例数据</h2>
        </div>
        <div class="demo-actions">
          <button class="btn btn-primary" type="button" data-demo-seed="pending">载入待处理样例（含对账差异）</button>
          <button class="btn" type="button" data-demo-seed="resolved">载入已确认样例（114 表全通）</button>
        </div>
        <p id="demo-seed-message" role="status" hidden></p>
      </section>` : `
      <section class="white-card demo-controls">
        <div>
          <h2>2. 重置测试样例数据</h2>
          <p>当前为只读视角，切换为「${esc(access.city_label)} · HRBP」后可重置。</p>
        </div>
      </section>`}
    <div class="demo-flow-grid">
      ${scenarios.map(flow => {
        const live = boot.board_live?.[flow.board];
        const boardUrl = `#/board/${flow.board}`;
        const visibleSteps = flow.steps.filter(([, , , codes]) => !codes || codes.every(code => nodeMap.has(code)));
        return `
          <section class="white-card demo-flow-card">
            <div class="demo-flow-head">
              <h2>${esc(flow.title)}</h2>
              <span class="workspace-status" data-tone="${live?.active ? "sample" : "neutral"}">${live?.active ? "样例已载入" : "当前账期空态"}</span>
            </div>
            <ol>
              ${visibleSteps.map(([label, drill]) => `
                <li>
                  <a href="${boardUrl}${drill && live?.drills?.[drill] ? `?drill=${drill}` : ""}">${esc(label)} →</a>
                </li>`).join("")}
            </ol>
            <a href="${boardUrl}" class="btn">打开业务看板</a>
          </section>`;
      }).join("")}
    </div>`;
}

const GATED_DELIVERIES = new Set(["P12", "P14"]);

function renderDeliveryGate(code, gate, period, access, masked = false) {
  const ready = gate?.submission_ready === true;
  const hasDraft = gate?.draft_available === true;
  const canExport = access?.can_export_data ?? access?.can_write ?? true;
  const stateLabel = ready ? "已确认 · 可送审" : hasDraft ? "草稿 · 送审拦截" : "空态 · 暂不可生成交付包";
  const reasons = (gate?.reasons || []).filter(reason => typeof reason === "string");
  const bundleUrl = `/api/platform/export-bundle?code=${code}&period=${encodeURIComponent(period || "")}${masked ? "&masked=1" : ""}`;
  return `
    <section class="delivery-gate-panel" aria-label="${esc(code)} 交付校验">
      <div class="delivery-gate-head">
        <h2>${esc(code)} ${code === "P12" ? "计薪交付" : "OA 送审"}</h2>
        <span class="workspace-status" data-tone="${ready ? "ok" : hasDraft ? "warn" : "neutral"}">${stateLabel}</span>
      </div>
      ${reasons.length ? `<ul>${reasons.map(reason => `<li>${esc(reason)}</li>`).join("")}</ul>` : ""}
      ${canExport ? `
        <div class="demo-actions">
          ${hasDraft ? `<a href="${bundleUrl}&mode=draft" class="btn">${icon("download")}下载核对草稿</a>` : '<button type="button" class="btn" disabled>下载核对草稿</button>'}
          ${ready && masked ? '<span>切换到完整数据视图后可下载正式包。</span>' : ""}
          ${ready && !masked ? `<a href="${bundleUrl}&mode=submission" class="btn btn-primary">${icon("package")}下载正式送审包</a>` : '<button type="button" class="btn" disabled>下载正式送审包</button>'}
        </div>` : '<p>当前为跨地区只读视图，交付包可在账号所属地区下载。</p>'}
    </section>`;
}

function renderModuleTasks(boot, modId) {
  const nodes = new Map(boot.nodes.map(node => [node.code, node]));
  const metric = (board, key) => boot.board_live?.[board]?.chart?.[key];
  const isReady = code => nodes.get(code)?.has_data === true;
  const boardUrl = (board, drill) => `#/board/${board}${drill && boot.board_live?.[board]?.drills?.[drill] ? `?drill=${drill}` : ""}`;
  const measure = (value, unit) => Number.isFinite(value) ? `${value} ${unit}` : "待数据";
  const funnel = key => metric("BD_REC_1", "funnel")?.find(stage => stage.key === key)?.count;
  let cards;
  if (modId === "rec") {
    cards = [
      ["核对招聘需求", isReady("S51") || isReady("S54") ? funnel("req") : null, "外聘 S51 与内聘 S54 的当期需求。", boardUrl("BD_REC_1", "req")],
      ...(nodes.has("S04") ? [["核对 Offer", isReady("S04") ? funnel("offer") : null, "S04 Offer 记录与预计入职日期。", boardUrl("BD_REC_1", "offer")]] : []),
      ["核对实际到岗", isReady("S53") ? funnel("join") : null, "S53 入职记录，按账期对照招聘需求。", boardUrl("BD_REC_1", "join")],
    ];
  } else if (modId === "er") {
    const pending = metric("BD_ER_2", "unverified_cnt");
    const confirmed = metric("BD_ER_2", "sep_cnt");
    const diff = metric("BD_ER_2", "org_diff_cnt");
    cards = [
      ["处理离册待核验", isReady("S03") ? measure(pending, "人") : null, "对照花名册快照，记录离职、转出或数据遗漏等结论。", boardUrl("BD_ER_2", "er2_unverified"), pending > 0],
      ["核对架构与主管", isReady("S03") && isReady("S02") ? measure(diff, "处差异") : null, "比对 S03 花名册与 S02 人员明细。", boardUrl("BD_ER_2", "er2_diff"), diff > 0],
      ["复核已确认离职", isReady("P01") ? measure(confirmed, "人") : null, "查看已确认人员与最后工作日。", boardUrl("BD_ER_2", "er2_sep")],
    ];
  } else if (modId === "pay") {
    const differences = metric("BD_PAY_3", "h19_issue_count");
    cards = [
      ["核对外包账单差异", isReady("H19") ? measure(differences, "组待处理") : null, "按供应商和费用中心核对 H19，并检查 H20 预估。", boardUrl("BD_PAY_3", "gate_h19"), differences > 0],
      ...[["P12", "复核计薪导入包"], ["P14", "复核 OA 送审包"]].map(([code, title]) => {
        const gate = nodes.get(code)?.delivery_gate;
        const status = gate?.submission_ready ? "已确认" : gate?.draft_available ? "草稿 · 送审拦截" : "空态";
        return [title, status, gate?.reasons?.[0] || `查看 ${code} 交付校验。`, `#/db?code=${code}`, !gate?.submission_ready];
      }),
    ];
  } else {
    return "";
  }
  return `
    <section class="module-tasks" aria-labelledby="module-tasks-title">
      <div class="module-tasks-head">
        <h2 id="module-tasks-title">本期团队待办</h2>
      </div>
      <div class="module-tasks-grid">
        ${cards.map(([title, value, _summary, href, warn]) => `
          <a class="module-task-card" href="${href}">
            <span class="module-task-title">${esc(title)} <span aria-hidden="true">→</span></span>
            <strong class="workspace-status" data-tone="${warn ? "warn" : "neutral"}">${esc(value || "空态 · 待数据")}</strong>
          </a>`).join("")}
      </div>
    </section>`;
}

export function modBadgeClass(modFilter) {
  if (modFilter === "rec") return "mod-badge mod-badge-rec";
  if (modFilter === "er") return "mod-badge mod-badge-er";
  if (modFilter === "pay") return "mod-badge mod-badge-pay";
  if (modFilter === "att") return "mod-badge mod-badge-att";
  return "mod-badge mod-badge-common";
}

export function modHeroClass(modId) {
  if (modId === "er") return "hero-er";
  if (modId === "pay") return "hero-pay";
  if (modId === "tools") return "hero-tools";
  return "";
}

/* ── 12 张看板各自专属的微缩图形预览（每一张都有独立图形语言，绝不雷同） ── */
function renderMiniChartSvg(boardId) {
  switch (boardId) {
    case "BD_REC_1": // 五阶转化漏斗
      return `<svg viewBox="0 0 116 78" fill="none">
        <rect x="8" y="10" width="100" height="10" rx="4" fill="var(--teal)"/>
        <rect x="18" y="24" width="80" height="10" rx="4" fill="var(--cobalt)" opacity="0.88"/>
        <rect x="29" y="38" width="58" height="10" rx="4" fill="var(--teal)" opacity="0.76"/>
        <rect x="39" y="52" width="38" height="10" rx="4" fill="var(--indigo)" opacity="0.82"/>
        <rect x="47" y="65" width="22" height="7" rx="3.5" fill="var(--amber)"/>
      </svg>`;
    case "BD_REC_2": // 四家供应商赛马横评
      return `<svg viewBox="0 0 116 78" fill="none">
        <rect x="10" y="12" width="18" height="54" rx="4" fill="var(--surface)" stroke="var(--border)"/>
        <rect x="10" y="24" width="18" height="42" rx="4" fill="var(--teal)"/>
        <rect x="36" y="12" width="18" height="54" rx="4" fill="var(--surface)" stroke="var(--border)"/>
        <rect x="36" y="18" width="18" height="48" rx="4" fill="var(--cobalt)"/>
        <rect x="62" y="12" width="18" height="54" rx="4" fill="var(--surface)" stroke="var(--border)"/>
        <rect x="62" y="30" width="18" height="36" rx="4" fill="var(--indigo)"/>
        <rect x="88" y="12" width="18" height="54" rx="4" fill="var(--surface)" stroke="var(--border)"/>
        <rect x="88" y="22" width="18" height="44" rx="4" fill="var(--amber)"/>
      </svg>`;
    case "BD_REC_3": // 管培五阶成长时间轴
      return `<svg viewBox="0 0 116 78" fill="none">
        <line x1="14" y1="39" x2="102" y2="39" stroke="var(--border-strong)" stroke-width="3"/>
        <line x1="14" y1="39" x2="72" y2="39" stroke="var(--teal)" stroke-width="3"/>
        <circle cx="18" cy="39" r="7" fill="var(--teal)"/>
        <circle cx="44" cy="39" r="7" fill="var(--teal)"/>
        <circle cx="70" cy="39" r="8" fill="var(--cobalt)"/>
        <circle cx="96" cy="39" r="7" fill="var(--surface)" stroke="var(--border-strong)" stroke-width="2.5"/>
        <rect x="26" y="16" width="36" height="10" rx="4" fill="var(--teal-soft)"/>
        <rect x="52" y="53" width="38" height="10" rx="4" fill="var(--cobalt-soft)"/>
      </svg>`;
    case "BD_REC_4": // 三元用工堆叠配比尺
      return `<svg viewBox="0 0 116 78" fill="none">
        <rect x="10" y="18" width="48" height="16" rx="4" fill="var(--cobalt)"/>
        <rect x="60" y="18" width="32" height="16" rx="4" fill="var(--teal)"/>
        <rect x="94" y="18" width="12" height="16" rx="4" fill="var(--amber)"/>
        <rect x="10" y="44" width="36" height="16" rx="4" fill="var(--cobalt)" opacity="0.75"/>
        <rect x="48" y="44" width="42" height="16" rx="4" fill="var(--teal)" opacity="0.85"/>
        <rect x="92" y="44" width="14" height="16" rx="4" fill="var(--amber)"/>
      </svg>`;
    case "BD_ER_1": // 红黄绿三色信号舱
      return `<svg viewBox="0 0 116 78" fill="none">
        <circle cx="22" cy="21" r="7" fill="#C93B2B"/>
        <rect x="36" y="16" width="68" height="10" rx="5" fill="#C93B2B" opacity="0.22"/>
        <rect x="36" y="16" width="26" height="10" rx="5" fill="#C93B2B"/>
        <circle cx="22" cy="40" r="7" fill="var(--amber)"/>
        <rect x="36" y="35" width="68" height="10" rx="5" fill="var(--amber-soft)"/>
        <rect x="36" y="35" width="44" height="10" rx="5" fill="var(--amber)"/>
        <circle cx="22" cy="59" r="7" fill="var(--teal)"/>
        <rect x="36" y="54" width="68" height="10" rx="5" fill="var(--teal-soft)"/>
        <rect x="36" y="54" width="58" height="10" rx="5" fill="var(--teal)"/>
      </svg>`;
    case "BD_ER_2": // 员工360三源合流拓扑
      return `<svg viewBox="0 0 116 78" fill="none">
        <rect x="8" y="12" width="26" height="14" rx="4" fill="var(--indigo)"/>
        <rect x="8" y="32" width="26" height="14" rx="4" fill="var(--cobalt)"/>
        <rect x="8" y="52" width="26" height="14" rx="4" fill="var(--teal)"/>
        <path d="M34 19 H50 V39 M34 39 H58 M34 59 H50 V39" stroke="var(--border-strong)" stroke-width="2"/>
        <circle cx="68" cy="39" r="15" fill="var(--teal-soft)" stroke="var(--teal)" stroke-width="2.5"/>
        <path d="M83 39 H104" stroke="var(--teal)" stroke-width="2.5"/>
      </svg>`;
    case "BD_ER_3": // 留存与流失面积趋势曲线
      return `<svg viewBox="0 0 116 78" fill="none">
        <path d="M10 56 C 32 52, 48 26, 72 30 C 88 33, 96 18, 106 16 L 106 66 L 10 66 Z" fill="var(--indigo)" opacity="0.16"/>
        <path d="M10 56 C 32 52, 48 26, 72 30 C 88 33, 96 18, 106 16" stroke="var(--indigo)" stroke-width="3" stroke-linecap="round"/>
        <circle cx="48" cy="34" r="4" fill="var(--indigo)"/>
        <circle cx="84" cy="27" r="4" fill="var(--amber)"/>
      </svg>`;
    case "BD_ER_4": // 人才盘点九宫格 (9-Box)
      return `<svg viewBox="0 0 116 78" fill="none">
        <rect x="24" y="8" width="20" height="18" rx="3" fill="var(--cobalt-soft)"/>
        <rect x="48" y="8" width="20" height="18" rx="3" fill="var(--teal)" opacity="0.65"/>
        <rect x="72" y="8" width="20" height="18" rx="3" fill="var(--teal)"/>
        <rect x="24" y="30" width="20" height="18" rx="3" fill="var(--border)"/>
        <rect x="48" y="30" width="20" height="18" rx="3" fill="var(--cobalt)" opacity="0.75"/>
        <rect x="72" y="30" width="20" height="18" rx="3" fill="var(--teal)" opacity="0.7"/>
        <rect x="24" y="52" width="20" height="18" rx="3" fill="var(--amber)" opacity="0.75"/>
        <rect x="48" y="52" width="20" height="18" rx="3" fill="var(--border)"/>
        <rect x="72" y="52" width="20" height="18" rx="3" fill="var(--cobalt-soft)"/>
      </svg>`;
    case "BD_PAY_1": // 成本瀑布构成图
      return `<svg viewBox="0 0 116 78" fill="none">
        <rect x="12" y="34" width="16" height="32" rx="3" fill="var(--cobalt)"/>
        <rect x="34" y="22" width="16" height="14" rx="3" fill="var(--indigo)"/>
        <rect x="56" y="14" width="16" height="22" rx="3" fill="var(--teal)"/>
        <rect x="78" y="10" width="24" height="56" rx="4" fill="var(--teal)" opacity="0.9"/>
      </svg>`;
    case "BD_PAY_2": // 9表合流计薪矩阵
      return `<svg viewBox="0 0 116 78" fill="none">
        <rect x="10" y="12" width="14" height="14" rx="3" fill="var(--cobalt)"/>
        <rect x="28" y="12" width="14" height="14" rx="3" fill="var(--teal)"/>
        <rect x="10" y="31" width="14" height="14" rx="3" fill="var(--indigo)"/>
        <rect x="28" y="31" width="14" height="14" rx="3" fill="var(--amber)"/>
        <rect x="10" y="50" width="14" height="14" rx="3" fill="var(--teal)"/>
        <rect x="28" y="50" width="14" height="14" rx="3" fill="var(--cobalt)"/>
        <path d="M48 38 H72" stroke="var(--teal)" stroke-width="2.5" stroke-dasharray="4 3"/>
        <rect x="76" y="20" width="30" height="38" rx="6" fill="var(--teal)"/>
      </svg>`;
    case "BD_PAY_3": // 外包发薪三级门禁链
      return `<svg viewBox="0 0 116 78" fill="none">
        <rect x="8" y="24" width="24" height="30" rx="5" fill="var(--cobalt)"/>
        <path d="M34 39 H44" stroke="var(--teal)" stroke-width="2.5"/>
        <rect x="46" y="24" width="24" height="30" rx="5" fill="var(--teal)"/>
        <path d="M72 39 H82" stroke="var(--teal)" stroke-width="2.5"/>
        <rect x="84" y="20" width="24" height="38" rx="6" fill="var(--amber)"/>
      </svg>`;
    default: // BD_PAY_4 四象限津贴核算台
      return `<svg viewBox="0 0 116 78" fill="none">
        <rect x="14" y="10" width="40" height="26" rx="5" fill="var(--cobalt)"/>
        <rect x="60" y="10" width="42" height="26" rx="5" fill="var(--teal)"/>
        <rect x="14" y="42" width="40" height="26" rx="5" fill="var(--indigo)"/>
        <rect x="60" y="42" width="42" height="26" rx="5" fill="var(--amber)"/>
      </svg>`;
  }
}

/* ── 三大模块下的实盘业务看板目录（已清理无用占位看板，仅保留真数据/直连工具看板） ── */
export const MODULE_BOARDS = {
  rec: [
    {
      id: "BD_REC_1",
      name: "招聘漏斗与HC交付看板",
      desc: "外聘与内聘各环节转化进度及待到岗跟进",
      nodes: ["S04", "S51", "S52", "S53", "S54", "S55", "S56", "S57", "H32"],
    },
    {
      id: "BD_REC_4",
      name: "灵活用工 HC 与招聘周期预估看板",
      desc: "直连 HR Workforce：人力 HC 预估、自有/外包/兼职配比与招聘周期测算",
      nodes: ["S03", "S41", "S56", "H21", "H23"],
    },
  ],
  er: [
    {
      id: "BD_ER_1",
      name: "红黄绿劳动风险监控看板",
      desc: "违纪、一票否、工伤与三期员工风险分级跟进",
      nodes: ["S03", "S17", "S18", "S19", "S21", "S30", "S31", "H28", "P02"],
    },
    {
      id: "BD_ER_3",
      name: "人员流失预警分析看板",
      desc: "绩效月新员工各阶段留存与四类离职原因统计",
      nodes: ["S01", "S03", "S19", "P06"],
    },
  ],
  pay: [
    {
      id: "BD_PAY_1",
      name: "人力成本分析与预估看板",
      desc: "直连 HR Workforce：自然月人力成本分析、费用中心下钻与未来成本预估",
      nodes: ["S15", "S16", "S28", "S41", "S45", "H01", "H21", "H22", "H23", "H24", "P15"],
    },
  ],
};

/* ── 数据质量异常明细渲染器（列出具体重复工号、不在花名册工号、空工号与格式错误行） ── */
function renderQualityAlertBlock(quality, code = "", period = "", showExportBtn = false, masked = false) {
  if (!quality || !quality.total_issues) return "";
  const dups = quality.duplicate_ids || [];
  const unm = quality.unmatched_roster || [];
  const emp = quality.empty_ids || [];
  const fmts = quality.format_errors || [];

  return `
    <div class="quality-alert-box">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span class="mod-badge mod-badge-att">发现 ${quality.total_issues} 处待核对项</span>
          ${quality.duplicate_count ? `<span style="font-size:12.5px;font-weight:650">重复工号 ${quality.duplicate_count} 人</span>` : ""}
          ${quality.unmatched_count ? `<span style="font-size:12.5px;font-weight:650">不在花名册 ${quality.unmatched_count} 条</span>` : ""}
          ${quality.empty_id_count ? `<span style="font-size:12.5px;font-weight:650">漏填工号 ${quality.empty_id_count} 行</span>` : ""}
          ${quality.format_error_count ? `<span style="font-size:12.5px;font-weight:650">格式异常 ${quality.format_error_count} 处</span>` : ""}
        </div>
        ${showExportBtn && code ? `
          <a href="/api/platform/export-issues?code=${esc(code)}&period=${encodeURIComponent(period)}${masked ? "&masked=1" : ""}" class="btn" style="height:28px;padding:0 10px;font-size:12px">
            ${icon("download")}导出异常清单 (.xlsx)
          </a>
        ` : ""}
      </div>

      <div class="quality-issue-chips">
        ${dups.slice(0, 8).map(d => `<span class="quality-chip is-warn">重复：${esc(d.emp_id)} ${esc(d.name)}（第 ${esc((d.rows || []).slice(0, 3).join(","))} 行）</span>`).join("")}
        ${unm.slice(0, 8).map(u => `<span class="quality-chip">未见花名册：第 ${u.row_num} 行 ${esc(u.emp_id)} ${esc(u.name)}</span>`).join("")}
        ${emp.slice(0, 6).map(x => `<span class="quality-chip">空工号：第 ${x.row_num} 行 ${esc(x.name)}</span>`).join("")}
        ${fmts.slice(0, 6).map(f => `<span class="quality-chip is-warn">第 ${f.row_num} 行 ${esc(f.issue)}</span>`).join("")}
      </div>
    </div>
  `;
}

/* ── 12 张看板主体内容（接入中央数据库实时比例与点击下钻明细） ── */
function renderBespokeBoardBody(board, liveInfo = {}, showLive = false) {
  const ch = (showLive && liveInfo?.chart) ? liveInfo.chart : {};
  const drills = (showLive && liveInfo?.drills) ? liveInfo.drills : {};
  const drillAttr = key => (drills[key] ? `data-board-drill="${esc(key)}" style="cursor:pointer" title="点击查看人员明细"` : "");

  switch (board.id) {
    case "BD_REC_1": {
      const stages = ch.funnel || [
        { key: "req", label: "1. 岗位需求发布", pct: 100, desc: "汇总外聘需求(S51) 与内聘需求(S54)", count: "需求汇总" },
        { key: "res", label: "2. 渠道简历初筛", pct: 78, desc: "汇总猎聘、BOSS、供应商推荐与内部报名简历", count: "简历筛选" },
        { key: "iv", label: "3. 群面/复试到场", pct: 56, desc: "对接飞书批量叫号面试系统(T07) 签到记录", count: "面试签到" },
        { key: "offer", label: "4. Offer 发放确认", pct: 38, desc: "关联 offer明细表(S04)，跟进待入职意向", count: "待入职" },
        { key: "join", label: "5. 实际入职到岗", pct: 30, desc: "对照入职明细(S53) 与花名册核对到岗", count: "到岗核对" },
      ];
      const colors = ["var(--cobalt)", "var(--teal)", "#0E8A84", "var(--indigo)", "var(--amber)"];

      return `
        <div class="board-bottom-split anim-in" style="--i:2;margin-bottom:18px">
          <div class="white-card">
            <div class="white-card-head">
              <h3>招聘各环节转化进度（外聘 + 内聘）</h3>
              ${showLive ? `<span class="tag-soft">点击环节可看明细</span>` : ""}
            </div>
            <div class="funnel-stage-stack">
              ${stages.map((st, idx) => `
                <div class="funnel-stage-row ${drills[st.key] ? "is-drillable" : ""}" ${drillAttr(st.key)}>
                  <div style="font-weight:700;font-size:13px">${esc(st.label)}</div>
                  <div class="funnel-mid-col">
                    <div class="funnel-bar-track">
                      <div class="funnel-bar-fill" style="width:${st.pct}%;background:${colors[idx] || "var(--teal)"}"></div>
                    </div>
                    <div class="funnel-desc-text">${esc(st.desc)}</div>
                  </div>
                  <div style="text-align:right"><span class="${showLive ? "mint-pill" : "tag-soft"}">${esc(st.count)}</span></div>
                </div>
              `).join("")}
            </div>
          </div>

          <div class="white-card">
            <div class="white-card-head">
              <h3>招聘渠道分工与超期岗位提醒</h3>
            </div>
            <div class="rule-row-list">
              <div class="rule-row">
                <div class="rule-row-left">
                  <span class="avatar-char">外</span>
                  <div>
                    <div style="font-weight:700">外部社招与供应商补员</div>
                    <div style="font-size:12px;color:var(--fg-secondary)">一线队列日常扩编，按周核对缺口与到岗人数</div>
                  </div>
                </div>
                <span class="mod-badge mod-badge-rec">社招 / 外包</span>
              </div>
              <div class="rule-row">
                <div class="rule-row-left">
                  <span class="avatar-char">内</span>
                  <div>
                    <div style="font-weight:700">内部竞聘与员工内推</div>
                    <div style="font-size:12px;color:var(--fg-secondary)">连接海报编辑器、飞书内聘报名及满 90 天内推激励</div>
                  </div>
                </div>
                <span class="mod-badge mod-badge-pay">内聘 / 内推</span>
              </div>
              <div class="rule-row">
                <div class="rule-row-left">
                  <span class="avatar-char">警</span>
                  <div>
                    <div style="font-weight:700">超期未招满队列提醒</div>
                    <div style="font-size:12px;color:var(--fg-secondary)">标记开放超过标准周期仍未补齐人数的急缺队列</div>
                  </div>
                </div>
                <span class="mod-badge mod-badge-att">超期跟进</span>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    case "BD_REC_2": {
      const vendors = ch.vendors || [
        { key: "ven_甲", name: "示例供应商甲", sub: "主力综合客服队列", dims: [{ label: "需求响应速度", val: "92%", pct: 92, color: "var(--teal)" }, { label: "批次到岗率", val: "86%", pct: 86, color: "var(--cobalt)" }, { label: "90天新人留存", val: "78%", pct: 78, color: "var(--indigo)" }, { label: "无违纪合规率", val: "94%", pct: 94, color: "var(--teal)" }] },
        { key: "ven_乙", name: "示例供应商乙", sub: "酒店与专项服务队列", dims: [{ label: "需求响应速度", val: "88%", pct: 88, color: "var(--teal)" }, { label: "批次到岗率", val: "84%", pct: 84, color: "var(--cobalt)" }, { label: "90天新人留存", val: "81%", pct: 81, color: "var(--indigo)" }, { label: "无违纪合规率", val: "90%", pct: 90, color: "var(--teal)" }] },
        { key: "ven_丙", name: "示例供应商丙", sub: "国际与多语种服务线", dims: [{ label: "需求响应速度", val: "85%", pct: 85, color: "var(--teal)" }, { label: "批次到岗率", val: "79%", pct: 79, color: "var(--cobalt)" }, { label: "90天新人留存", val: "76%", pct: 76, color: "var(--indigo)" }, { label: "无违纪合规率", val: "92%", pct: 92, color: "var(--teal)" }] },
        { key: "ven_丁", name: "示例供应商丁", sub: "高峰期弹性补充队列", dims: [{ label: "需求响应速度", val: "90%", pct: 90, color: "var(--teal)" }, { label: "批次到岗率", val: "82%", pct: 82, color: "var(--cobalt)" }, { label: "90天新人留存", val: "74%", pct: 74, color: "var(--amber)" }, { label: "无违纪合规率", val: "88%", pct: 88, color: "var(--teal)" }] },
      ];
      return `
        <section class="vendor-race-grid anim-in" style="--i:2">
          ${vendors.map(v => `
            <div class="vendor-score-card ${drills[v.key] ? "is-drillable" : ""}" ${drillAttr(v.key)}>
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px">
                <div>
                  <h3 style="margin:0;font-size:16.5px;font-weight:750">${esc(v.name)}</h3>
                  <div style="font-size:12px;color:var(--fg-muted);margin-top:2px">${esc(v.sub)}</div>
                </div>
                ${drills[v.key] ? `<span class="tag-soft" style="font-size:11px">看明细</span>` : ""}
              </div>
              <div style="display:flex;flex-direction:column;gap:9px;margin-top:4px">
                ${v.dims.map(d => `
                  <div class="vendor-dim-row">
                    <div style="display:flex;justify-content:space-between"><span>${esc(d.label)}</span><span style="color:var(--fg-muted);font-variant-numeric:tabular-nums">${esc(d.val)}</span></div>
                    <div class="mini-meter"><span style="width:${d.pct}%;background:${d.color}"></span></div>
                  </div>
                `).join("")}
              </div>
            </div>
          `).join("")}
        </section>
      `;
    }

    case "BD_REC_3":
      return `
        <section class="white-card anim-in" style="--i:2;margin-bottom:18px">
          <div class="white-card-head">
            <h3>管培生五个培养阶段跟进</h3>
          </div>
          <div class="mt-stepper-grid">
            ${[
              ["阶段 01", "入职建档与导师分配", "登记管培生入职明细表(S58)，分配带教导师并建档(H33)", false],
              ["阶段 02", "一线业务集训跟听", "熟悉客诉与服务规范，完成首月带训考核", false],
              ["阶段 03", "首轮业务队列轮岗", "记录原队列与轮入队列目标，到期前 7 天提醒(H35)", true],
              ["阶段 04", "二轮跨部门轮岗", "结合月度绩效表(S38) 与定期 BP 访谈记录(H37) 跟进", true],
              ["阶段 05", "定岗答辩与复盘", "汇总同届绩效排名与导师评语，整理复盘记录(P18)", false],
            ].map(([step, title, desc, hi]) => `
              <div class="mt-step-node ${hi ? "is-highlight" : ""}">
                <div style="font-family:var(--font-mono);font-size:11.5px;font-weight:700;color:var(--teal-ink)">${esc(step)}</div>
                <div style="font-weight:750;font-size:14px;margin:5px 0 6px">${esc(title)}</div>
                <div style="font-size:12px;color:var(--fg-secondary);line-height:1.5">${esc(desc)}</div>
              </div>
            `).join("")}
          </div>
        </section>
      `;

    case "BD_REC_4": {
      if (showLive && !ch.total_hc) return `
        <section class="white-card anim-in" style="--i:2;padding:20px">
          <h3>用工结构数据待补</h3>
          <p>当前角色可查看招聘模块。使用参考口径可体验预算测算。</p>
        </section>`;
      const ownPct = ch.own_pct ?? 55;
      const outPct = ch.out_pct ?? 35;
      const ptPct = ch.pt_pct ?? Math.max(0, 100 - ownPct - outPct);
      const totalHc = ch.total_hc || 100;
      const ownAvg = 10500;
      const outAvg = 6800;
      const estBudget = Math.round(totalHc * (ownPct / 100 * ownAvg + outPct / 100 * outAvg + ptPct / 100 * 3200));

      return `
        <section class="white-card anim-in" style="--i:2;margin-bottom:18px" id="flex-sandbox-card"
                 data-total-hc="${totalHc}" data-own-avg="${ownAvg}" data-out-avg="${outAvg}">
          <div class="white-card-head">
            <h3>自有、外包、兼职人数比例与预算测算</h3>
            ${showLive ? `<span class="mint-pill">已按当前 ${totalHc} 名已分类在册员工初始化${ch.unclassified_hc ? ` · ${ch.unclassified_hc} 人待分类` : ""}</span>` : ""}
          </div>

          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;margin-bottom:8px">
            <label style="font-size:13px;font-weight:600">
              自有员工占比：<strong id="lbl-own-pct">${ownPct}%</strong>
              <input type="range" id="slider-flex-own" min="0" max="100" value="${ownPct}" style="width:100%;margin-top:6px;accent-color:var(--cobalt)">
            </label>
            <label style="font-size:13px;font-weight:600">
              外包人员占比：<strong id="lbl-out-pct">${outPct}%</strong>（兼职 <strong id="lbl-pt-pct">${ptPct}%</strong>）
              <input type="range" id="slider-flex-out" min="0" max="100" value="${outPct}" style="width:100%;margin-top:6px;accent-color:var(--teal)">
            </label>
          </div>

          <div class="stacked-mix-bar">
            <div class="stacked-seg" id="seg-flex-own" style="width:${ownPct}%;background:var(--cobalt)">${ownPct >= 16 ? `自有 ${ownPct}%` : ""}</div>
            <div class="stacked-seg" id="seg-flex-out" style="width:${outPct}%;background:var(--teal)">${outPct >= 16 ? `外包 ${outPct}%` : ""}</div>
            <div class="stacked-seg" id="seg-flex-pt" style="width:${ptPct}%;background:var(--amber)">${ptPct >= 16 ? `兼职 ${ptPct}%` : ""}</div>
          </div>

          <div class="mix-legend-row">
            <span class="mix-legend-item"><span class="mix-legend-dot" style="background:var(--cobalt)"></span><strong id="mix-leg-own">自有员工 ${ownPct}%</strong></span>
            <span class="mix-legend-item"><span class="mix-legend-dot" style="background:var(--teal)"></span><strong id="mix-leg-out">外包人员 ${outPct}%</strong></span>
            <span class="mix-legend-item"><span class="mix-legend-dot" style="background:var(--amber)"></span><strong id="mix-leg-pt">兼职人员 ${ptPct}%</strong></span>
          </div>

          <div class="dim-quad-grid" style="margin-bottom:0;margin-top:10px">
            <div class="dim-stat-card">
              <span class="sq-icon sq-icon-cobalt">${icon("er")}</span>
              <div><h3>自有员工</h3><p>人均月成本参考 ¥${ownAvg.toLocaleString("zh-CN")}</p></div>
            </div>
            <div class="dim-stat-card">
              <span class="sq-icon">${icon("package")}</span>
              <div><h3>外包人员</h3><p>人均结算单价参考 ¥${outAvg.toLocaleString("zh-CN")}</p></div>
            </div>
            <div class="dim-stat-card">
              <span class="sq-icon sq-icon-amber">${icon("pay")}</span>
              <div><h3>按参考单价测算月度预算</h3><p id="lbl-flex-budget">按 ${totalHc} 人规模估算约 ¥${estBudget.toLocaleString("zh-CN")} / 月</p></div>
            </div>
            <div class="dim-stat-card">
              <span class="sq-icon sq-icon-indigo">${icon("board")}</span>
              <div><h3>补员提前天数模拟</h3><p id="lbl-flex-lead">核心岗位建议提前约 ${Math.round(ownPct * 0.35 + outPct * 0.22 + 4)} 天启动招聘</p></div>
            </div>
          </div>
        </section>
      `;
    }

    case "BD_ER_1":
      return `
        <section class="traffic-pods-grid anim-in" style="--i:2">
          <div class="traffic-pod pod-red ${drills.risk_red ? "is-drillable" : ""}" ${drillAttr("risk_red")}>
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="font-size:15.5px;color:#A6281B">人工确认红灯</strong>
              <span class="tag-soft">${showLive ? `${ch.red_cnt ?? 0} 人` : "ER 与法务会签"}</span>
            </div>
            <p style="font-size:12.5px;color:var(--fg-secondary);margin:8px 0">登记 ER 与法务会签依据后，当前风险等级显示为红灯。</p>
          </div>

          <div class="traffic-pod pod-yellow ${drills.risk_yellow ? "is-drillable" : ""}" ${drillAttr("risk_yellow")}>
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="font-size:15.5px;color:var(--amber)">黄灯预警</strong>
              <span class="mod-badge mod-badge-att">${showLive ? `${ch.yellow_cnt ?? 0} 人` : "近 12 个月累计"}</span>
            </div>
            <p style="font-size:12.5px;color:var(--fg-secondary);margin:8px 0">严重违纪至少 1 次、较重至少 2 次或一般至少 4 次。一票否进入升红复核。</p>
            ${showLive && drills.risk_review ? `<button type="button" class="btn" ${drillAttr("risk_review")}>升红待复核 ${ch.review_cnt ?? 0} 人</button>` : ""}
          </div>

          <div class="traffic-pod pod-green ${drills.risk_green ? "is-drillable" : ""}" ${drillAttr("risk_green")}>
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="font-size:15.5px;color:var(--teal-ink)">绿灯提醒</strong>
              <span class="mod-badge mod-badge-rec">${showLive ? `${ch.green_cnt ?? 0} 人 · 点看名单` : "主管面谈"}</span>
            </div>
            <p style="font-size:12.5px;color:var(--fg-secondary);margin:8px 0">滚动期内未达到黄灯阈值的有效违纪，提醒队列主管及时约谈。</p>
            <div style="font-size:12px;color:var(--fg-muted)">按已确认离职记录（S19）归档</div>
          </div>

          <div class="traffic-pod pod-shield ${drills.risk_mat ? "is-drillable" : ""}" ${drillAttr("risk_mat")}>
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="font-size:15.5px;color:var(--indigo)">三期员工保护标注</strong>
              <span class="mod-badge mod-badge-er">${showLive ? `${ch.maternity_cnt ?? 0} 人 · 点看名单` : "只做提醒"}</span>
            </div>
            <p style="font-size:12.5px;color:var(--fg-secondary);margin:8px 0">计算孕期、产期、哺乳期阶段并加提醒标识，避免排班或人事处理违规。</p>
            <div style="font-size:12px;color:var(--fg-muted)">三期信息记录(S21)</div>
          </div>
        </section>

        <section class="white-card anim-in" style="--i:3;margin-bottom:18px">
          <div class="white-card-head">
            <h3>风险事件四级跟进分工</h3>
          </div>
          <div class="escalation-chain">
            <div class="esc-node"><strong>1. 队列 HRBP</strong><div style="font-size:12px;color:var(--fg-secondary);margin-top:4px">接收绿灯与黄灯提醒，配合业务主管完成面谈与日常跟进</div></div>
            <div class="esc-node"><strong>2. 成都 ER 专员</strong><div style="font-size:12px;color:var(--fg-secondary);margin-top:4px">核实违纪材料，把关三期、工伤与长病假医疗期规定</div></div>
            <div class="esc-node"><strong>3. HRBP TL</strong><div style="font-size:12px;color:var(--fg-secondary);margin-top:4px">审批跨部门调岗、协商解除方案及红灯升级确认</div></div>
            <div class="esc-node"><strong>4. 集团法务</strong><div style="font-size:12px;color:var(--fg-secondary);margin-top:4px">处理仲裁诉讼与重大争议个案</div></div>
          </div>
        </section>
      `;

    case "BD_ER_2":
      return `
        <section class="white-card anim-in" style="--i:2;margin-bottom:18px">
          <div class="white-card-head">
            <h3>花名册、人员明细与职场归属核对（「离册 ≠ 离职」规则）</h3>
            ${showLive ? `<span class="tag-soft">点击右侧状态卡片可查看对应人员名单</span>` : `<span class="tag-soft">主键：工号 Q 编号</span>`}
          </div>
          <div class="topo-merge-grid">
            <div class="topo-stack">
              <div class="topo-box"><strong>1. HR系统花名册 (S03) ${showLive ? `· ${ch.s03_cnt ?? 0}人` : ""}</strong><div style="font-size:12px;color:var(--fg-secondary)">人事部门、司龄、合同主体（每月13日快照）</div></div>
              <div class="topo-box"><strong>2. 星图人员明细表 (S02) ${showLive ? `· ${ch.s02_cnt ?? 0}人` : ""}</strong><div style="font-size:12px;color:var(--fg-secondary)">实际业务线、排班队列、技能组与坐席工号</div></div>
              <div class="topo-box ${drills.er2_diff ? "is-drillable" : ""}" ${drillAttr("er2_diff")}><strong>3. 架构主管比对 ${showLive ? `· 差异 ${ch.org_diff_cnt ?? 0} 处` : "(S28/S29)"}</strong><div style="font-size:12px;color:var(--fg-secondary)">对比花名册与人员明细部门、队列及主管是否一致</div></div>
            </div>
            <div style="font-size:20px;color:var(--teal);font-weight:750">➔</div>
            <div class="topo-hub-center">
              <div style="font-size:16px;font-weight:750;color:var(--teal-ink)">员工总表 (P01)</div>
              <p style="font-size:12.5px;color:var(--fg-secondary);margin:8px 0 0">打通人事关系与实际排班队列，自动识别离册未办离职人员</p>
            </div>
            <div style="font-size:20px;color:var(--teal);font-weight:750">➔</div>
            <div class="topo-stack">
              <div class="topo-box ${drills.er2_active ? "is-drillable" : ""}" ${drillAttr("er2_active")}><span class="mod-badge mod-badge-rec" style="margin-bottom:4px">当前在册 ${showLive ? `· ${ch.active_cnt ?? 0} 人` : ""}</span><div style="font-size:12px;color:var(--fg-secondary)">最新花名册在列，正常排班与计薪</div></div>
              <div class="topo-box ${drills.er2_unverified ? "is-drillable" : ""}" ${drillAttr("er2_unverified")}><span class="mod-badge mod-badge-att" style="margin-bottom:4px">离册待核实 ${showLive ? `· ${ch.unverified_cnt ?? 0} 人` : ""}</span><div style="font-size:12px;color:var(--fg-secondary)">从连续花名册识别，点击名单记录核验结论</div></div>
              ${showLive && ch.transfer_cnt ? `<div class="topo-box is-drillable" ${drillAttr("er2_transfer")}><strong>转出本地范围 · ${ch.transfer_cnt} 人</strong></div>` : ""}
              <div class="topo-box ${drills.er2_sep ? "is-drillable" : ""}" ${drillAttr("er2_sep")}><span class="mod-badge mod-badge-pay" style="margin-bottom:4px">已确认离职 ${showLive ? `· ${ch.sep_cnt ?? 0} 人` : ""}</span><div style="font-size:12px;color:var(--fg-secondary)">已在离职登记表(S19) 核对到最后工作日</div></div>
            </div>
          </div>
        </section>
      `;

    case "BD_ER_3": {
      const reasons = ch.reasons || [
        { key: "sep_A", label: "A 类 · 个人与家庭原因", bar_w: 72, color: "var(--cobalt)", count: null, pct: null },
        { key: "sep_B", label: "B 类 · 岗位与排班原因", bar_w: 58, color: "var(--teal)", count: null, pct: null },
        { key: "sep_C", label: "C 类 · 薪资与外部机会", bar_w: 44, color: "var(--amber)", count: null, pct: null },
        { key: "sep_D", label: "D 类 · 培训未过与违纪解除", bar_w: 26, color: "var(--indigo)", count: null, pct: null },
      ];
      return `
        <div class="board-bottom-split anim-in" style="--i:2;margin-bottom:18px">
          <div class="white-card">
            <div class="white-card-head">
              <h3>绩效月出数依据</h3>
              <span class="tag-soft">${esc(ch.status || "上月 13 日至当月 12 日")}</span>
            </div>
            <div class="topo-stack" style="gap:10px;margin-top:10px">
              <div class="topo-box"><strong>期初在册 ${ch.open_count ?? "—"} 人</strong><div>${esc(ch.start_day || "上月 13 日快照")}</div></div>
              <div class="topo-box"><strong>期末在册 ${ch.close_count ?? "—"} 人</strong><div>${esc(ch.close_day || "当月 13 日快照")}</div></div>
              <div class="topo-box ${drills.sep_pending ? "is-drillable" : ""}" ${drillAttr("sep_pending")}><strong>离册待核验 ${ch.pending_count ?? "—"} 人</strong><div>按最后工作日归期 · 期初和期末在册人数取平均</div></div>
            </div>
          </div>

          <div class="white-card">
            <div class="white-card-head">
              <h3>离职原因 A/B/C/D 四类统计 ${showLive ? `（共 ${ch.total_sep ?? 0} 人）` : ""}</h3>
              ${showLive ? `<span class="tag-soft">点击条形看名单</span>` : ""}
            </div>
            <div style="display:flex;flex-direction:column;gap:14px;margin-top:8px">
              ${reasons.map(r => `
                <div class="${drills[r.key] ? "is-drillable" : ""}" ${drillAttr(r.key)} style="padding:4px 6px;border-radius:8px;${drills[r.key] ? "cursor:pointer" : ""}">
                  <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:650;margin-bottom:5px">
                    <span>${esc(r.label)}</span>
                    ${r.count !== null ? `<span style="color:var(--teal-ink);font-variant-numeric:tabular-nums">${r.count} 人（${r.pct}%）</span>` : ""}
                  </div>
                  <div class="mini-meter" style="height:10px"><span style="width:${r.bar_w}%;background:${r.color}"></span></div>
                </div>
              `).join("")}
            </div>
          </div>
        </div>
      `;
    }

    case "BD_ER_4":
      return `
        <div class="board-bottom-split anim-in" style="--i:2;margin-bottom:18px">
          <div class="white-card">
            <div class="white-card-head">
              <h3>人才盘点九宫格（绩效 × 潜力）</h3>
            </div>
            <div class="nine-box-matrix">
              <div class="nine-cell cell-core"><strong>高潜力 · 绩效中</strong><span style="font-size:11.5px;color:var(--fg-secondary)">安排导师针对性带教辅导</span></div>
              <div class="nine-cell cell-star"><strong>高潜力 · 绩效良</strong><span style="font-size:11.5px;color:var(--fg-secondary)">纳入储备大主管名单(S35)</span></div>
              <div class="nine-cell cell-star"><strong>高潜力 · 绩效优</strong><span style="font-size:11.5px;color:var(--teal-ink)">窗口期优先考虑晋升管理岗(P03)</span></div>
              <div class="nine-cell"><strong>中潜力 · 绩效待提升</strong><span style="font-size:11.5px;color:var(--fg-secondary)">明确短期业务改进目标</span></div>
              <div class="nine-cell cell-core"><strong>中潜力 · 绩效良</strong><span style="font-size:11.5px;color:var(--fg-secondary)">可推荐兼任带教师或内训师(S34)</span></div>
              <div class="nine-cell cell-star"><strong>中潜力 · 绩效优</strong><span style="font-size:11.5px;color:var(--fg-secondary)">优先纳入严投VIP或外包转自有</span></div>
              <div class="nine-cell cell-watch"><strong>低潜力 · 绩效偏低</strong><span style="font-size:11.5px;color:var(--amber)">跟进绩效改进计划(PIP)</span></div>
              <div class="nine-cell"><strong>低潜力 · 绩效良</strong><span style="font-size:11.5px;color:var(--fg-secondary)">稳定承接日常一线队列排班</span></div>
              <div class="nine-cell cell-core"><strong>低潜力 · 绩效优</strong><span style="font-size:11.5px;color:var(--fg-secondary)">熟悉复杂业务队列，适合经验分享</span></div>
            </div>
          </div>

          <div class="white-card">
            <div class="white-card-head">
              <h3>晋升资格核对与外包转自有</h3>
            </div>
            <div class="rule-row-list">
              <div class="rule-row">
                <div class="rule-row-left">
                  <span class="avatar-char">晋</span>
                  <div><div style="font-weight:700">窗口期晋升资格核对</div><div style="font-size:12px;color:var(--fg-secondary)">核对人才盘点(S36)、支撑/管理岗名单(S32) 与违纪记录</div></div>
                </div>
                <span class="mod-badge mod-badge-er">P03 窗口期晋升</span>
              </div>
              <div class="rule-row">
                <div class="rule-row-left">
                  <span class="avatar-char">储</span>
                  <div><div style="font-weight:700">储备大主管选拔汇总</div><div style="font-size:12px;color:var(--fg-secondary)">汇总 360 测评分数、近三次绩效成绩与集训表现</div></div>
                </div>
                <span class="mod-badge mod-badge-pay">P05 储备培养</span>
              </div>
              <div class="rule-row">
                <div class="rule-row-left">
                  <span class="avatar-char">转</span>
                  <div><div style="font-weight:700">外包转自有名单同步结算</div><div style="font-size:12px;color:var(--fg-secondary)">确认《转自有(P04)》生效日期后，同步扣减外包计薪天数</div></div>
                </div>
                <span class="mod-badge mod-badge-rec">同步 H19</span>
              </div>
            </div>
          </div>
        </div>
      `;

    case "BD_PAY_1": {
      const hFix = ch.h_fix ?? 62;
      const hVar = ch.h_var ?? 34;
      const hOut = ch.h_out ?? 48;
      const hRide = ch.h_ride ?? 18;
      const fmtAmt = v => (v !== undefined ? `¥${Number(v).toLocaleString("zh-CN", { maximumFractionDigits: 0 })}` : "");

      return `
        <div class="board-bottom-split anim-in" style="--i:2;margin-bottom:18px">
          <div class="white-card">
            <div class="white-card-head">
              <h3>自然月（1日—月末）人力成本构成</h3>
              ${showLive ? `<span class="tag-soft">点击柱体查看明细</span>` : ""}
            </div>
            <div class="waterfall-bars">
              <div class="wf-col ${drills.cost_own ? "is-drillable" : ""}" ${drillAttr("cost_own")}>
                ${showLive ? `<span class="wf-amt">${fmtAmt(ch.own_fix)}</span>` : ""}
                <div class="wf-bar" style="height:${hFix}%;background:var(--cobalt)"></div>
                <span style="font-size:12px;font-weight:600">自有固定薪资</span>
              </div>
              <div class="wf-col ${drills.cost_own ? "is-drillable" : ""}" ${drillAttr("cost_own")}>
                ${showLive ? `<span class="wf-amt">${fmtAmt(ch.own_var)}</span>` : ""}
                <div class="wf-bar" style="height:${hVar}%;background:var(--indigo)"></div>
                <span style="font-size:12px;font-weight:600">自有绩效津贴</span>
              </div>
              <div class="wf-col ${drills.cost_out ? "is-drillable" : ""}" ${drillAttr("cost_out")}>
                ${showLive ? `<span class="wf-amt">${fmtAmt(ch.out_tot)}</span>` : ""}
                <div class="wf-bar" style="height:${hOut}%;background:var(--teal)"></div>
                <span style="font-size:12px;font-weight:600">外包结算总计</span>
              </div>
              <div class="wf-col ${drills.cost_ride ? "is-drillable" : ""}" ${drillAttr("cost_ride")}>
                ${showLive ? `<span class="wf-amt">${fmtAmt(ch.ride_tot)}</span>` : ""}
                <div class="wf-bar" style="height:${hRide}%;background:var(--amber)"></div>
                <span style="font-size:12px;font-weight:600">高德企业用车</span>
              </div>
              <div class="wf-col">
                ${showLive ? `<span class="wf-amt" style="color:var(--teal-ink);font-weight:800">${fmtAmt(ch.grand_tot)}</span>` : ""}
                <div class="wf-bar" style="height:92%;background:linear-gradient(180deg,#076662,#0E847E)"></div>
                <span style="font-size:12px;font-weight:750;color:var(--teal-ink)">月度总成本</span>
              </div>
            </div>
          </div>

          <div class="white-card">
            <div class="white-card-head">
              <h3>月度成本汇报邮件内容 (P15)</h3>
              ${showLive && ch.email_draft ? `<button type="button" class="btn" style="height:28px;padding:0 10px;font-size:12px" data-copy-text="${esc(ch.email_draft)}">${icon("copy")}复制邮件正文</button>` : ""}
            </div>
            ${showLive && ch.email_draft ? `
              <pre style="margin:0;padding:14px 16px;border-radius:var(--radius-md);background:var(--surface-subtle);border:1px solid var(--border);white-space:pre-wrap;font-family:var(--font-sans);font-size:12.5px;line-height:1.65;color:var(--fg)">${esc(ch.email_draft)}</pre>
            ` : `
              <div style="padding:14px 16px;border-radius:var(--radius-md);background:var(--surface-subtle);border:1px solid var(--border);font-size:12.5px;line-height:1.65;color:var(--fg-secondary)">
                <div><strong style="color:var(--fg)">输出格式：</strong>邮件正文摘要 + 四张成本明细表合并工作簿</div>
                <div style="margin-top:8px"><strong style="color:var(--fg)">1. 人员与成本总表：</strong>统计自有与外包人数、总成本及环比增减；</div>
                <div><strong style="color:var(--fg)">2. 费用中心明细：</strong>各费用中心应发、社保公积金、外包服务费拆分；</div>
                <div><strong style="color:var(--fg)">3. 夜班打车费用：</strong>经打车审核工具核对后的用车费用汇总。</div>
              </div>
            `}
          </div>
        </div>
      `;
    }

    case "BD_PAY_2": {
      const counts = ch.p12_gate?.counts || {};
      return `
        <section class="white-card anim-in" style="--i:2;margin-bottom:18px">
          <div class="white-card-head">
            <h3>考勤周期（上月21日—当月20日）9 张计薪调整表合并导入</h3>
          </div>
          <div class="nine-merge-grid">
            <div class="nine-mini-cards">
              ${[
                ["H06", "1. 异常考勤处理", "漏提请假与打卡异常"],
                ["H07", "2. 旷工导入表", "对照违纪单核定旷工"],
                ["H08", "3. 翻班津贴表", "夜班与中班次数计算"],
                ["H10", "4. 三期表", "产假与哺乳假折算"],
                ["H17", "5. 系统计薪调整", "核对导入科目、金额与时数"],
                ["H12", "6. 去年年假/福利假", "结余假期折算补薪"],
                ["H13", "7. 半天补薪", "半天排班或入训折算"],
                ["H29", "8. 星钻津贴表", "星钻等级出勤折算"],
                ["H15", "9. 语言津贴", "核对语种与出勤折算"],
              ].map(([c, t, s]) => `
                <button type="button" class="nine-mini-item" data-open-node="${c}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
                    <span style="color:var(--teal-ink)">${esc(t)}</span>
                    ${showLive && counts[c] ? `<span class="mint-pill" style="padding:1px 6px;font-size:10.5px">${counts[c]}条</span>` : ""}
                  </div>
                  <div style="font-size:11.5px;color:var(--fg-muted);font-weight:450;margin-top:2px">${esc(s)}</div>
                </button>
              `).join("")}
            </div>
            <div style="font-size:22px;color:var(--teal);font-weight:750;text-align:center">➔</div>
            <div class="topo-hub-center">
              <div style="font-size:16px;font-weight:750;color:var(--teal-ink)">HR系统计薪导入包 (P12)</div>
              <p style="font-size:12.5px;color:var(--fg-secondary);margin:8px 0 12px">先用《班次&考勤校验工具》查漏提，再导出 9 表合并导入包</p>
              <a href="#/db?code=P12" class="btn">查看 P12 计薪交付 →</a>
            </div>
          </div>
        </section>
      `;
    }

    case "BD_PAY_3":
      return `
        <section class="gate-pipeline-grid anim-in" style="--i:2">
          ${[
            ["第 1 步", "H18", "确认发薪名单", "根据人员明细、离职表与架构表，核对当月应发薪外包人员名单。", showLive ? `${ch.h18_cnt ?? 0} 人` : "名单核对", false, "gate_h18"],
            ["第 2 步", "H19", "四家供应商账单核对", "汇总供应商原表(S41)、特殊底薪与转自有名单，按费用中心核对。", showLive ? (ch.h19_amt == null ? "待核对" : `¥${ch.h19_amt.toLocaleString("zh-CN")}`) : "账单对数", false, "gate_h19"],
            ["第 3 步", "H20", "生成外包预估账单", "在核对一致基础上叠加法定节假日三薪出勤，算出当月预估总账单。", showLive ? (ch.h20_amt == null ? "待核验" : `¥${ch.h20_amt.toLocaleString("zh-CN")}`) : "叠加三薪", false, "gate_h20"],
            ["第 4 步", "P14", "提交 OA 审批", "整理预估账单与员工住址等附件，打包生成财务 OA 结算申请表。", "导出附件", true, ""],
          ].map(([stage, code, title, desc, badge, isFinal, dKey]) => `
            <div class="gate-stage-card ${isFinal ? "is-final" : ""} ${dKey && drills[dKey] ? "is-drillable" : ""}" ${dKey ? drillAttr(dKey) : ""}>
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                  <span class="db-code-pill">${esc(stage)} · ${esc(code)}</span>
                  <span class="${showLive && !isFinal ? "mint-pill" : "tag-soft"}">${esc(badge)}</span>
                </div>
                <h3 style="margin:0 0 6px;font-size:16px;font-weight:750">${esc(title)}</h3>
                <p style="margin:0;font-size:12.5px;color:var(--fg-secondary);line-height:1.55">${esc(desc)}</p>
              </div>
              <div style="padding-top:10px;border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center">
                <a href="#/db?code=${code}" style="font-size:12.5px;font-weight:650;color:var(--teal-ink)">导入/查询 ${code} →</a>
              </div>
            </div>
          `).join("")}
        </section>
      `;

    default: // BD_PAY_4 队列人力与津贴绩效看板
      return `
        <div class="board-bottom-split anim-in" style="--i:2;margin-bottom:18px">
          <div class="white-card">
            <div class="white-card-head">
              <h3>四类岗位津贴核算 (P13)</h3>
            </div>
            <div class="styled-board-grid">
              ${[
                ["主管津贴 (H14)", "按主管津贴审批(S23) 与实际带队在岗天数折算，离职停发。", ch.h14],
                ["语言津贴 (H15)", "关联语测结果表(S43) 与新增名单(S25)，核对有效期与出勤。", ch.h15],
                ["严投VIP津贴 (H16)", "针对重点客诉与 VIP 专席队列，结合职级与在岗达标计算。", ch.h16],
                ["星钻津贴 (H29)", "在数据库维护星钻等级名单并按出勤系数计薪。", ch.h29],
              ].map(([t, d, cnt]) => `
                <div style="padding:14px 16px;border-radius:var(--radius-md);background:var(--surface-subtle);border:1px solid var(--border)">
                  <div style="display:flex;justify-content:space-between;align-items:center">
                    <div style="font-weight:750;font-size:14px;color:var(--fg)">${esc(t)}</div>
                    ${showLive && cnt ? `<span class="mint-pill">${cnt}条</span>` : ""}
                  </div>
                  <div style="font-size:12px;color:var(--fg-secondary);margin-top:5px;line-height:1.5">${esc(d)}</div>
                </div>
              `).join("")}
            </div>
          </div>

          <div class="white-card">
            <div class="white-card-head">
              <h3>每周人数周报与月度绩效花名册</h3>
            </div>
            <div class="rule-row-list">
              <div class="rule-row">
                <div class="rule-row-left">
                  <span class="avatar-char">周</span>
                  <div><div style="font-weight:700">每周队列人数周报 (T10)</div><div style="font-size:12px;color:var(--fg-secondary)">读取花名册与人员明细，按队列生成人数周报</div></div>
                </div>
                <span class="tag-soft">${showLive && ch.s03_cnt ? `在册 ${ch.s03_cnt} 人` : "每周更新"}</span>
              </div>
              <div class="rule-row">
                <div class="rule-row-left">
                  <span class="avatar-char">绩</span>
                  <div><div style="font-weight:700">绩效花名册汇总表 (P16)</div><div style="font-size:12px;color:var(--fg-secondary)">合并绩效底表、离职表、转岗表与带教加分名单</div></div>
                </div>
                <span class="mod-badge mod-badge-pay">每月13日后</span>
              </div>
              <div class="rule-row">
                <div class="rule-row-left">
                  <span class="avatar-char">卡</span>
                  <div><div style="font-weight:700">支撑岗请假与大主管打卡核对 (H26)</div><div style="font-size:12px;color:var(--fg-secondary)">核对休假记录(S12) 与打卡记录(S13)</div></div>
                </div>
                <span class="tag-soft">考勤核对</span>
              </div>
            </div>
          </div>
        </div>
      `;
  }
}

/* ── 19 款日常小工具：所属模块与简明用途 ── */
export const TOOL_META = {
  T01: { modTag: "薪酬模块", modFilter: "pay", oneLiner: "自动核对夜班打车时间与备案住址" },
  T02: { modTag: "员工关系", modFilter: "er", oneLiner: "统计孕期、产期、哺乳期阶段与到期日" },
  T03: { modTag: "员工关系", modFilter: "er", oneLiner: "按日期批量导出 Outlook 邮件与附件" },
  T04: { modTag: "全职能通用", modFilter: "common", oneLiner: "一键识别姓名、工号、手机并跨表脱敏" },
  T05: { modTag: "员工关系", modFilter: "er", oneLiner: "比对花名册与人员明细的部门及主管差异" },
  T06: { modTag: "员工关系", modFilter: "er", oneLiner: "汇总违纪与三期记录并生成风险分级" },
  T07: { modTag: "招聘模块", modFilter: "rec", oneLiner: "群面现场候选人签到排队与实时叫号" },
  T08: { modTag: "薪酬模块", modFilter: "pay", oneLiner: "汇总自有、外包、打车费用与汇报邮件" },
  T09: { modTag: "薪酬模块", modFilter: "pay", oneLiner: "合并绩效底表、离职、转岗与带教名单" },
  T10: { modTag: "薪酬模块", modFilter: "pay", oneLiner: "按队列归属汇总每周在册人数与架构" },
  T11: { modTag: "招聘模块", modFilter: "rec", oneLiner: "核对新员工满 90 天在职与内推发卡名单" },
  T12: { modTag: "招聘模块", modFilter: "rec", oneLiner: "跟进管培生档案、轮岗进度与绩效排名" },
  T13: { modTag: "招聘模块", modFilter: "rec", oneLiner: "在线修改招聘文案并生成高清宣传海报" },
  T14: { modTag: "薪酬模块", modFilter: "pay", oneLiner: "查询法定三薪节假日并核对出勤时数" },
  T15: { modTag: "招聘模块", modFilter: "rec", oneLiner: "汇总四家外包供应商入职人数与结算账单" },
  T16: { modTag: "全职能通用", modFilter: "common", oneLiner: "管理全套 114 张标准模板与本机数据库" },
  T17: { modTag: "全职能通用", modFilter: "common", oneLiner: "测算自有、外包、兼职比例与补员周期" },
  T18: { modTag: "考勤模块", modFilter: "att", oneLiner: "校验综合工时排班班次与漏提请假记录" },
  T19: { modTag: "考勤模块", modFilter: "att", oneLiner: "交叉核对年假台账余额与请假申请单" },
  T20: { modTag: "薪酬模块", modFilter: "pay", oneLiner: "A/B 两版 Excel 花名册或账单逐行逐列差异比对" },
  T21: { modTag: "考勤模块", modFilter: "att", oneLiner: "武汉职场考勤原始表导入、异常校验与月度考勤核算" },
  T22: { modTag: "薪酬模块", modFilter: "pay", oneLiner: "武汉职场薪资绩效离线核算客户端（含官方 Windows 安装包）" },
  T23: { modTag: "人才发展", modFilter: "er", oneLiner: "南通职场 93 列全息人才档案、组织架构树与管理配比工作台" },
};

export const MOD_HEADER_INFO = {
  rec: {
    name: "招聘模块",
    iconCls: "",
  },
  er: {
    name: "员工关系模块",
    iconCls: "sq-icon-indigo",
  },
  pay: {
    name: "薪酬模块",
    iconCls: "sq-icon-amber",
  },
  talent: {
    name: "组织与人才发展",
    iconCls: "",
  },
  tools: {
    name: "小工具汇总中心",
    iconCls: "sq-icon-cobalt",
  },
};

/* ==========================================================================
   L1 主页：Editorial 工作台（轻页头 + 左列先读进度再看分布 + 右列 2×2 指标与灰绿井槽分栏）
   ========================================================================== */
/* ── 北京总部老板页：成都 · 南通 · 武汉三地人力经营汇总视图（纯只读汇总，无需单独导入北京数据） ── */
export function renderHqExecutiveView(boot, hq) {
  const t = hq?.totals || {};
  const cities = hq?.cities || [];
  const mergedBu = hq?.merged_bu || [];
  const mergedTen = hq?.merged_tenure || [];
  const mgr = hq?.merged_manage || { manager: 0, senior: 0, supervisor: 0, staff: 0 };
  const totalActive = Number(t.active_headcount || 0);
  const ownPct = totalActive > 0 ? ((Number(t.own_count || 0) / totalActive) * 100).toFixed(1) : "0.0";
  const outPct = totalActive > 0 ? ((Number(t.outsource_count || 0) / totalActive) * 100).toFixed(1) : "0.0";
  const maxBu = Math.max(1, ...mergedBu.map(x => Number(x.value || 0)));
  const maxTen = Math.max(1, ...mergedTen.map(x => Number(x.value || 0)));

  return `
    <header class="ed-header anim-in" style="--i:0">
      <div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <h1 style="margin:0">服务中心三地人力总览</h1>
          <span class="mint-pill">北京总部 · 老板汇总视图（只读）</span>
        </div>
      </div>
      <div class="ed-actions">
        ${cities.map(c => `
          <button type="button" class="btn ${c.has_data ? "" : "is-muted"}" data-hq-switch-city="${esc(c.city)}">
            ${esc(c.label)} (${c.active_headcount}人) →
          </button>
        `).join("")}
      </div>
    </header>

    <!-- 第 1 行：三地合盘核心 KPI -->
    <section class="ed-kpi-row anim-in" style="--i:0.5;grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:16px">
      <div class="ed-kpi-card">
        <div class="ed-card-top">
          <span class="ed-card-label">三地在职总人数</span>
          <span class="mint-pill">已接入 ${t.ready_cities || 0}/${t.total_cities || 3} 地</span>
        </div>
        <div class="ed-kpi-num-row">
          <span class="ed-kpi-num">${totalActive}</span>
          <span class="ed-kpi-unit">人</span>
        </div>
        <div class="ed-kpi-foot">
          <span>自有 ${t.own_count || 0} (${ownPct}%) · 外包 ${t.outsource_count || 0} (${outPct}%)</span>
          <span class="ed-kpi-idx">HQ#01</span>
        </div>
      </div>

      <div class="ed-kpi-card ${(t.risk_red || 0) > 0 ? "is-warn" : ""}">
        <div class="ed-card-top">
          <span class="ed-card-label">三地红黄绿风险预警</span>
          <span class="tag-soft">滚动 12 个月</span>
        </div>
        <div class="ed-kpi-num-row">
          <span class="ed-kpi-num" style="color:${(t.risk_red || 0) > 0 ? "#C83E3B" : "var(--fg)"}">${t.risk_red || 0}</span>
          <span class="ed-kpi-unit">红灯 / ${t.risk_yellow || 0} 黄灯</span>
        </div>
        <div class="ed-kpi-foot">
          <span>绿灯提醒 ${t.risk_green || 0} 人 · 三期保护 ${t.maternity_cnt || 0} 人</span>
          <span class="ed-kpi-idx">HQ#02</span>
        </div>
      </div>

      <div class="ed-kpi-card">
        <div class="ed-card-top">
          <span class="ed-card-label">三地违纪与劳资 Case</span>
          <span class="tag-soft">S17 / S30 / S31</span>
        </div>
        <div class="ed-kpi-num-row">
          <span class="ed-kpi-num">${t.disc_count || 0}</span>
          <span class="ed-kpi-unit">条违纪</span>
        </div>
        <div class="ed-kpi-foot">
          <span>劳资 Case ${t.case_count || 0} 条 · 工伤 ${t.injury_count || 0} 条</span>
          <span class="ed-kpi-idx">HQ#03</span>
        </div>
      </div>

      <div class="ed-kpi-card">
        <div class="ed-card-top">
          <span class="ed-card-label">三地离职台账汇总</span>
          <span class="tag-soft">S19</span>
        </div>
        <div class="ed-kpi-num-row">
          <span class="ed-kpi-num">${t.sep_count || 0}</span>
          <span class="ed-kpi-unit">条记录</span>
        </div>
        <div class="ed-kpi-foot">
          <span>管理层合盘 ${mgr.manager + mgr.senior + mgr.supervisor} 人</span>
          <span class="ed-kpi-idx">HQ#04</span>
        </div>
      </div>
    </section>

    <!-- 第 2 行：成都 · 南通 · 武汉 三地横向对比卡 -->
    <section style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-bottom:16px" class="anim-in">
      ${cities.map(c => {
        const litPct = c.total_nodes ? Math.round((c.lit_nodes / c.total_nodes) * 100) : 0;
        const cOwnPct = c.active_headcount ? Math.round((c.own_count / c.active_headcount) * 100) : 0;
        return `
          <div class="mod-insight-card" style="gap:12px">
            <div class="mod-insight-head">
              <div>
                <div style="display:flex;align-items:center;gap:8px">
                  <h3 style="font-size:16.5px">${esc(c.label)}服务中心</h3>
                  ${c.has_data
                    ? `<span class="mint-pill">${esc(c.period || "已入库")}</span>`
                    : `<span class="tag-soft">待接入数据</span>`}
                </div>
                <div class="mod-insight-sub">中央库点亮 ${c.lit_nodes}/${c.total_nodes} 张（${litPct}%）</div>
              </div>
              <button type="button" class="btn btn-primary" style="height:30px;font-size:12px" data-hq-switch-city="${esc(c.city)}">查看明细 →</button>
            </div>

            <div class="mod-stat-pills" style="grid-template-columns:repeat(2,minmax(0,1fr))">
              <div class="mod-stat-pill">
                <small>在职人数（自有占比）</small>
                <strong>${c.active_headcount} <span style="font-size:12px;font-weight:500;color:var(--fg-muted)">(${cOwnPct}%)</span></strong>
              </div>
              <div class="mod-stat-pill">
                <small>红灯 / 黄灯风险</small>
                <strong style="color:${c.risk_red > 0 ? "#C83E3B" : "var(--fg)"}">${c.risk_red} / ${c.risk_yellow}</strong>
              </div>
              <div class="mod-stat-pill">
                <small>离职 / 违纪记录</small>
                <strong>${c.sep_count} / ${c.disc_count}</strong>
              </div>
              <div class="mod-stat-pill">
                <small>三期 / 劳资 / 工伤</small>
                <strong>${c.maternity_cnt} / ${c.case_count} / ${c.injury_count}</strong>
              </div>
            </div>

            ${c.top_bu?.length ? `
              <div style="display:flex;flex-wrap:wrap;gap:6px;padding-top:4px;border-top:1px solid var(--border)">
                ${c.top_bu.map(b => `<span class="tag-soft" style="font-size:11.5px">${esc(b.name)} · ${b.count}人</span>`).join("")}
              </div>
            ` : `<div style="font-size:12px;color:var(--fg-muted);padding-top:4px;border-top:1px solid var(--border)">等待该地区上传 S03 花名册与业务底表</div>`}
          </div>
        `;
      }).join("")}
    </section>

    <!-- 第 3 行：三地合盘业务板块分布 + 司龄与管理梯队 -->
    <section class="mod-insight-grid anim-in" style="--i:1.5">
      <div class="mod-insight-card">
        <div class="mod-insight-head">
          <div>
            <h3>三地主力业务板块人力分布 Top 10</h3>
            <div class="mod-insight-sub">合并成都 + 南通 + 武汉最新在职花名册</div>
          </div>
          <span class="tag-soft">合盘 ${totalActive} 人</span>
        </div>
        <div class="mod-hbar-list">
          ${mergedBu.length ? mergedBu.map((it, idx) => `
            <div class="mod-hbar-row" style="grid-template-columns:156px minmax(0,1fr) 68px">
              <span class="mod-hbar-lbl" title="${esc(it.name)}">${esc(it.name)}</span>
              <div class="mod-hbar-track"><div class="mod-hbar-fill" style="width:${Math.max(4, Math.round((it.value / maxBu) * 100))}%;background:${idx < 3 ? "var(--teal)" : "#5C9B92"}"></div></div>
              <span class="mod-hbar-val">${it.value} 人</span>
            </div>
          `).join("") : `<div style="padding:18px 0;color:var(--fg-muted)">暂无板块数据</div>`}
        </div>
      </div>

      <div class="mod-insight-card">
        <div class="mod-insight-head">
          <div>
            <h3>三地管理梯队与司龄稳定性</h3>
            <div class="mod-insight-sub">经理 ${mgr.manager} · 大主管 ${mgr.senior} · 主管 ${mgr.supervisor} · 一线员工 ${mgr.staff}</div>
          </div>
          <span class="tag-soft">组织健康度</span>
        </div>
        <div class="mod-stat-pills" style="grid-template-columns:repeat(4,minmax(0,1fr))">
          <div class="mod-stat-pill"><small>经理</small><strong>${mgr.manager}</strong></div>
          <div class="mod-stat-pill"><small>大主管</small><strong>${mgr.senior}</strong></div>
          <div class="mod-stat-pill"><small>主管</small><strong>${mgr.supervisor}</strong></div>
          <div class="mod-stat-pill"><small>员工</small><strong>${mgr.staff}</strong></div>
        </div>
        <div class="mod-hbar-list">
          ${mergedTen.map((it, idx) => `
            <div class="mod-hbar-row">
              <span class="mod-hbar-lbl">${esc(it.name)}</span>
              <div class="mod-hbar-track"><div class="mod-hbar-fill" style="width:${Math.max(it.value > 0 ? 4 : 0, Math.round((it.value / maxTen) * 100))}%;background:${idx >= 2 ? "var(--teal)" : "#5C9B92"}"></div></div>
              <span class="mod-hbar-val">${it.value} 人</span>
            </div>
          `).join("")}
        </div>
      </div>
    </section>
  `;
}

export function renderHomeView(boot, showOnboarding = true, showGuidePanel = false) {
  const nodeMap = Object.fromEntries(boot.nodes.map(n => [n.code, n]));
  const todayStr = boot.calendar?.today || new Date().toISOString().slice(0, 10);
  const dom = Number(todayStr.slice(8, 10)) || 1;
  const impCnt = boot.storage?.imported_tables || 0;
  const derivedCnt = boot.storage?.derived_tables || 0;
  const readyTotal = impCnt + derivedCnt;
  const totalNodes = boot.nodes.length || 114;
  const hasAnyData = readyTotal > 0;
  const progressPct = hasAnyData ? Math.min(100, Math.max(4, Math.round((readyTotal / totalNodes) * 1000) / 10)) : 100;

  let milestoneHint = "每月 13 日绩效定稿 · 20 日考勤截止 · 月初月末成本对账";
  if (dom >= 8 && dom <= 14) milestoneHint = "当前临近每月 13 日节点：请核对绩效花名册底表与 S03 快照";
  else if (dom >= 16 && dom <= 21) milestoneHint = "当前临近每月 20 日节点：请完成考勤周期核对与 9 表计薪导入";
  else if (dom >= 26 || dom <= 4) milestoneHint = "当前处于月初/月末节点：请核对外包结算账单与自然月人力成本";

  const recNodeCnt = boot.nodes.filter(n => n.module === "rec" || (n.extra_modules || []).includes("rec")).length;
  const erNodeCnt = boot.nodes.filter(n => n.module === "er" || (n.extra_modules || []).includes("er")).length;
  const payNodeCnt = boot.nodes.filter(n => n.module === "pay" || (n.extra_modules || []).includes("pay")).length;
  const toolCnt = boot.kpis?.tool_total || 19;
  const maxBar = Math.max(recNodeCnt, erNodeCnt, payNodeCnt, toolCnt, 1);

  const homeBars = [
    { key: "rec", label: "招聘模块", val: `${recNodeCnt} 张表`, raw: recNodeCnt, h: Math.max(22, Math.round((recNodeCnt / maxBar) * 92)) },
    { key: "er", label: "员工关系", val: `${erNodeCnt} 张表`, raw: erNodeCnt, h: Math.max(22, Math.round((erNodeCnt / maxBar) * 92)) },
    { key: "pay", label: "薪酬考勤", val: `${payNodeCnt} 张表`, raw: payNodeCnt, h: Math.max(22, Math.round((payNodeCnt / maxBar) * 92)) },
    { key: "tools", label: "日常工具", val: `${toolCnt} 款工具`, raw: toolCnt, h: Math.max(22, Math.round((toolCnt / maxBar) * 92)) },
  ];

  const pipeCols = ["rec", "er", "pay"].map(mid => {
    const info = MOD_HEADER_INFO[mid];
    const boards = MODULE_BOARDS[mid] || [];
    const tools = boot.tools.filter(t => t.module === mid).slice(0, 3);
    return `
      <div class="ed-pipe-col" data-home-pipe-col="${mid}">
        <a href="#/module/${mid}" class="ed-pipe-head">
          <strong>${esc(info.name)}</strong>
          <span style="font-size:12px;color:var(--fg-muted)">进入 →</span>
        </a>
        <div class="ed-pipe-items">
          ${boards.map(b => `
            <a href="#/board/${esc(b.id)}" class="ed-pipe-item">
              <span style="display:flex;align-items:center;gap:7px;min-width:0">
                <span class="ed-pipe-dot"></span>
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(b.name.replace(/看板$/, ""))}</span>
              </span>
              <span style="font-size:11px;color:var(--fg-muted);flex-shrink:0">看板</span>
            </a>
          `).join("")}
          ${tools.map(t => `
            <button type="button" class="ed-pipe-item" data-open-tool="${esc(t.id)}">
              <span style="display:flex;align-items:center;gap:7px;min-width:0">
                <span class="ed-pipe-dot is-tool"></span>
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.name)}</span>
              </span>
              <span style="font-size:11px;color:var(--fg-muted);flex-shrink:0">工具</span>
            </button>
          `).join("")}
        </div>
      </div>
    `;
  }).join("");

  const srcCodes = ["S03", "S02", "S19", "S05"];
  const sumCodes = ["H01", "H18", "H19", "H05"];
  const outCodes = ["P01", "P02", "P11", "P12"];

  const renderBasePill = code => {
    const n = nodeMap[code];
    if (!n) return "";
    return `<button type="button" class="base-pill" data-open-node="${esc(n.code)}">${esc(n.code)} · ${esc(n.name)}</button>`;
  };

  return `
    <div class="ed-alert-strip anim-in" style="--i:0">
      <div class="ed-alert-left">
        <span class="ed-alert-dot ${hasAnyData ? "is-ok" : ""}"></span>
        <span>${esc(milestoneHint)}</span>
        <span class="ed-alert-sep">|</span>
        <span>${hasAnyData ? `当期已就绪 ${readyTotal} 张表（导入 ${impCnt} · 自动汇总 ${derivedCnt}）` : "当前为干净空白库，可随时导入 Excel 或装入示例数据体验"}</span>
      </div>
      <button type="button" class="ed-alert-link db-guide-link-btn" data-toggle-db-guide="1">${showGuidePanel ? "收起新手演示教程 ×" : "新手演示教程（4 步快速上手）▾"}</button>
    </div>

    <header class="ed-header anim-in" style="--i:0.4">
      <div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <h1>中央数据库首页</h1>
          <span class="mint-pill">${esc(boot.access?.city_label || "本机")}数据库 · ${totalNodes} 张标准表</span>
        </div>
      </div>
      <div class="ed-actions">
        ${renderPeriodBarHtml(boot)}
        <a href="/api/platform/export-minimal-templates?module=zip" class="btn">${icon("download")}下载去重极简底表模版包 (.zip)</a>
        <a href="#/flow" class="btn">${icon("flow")}数据流向图</a>
        <a href="#/db?mode=table&layer=all&mod=all" class="btn btn-primary">${icon("db")}按表导入与查询</a>
      </div>
    </header>

    ${showGuidePanel ? renderDbGuideInlinePanel() : ""}

    <section class="ed-workspace-split anim-in" style="--i:1">
      <!-- 第 1 行左：先读整体就绪进度（与右侧 2×2 卡片精确等高对齐） -->
      <div class="ed-progress-card">
        <div class="ed-card-top">
          <span class="ed-card-label">${hasAnyData ? "当期数据表就绪率" : "标准模板齐套率"}</span>
          <span class="tag-soft">${hasAnyData ? `${readyTotal} / ${totalNodes} 张已点亮` : `全套 ${totalNodes} 张模板就绪`}</span>
        </div>
        <div class="ed-big-metric">
          <span class="ed-big-num">${progressPct}</span>
          <span class="ed-big-unit">%</span>
        </div>
        <div class="ed-spectrum-wrap">
          <div class="ed-spectrum-track">
            <span class="ed-spectrum-pin" style="left:${Math.min(98, Math.max(2, progressPct))}%"></span>
          </div>
          <div class="ed-spectrum-ticks">
            <span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span>
          </div>
        </div>
        <div class="ed-progress-foot">
          <span>今日 ${esc(todayStr)}</span>
          <a href="#/db" class="ed-alert-link">前往导表核对 ↗</a>
        </div>
      </div>

      <!-- 第 1 行右：2×2 核心编号卡片 -->
      <div class="ed-kpi-quad">
        <a href="#/db?mode=table&layer=all&mod=all" class="ed-kpi-card">
          <div class="ed-card-top">
            <span class="ed-card-label">中央数据库标准表</span>
            ${icon("db")}
          </div>
          <div class="ed-kpi-num-row">
            <span class="ed-kpi-num">${totalNodes}</span>
            <span class="ed-kpi-unit">张</span>
          </div>
          <div class="ed-kpi-foot">
            <span>源表 59 · 汇总 37 · 需求 18</span>
            <span class="ed-kpi-idx">#01</span>
          </div>
        </a>

        <a href="#/db?mode=table&layer=imported&mod=all" class="ed-kpi-card ${!hasAnyData ? "is-warn" : ""}">
          <div class="ed-card-top">
            <span class="ed-card-label">当期已就绪数据表</span>
            ${icon("table")}
          </div>
          <div class="ed-kpi-num-row">
            <span class="ed-kpi-num">${readyTotal}</span>
            <span class="ed-kpi-unit">张</span>
          </div>
          <div class="ed-kpi-foot">
            <span>${hasAnyData ? `直接导入 ${impCnt} · 自动汇总 ${derivedCnt}` : "点击导入或载入示例数据"}</span>
            <span class="ed-kpi-idx">#02</span>
          </div>
        </a>

        <a href="#/board/BD_ER_1" class="ed-kpi-card">
          <div class="ed-card-top">
            <span class="ed-card-label">模块专属业务看板</span>
            ${icon("board")}
          </div>
          <div class="ed-kpi-num-row">
            <span class="ed-kpi-num">${Object.values(MODULE_BOARDS).flat().length}</span>
            <span class="ed-kpi-unit">张</span>
          </div>
          <div class="ed-kpi-foot">
            <span></span>
            <span class="ed-kpi-idx">#03</span>
          </div>
        </a>

        <a href="#/module/tools" class="ed-kpi-card">
          <div class="ed-card-top">
            <span class="ed-card-label">日常核算与脱敏小工具</span>
            ${icon("tools")}
          </div>
          <div class="ed-kpi-num-row">
            <span class="ed-kpi-num">${toolCnt}</span>
            <span class="ed-kpi-unit">款</span>
          </div>
          <div class="ed-kpi-foot">
            <span></span>
            <span class="ed-kpi-idx">#04</span>
          </div>
        </a>
      </div>

      <!-- 第 2 行左：各业务板块分布柱图（与右侧模块井槽精确上下平齐） -->
      <div class="ed-trend-card" data-ed-chart-group="home">
        <div class="ed-card-top">
          <span class="ed-card-label">各业务板块纳管规模</span>
          <span class="tag-soft" data-ed-selected-hint>${homeBars[2].label} · ${homeBars[2].val}</span>
        </div>
        <div class="ed-trend-hero">
          <div>
            <div class="ed-trend-total">${totalNodes} <span style="font-size:14px;font-weight:600;color:var(--fg-muted)">张标准表</span></div>
          </div>
          <span class="ed-trend-delta">+ ${toolCnt} 款日常工具</span>
        </div>
        <div class="ed-bars-stage" style="--bar-count:${homeBars.length}">
          ${homeBars.map((b, idx) => `
            <button type="button" class="ed-bar-item ${idx === 2 ? "is-selected" : ""}"
                    data-ed-bar="${esc(b.key)}"
                    data-bar-label="${esc(b.label)}"
                    data-bar-val="${esc(b.val)}"
                    data-home-bar-mod="${esc(b.key)}">
              <div class="ed-bar-track">
                <div class="ed-bar-pillar" style="height:${b.h}%">
                  <span class="ed-bar-callout"><small>${esc(b.label)}</small>${esc(b.val)}</span>
                </div>
              </div>
              <span class="ed-bar-lbl">${esc(b.label)}</span>
            </button>
          `).join("")}
        </div>
      </div>

      <!-- 第 2 行右：灰绿留白分栏井槽 -->
      <div class="ed-pipeline-card">
        <div class="ed-card-top" style="flex-wrap:wrap">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <strong style="font-size:16px;font-weight:750">三大模块看板与常用工具</strong>
            <div class="seg-bar" style="padding:3px">
              <button type="button" class="seg-pill is-active" style="padding:4px 11px;font-size:12px" data-home-pipe-filter="all">全部模块</button>
              <button type="button" class="seg-pill" style="padding:4px 11px;font-size:12px" data-home-pipe-filter="rec">招聘</button>
              <button type="button" class="seg-pill" style="padding:4px 11px;font-size:12px" data-home-pipe-filter="er">员工关系</button>
              <button type="button" class="seg-pill" style="padding:4px 11px;font-size:12px" data-home-pipe-filter="pay">薪酬</button>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
            <a href="#/module/talent" class="ed-alert-link">人才档案看板 →</a>
            <a href="#/module/tools" class="ed-alert-link">查看全部 ${toolCnt} 款小工具 →</a>
          </div>
        </div>

        <div class="ed-pipeline-well" id="home-pipeline-well">
          ${pipeCols}
        </div>
      </div>
    </section>

    <!-- 灵活用工与人力成本预估直达看板栏（直连 T08 HR Workforce 四大分析与预估视图） -->
    ${(() => {
      const role = boot.access?.role || "hrbp";
      const wfCards = [
        { key: "cost", mod: "pay", title: "人力成本分析", sub: "自有/外包/打车费用构成与费用中心下钻", href: "#/board/BD_PAY_1?tab=cost", tag: "薪酬 · BD_PAY_1" },
        { key: "hc", mod: "rec", title: "人力 HC 预估", sub: "业务量驱动的各队列未来月度 HC 测算", href: "#/board/BD_REC_4?tab=hc", tag: "灵活用工 · BD_REC_4" },
        { key: "forecast", mod: "pay", title: "人力成本预估", sub: "基于 HC 与单价口径的未来成本滚动预测", href: "#/board/BD_PAY_1?tab=forecast", tag: "薪酬 · BD_PAY_1" },
        { key: "recruit", mod: "rec", title: "招聘周期预估", sub: "补员提前期、培训爬坡与入职节奏推演", href: "#/board/BD_REC_4?tab=recruit", tag: "招聘 · BD_REC_4" },
      ].filter(c => role === "hrbp" || role === c.mod);
      if (!wfCards.length) return "";
      return `
        <section class="white-card anim-in" style="--i:1.5;padding:16px 20px">
          <div class="ed-card-top" style="margin-bottom:12px;flex-wrap:wrap;gap:10px">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              <span class="sq-icon" style="width:32px;height:32px;border-radius:9px">${icon("board")}</span>
              <strong style="font-size:15.5px;font-weight:750">灵活用工与成本预估看板</strong>
              <span class="mint-pill">直连 HR Workforce 实盘</span>
            </div>
            <a href="#/tool/T08" class="ed-alert-link">进入完整 COL 处理与数据中心 →</a>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px">
            ${wfCards.map(c => `
              <a href="${c.href}" class="ed-kpi-card" style="padding:14px 16px;min-height:auto;gap:6px">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                  <strong style="font-size:14.5px;font-weight:750;color:var(--fg)">${esc(c.title)}</strong>
                  <span class="tag-soft" style="font-size:11px;padding:2px 8px">${esc(c.tag)}</span>
                </div>
                <div style="font-size:12.5px;color:var(--fg-muted);line-height:1.45">${esc(c.sub)}</div>
              </a>
            `).join("")}
          </div>
        </section>
      `;
    })()}

    <!-- 底部：中央数据库三层主干 + 实时入库联动微缩演示 -->
    <section class="white-card anim-in" style="--i:2;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(320px,0.85fr);gap:22px;align-items:center">
      <div>
        <div class="ed-card-top" style="margin-bottom:12px">
          <div style="display:flex;align-items:center;gap:10px">
            <span class="sq-icon" style="width:34px;height:34px;border-radius:10px">${icon("db")}</span>
            <strong style="font-size:16.5px;font-weight:750">中央数据库三层流转主干</strong>
          </div>
          <a href="#/db" class="ed-alert-link">进入数据库工作台 →</a>
        </div>
        <div class="base-lanes" style="grid-template-columns:1fr;gap:10px">
          <div class="base-lane" style="padding:11px 14px">
            <div class="base-lane-title" style="margin-bottom:7px">1. 数据来源 · 源表（59 张）</div>
            <div class="base-pills-single-line">
              ${srcCodes.map(renderBasePill).join("")}
              <a href="#/db?mode=table&layer=源表&mod=all" class="base-pill base-pill-more" title="查看全部 59 张源表">… 其余 55 张 →</a>
            </div>
          </div>
          <div class="base-lane" style="padding:11px 14px">
            <div class="base-lane-title" style="margin-bottom:7px">2. 报表汇总 · 中间表（37 张）</div>
            <div class="base-pills-single-line">
              ${sumCodes.map(renderBasePill).join("")}
              <a href="#/db?mode=table&layer=汇总表&mod=all" class="base-pill base-pill-more" title="查看全部 37 张汇总表">… 其余 33 张 →</a>
            </div>
          </div>
          <div class="base-lane" style="padding:11px 14px">
            <div class="base-lane-title" style="margin-bottom:7px">3. 项目需求 · 交付表（18 项）</div>
            <div class="base-pills-single-line">
              ${outCodes.map(renderBasePill).join("")}
              <a href="#/db?mode=table&layer=产出&mod=all" class="base-pill base-pill-more" title="查看全部 18 项交付表">… 其余 14 项 →</a>
            </div>
          </div>
        </div>
      </div>

      <div class="hero-stage-col">
        ${renderHeroStageHtml(boot)}
      </div>
    </section>
  `;
}

/* ==========================================================================
   业务模块页（Editorial 轻页头 + 18px 留白分区）
   ========================================================================== */
/* ── 职能模块首页：按业务关注点分流「人才档案实盘」双列可视化洞察 ── */
function renderModuleTalentInsights(boot, modId, nodeMap, talentStats) {
  const liveMap = boot.boards_live || {};
  const t = talentStats && talentStats.total > 0 ? talentStats : null;
  const totalPeople = t ? t.total : Number(nodeMap.S03?.row_count || 0);

  const renderHbars = (items, maxVal, unit = "人", colorFn = () => "var(--teal)") => {
    const m = Math.max(1, maxVal || Math.max(...items.map(x => Number(x.value || 0)), 1));
    return `
      <div class="mod-hbar-list">
        ${items.map((it, idx) => {
          const val = Number(it.value || 0);
          const pct = Math.max(val > 0 ? 4 : 0, Math.round((val / m) * 100));
          return `
            <div class="mod-hbar-row">
              <span class="mod-hbar-lbl" title="${esc(it.name)}">${esc(it.name)}</span>
              <div class="mod-hbar-track"><div class="mod-hbar-fill" style="width:${pct}%;background:${colorFn(it, idx)}"></div></div>
              <span class="mod-hbar-val">${esc(it.display || `${val} ${unit}`)}</span>
            </div>
          `;
        }).join("")}
      </div>
    `;
  };

  if (modId === "rec") {
    const buTop = (t?.deptRatio || []).slice().sort((a, b) => b.value - a.value).slice(0, 6);
    const eduList = (t?.educationDist || []).slice(0, 5);
    const tenList = t?.tenureDist || [];
    const under1Y = tenList.find(x => x.name.includes("<1") || x.name.includes("1年以内"))?.value || 0;
    const under1Pct = totalPeople > 0 ? ((under1Y / totalPeople) * 100).toFixed(1) : "0.0";
    const bachUp = eduList.filter(x => /本科|硕士|博士/.test(x.name)).reduce((s, x) => s + x.value, 0);
    const bachPct = totalPeople > 0 ? ((bachUp / totalPeople) * 100).toFixed(1) : "0.0";

    return `
      <section class="mod-insight-grid anim-in" style="--i:0.5">
        <div class="mod-insight-card">
          <div class="mod-insight-head">
            <div>
              <h3>各业务板块现有人力分布</h3>
              <div class="mod-insight-sub">在职有效 ${totalPeople} 人 · 识别主力补员业务线</div>
            </div>
            <a href="#/board/BD_REC_4?tab=hc" class="ed-alert-link">人力 HC 预估 →</a>
          </div>
          ${buTop.length
            ? renderHbars(buTop, buTop[0].value, "人", (_, i) => i === 0 ? "var(--teal)" : i < 3 ? "#2B8A7E" : "#6FA8A0")
            : `<div style="padding:18px 0;color:var(--fg-muted);font-size:12.5px">正在同步人才档案板块分布…</div>`}
        </div>

        <div class="mod-insight-card">
          <div class="mod-insight-head">
            <div>
              <h3>新生力量与学历画像</h3>
              <div class="mod-insight-sub">来自人才档案实盘 · 辅助招聘画像与周期测算</div>
            </div>
            <div style="display:flex;gap:10px">
              <a href="#/board/BD_REC_4?tab=recruit" class="ed-alert-link">招聘周期 →</a>
              <a href="#/module/talent" class="ed-alert-link">完整档案 →</a>
            </div>
          </div>
          <div class="mod-stat-pills">
            <div class="mod-stat-pill"><small>在职总规模</small><strong>${totalPeople}</strong></div>
            <div class="mod-stat-pill"><small>1年以内新生力量</small><strong>${under1Y} <span style="font-size:12px;font-weight:500;color:var(--fg-muted)">(${under1Pct}%)</span></strong></div>
            <div class="mod-stat-pill"><small>本科及以上占比</small><strong>${bachPct}%</strong></div>
          </div>
          ${eduList.length
            ? renderHbars(eduList, totalPeople, "人", () => "var(--cobalt)")
            : ""}
        </div>
      </section>
    `;
  }

  if (modId === "er") {
    const mt = t?.manageTotals || { manager: 0, senior: 0, supervisor: 0, staff: 0 };
    const tenList = t?.tenureDist || [];
    const er1 = liveMap.BD_ER_1?.charts || {};
    const redN = Number(er1.red_cnt || 0);
    const yelN = Number(er1.yellow_cnt || 0);
    const grnN = Number(er1.green_cnt || 0);
    const matN = Number(er1.maternity_cnt || nodeMap.S21?.row_count || 0);
    const riskTot = Math.max(1, redN + yelN + grnN);

    return `
      <section class="mod-insight-grid anim-in" style="--i:0.5">
        <div class="mod-insight-card">
          <div class="mod-insight-head">
            <div>
              <h3>组织管理梯队与司龄稳定性</h3>
              <div class="mod-insight-sub">在职 ${totalPeople} 人 · 经理 ${mt.manager} · 大主管 ${mt.senior} · 主管 ${mt.supervisor}</div>
            </div>
            <a href="#/module/talent" class="ed-alert-link">人才九宫格 →</a>
          </div>
          <div class="mod-stat-pills">
            <div class="mod-stat-pill"><small>管理层人数</small><strong>${mt.manager + mt.senior + mt.supervisor}</strong></div>
            <div class="mod-stat-pill"><small>核心骨干</small><strong>${t?.coreBackbone ?? "—"}</strong></div>
            <div class="mod-stat-pill"><small>高潜人才</small><strong>${t?.highPotential ?? "—"}</strong></div>
          </div>
          ${tenList.length
            ? renderHbars(tenList, totalPeople, "人", (_, i) => i >= 2 ? "var(--teal)" : "#5C9B92")
            : ""}
        </div>

        <div class="mod-insight-card">
          <div class="mod-insight-head">
            <div>
              <h3>红黄绿劳动风险与三期保护</h3>
              <div class="mod-insight-sub">滚动 12 个月实盘分级 · 同步红黄绿项目</div>
            </div>
            <div style="display:flex;gap:10px">
              <a href="#/board/BD_ER_1" class="ed-alert-link">红黄绿看板 →</a>
              <a href="#/db-employee" class="ed-alert-link">员工 360° →</a>
            </div>
          </div>
          <div class="mod-stat-pills">
            <div class="mod-stat-pill"><small>红灯确认</small><strong style="color:${redN > 0 ? "#C83E3B" : "var(--fg)"}">${redN}</strong></div>
            <div class="mod-stat-pill"><small>黄灯预警</small><strong style="color:${yelN > 0 ? "var(--amber)" : "var(--fg)"}">${yelN}</strong></div>
            <div class="mod-stat-pill"><small>绿灯提醒</small><strong style="color:var(--teal-ink)">${grnN}</strong></div>
            <div class="mod-stat-pill"><small>三期保护</small><strong>${matN}</strong></div>
          </div>
          <div style="margin-top:auto">
            <div style="display:flex;height:10px;border-radius:999px;overflow:hidden;background:var(--surface-well);gap:2px">
              ${redN > 0 ? `<div style="width:${Math.max(4, Math.round((redN / riskTot) * 100))}%;background:#C83E3B"></div>` : ""}
              ${yelN > 0 ? `<div style="width:${Math.max(4, Math.round((yelN / riskTot) * 100))}%;background:#C2630A"></div>` : ""}
              ${grnN > 0 ? `<div style="width:${Math.max(4, Math.round((grnN / riskTot) * 100))}%;background:#146E64"></div>` : ""}
            </div>
          </div>
        </div>
      </section>
    `;
  }

  if (modId === "pay") {
    const deptCostTop = (t?.deptCost || []).slice().sort((a, b) => b.value - a.value).slice(0, 6);
    const compList = (t?.costComposition || []).slice(0, 5);
    const totalWan = t?.totalCostWan || 0;
    const avgWan = t?.avgCostWan || 0;
    const avgSal = t?.avgSalaryWan || 0;

    return `
      <section class="mod-insight-grid anim-in" style="--i:0.5">
        <div class="mod-insight-card">
          <div class="mod-insight-head">
            <div>
              <h3>各业务板块月度成本分布</h3>
              <div class="mod-insight-sub">基于在职薪酬口径估算 · 完整对账请进 HR Workforce</div>
            </div>
            <a href="#/board/BD_PAY_1?tab=cost" class="ed-alert-link">人力成本分析 →</a>
          </div>
          ${deptCostTop.length
            ? renderHbars(deptCostTop.map(d => ({ ...d, display: `¥${d.value} 万` })), deptCostTop[0].value, "万", (_, i) => i === 0 ? "var(--teal)" : i < 3 ? "#2B8A7E" : "#70A79E")
            : `<div style="padding:18px 0;color:var(--fg-muted);font-size:12.5px">正在同步板块成本结构…</div>`}
        </div>

        <div class="mod-insight-card">
          <div class="mod-insight-head">
            <div>
              <h3>人力成本构成与人均基线</h3>
              <div class="mod-insight-sub">在职 ${totalPeople} 人 · 支持未来成本滚动预测</div>
            </div>
            <div style="display:flex;gap:10px">
              <a href="#/board/BD_PAY_1?tab=forecast" class="ed-alert-link">成本预估 →</a>
              <a href="#/tool/T08" class="ed-alert-link">COL 处理 →</a>
            </div>
          </div>
          <div class="mod-stat-pills">
            <div class="mod-stat-pill"><small>估算月总成本</small><strong>${totalWan > 0 ? `¥${totalWan}万` : "—"}</strong></div>
            <div class="mod-stat-pill"><small>人均月成本</small><strong>${avgWan > 0 ? `¥${avgWan}万` : "—"}</strong></div>
            <div class="mod-stat-pill"><small>人均月薪</small><strong>${avgSal > 0 ? `¥${avgSal}万` : "—"}</strong></div>
          </div>
          ${compList.length
            ? renderHbars(compList.map(c => ({ ...c, display: `¥${c.value} 万` })), compList[0].value, "万", (c) => c.color || "var(--teal)")
            : ""}
        </div>
      </section>
    `;
  }
  return "";
}

export function renderBusinessModuleView(boot, modId, mstate, talentStats = null) {
  const info = MOD_HEADER_INFO[modId] || MOD_HEADER_INFO.rec;
  const nodeMap = Object.fromEntries(boot.nodes.map(n => [n.code, n]));

  const boards = MODULE_BOARDS[modId] || [];
  const tools = boot.tools.filter(t => t.module === modId || (t.extra_modules || []).includes(modId));
  const demands = boot.nodes.filter(n => n.layer === "产出" && (n.module === modId || (n.extra_modules || []).includes(modId)));
  const tables = boot.nodes.filter(n => n.layer !== "产出" && (n.module === modId || (n.extra_modules || []).includes(modId)));

  const curTab = mstate.filter || "all";
  const kw = (mstate.q || "").trim().toLowerCase();

  const fBoards = boards.filter(b => !kw || b.name.toLowerCase().includes(kw) || b.desc.toLowerCase().includes(kw));
  const fTools = tools.filter(t => !kw || t.name.toLowerCase().includes(kw) || (TOOL_META[t.id]?.oneLiner || "").toLowerCase().includes(kw));
  const fDemands = demands.filter(d => !kw || d.name.toLowerCase().includes(kw) || (d.demand_desc || "").toLowerCase().includes(kw));
  const fTables = tables.filter(tb => !kw || tb.name.toLowerCase().includes(kw) || tb.subgroup.toLowerCase().includes(kw));

  const groupedTables = new Map();
  fTables.forEach(tb => {
    if (!groupedTables.has(tb.subgroup)) groupedTables.set(tb.subgroup, []);
    groupedTables.get(tb.subgroup).push(tb);
  });

  const showBoards = curTab === "all" || curTab === "boards";
  const showTools = curTab === "all" || curTab === "tools";
  const showDemands = curTab === "demands";
  const showReports = curTab === "reports";

  return `
    <header class="ed-header anim-in" style="--i:0">
      <div>
        <h1>${esc(info.name)}</h1>
      </div>
      <div class="ed-actions">
        <a href="#/" class="btn">← 返回首页</a>
        <a href="#/db?mod=${esc(modId)}" class="btn">${icon("db")}本模块数据表 (${tables.length + demands.length})</a>
        <a href="#/flow?mod=${esc(modId)}" class="btn btn-primary">${icon("flow")}本模块流向图</a>
      </div>
    </header>

    ${curTab === "all" ? renderModuleTalentInsights(boot, modId, nodeMap, talentStats) : ""}

    <div class="filter-row anim-in" style="--i:1">
      <div class="seg-bar" role="tablist">
        <button type="button" class="seg-pill ${curTab === "all" ? "is-active" : ""}" data-mod-filter="all">全部</button>
        <button type="button" class="seg-pill ${curTab === "boards" ? "is-active" : ""}" data-mod-filter="boards">看板 (${boards.length})</button>
        <button type="button" class="seg-pill ${curTab === "tools" ? "is-active" : ""}" data-mod-filter="tools">工具 (${tools.length})</button>
      </div>
      <input type="search" class="search-box" id="mod-kw-input" placeholder="搜索看板或工具名称…" value="${esc(mstate.q || "")}">
    </div>

    ${showBoards ? `
      <section class="mod-section-panel sec-tone-boards anim-in" style="--i:2">
        <div class="mod-sec-head">
          <div class="mod-sec-head-left">
            <span class="sec-num-badge">01</span>
            <h2>业务看板</h2>
          </div>
          <span class="tag-soft">共 ${fBoards.length} 张</span>
        </div>
        <div class="styled-board-grid">
          ${fBoards.map(b => `
            <a href="#/board/${esc(b.id)}" class="styled-board-card">
              <div>
                <h3>${esc(b.name)}</h3>
                <span style="display:inline-block;margin-top:10px;font-size:12.5px;font-weight:650;color:var(--teal-ink)">查看看板 →</span>
              </div>
              <div class="mini-viz-stage" aria-hidden="true">
                ${renderMiniChartSvg(b.id)}
              </div>
            </a>
          `).join("")}
        </div>
      </section>
    ` : ""}

    ${showTools ? `
      <section class="mod-section-panel sec-tone-tools anim-in" style="--i:3">
        <div class="mod-sec-head">
          <div class="mod-sec-head-left">
            <span class="sec-num-badge">02</span>
            <h2>常用工具</h2>
          </div>
          <span class="mod-badge mod-badge-pay">共 ${fTools.length} 款</span>
        </div>
        <div class="card-grid">
          ${fTools.map(t => {
            const tm = TOOL_META[t.id] || { modTag: t.func_label, modFilter: modId, oneLiner: t.scene };
            return `
              <button type="button" class="lark-card" data-open-tool="${esc(t.id)}">
                <div>
                  <div class="lark-card-top">
                    <h3>${esc(t.name)}</h3>
                    <span class="${modBadgeClass(tm.modFilter)}">${esc(tm.modTag)}</span>
                  </div>
                </div>
                <div class="lark-card-foot">
                  <span class="lark-foot-meta">维护人：${esc(t.owner)}</span>
                  <span class="lark-foot-link">打开使用 →</span>
                </div>
              </button>
            `;
          }).join("")}
        </div>
      </section>
    ` : ""}

    ${showDemands ? `
      <section class="mod-section-panel sec-tone-demands anim-in" style="--i:4">
        <div class="mod-sec-head">
          <div class="mod-sec-head-left">
            <span class="sec-num-badge">03</span>
            <h2>归口项目需求</h2>
          </div>
          <span class="mod-badge mod-badge-er">共 ${fDemands.length} 项</span>
        </div>
        <div class="card-grid ${fDemands.length <= 6 ? "is-balanced-3" : ""}">
          ${fDemands.map(d => {
            const upChips = d.upstreams.map(uc => nodeMap[uc] ? `<span class="tag-soft">${esc(nodeMap[uc].name)}</span>` : "").join("");
            const downChips = !d.upstreams.length && d.downstreams.length
              ? d.downstreams.map(dc => nodeMap[dc] ? `<span class="mod-badge mod-badge-rec">→ ${esc(nodeMap[dc].name)}</span>` : "").join("")
              : "";
            return `
              <button type="button" class="lark-card" data-open-node="${esc(d.code)}">
                <div>
                  <div class="lark-card-top">
                    <h3>${esc(d.name)}</h3>
                    <span class="${modBadgeClass(d.module)}">${esc(d.demand_badge || "交付")}</span>
                  </div>
                  <div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:6px">
                    ${upChips || downChips}
                  </div>
                </div>
                <div class="lark-card-foot">
                  <span class="lark-foot-meta">${esc(d.code)} · ${d.has_data ? `已就绪 ${d.row_count} 条` : "支持导出交付包"}</span>
                  <span class="lark-foot-link">并排查看 →</span>
                </div>
              </button>
            `;
          }).join("")}
        </div>
      </section>
    ` : ""}

    ${showReports ? `
      <section class="mod-section-panel sec-tone-reports anim-in" style="--i:5">
        <div class="mod-sec-head">
          <div class="mod-sec-head-left">
            <span class="sec-num-badge">04</span>
            <h2>关联数据表</h2>
          </div>
          <span class="mod-badge mod-badge-att">共 ${fTables.length} 张</span>
        </div>
        ${Array.from(groupedTables.entries()).map(([gname, list]) => `
          <div class="rep-panel" style="background:var(--surface-subtle);box-shadow:none">
            <h3>${esc(gname)}（${list.length}）</h3>
            <div class="rep-chips">
              ${list.map(tb => `
                <button type="button" class="rep-chip" style="background:var(--surface)" data-open-node="${esc(tb.code)}">
                  <span class="dot-kind ${tb.layer === "源表" ? "is-src" : ""}"></span>
                  <span>${esc(tb.name)}</span>
                  ${tb.has_data ? `<span class="mod-badge mod-badge-rec" style="padding:1px 6px;font-size:11px">已入库</span>` : ""}
                </button>
              `).join("")}
            </div>
          </div>
        `).join("")}
      </section>
    ` : ""}

    ${curTab !== "all" ? `
      <section class="ed-module-companion anim-in" style="--i:6">
        <div class="white-card">
          <div class="ed-card-top" style="margin-bottom:12px">
            <strong style="font-size:15px;font-weight:750">${esc(info.name)} · 核心关联数据表</strong>
            <a href="#/db?mod=${esc(modId)}" class="ed-alert-link">查看全部 ${tables.length} 张表 →</a>
          </div>
          <div class="base-pills-single-line">
            ${tables.slice(0, 4).map(tb => `<button type="button" class="base-pill" data-open-node="${esc(tb.code)}">${esc(tb.code)} · ${esc(tb.name)}</button>`).join("")}
            ${tables.length > 4 ? `<a href="#/db?mod=${esc(modId)}" class="base-pill base-pill-more">… 其余 ${tables.length - 4} 张</a>` : ""}
          </div>
        </div>

        <div class="white-card">
          <div class="ed-card-top" style="margin-bottom:12px">
            <strong style="font-size:15px;font-weight:750">本模块快捷切换</strong>
            <button type="button" class="ed-alert-link" style="border:none;background:transparent;cursor:pointer;padding:0" data-mod-filter="all">查看全部 →</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${curTab !== "boards" ? `<button type="button" class="btn" style="height:32px;padding:0 13px;font-size:12.5px" data-mod-filter="boards">${icon("board")}看板 (${boards.length})</button>` : ""}
            ${curTab !== "tools" ? `<button type="button" class="btn" style="height:32px;padding:0 13px;font-size:12.5px" data-mod-filter="tools">${icon("tools")}工具 (${tools.length})</button>` : ""}
            <a href="#/db?mod=${esc(modId)}" class="btn" style="height:32px;padding:0 13px;font-size:12.5px">${icon("db")}前往中央数据库查表 (${tables.length + demands.length})</a>
          </div>
        </div>
      </section>
    ` : ""}
  `;
}

export function renderPeriodBarHtml(boot) {
  const { activeP, stored, activeYear } = buildPeriodOptions(boot);
  const storedArr = Array.from(stored);
  const yrAllVal = `${activeYear}-ALL`;

  return `
    <div class="period-bar-inline">
      <span style="font-size:12px;font-weight:650;color:var(--fg-secondary)">账期</span>
      ${renderPeriodPickerHtml(boot, { id: "inp-period-picker" })}
      ${storedArr.length > 1 ? `
        <div class="period-quick-pills">
          ${storedArr.slice(0, 4).map(ym => `
            <button type="button" class="seg-pill ${activeP === ym ? "is-active" : ""}" style="padding:3px 9px;font-size:11.5px" data-switch-period="${esc(ym)}">${esc(ym)}</button>
          `).join("")}
          <button type="button" class="seg-pill ${activeP === yrAllVal ? "is-active" : ""}" style="padding:3px 9px;font-size:11.5px" data-switch-period="${yrAllVal}">${activeYear}年全年</button>
        </div>
      ` : ""}
    </div>
  `;
}

/* ==========================================================================
   12 张业务看板：Editorial 左列（总进度 + 柱顶读数趋势）+ 右列（2×2 卡片 + 流转井槽）提取器
   ========================================================================== */
function buildBoardEditorialSummary(board, liveInfo, showLive, feedNodes) {
  const ch = (showLive && liveInfo?.chart) ? liveInfo.chart : {};
  const readyRatio = feedNodes.length ? Math.round((liveInfo.ready_count || 0) / feedNodes.length * 100) : 100;
  const fmtMoney = v => v == null ? "待核验" : `¥${Number(v).toLocaleString("zh-CN", { maximumFractionDigits: 2 })}`;

  const normBars = rawBars => {
    const maxV = Math.max(...rawBars.map(b => Number(b.num) || 0), 1);
    let selIdx = rawBars.findIndex(b => b.selected);
    if (selIdx < 0) {
      let best = -1;
      rawBars.forEach((b, i) => {
        if ((Number(b.num) || 0) >= best) {
          best = Number(b.num) || 0;
          selIdx = i;
        }
      });
    }
    return rawBars.map((b, i) => ({
      ...b,
      h: Math.max(14, Math.round(((Number(b.num) || 0) / maxV) * 90)),
      isSelected: i === selIdx,
    }));
  };

  switch (board.id) {
    case "BD_REC_1": {
      const stages = ch.funnel || [
        { key: "req", label: "岗位需求", count: "17 HC", pct: 100 },
        { key: "res", label: "简历初筛", count: "51 人", pct: 78 },
        { key: "iv", label: "复试到场", count: "28 人", pct: 54 },
        { key: "offer", label: "Offer确认", count: "6 人", pct: 36 },
        { key: "join", label: "实际入职", count: "4 人", pct: 26 },
      ];
      const parseN = s => Number(String(s || "").replace(/[^\d.]/g, "")) || 0;
      const reqN = parseN(stages[0]?.count);
      const offerN = parseN(stages[3]?.count);
      const joinN = parseN(stages[4]?.count);
      const gapN = Math.max(0, reqN - joinN);
      const pct = reqN ? Math.min(100, Math.round((joinN / reqN) * 1000) / 10) : 0;
      return {
        progLabel: "到岗达成率（实际到岗 / 总需求）",
        progPct: showLive ? pct : 58.8,
        progSub: showLive ? `当前开放 ${reqN} HC，已发 Offer ${offerN} 人、实际到岗 ${joinN} 人` : "导入外聘(S51)、内聘(S54)、Offer(S04)与入职(S53)后实时折算",
        trendTitle: "五阶转化人数对比（点击柱条查看柱顶读数与名单）",
        trendTotal: `${reqN} HC`,
        trendDelta: showLive ? `已到岗 ${joinN} 人` : "演示基线",
        bars: normBars(stages.map(s => ({
          key: s.key,
          label: s.label.replace(/^\d+\.\s*/, "").slice(0, 5),
          val: s.count,
          num: parseN(s.count) || s.pct,
          drill: s.key,
        }))),
        kpis: [
          { label: "开放招聘总需求", num: String(reqN), unit: "HC", foot: "外聘 S51 + 内聘 S54", drill: "req" },
          { label: "Offer 记录", num: String(offerN), unit: "人", foot: "关联 S04 Offer 明细", drill: "offer" },
          { label: "本期实际入职到岗", num: String(joinN), unit: "人", foot: "关联 S53 入职明细", drill: "join" },
          { label: "待补齐 HC 缺口", num: String(gapN), unit: "HC", foot: "建议优先跟进急缺队列", warn: gapN > 0, drill: "req" },
        ],
      };
    }

    case "BD_REC_2": {
      const vens = ch.vendors || [];
      const parseN = s => Number(String(s || "").replace(/[^\d.]/g, "")) || 0;
      const barsRaw = vens.length
        ? vens.map(v => ({
            key: v.key,
            label: v.name,
            val: v.dims?.[0]?.val || "¥0",
            num: parseN(v.dims?.[0]?.val) || 10,
            drill: v.key,
          }))
        : [
            { key: "v1", label: "供应商甲", val: "92分", num: 92 },
            { key: "v2", label: "供应商乙", val: "88分", num: 88 },
            { key: "v3", label: "供应商丙", val: "85分", num: 85 },
            { key: "v4", label: "供应商丁", val: "86分", num: 86 },
          ];
      const totalAmt = vens.reduce((s, v) => s + parseN(v.dims?.[0]?.val), 0);
      const totalHc = vens.reduce((s, v) => s + parseN(v.dims?.[2]?.val), 0);
      const avgClean = vens.length
        ? Math.round(vens.reduce((s, v) => s + (parseN(v.dims?.[3]?.val) || 100), 0) / vens.length * 10) / 10
        : 91.0;
      return {
        progLabel: "外包在岗无违纪合规率",
        progPct: avgClean,
        progSub: showLive ? `已汇总 ${vens.length} 家主力供应商在岗与结算表现` : "导入供应商入职(S27)与结算原表(S41)后自动横评",
        trendTitle: "主力外包供应商规模对比",
        trendTotal: showLive ? fmtMoney(totalAmt) : "4 家在管",
        trendDelta: showLive ? `在岗/结算 ${totalHc} 人` : "支持点击看名单",
        bars: normBars(barsRaw),
        kpis: [
          { label: "本期外包结算总额", num: showLive ? fmtMoney(totalAmt) : "¥21,421", unit: "", foot: "汇总 S41 供应商结算表", drill: vens[0]?.key || "" },
          { label: "结算覆盖外包人数", num: showLive ? String(totalHc) : "3", unit: "人", foot: "供应商甲 · 乙 · 丙 · 丁", drill: vens[0]?.key || "" },
          { label: "合作供应商家数", num: String(vens.length || 4), unit: "家", foot: "按月考核交付与留存" },
          { label: "平均合规无违纪率", num: `${avgClean}%`, unit: "", foot: "联动 S17 违纪登记核查", warn: avgClean < 90 },
        ],
      };
    }

    case "BD_REC_3": {
      return {
        progLabel: "管培生五阶段培养推进率",
        progPct: showLive ? Math.max(60, readyRatio) : 72.5,
        progSub: "覆盖入职建档、一线集训、两轮业务队列轮岗与定岗答辩",
        trendTitle: "各培养阶段关注权重分布",
        trendTotal: "5 阶段",
        trendDelta: "轮岗前 7 天自动提醒",
        bars: normBars([
          { key: "s1", label: "入职建档", val: "阶段01", num: 65 },
          { key: "s2", label: "一线集训", val: "阶段02", num: 75 },
          { key: "s3", label: "首轮轮岗", val: "重点期", num: 95, selected: true },
          { key: "s4", label: "二轮轮岗", val: "考核期", num: 88 },
          { key: "s5", label: "定岗复盘", val: "阶段05", num: 70 },
        ]),
        kpis: [
          { label: "标准培养周期", num: "5", unit: "阶段", foot: "从建档分配导师至定岗答辩" },
          { label: "重点轮岗监控节点", num: "2", unit: "轮", foot: "跨队列轮岗 + BP 月度访谈" },
          { label: "已就绪关联底表", num: String(liveInfo.ready_count || 0), unit: `/${feedNodes.length}张`, foot: "S58 管培明细 · S38 绩效" },
          { label: "轮岗到期提前提醒", num: "7", unit: "天", foot: "避免轮岗交接与考核遗漏", warn: !showLive },
        ],
      };
    }

    case "BD_REC_4": {
      const ownPct = ch.own_pct ?? 40;
      const outPct = ch.out_pct ?? 60;
      const ptPct = ch.pt_pct ?? 0;
      const totalHc = ch.total_hc || 5;
      const ownAvg = ch.own_avg_cost || 11175;
      const outAvg = ch.out_avg_cost || 7140;
      return {
        progLabel: "当前自有正式员工占比",
        progPct: ownPct,
        progSub: `总规模 ${totalHc} 人：自有 ${ownPct}% · 外包 ${outPct}% · 兼职 ${ptPct}%`,
        trendTitle: "三类用工结构占比（可在下方拖动滑块实时测算）",
        trendTotal: `${totalHc} 人`,
        trendDelta: `外包占 ${outPct}%`,
        bars: normBars([
          { key: "own", label: "自有正式", val: `${ownPct}%`, num: Math.max(ownPct, 8), selected: true },
          { key: "out", label: "外包人员", val: `${outPct}%`, num: Math.max(outPct, 8) },
          { key: "pt", label: "兼职实习", val: `${ptPct}%`, num: Math.max(ptPct, 6) },
        ]),
        kpis: [
          { label: "当前核定总人数", num: String(totalHc), unit: "人", foot: "读取 S03 花名册实有人数" },
          { label: "自有员工月均成本", num: fmtMoney(ownAvg), unit: "/人", foot: "读取 S15 薪酬月报均值" },
          { label: "外包人员月均单价", num: fmtMoney(outAvg), unit: "/人", foot: "读取 S41 结算总计均值" },
          { label: "建议招聘提前期", num: String(Math.round(ownPct * 0.35 + outPct * 0.22 + 4)), unit: "天", foot: "按当前用工配比动态推算" },
        ],
      };
    }

    case "BD_ER_1": {
      const redN = ch.red_cnt ?? 0;
      const reviewN = ch.review_cnt ?? 0;
      const yelN = ch.yellow_cnt ?? 0;
      const grnN = ch.green_cnt ?? 0;
      const matN = ch.maternity_cnt ?? 0;
      const issueN = ch.issue_cnt ?? 0;
      const warnTot = redN + yelN;
      const assigned = redN + yelN + grnN;
      const reviewPct = assigned ? Math.round(warnTot / assigned * 1000) / 10 : 0;
      return {
        progLabel: "已分级人员中红黄灯占比",
        progPct: reviewPct,
        progSub: showLive ? `${ch.window_start || ""} 至 ${ch.window_end || ""} · 已确认红灯 ${redN} 人 · 黄灯 ${yelN} 人（待复核 ${reviewN} 人）` : "按事件日期计算滚动 12 个月",
        trendTitle: "风险分级与三期保护人数",
        trendTotal: `${assigned} 人`,
        trendDelta: `三期保护 ${matN} 人`,
        bars: normBars([
          { key: "r_red", label: "已确认红灯", val: `${redN} 人`, num: redN, drill: "risk_red" },
          { key: "r_yel", label: "黄灯预警", val: `${yelN} 人`, num: yelN, drill: "risk_yellow", selected: true },
          { key: "r_grn", label: "绿灯提醒", val: `${grnN} 人`, num: grnN, drill: "risk_green" },
          { key: "r_mat", label: "三期保护", val: `${matN} 人`, num: matN, drill: "risk_mat" },
        ]),
        kpis: [
          { label: "人工确认红灯", num: String(redN), unit: "人", foot: "ER 与法务会签", warn: redN > 0, drill: "risk_red" },
          { label: "黄灯预警", num: String(yelN), unit: "人", foot: `含建议升红待复核 ${reviewN} 人`, warn: yelN > 0, drill: "risk_yellow" },
          { label: "绿灯提醒", num: String(grnN), unit: "人", foot: "跟进约谈", drill: "risk_green" },
          { label: "资料待核验", num: String(issueN), unit: "条", foot: "检查撤销关联和事件资料", warn: issueN > 0, drill: "risk_issues" },
        ],
      };
    }

    case "BD_ER_2": {
      const s03N = ch.s03_cnt ?? 5;
      const s02N = ch.s02_cnt ?? 5;
      const actN = ch.active_cnt ?? 5;
      const unvN = ch.unverified_cnt ?? 1;
      const sepN = ch.sep_cnt ?? 2;
      const diffN = ch.org_diff_cnt ?? 2;
      const alignPct = (actN + unvN) > 0 ? Math.round((actN / (actN + unvN)) * 1000) / 10 : 100;
      return {
        progLabel: "主数据在册核验一致率",
        progPct: alignPct,
        progSub: showLive ? (liveInfo.mom_note || `在册 ${actN} 人，发现离册待核实 ${unvN} 人`) : "打通花名册(S03)、星图明细(S02)与离职表(S19)交叉核验",
        trendTitle: "多源主数据人数对账（点击柱条右侧并排看名单）",
        trendTotal: `${actN} 人在册`,
        trendDelta: unvN > 0 ? `待核实 ${unvN} 人` : "全部对齐",
        bars: normBars([
          { key: "b_s03", label: "花名册", val: `${s03N} 人`, num: s03N, drill: "er2_active" },
          { key: "b_s02", label: "人员明细", val: `${s02N} 人`, num: s02N, drill: "er2_diff" },
          { key: "b_unv", label: "离册待核", val: `${unvN} 人`, num: Math.max(unvN, 0.6), drill: "er2_unverified", selected: unvN > 0 },
          { key: "b_sep", label: "确认离职", val: `${sepN} 人`, num: sepN, drill: "er2_sep" },
        ]),
        kpis: [
          { label: "当前核定在册人数", num: String(actN), unit: "人", foot: "花名册在列正常排班计薪", drill: "er2_active" },
          { label: "离册待核实名单", num: String(unvN), unit: "人", foot: "花名册消失但未见离职单", warn: unvN > 0, drill: "er2_unverified" },
          { label: "当期已确认离职", num: String(sepN), unit: "人", foot: "已匹配 S19 最后工作日", drill: "er2_sep" },
          { label: "部门/主管比对差异", num: String(diffN), unit: "处", foot: "S03 花名册 vs S02 人员明细", warn: diffN > 0, drill: "er2_diff" },
        ],
      };
    }

    case "BD_ER_3": {
      const reasons = ch.reasons || [];
      const rate = ch.rate ?? null;
      const total = ch.total_sep ?? null;
      const periodText = ch.start_day ? `${ch.start_day} 至 ${ch.end_day}` : "上月 13 日至当月 12 日";
      const status = ch.status || (showLive ? "待补快照" : "参考样式");
      return {
        progLabel: "绩效月确认离职率",
        progPct: rate ?? "—",
        progSub: `${periodText} · ${status}`,
        trendTitle: "离职原因分布",
        trendTotal: total === null ? "—" : `${total} 人离职`,
        trendDelta: liveInfo.mom_note || status,
        bars: normBars(reasons.map(r => ({
          key: r.key, label: r.label.slice(0, 6), val: `${r.count ?? 0} 人`, num: r.count || 0, drill: r.key,
        }))),
        kpis: [
          { label: "当期确认离职", num: String(total ?? "—"), unit: "人", foot: "按最后工作日归期", drill: "sep_all" },
          { label: "离册待核验", num: String(ch.pending_count ?? "—"), unit: "人", foot: "点击查看核验待办", drill: "sep_pending" },
          { label: "期初在册", num: String(ch.open_count ?? "—"), unit: "人", foot: ch.start_day || "上月 13 日快照" },
          { label: "期末在册", num: String(ch.close_count ?? "—"), unit: "人", foot: ch.close_day || "当月 13 日快照" },
        ],
      };
    }

    case "BD_ER_4": {
      return {
        progLabel: "人才梯队与晋升底表齐套率",
        progPct: showLive ? Math.max(50, readyRatio) : 78.0,
        progSub: "串联人才九宫格(S36)、窗口期晋升(P03)、储备大主管(P05)与转自有(P04)",
        trendTitle: "人才盘点九宫格分布参考",
        trendTotal: "9 宫格",
        trendDelta: "窗口期联动违纪核查",
        bars: normBars([
          { key: "t1", label: "高潜绩优", val: "优先晋升", num: 32, selected: true },
          { key: "t2", label: "核心骨干", val: "带教储备", num: 48 },
          { key: "t3", label: "稳定中坚", val: "主力排班", num: 64 },
          { key: "t4", label: "待改进", val: "PIP辅导", num: 14 },
        ]),
        kpis: [
          { label: "人才盘点评估矩阵", num: "3×3", unit: "九宫格", foot: "绩效表现 × 发展潜力双维" },
          { label: "窗口期晋升核验链", num: "P03", unit: "", foot: "自动关联违纪与职级门槛" },
          { label: "储备大主管培养链", num: "P05", unit: "", foot: "汇总 360 测评与带训成绩" },
          { label: "外包转自有结算同步", num: "P04", unit: "→H19", foot: "生效日自动扣减外包计薪天数" },
        ],
      };
    }

    case "BD_PAY_1": {
      const ownFix = ch.own_fix ?? 16630;
      const ownVar = ch.own_var ?? 5720;
      const outTot = ch.out_tot ?? 21421;
      const rideTot = ch.ride_tot ?? 43;
      const grandTot = ch.grand_tot ?? (ownFix + ownVar + outTot + rideTot);
      const ownShare = grandTot > 0 ? Math.round(((ownFix + ownVar) / grandTot) * 1000) / 10 : 51.0;
      return {
        progLabel: "自有员工薪酬占总人力成本比重",
        progPct: ownShare,
        progSub: showLive ? (liveInfo.mom_note || `当期总人力成本 ${fmtMoney(grandTot)}`) : "自动合并自有薪酬(S15)、外包结算(S41)与企业用车(S45)",
        trendTitle: "自然月四大成本构成（点击柱条查看柱顶读数与明细）",
        trendTotal: fmtMoney(grandTot),
        trendDelta: liveInfo.mom_note || "自然月 1日—月末",
        bars: normBars([
          { key: "c_fix", label: "自有固薪", val: fmtMoney(ownFix), num: ownFix, drill: "cost_own", selected: true },
          { key: "c_var", label: "绩效津贴", val: fmtMoney(ownVar), num: ownVar, drill: "cost_own" },
          { key: "c_out", label: "外包结算", val: fmtMoney(outTot), num: outTot, drill: "cost_out" },
          { key: "c_ride", label: "企业用车", val: fmtMoney(rideTot), num: Math.max(rideTot, grandTot * 0.08), drill: "cost_ride" },
        ]),
        kpis: [
          { label: "月度总人力成本", num: fmtMoney(grandTot), unit: "", foot: "自有 + 外包 + 企业用车合计" },
          { label: "自有员工薪酬总额", num: fmtMoney(ownFix + ownVar), unit: "", foot: "固薪社保 + 绩效津贴加班", drill: "cost_own" },
          { label: "外包供应商结算额", num: fmtMoney(outTot), unit: "", foot: "关联 S41 供应商结算原表", drill: "cost_out" },
          { label: "高德企业用车费用", num: fmtMoney(rideTot), unit: "", foot: "关联 S45 夜班打车核对明细", drill: "cost_ride" },
        ],
      };
    }

    case "BD_PAY_2": {
      const counts = ch.p12_gate?.counts || {};
      const readySub = Object.values(counts).filter(v => Number(v) > 0).length;
      const pct = showLive ? Math.round((readySub / 9) * 1000) / 10 : 88.9;
      return {
        progLabel: "9 张计薪调整表齐套进度",
        progPct: pct,
        progSub: "考勤周期（上月21日—当月20日）先查漏提请假，再合流生成 P12 计薪包",
        trendTitle: "核心考勤与津贴调整表记录数",
        trendTotal: `${showLive ? readySub : 8} / 9 张`,
        trendDelta: "每月 20 日截止",
        bars: normBars([
          { key: "m1", label: "异常考勤", val: `${counts.H06 ?? (showLive ? 0 : 4)} 条`, num: (counts.H06 ?? (showLive ? 0 : 4)) || 1, selected: true },
          { key: "m2", label: "翻班津贴", val: `${counts.H08 ?? (showLive ? 0 : 12)} 条`, num: (counts.H08 ?? (showLive ? 0 : 12)) || 1 },
          { key: "m3", label: "三期折算", val: `${counts.H10 ?? (showLive ? 0 : 2)} 条`, num: (counts.H10 ?? (showLive ? 0 : 2)) || 1 },
          { key: "m4", label: "星钻津贴", val: `${counts.H29 ?? (showLive ? 0 : 6)} 条`, num: (counts.H29 ?? (showLive ? 0 : 6)) || 1 },
          { key: "m5", label: "语言津贴", val: `${counts.H15 ?? (showLive ? 0 : 18)} 条`, num: (counts.H15 ?? (showLive ? 0 : 18)) || 1 },
        ]),
        kpis: [
          { label: "HR系统合流调整表", num: "9", unit: "张", foot: "九张子表合流至 P12" },
          { label: "当前已就绪子表", num: String(showLive ? readySub : 0), unit: "张", foot: "点击下方矩阵卡片可查单表" },
          { label: "P12 计薪包总记录", num: String(ch.p12_rows ?? 0), unit: "条", foot: "支持一键导出合并工作簿" },
          { label: "考勤核算封账节点", num: "20", unit: "日/月", foot: "上月 21 日至当月 20 日周期", warn: !showLive },
        ],
      };
    }

    case "BD_PAY_3": {
      const h18Cnt = showLive ? (ch.h18_cnt ?? 0) : 3;
      const h19Amt = showLive ? ch.h19_amt : 21421;
      const h20Amt = showLive ? ch.h20_amt : 21421;
      return {
        progLabel: "P14 交付校验",
        progPct: showLive ? (ch.p14_gate?.submission_ready ? "已确认" : ch.p14_gate?.draft_available ? "送审拦截" : "待数据") : "参考样例",
        progSub: `H18 应发名单 ${h18Cnt} 人 → H19 对账 ${fmtMoney(h19Amt)} → H20 预估账单 ${fmtMoney(h20Amt)}`,
        trendTitle: "三级对账金额演进（点击柱条查看名单与结算汇总）",
        trendTotal: fmtMoney(h20Amt),
        trendDelta: `覆盖外包 ${h18Cnt} 人`,
        bars: normBars([
          { key: "g1", label: "H18名单", val: `${h18Cnt} 人`, num: h18Cnt, drill: "gate_h18" },
          { key: "g2", label: "H19核定", val: fmtMoney(h19Amt), num: h19Amt ?? 0, drill: "gate_h19", selected: true },
          { key: "g3", label: "H20含三薪", val: fmtMoney(h20Amt), num: h20Amt ?? 0, drill: "gate_h20" },
          { key: "g4", label: "P14送审", val: "OA附件", num: h20Amt ?? 0 },
        ]),
        kpis: [
          { label: "H18 当月应发薪名单", num: String(h18Cnt), unit: "人", foot: "对照花名册与离职表核定", drill: "gate_h18" },
          { label: "H19 供应商账单核定", num: fmtMoney(h19Amt), unit: "", foot: "已通过逐人核对的金额，差异组可下钻", drill: "gate_h19" },
          { label: "H20 叠加三薪预估额", num: fmtMoney(h20Amt), unit: "", foot: "全部组核验后展示，含适用的三薪与报销", drill: "gate_h20" },
          { label: "H19 待处理差异", num: String(ch.h19_issue_count ?? "—"), unit: "组", foot: "按供应商与费用中心核对", warn: ch.h19_issue_count > 0, drill: "gate_h19" },
        ],
      };
    }

    default: { // BD_PAY_4
      const s03Cnt = ch.s03_cnt ?? 5;
      const h14 = ch.h14 ?? 2;
      const h15 = ch.h15 ?? 1;
      const h16 = ch.h16 ?? 2;
      const h29 = ch.h29 ?? 3;
      return {
        progLabel: "津贴与绩效花名册底表就绪率",
        progPct: showLive ? Math.max(45, readyRatio) : 82.0,
        progSub: "统筹四类岗位津贴(P13)、每周队列人数周报(T10)与月度绩效花名册(P16)",
        trendTitle: "四类岗位津贴核算分布",
        trendTotal: `${h14 + h15 + h16 + h29} 人次`,
        trendDelta: `在册基数 ${s03Cnt} 人`,
        bars: normBars([
          { key: "a1", label: "主管津贴", val: `${h14} 条`, num: h14 || 1, selected: true },
          { key: "a2", label: "语言津贴", val: `${h15} 条`, num: h15 || 1 },
          { key: "a3", label: "严投VIP", val: `${h16} 条`, num: h16 || 1 },
          { key: "a4", label: "星钻津贴", val: `${h29} 条`, num: h29 || 1 },
        ]),
        kpis: [
          { label: "当前在册人员基数", num: String(s03Cnt), unit: "人", foot: "供每周队列人数周报汇总" },
          { label: "主管与语言津贴", num: String(h14 + h15), unit: "条", foot: "H14 主管津贴 + H15 语言津贴" },
          { label: "严投VIP与星钻津贴", num: String(h16 + h29), unit: "条", foot: "H16 严投VIP + H29 星钻津贴" },
          { label: "月度绩效花名册", num: "P16", unit: "", foot: "每月 13 日后合并离职转岗带教" },
        ],
      };
    }
  }
}

/* ==========================================================================
   专属业务看板视图（Editorial 轻页头 + 左列进度趋势柱顶读数 + 右列 2×2 卡片与井槽）
   ========================================================================== */
function renderMonthlyReport(report, access) {
  if (!report?.period) {
    return '<section class="white-card"><p>请选择一个绩效月查看月报。</p></section>';
  }

  const version = report.version;
  const current = report.history[0];
  const reportUrl = `/api/platform/export-node?code=P06&period=${encodeURIComponent(report.period)}`;
  const timeLabel = value => new Date(value).toLocaleString("zh-CN", { hour12: false });
  const deltaTable = delta => `
    <p>离职名单新增 ${delta.exit_added} 人，移除 ${delta.exit_removed} 人，信息变化 ${delta.exit_changed} 人。</p>
    ${delta.metrics.length ? `
      <div class="data-grid-wrap">
        <table class="data-grid-table">
          <thead><tr><th>范围</th><th>指标</th><th>原值</th><th>新值</th></tr></thead>
          <tbody>
            ${delta.metrics.map(d => `<tr><td>${esc(d.group)}</td><td>${esc(d.field)}</td><td>${esc(d.before ?? "—")}</td><td>${esc(d.after ?? "—")}</td></tr>`).join("")}
          </tbody>
        </table>
      </div>` : ""}
  `;

  return `
    <section class="white-card anim-in" aria-labelledby="monthly-report-heading" style="margin-bottom:18px">
      <div class="white-card-head">
        <h3 id="monthly-report-heading">绩效月报 · ${esc(report.period)}</h3>
        <span class="tag-soft">${version ? `已确认 · 第 ${version} 版` : esc(report.draft_status)}</span>
      </div>
      ${current ? `
        <p>第 ${version} 版由 ${esc(current.actor)} 于 ${esc(timeLabel(current.created_at))} 确认。看板与 P06 导出使用此版本。</p>
        <a class="btn" href="${reportUrl}&version=${version}">${icon("download")}下载已确认月报</a>
      ` : report.draft_status === "可出数" ? `
        <p>月报已具备确认条件。请核对期初、期末在册人数及离职名单。</p>
        <a class="btn" href="${reportUrl}">${icon("download")}下载月报草稿</a>
      ` : ""}
      ${report.draft_missing.length ? `<p>缺少 S03 快照 ${esc(report.draft_missing.join("、"))}。</p>` : ""}
      ${report.draft_pending ? `<p>当前底表仍有 ${report.draft_pending} 条离册事件待核验。</p>` : ""}
      ${report.has_changes ? `
        <details style="margin-top:12px" open>
          <summary>当前底表变更 · ${esc(report.draft_status)}</summary>
          ${deltaTable(report.delta)}
        </details>
      ` : ""}
      ${report.token && access?.can_write ? `
        <form id="monthly-report-form" data-month="${esc(report.period)}" data-version="${version}" data-token="${esc(report.token)}" style="margin-top:12px;display:flex;flex-wrap:wrap;align-items:center;gap:8px">
          ${version ? `
            <label for="monthly-report-reason">修订原因</label>
            <input id="monthly-report-reason" name="reason" class="search-box" required maxlength="500" size="32">
          ` : ""}
          <button class="btn btn-primary" type="submit">${version ? "确认修订并锁定新版本" : "确认并锁定月报"}</button>
        </form>
      ` : ""}
      ${report.history.length ? `
        <details style="margin-top:12px">
          <summary>确认记录（${report.history.length} 版）</summary>
          ${report.history.map(entry => `
            <div style="margin-top:10px">
              <strong>第 ${entry.version} 版</strong>
              <span> · ${esc(entry.actor)} · ${esc(timeLabel(entry.created_at))}</span>
              <a href="${reportUrl}&version=${entry.version}">下载此版本</a>
              ${entry.reason ? `<p>修订原因 ${esc(entry.reason)}</p>` : ""}
              ${entry.delta ? `<details><summary>与上一版对比</summary>${deltaTable(entry.delta)}</details>` : ""}
            </div>
          `).join("")}
        </details>
      ` : ""}
    </section>
  `;
}

export function renderFullDashboardView(boot, boardId, demoMode = false) {
  let board = null;
  let modId = "rec";
  let siblingBoards = [];

  for (const [m, list] of Object.entries(MODULE_BOARDS)) {
    const hit = list.find(b => b.id === boardId);
    if (hit) {
      board = hit;
      modId = m;
      siblingBoards = list;
      break;
    }
  }
  if (!board) {
    board = MODULE_BOARDS.rec[0];
    siblingBoards = MODULE_BOARDS.rec;
  }

  const modInfo = MOD_HEADER_INFO[modId];
  const nodeMap = Object.fromEntries(boot.nodes.map(n => [n.code, n]));
  const feedNodes = (board.nodes || []).map(c => nodeMap[c]).filter(Boolean);
  const relTools = boot.tools.filter(t =>
    t.input_nodes?.some(c => board.nodes.includes(c)) || t.output_nodes?.some(c => board.nodes.includes(c))
  );
  const liveInfo = boot.board_live?.[board.id] || { active: false, ready_count: 0, total_count: feedNodes.length, total_rows: 0, kpis: [] };
  const showLive = liveInfo.active && !demoMode;
  const drills = (showLive && liveInfo?.drills) ? liveInfo.drills : {};
  const ed = buildBoardEditorialSummary(board, liveInfo, showLive, feedNodes);
  const selBar = ed.bars.find(b => b.isSelected) || ed.bars[0];

  const srcFeed = feedNodes.filter(n => n.layer === "源表");
  const sumFeed = feedNodes.filter(n => n.layer === "汇总表");
  const outFeed = feedNodes.filter(n => n.layer === "产出");

  return `
    <div class="filter-row anim-in" style="--i:0;margin-bottom:14px">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
        <a href="#/module/${esc(modId)}" class="btn">← ${esc(modInfo.name)}</a>
        <div class="seg-bar">
          ${siblingBoards.map(sb => `
            <a href="#/board/${esc(sb.id)}" class="seg-pill ${sb.id === board.id ? "is-active" : ""}">${esc(sb.name.replace(/看板$/, ""))}</a>
          `).join("")}
        </div>
      </div>

      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        ${renderPeriodBarHtml(boot)}
        <button type="button" class="btn ${demoMode ? "btn-primary" : ""}" id="btn-board-demo-toggle">
          ${icon(demoMode ? "eyeOff" : "eye")}${demoMode ? "返回账期数据" : "查看静态样例"}
        </button>
      </div>
    </div>

    <div class="ed-alert-strip anim-in" style="--i:0.3">
      <div class="ed-alert-left">
        <span class="ed-alert-dot ${showLive ? "is-ok" : ""}"></span>
        ${showLive ? `
          <strong>${boot.access?.demo ? "样例数据已载入" : "业务数据已连接"}（账期 ${esc(liveInfo.period === "all" ? "全期合并" : (liveInfo.period || ""))}）</strong>
          <span class="ed-alert-sep">|</span>
          <span>已点亮 ${liveInfo.ready_count}/${liveInfo.total_count} 张关联表（共 ${liveInfo.total_rows} 条记录）</span>
          ${liveInfo.mom_note ? `<span class="ed-alert-sep">|</span><strong style="color:var(--accent)">${esc(liveInfo.mom_note)}</strong>` : ""}
        ` : `
          <span>${demoMode ? "当前展示静态参考样例。" : "空态 · 当前城市和账期暂无本看板数据。"}</span>
        `}
      </div>
      ${feedNodes[0] ? `<a href="#/db?code=${esc(feedNodes[0].code)}" class="ed-alert-link">${boot.access?.can_write ? "去导入" : "查看"}《${esc(feedNodes[0].name)}》 →</a>` : ""}
    </div>

    <header class="ed-header anim-in" style="--i:0.6">
      <div>
        <h1>${esc(board.name)}</h1>
      </div>
      <div class="ed-actions">
        <a href="#/flow?mod=${esc(modId)}" class="btn">${icon("flow")}数据流向</a>
        ${feedNodes[0] ? `<a href="#/db?code=${esc(feedNodes[0].code)}" class="btn btn-primary">${icon("db")}${boot.access?.can_write ? "导入或查询底表" : "查询底表"}</a>` : ""}
      </div>
    </header>

    ${!demoMode && board.id === "BD_PAY_2" ? renderDeliveryGate("P12", liveInfo.chart?.p12_gate || nodeMap.P12?.delivery_gate, boot.periods?.active, boot.access) : ""}
    ${!demoMode && board.id === "BD_PAY_3" ? renderDeliveryGate("P14", liveInfo.chart?.p14_gate || nodeMap.P14?.delivery_gate, boot.periods?.active, boot.access) : ""}
    ${showLive || demoMode ? `
    <!-- Editorial 核心 2×2 精确对齐双栏：第 1 行「总进度 ↔ 2×2 卡片」，第 2 行「趋势柱图 ↔ 供数井槽」 -->
    <section class="ed-workspace-split anim-in" style="--i:1">
      <div class="ed-progress-card">
        <div class="ed-card-top">
          <span class="ed-card-label">${esc(ed.progLabel)}</span>
          <span class="tag-soft">${showLive ? (boot.access?.demo ? "样例数据" : "业务数据") : "静态参考样例"}</span>
        </div>
        <div class="ed-big-metric">
          <span class="ed-big-num">${esc(ed.progPct)}</span>
          ${typeof ed.progPct === "number" ? '<span class="ed-big-unit">%</span>' : ""}
        </div>
        ${typeof ed.progPct === "number" ? `<div class="ed-spectrum-wrap">
          <div class="ed-spectrum-track">
            <span class="ed-spectrum-pin" style="left:${Math.min(98, Math.max(2, ed.progPct))}%"></span>
          </div>
          <div class="ed-spectrum-ticks">
            <span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span>
          </div>
        </div>` : ""}
      </div>

      <div class="ed-kpi-quad">
        ${ed.kpis.map((k, idx) => {
          const hasDrill = Boolean(k.drill && drills[k.drill]);
          const tag = hasDrill ? "button" : "div";
          return `
            <${tag} ${hasDrill ? `type="button" data-board-drill="${esc(k.drill)}" title="点击在右侧展开明细"` : ""}
                    class="ed-kpi-card ${k.warn ? "is-warn" : ""}">
              <div class="ed-card-top">
                <span class="ed-card-label">${esc(k.label)}</span>
                ${k.warn ? `<span class="mod-badge mod-badge-att" style="padding:2px 7px;font-size:11px">关注</span>` : (hasDrill ? `<span class="tag-soft" style="font-size:11px">点看名单</span>` : "")}
              </div>
              <div class="ed-kpi-num-row">
                <span class="ed-kpi-num live-kpi-val">${esc(k.num)}</span>
                ${k.unit ? `<span class="ed-kpi-unit">${esc(k.unit)}</span>` : ""}
              </div>
              <div class="ed-kpi-foot">
                <span>${esc(k.foot)}</span>
                <span class="ed-kpi-idx">#0${idx + 1}</span>
              </div>
            </${tag}>
          `;
        }).join("")}
      </div>

      <div class="ed-trend-card" data-ed-chart-group="${esc(board.id)}" style="grid-column:1 / -1">
        <div class="ed-card-top">
          <span class="ed-card-label">${esc(String(ed.trendTitle || "").replace(/（点击[^）]*）/g, ""))}</span>
          <span class="tag-soft" data-ed-selected-hint>${esc(selBar ? `${selBar.label} · ${selBar.val}` : "")}</span>
        </div>
        <div class="ed-trend-hero">
          <div class="ed-trend-total">${esc(ed.trendTotal)}</div>
          <span class="ed-trend-delta">${esc(ed.trendDelta)}</span>
        </div>
        <div class="ed-bars-stage" style="--bar-count:${ed.bars.length}">
          ${ed.bars.map(b => `
            <button type="button"
                    class="ed-bar-item ${b.isSelected ? "is-selected" : ""}"
                    data-ed-bar="${esc(b.key)}"
                    data-bar-label="${esc(b.label)}"
                    data-bar-val="${esc(b.val)}"
                    ${b.drill && drills[b.drill] ? `data-board-drill="${esc(b.drill)}" title="点击选中并展开右侧人员明细"` : `title="点击在柱顶查看精确读数"`}>
              <div class="ed-bar-track">
                <div class="ed-bar-pillar" style="height:${b.h}%">
                  <span class="ed-bar-callout"><small>${esc(b.label)}</small>${esc(b.val)}</span>
                </div>
              </div>
              <span class="ed-bar-lbl">${esc(b.label)}</span>
            </button>
          `).join("")}
        </div>
      </div>
    </section>

    ${board.id === "BD_ER_3" && !demoMode ? renderMonthlyReport(liveInfo.chart?.report, boot.access) : ""}
    <!-- 本看板专属深度业务明细与交互区 -->
    ${renderBespokeBoardBody(board, liveInfo, showLive)}
    ` : `<section class="white-card board-empty-state">
      <h2>本期暂无记录</h2>
      <p>${boot.access?.demo ? "可切换到已载入数据的账期，或在演示导览准备样例。" : "可切换账期，或前往关联数据表查看所需底表。"}</p>
      ${boot.access?.demo ? '<a href="#/walkthrough" class="btn">打开演示导览</a>' : ""}
      ${srcFeed.map(node => `<a href="#/db?code=${esc(node.code)}" class="btn">${esc(node.code)} · ${esc(node.name)}</a>`).join("")}
    </section>`}
  `;
}

/* ==========================================================================
   小工具汇总中心（Editorial 轻页头 + 18px 卡片网格）
   ========================================================================== */
export function renderToolsDirectoryView(boot, tstate) {
  const modFilter = tstate.modFilter || "all";
  const kw = (tstate.q || "").trim().toLowerCase();

  const filteredTools = boot.tools.filter(t => {
    const tm = TOOL_META[t.id] || { modTag: t.func_label, modFilter: "common", oneLiner: t.scene };
    const matchMod =
      modFilter === "all" ||
      tm.modFilter === modFilter ||
      t.module === modFilter ||
      (t.extra_modules || []).includes(modFilter);
    if (!matchMod) return false;
    if (kw && !(t.name.toLowerCase().includes(kw) || tm.oneLiner.toLowerCase().includes(kw) || tm.modTag.toLowerCase().includes(kw) || t.owner.toLowerCase().includes(kw))) return false;
    return true;
  });

  return `
    <header class="ed-header anim-in" style="--i:0">
      <div>
        <h1>小工具汇总中心</h1>
      </div>
      <div class="ed-actions">
        <a href="#/" class="btn">← 返回首页</a>
        <a href="#/db-home" class="btn btn-primary">${icon("db")}进入中央数据库</a>
      </div>
    </header>

    <div class="filter-row anim-in" style="--i:1">
      <div class="seg-bar" role="tablist" aria-label="按使用模块筛选工具">
        ${[
          ["all", `全部工具 (${boot.tools.length})`],
          ["er", "员工关系"],
          ["pay", "薪酬模块"],
          ["rec", "招聘模块"],
          ["att", "考勤模块"],
          ["common", "全职能通用"],
        ].map(([k, lbl]) => `
          <button type="button" class="seg-pill ${modFilter === k ? "is-active" : ""}" data-tool-mod="${k}">${lbl}</button>
        `).join("")}
      </div>

      <input type="search" class="search-box" id="tools-kw-input" placeholder="搜索工具名称或用途…" value="${esc(tstate.q || "")}">
    </div>

    <div class="card-grid anim-in" style="--i:2">
      ${filteredTools.map(t => {
        const tm = TOOL_META[t.id] || { modTag: t.func_label, modFilter: "common", oneLiner: t.scene };
        const cardInner = `
            <div>
              <div class="lark-card-top">
                <h3>${esc(t.name)}</h3>
                <div style="display:flex;gap:5px;align-items:center;flex-shrink:0">
                  ${t.embedded_app ? `<span class="mint-pill" style="padding:2px 7px;font-size:11px">内置</span>` : ""}
                  <span class="${modBadgeClass(tm.modFilter)}">${esc(tm.modTag)}</span>
                </div>
              </div>
            </div>
            <div class="lark-card-foot">
              <span class="lark-foot-meta">维护人：${esc(t.owner)}</span>
              <span class="lark-foot-link">${t.embedded_app ? "打开内置工具 →" : "并排打开 →"}</span>
            </div>`;
        return t.embedded_app
          ? `<a href="#/tool/${esc(t.id)}" class="lark-card" style="text-decoration:none;color:inherit">${cardInner}</a>`
          : `<button type="button" class="lark-card" data-open-tool="${esc(t.id)}">${cardInner}</button>`;
      }).join("")}
    </div>
  `;
}

/* ==========================================================================
   中央数据库查询中心（Editorial 轻页头 + 紧凑单行存储备份条 + 114 表主工作区）
   ========================================================================== */
function renderAutoFolderSyncStrip(boot, dbState) {
  const af = boot.auto_folder;
  if (!af) return "";
  const allFiles = [];
  for (const c of (af.cities || [])) {
    for (const f of (c.files || [])) {
      allFiles.push({ cityLabel: c.label || c.folder_name, ...f });
    }
  }
  const unassigned = af.unassigned_root_files || [];
  const modeTag = af.storage_mode === "excel" ? "共享盘模式" : "本机/共享双兼容";
  return `
    <section class="white-card anim-in" style="padding:12px 16px;margin-bottom:14px;border:1px solid var(--border)">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0">
          <span class="ed-alert-dot is-ok"></span>
          <strong style="font-size:13.5px;color:var(--fg)">固定文件夹自动读数</strong>
          <span class="mint-pill" style="padding:1px 8px;font-size:11px">原位同步 · ${esc(modeTag)}</span>
          <code style="font-size:12px;background:var(--surface-well);padding:3px 8px;border-radius:6px;color:var(--fg-2);max-width:460px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(af.display_folder || "")}">${esc(af.display_folder || "")}</code>
          <span style="font-size:12.5px;color:var(--fg-muted)">
            已关联 <strong>${af.total_files || 0}</strong> 个文件（<strong>${af.total_rows || 0}</strong> 行）
            ${af.last_sync_at ? `· 最近扫描 ${esc(String(af.last_sync_at).slice(11, 19))}` : ""}
          </span>
          ${af.err_files ? `<span class="mod-badge mod-badge-att" style="font-size:11px">待排查 ${af.err_files} 个</span>` : ""}
          ${unassigned.length ? `<span class="mod-badge mod-badge-att" style="font-size:11px">根目录未分城 ${unassigned.length} 个</span>` : ""}
        </div>
        <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap">
          <button type="button" class="btn" style="height:29px;padding:0 10px;font-size:12px" data-auto-folder-copy="${esc(af.display_folder || "")}">${icon("folder")}复制路径</button>
          ${af.can_edit_root ? `<button type="button" class="btn" style="height:29px;padding:0 10px;font-size:12px" data-auto-folder-toggle-edit="1">更改读取路径</button>` : ""}
          ${(allFiles.length || unassigned.length) ? `
            <button type="button" class="btn" style="height:29px;padding:0 10px;font-size:12px" data-auto-folder-toggle-files="1">
              ${dbState.showAutoFolderFiles ? "收起匹配明细" : `匹配明细 (${allFiles.length})`}
            </button>
          ` : ""}
          <button type="button" class="btn btn-primary" style="height:29px;padding:0 11px;font-size:12px" data-auto-folder-scan="1" ${dbState.autoFolderScanning ? "disabled" : ""}>
            ${dbState.autoFolderScanning ? "扫描匹配中…" : "立即扫描匹配"}
          </button>
        </div>
      </div>

      ${dbState.showAutoFolderEdit && af.can_edit_root ? `
        <div style="margin-top:11px;padding-top:11px;border-top:1px dashed var(--border);display:flex;flex-direction:column;gap:7px">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <input type="text" id="auto-folder-root-input" class="search-box" style="flex:1;min-width:280px;height:32px;font-family:monospace;font-size:12.5px"
              placeholder="输入本机路径（如 D:\\HR看板数据）或共享盘路径（如 \\\\share.corp.qunar.com\\...\\数据文件夹）"
              value="${esc(af.watch_root || "")}">
            <button type="button" class="btn btn-primary" style="height:32px;padding:0 12px;font-size:12px" id="btn-save-auto-folder-root">保存并同步</button>
            <button type="button" class="btn" style="height:32px;padding:0 11px;font-size:12px" id="btn-reset-auto-folder-root">恢复默认路径</button>
            <button type="button" class="btn" style="height:32px;padding:0 10px;font-size:12px" data-auto-folder-toggle-edit="1">取消</button>
          </div>
        </div>
      ` : ""}

      ${dbState.showAutoFolderFiles && (allFiles.length || unassigned.length) ? `
        <div style="margin-top:11px;padding-top:11px;border-top:1px dashed var(--border)">
          ${unassigned.length ? `
            <div style="margin-bottom:8px;font-size:12px;color:#9A5B13">
              提示：根目录下发现未标注城市的表格 <code>${esc(unassigned.join("、"))}</code>，请移入 <code>成都 / 南通 / 武汉</code> 子文件夹。
            </div>
          ` : ""}
          ${allFiles.length ? `
            <div class="data-grid-wrap" style="max-height:230px;overflow:auto">
              <table class="data-grid-table" style="font-size:12px">
                <thead>
                  <tr>
                    <th style="width:86px">归属职场</th>
                    <th>文件夹内表格路径</th>
                    <th>自动匹配结果（Sheet → 中央库目标表）</th>
                    <th style="width:84px">入库行数</th>
                    <th style="width:155px">同步状态</th>
                  </tr>
                </thead>
                <tbody>
                  ${allFiles.map(f => `
                    <tr>
                      <td><strong>${esc(f.cityLabel)}</strong></td>
                      <td><code>${esc(f.rel_path)}</code></td>
                      <td>
                        ${(f.matched || []).length
                          ? f.matched.map(m => `<span class="mint-pill" style="margin:1px 4px 1px 0;padding:1px 7px;font-size:11px" title="${esc(m.reason || "")}">${esc(m.sheet)} → ${esc(m.code)} (${m.rows}行)</span>`).join("")
                          : (f.empty_sheets || []).length
                            ? `<span style="color:var(--fg-muted)">模版空表待填（${esc(f.empty_sheets.slice(0, 3).join("、"))}${f.empty_sheets.length > 3 ? "…" : ""}）</span>`
                            : `<span style="color:#A6281B">${esc(f.error || "未识别到匹配表头")}</span>`}
                      </td>
                      <td>${f.imported_rows || 0} 行</td>
                      <td>
                        ${f.status === "ok"
                          ? `<span style="color:var(--teal-ink)">已同步 · ${esc(String(f.synced_at || "").slice(5, 19))}</span>`
                          : f.status === "empty"
                            ? `<span style="color:var(--fg-muted)">空表跳过</span>`
                            : `<span style="color:#A6281B">${esc(f.error || "异常")}</span>`}
                      </td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          ` : ""}
        </div>
      ` : ""}
    </section>
  `;
}

/* ── 北京总部老板视图：中央数据库三地入库状态矩阵（已导入 / 未导入，分别标明成都、南通、武汉） ── */
export function renderHqDbStatusView(boot, dbState) {
  const layer = ["dashboard", "missing", "imported", "all"].includes(dbState.layer) ? dbState.layer : "dashboard";
  const mod = dbState.mod || "all";
  const kw = (dbState.q || "").trim().toLowerCase();
  const hqCounts = boot.hq_city_counts || {};
  const allNodes = boot.nodes || [];

  const dashCnt = allNodes.filter(n => n.for_dashboard).length;
  const importedCnt = allNodes.filter(n => n.has_data || (n.row_count || 0) > 0).length;
  const missingCnt = allNodes.length - importedCnt;

  const filtered = allNodes.filter(n => {
    const has = !!(n.has_data || (n.row_count || 0) > 0);
    if (layer === "dashboard" && !n.for_dashboard) return false;
    if (layer === "imported" && !has) return false;
    if (layer === "missing" && has) return false;
    if (mod !== "all" && n.module !== mod && !(n.extra_modules || []).includes(mod)) return false;
    if (kw && !`${n.code} ${n.name} ${n.team || ""}`.toLowerCase().includes(kw)) return false;
    return true;
  });

  const cities = [
    { id: "chengdu", label: "成都", info: hqCounts.chengdu || { lit: 0, total: allNodes.length } },
    { id: "nantong", label: "南通", info: hqCounts.nantong || { lit: 0, total: allNodes.length } },
    { id: "wuhan", label: "武汉", info: hqCounts.wuhan || { lit: 0, total: allNodes.length } },
  ];

  const renderCityCell = (n, cid) => {
    const st = n.city_status?.[cid];
    if (st?.has_data) {
      return `<span class="mint-pill" style="padding:2px 9px;font-size:11.5px">已导入 · ${st.row_count}条</span>`;
    }
    if (n.for_dashboard) {
      return `<span class="mod-badge mod-badge-att" style="padding:2px 8px;font-size:11.5px">看板待补</span>`;
    }
    return `<span style="color:var(--fg-muted);font-size:12px">暂不用补</span>`;
  };

  return `
    <header class="ed-header anim-in" style="--i:0">
      <div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <h1 style="margin:0">${layer === "dashboard" ? "看板用核心源表（三地进度）" : layer === "missing" ? "三地未导入数据表" : layer === "imported" ? "三地已导入数据表" : "三地数据入库总览"}</h1>
          <span class="mint-pill">成都 · 南通 · 武汉 分地进度矩阵</span>
        </div>
      </div>
      <div class="ed-actions">
        <a href="#/db-employee" class="btn">${icon("users")}三地员工 360° 档案</a>
        <a href="#/flow" class="btn btn-primary">${icon("flow")}数据流向图</a>
      </div>
    </header>

    ${renderAutoFolderSyncStrip(boot, dbState)}

    <section style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:16px" class="anim-in">
      ${cities.map(c => {
        const pct = c.info.total ? Math.round((c.info.lit / c.info.total) * 100) : 0;
        const cDashLit = allNodes.filter(n => n.for_dashboard && n.city_status?.[c.id]?.has_data).length;
        return `
          <div class="white-card" style="padding:15px 18px">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
              <strong style="font-size:15px">${esc(c.label)}服务中心</strong>
              <span class="${cDashLit > 0 ? "mint-pill" : "tag-soft"}">看板用 ${cDashLit}/${dashCnt} · 总计 ${c.info.lit}/${c.info.total}</span>
            </div>
            <div style="height:8px;border-radius:999px;background:var(--surface-well);overflow:hidden">
              <div style="width:${dashCnt ? Math.round((cDashLit / dashCnt) * 100) : pct}%;height:100%;background:var(--teal);border-radius:999px"></div>
            </div>
          </div>
        `;
      }).join("")}
    </section>

    <section class="white-card anim-in" style="padding:16px 18px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <div class="seg-bar" style="padding:3px">
            <button type="button" class="seg-pill ${layer === "dashboard" ? "is-active" : ""}" data-hq-db-layer="dashboard">看板用 (${dashCnt})</button>
            <button type="button" class="seg-pill ${layer === "imported" ? "is-active" : ""}" data-hq-db-layer="imported">已导入 (${importedCnt})</button>
            <button type="button" class="seg-pill ${layer === "missing" ? "is-active" : ""}" data-hq-db-layer="missing">未导入 (${missingCnt})</button>
            <button type="button" class="seg-pill ${layer === "all" ? "is-active" : ""}" data-hq-db-layer="all">全部 (${allNodes.length})</button>
          </div>
          <div class="seg-bar" style="padding:3px">
            <button type="button" class="seg-pill ${mod === "all" ? "is-active" : ""}" data-hq-db-mod="all">全模块</button>
            <button type="button" class="seg-pill ${mod === "rec" ? "is-active" : ""}" data-hq-db-mod="rec">招聘</button>
            <button type="button" class="seg-pill ${mod === "er" ? "is-active" : ""}" data-hq-db-mod="er">员工关系</button>
            <button type="button" class="seg-pill ${mod === "pay" ? "is-active" : ""}" data-hq-db-mod="pay">薪酬</button>
          </div>
        </div>
        <input type="search" id="hq-db-search" class="search-box" style="min-width:210px" placeholder="搜索表编号或表名…" value="${esc(dbState.q || "")}">
      </div>

      <div style="overflow:auto;max-height:calc(100vh - 340px);border:1px solid var(--border);border-radius:12px">
        <table class="data-table" style="width:100%;border-collapse:collapse">
          <thead>
            <tr>
              <th style="width:74px">编号</th>
              <th>数据表名称</th>
              <th style="width:90px">层级</th>
              <th style="width:110px">归属模块</th>
              <th style="width:155px">成都</th>
              <th style="width:155px">南通</th>
              <th style="width:155px">武汉</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map(n => `
              <tr>
                <td><span class="db-code-pill">${esc(n.code)}</span></td>
                <td>
                  <strong style="font-weight:650">${esc(n.name)}</strong>
                  ${n.for_dashboard ? `<span class="mint-pill" style="padding:1px 7px;font-size:11px;margin-left:6px">看板用</span>` : ""}
                </td>
                <td><span class="tag-soft">${esc(n.layer)}</span></td>
                <td><span class="${modBadgeClass(n.module)}">${esc(n.team || n.module)}</span></td>
                <td>${renderCityCell(n, "chengdu")}</td>
                <td>${renderCityCell(n, "nantong")}</td>
                <td>${renderCityCell(n, "wuhan")}</td>
              </tr>
            `).join("") || `<tr><td colspan="7" style="text-align:center;padding:28px;color:var(--fg-muted)">当前筛选条件下无匹配数据表</td></tr>`}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

export function renderCentralDbView(boot, dbState) {
  const st = boot.storage || {};
  const activePeriod = boot.periods?.active || new Date().toISOString().slice(0, 7);
  const periodLabel = activePeriod === "all" ? "全部账期合并" : activePeriod;
  const mode = dbState.mode || "table";
  const layerFilter = dbState.layer || "all";
  const modFilter = dbState.mod || "all";
  const catKw = (dbState.catQ || "").trim().toLowerCase();
  const nodeMap = Object.fromEntries(boot.nodes.map(n => [n.code, n]));

  const dashCnt = boot.nodes.filter(n => n.for_dashboard).length;
  const importedCnt = boot.nodes.filter(n => n.has_data && !n.is_derived).length;
  const derivedCnt = boot.nodes.filter(n => n.is_derived).length;
  const missingCnt = boot.nodes.filter(n => !(n.has_data || (n.row_count || 0) > 0)).length;
  const masterCnt = boot.nodes.filter(n => n.governance?.tier === "master_data").length;
  const srcCnt = boot.nodes.filter(n => n.layer === "源表").length;
  const aggCnt = boot.nodes.filter(n => n.layer === "汇总表").length;
  const outCnt = boot.nodes.filter(n => n.layer === "产出").length;
  const modShort = { rec: "招聘", er: "员工关系", pay: "薪酬" };

  const filteredCatalog = boot.nodes.filter(n => {
    if (layerFilter === "dashboard" && !n.for_dashboard) return false;
    if (layerFilter === "master" && n.governance?.tier !== "master_data") return false;
    if (layerFilter === "imported" && !(n.has_data && !n.is_derived)) return false;
    if (layerFilter === "missing" && (n.has_data || (n.row_count || 0) > 0)) return false;
    if (layerFilter === "derived" && !n.is_derived) return false;
    if (!["all", "dashboard", "master", "imported", "missing", "derived"].includes(layerFilter) && n.layer !== layerFilter) return false;
    if (modFilter !== "all" && n.module !== modFilter && !(n.extra_modules || []).includes(modFilter)) return false;
    if (catKw && !(n.name.toLowerCase().includes(catKw) || n.code.toLowerCase().includes(catKw) || n.subgroup.toLowerCase().includes(catKw))) return false;
    return true;
  });

  const activeNode = boot.nodes.find(n => n.code === dbState.activeCode) || filteredCatalog[0] || boot.nodes[0];
  const detail = dbState.detail && dbState.detail.node?.code === activeNode.code ? dbState.detail : null;
  const cols = (detail ? detail.columns : (activeNode.template_columns || [])).filter(c => c !== "_row_id" && c !== "_period_ym");
  const rows = detail ? detail.rows : [];
  const totalRows = detail ? detail.total : activeNode.row_count;
  const snapshots = detail?.snapshots || [];
  const emailDraft = detail?.email_draft || "";
  const precheck = dbState.precheck && dbState.precheck.node_code === activeNode.code ? dbState.precheck : null;
  const batchQueue = dbState.batchQueue || [];
  const readyFiles = batchQueue.filter(item => !item.recheck && !item.error && !item.pre?.roster_issue
    && item.pre?.period === activePeriod && item.pre.node_code === item.targetCode && item.pre.sheet === item.targetSheet).length;
  const checkingBatch = batchQueue.some(item => item.recheck);
  const editingRow = dbState.editRow && dbState.editCode === activeNode.code ? dbState.editRow : null;
  const canEditRows = !dbState.masked && !activeNode.is_derived && !["S03", "P01", "P06", "H28", "P02"].includes(activeNode.code);

  const upNodes = (activeNode.upstreams || []).map(c => nodeMap[c]).filter(Boolean);
  const downNodes = (activeNode.downstreams || []).map(c => nodeMap[c]).filter(Boolean);
  const linkedTools = boot.tools.filter(
    t => (t.input_nodes || []).includes(activeNode.code) || (t.output_nodes || []).includes(activeNode.code)
  );
  const linkedBoards = Object.values(MODULE_BOARDS).flat().filter(b => (b.nodes || []).includes(activeNode.code));

  const gRes = dbState.globalRes;

  return `
    <header class="ed-header anim-in" style="--i:0">
      <div>
        <h1>中央数据库</h1>
      </div>
      <div class="ed-actions">
        <a href="/api/platform/export-minimal-templates?module=all" class="btn btn-primary">${icon("download")}下载全模块去重极简底表 (.xlsx)</a>
        <a href="/api/platform/export-minimal-templates?module=zip" class="btn">${icon("download")}按模块分册包 (.zip)</a>
        <a href="#/flow" class="btn">${icon("flow")}数据流向图</a>
      </div>
    </header>

    ${dbState.showGuidePanel ? renderDbGuideInlinePanel() : ""}

    ${renderAutoFolderSyncStrip(boot, dbState)}

    <section class="db-compact-strip anim-in" style="--i:1">
      <div class="db-compact-meta">
        <span class="ed-alert-dot is-ok"></span>
        <span><strong>${esc(boot.access?.city_label || "本机")}数据库</strong></span>
        <span class="ed-alert-sep">|</span>
        <span>当期已导入 <strong>${importedCnt}</strong> 张源表 · 自动汇总 <strong>${derivedCnt}</strong> 张表</span>
      </div>
      <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap">
        <button type="button" class="btn" style="height:30px;padding:0 11px;font-size:12px" data-launch-local="db_dir">${icon("folder")}数据库目录</button>
        <button type="button" class="btn" style="height:30px;padding:0 11px;font-size:12px" data-launch-local="template_dir">${icon("folder")}标准模板夹</button>
        <button type="button" class="btn" style="height:30px;padding:0 11px;font-size:12px" data-launch-local="raw_dir">${icon("folder")}导入原件夹</button>
        <a href="/api/platform/backup-db" class="btn" style="height:30px;padding:0 11px;font-size:12px">${icon("download")}备份整库 (.db)</a>
        <input type="file" id="db-restore-file" accept=".db,.sqlite,.sqlite3" hidden>
        <button type="button" class="btn" style="height:30px;padding:0 11px;font-size:12px" id="btn-pick-restore-db">${icon("upload")}恢复备份</button>
      </div>
    </section>

    <div class="filter-row anim-in" style="--i:2">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
        <div class="seg-bar" role="tablist">
          <button type="button" class="seg-pill ${mode === "table" ? "is-active" : ""}" data-db-mode="table">按表导入与查询</button>
          <button type="button" class="seg-pill ${mode === "global" ? "is-active" : ""}" data-db-mode="global">跨表搜索</button>
        </div>
        ${renderPeriodBarHtml(boot)}
      </div>

      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <input type="file" id="db-batch-input" accept=".xlsx,.xlsm,.csv" multiple hidden>
        <button type="button" class="btn" id="btn-batch-import" ${activePeriod === "all" ? 'disabled title="请先选择一个具体账期"' : ""}>${icon("upload")}批量导入多表</button>
        <button type="button" class="btn" id="btn-seed-demo">${icon("plus")}载入示例数据</button>
        ${(boot.periods?.stored?.length || importedCnt) ? `
          <button type="button" class="btn" id="btn-clear-all-db">${icon("trash")}清空全部数据</button>
        ` : ""}
        <button type="button" class="btn ${dbState.masked ? "btn-primary" : ""}" id="btn-db-mask-toggle">
          ${icon(dbState.masked ? "eyeOff" : "eye")}${dbState.masked ? "已开启脱敏预览" : "原始明文查询"}
        </button>
      </div>
    </div>

    ${batchQueue.length ? `
      <section class="precheck-panel anim-in" style="margin-bottom:16px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <strong style="font-size:15px;color:var(--teal-ink)">多文件批量匹配清单（共 ${batchQueue.length} 个文件 → 写入账期：${esc(activePeriod)}）</strong>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn" id="btn-cancel-batch">取消</button>
            <button type="button" class="btn btn-primary" id="btn-confirm-batch-import" ${readyFiles && !checkingBatch && !dbState.uploadingBatch ? "" : "disabled"}>${icon("check")}确认入库 (${readyFiles})</button>
          </div>
        </div>
        <div class="data-grid-wrap">
          <table class="data-grid-table">
            <thead>
              <tr>
                <th>上传文件</th>
                <th>自动匹配目标表（可修改）</th>
                <th>选择工作表 (Sheet)</th>
                <th>数据行数</th>
                <th>核查状态</th>
                <th style="width:66px">操作</th>
              </tr>
            </thead>
            <tbody>
              ${batchQueue.map((item, idx) => `
                <tr>
                  <td><strong>${esc(item.file.name)}</strong><div style="font-size:11px;color:var(--fg-muted)">${esc(item.pre?.match_reason || "")}</div></td>
                  <td>
                    <select class="snapshot-select" style="height:30px;min-width:190px" data-batch-code-idx="${idx}">
                      ${boot.nodes.map(nd => `<option value="${esc(nd.code)}" ${nd.code === item.targetCode ? "selected" : ""}>${esc(nd.code)} · ${esc(nd.name)}</option>`).join("")}
                    </select>
                  </td>
                  <td>
                    <select class="snapshot-select" style="height:30px;min-width:130px" data-batch-sheet-idx="${idx}">
                      ${(item.pre?.sheets || [{ name: item.targetSheet || "Sheet1", row_count: item.pre?.row_count || 0 }]).map(sh => `
                        <option value="${esc(sh.name)}" ${sh.name === item.targetSheet ? "selected" : ""}>${esc(sh.name)} (${sh.row_count}行)</option>
                      `).join("")}
                    </select>
                  </td>
                  <td>${item.pre?.row_count ?? 0} 行</td>
                  <td>
                    ${item.recheck ? "重新预检中…" : item.error || item.uploadError || item.pre?.roster_issue
                      ? `<span style="color:#A6281B;font-size:12px">${esc(item.error || item.uploadError || item.pre.roster_issue)}</span>`
                      : item.pre?.quality?.total_issues
                        ? `<span class="mod-badge mod-badge-att">待核对 ${item.pre.quality.total_issues} 处</span>`
                        : `<span class="mint-pill">列匹配 ${item.pre?.matched_std?.length || 0}/${item.pre?.std_total || 0}</span>`}
                  </td>
                  <td><button type="button" class="btn" style="height:26px;padding:0 8px;font-size:11.5px" data-batch-remove="${idx}">移除</button></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </section>
    ` : ""}

    ${mode === "table" ? `
      <div class="db-studio-grid anim-in" style="--i:3">
        <!-- 左侧：114 张中央数据库表目录 -->
        <aside class="db-catalog-pane">
          <input type="search" class="search-box" style="min-width:0;width:100%" id="db-cat-search" placeholder="搜索表名或编号（如 S03、花名册）…" value="${esc(dbState.catQ || "")}">

          <div style="display:flex;flex-wrap:wrap;gap:5px">
            ${[
              ["dashboard", `看板用 (${dashCnt})`],
              ["all", `全部 (${boot.nodes.length})`],
              ...(masterCnt ? [["master", `主数据底座 (${masterCnt})`]] : []),
              ["imported", `已导入 (${importedCnt})`],
              ["missing", `未导入 (${missingCnt})`],
              ["derived", `自动汇总 (${derivedCnt})`],
              ["源表", `源表 (${srcCnt})`],
              ["汇总表", `汇总表 (${aggCnt})`],
              ["产出", `需求 (${outCnt})`],
            ].map(([k, lbl]) => `
              <button type="button" class="seg-pill ${layerFilter === k ? "is-active" : ""}" style="padding:4px 10px;font-size:12px" data-db-layer="${k}">${lbl}</button>
            `).join("")}
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:5px">
            ${[
              ["all", "全模块"],
              ["rec", "招聘"],
              ["er", "员工关系"],
              ["pay", "薪酬"],
            ].map(([k, lbl]) => `
              <button type="button" class="seg-pill ${modFilter === k ? "is-active" : ""}" style="padding:3px 9px;font-size:11.5px" data-db-mod="${k}">${lbl}</button>
            `).join("")}
          </div>

          <div class="db-table-list">
            ${filteredCatalog.map(n => {
              const gTier = n.governance?.tier || "";
              const statusPill = gTier === "merged_retired"
                ? `<span class="tag-soft" style="padding:2px 7px;font-size:11px;opacity:.75">已归并</span>`
                : n.is_derived
                  ? `<span class="mod-badge mod-badge-pay" style="padding:2px 7px;font-size:11px">汇总${n.row_count}条</span>`
                  : n.has_data
                    ? `<span class="mint-pill" style="padding:2px 8px;font-size:11px">${n.for_dashboard ? `看板·${n.row_count}条` : `${n.row_count}条`}</span>`
                    : n.for_dashboard
                      ? `<span class="mod-badge mod-badge-att" style="padding:2px 7px;font-size:11px;flex-shrink:0">看板待补</span>`
                      : `<span style="font-size:11px;color:var(--fg-muted);flex-shrink:0">暂不用补</span>`;
              return `
              <button type="button" class="db-table-item ${n.code === activeNode.code ? "is-active" : ""}" data-select-db-node="${esc(n.code)}" style="${gTier === "merged_retired" ? "opacity:.68" : ""}">
                <div style="display:flex;align-items:center;gap:6px;min-width:0">
                  <span class="db-code-pill">${esc(n.code)}</span>
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px">${esc(n.name)}</span>
                  ${n.for_dashboard ? `<span class="mint-pill" style="padding:1px 5px;font-size:10px;flex-shrink:0">看板用</span>` : ""}
                </div>
                ${statusPill}
              </button>
            `;
            }).join("") || `<div style="padding:20px;text-align:center;color:var(--fg-muted);font-size:12.5px">无匹配表项</div>`}
          </div>
        </aside>

        <!-- 右侧工作区 -->
        <section class="db-work-pane">
          <div class="db-work-sticky-head">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0">
              <span class="db-code-pill" style="font-size:12px;padding:3px 8px">${esc(activeNode.code)}</span>
              <strong style="font-size:16.5px;font-weight:750;color:var(--fg)">${esc(activeNode.name)}</strong>
              ${activeNode.for_dashboard ? `<span class="mint-pill">看板用核心表</span>` : ""}
              <span class="${modBadgeClass(activeNode.module)}">${esc(activeNode.layer)} · ${esc(activeNode.team)}</span>
              ${activeNode.is_derived
                ? `<span class="mod-badge mod-badge-pay">${esc(periodLabel)} 自动汇总 ${activeNode.row_count} 条</span>`
                : activeNode.has_data
                  ? `<span class="mint-pill">${esc(periodLabel)} 已存 ${activeNode.row_count} 条</span>`
                  : activeNode.for_dashboard
                    ? `<span class="mod-badge mod-badge-att">看板待补</span>`
                    : `<span class="tag-soft">暂不用补（不影响看板）</span>`}
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <a href="/api/platform/export-node?code=${esc(activeNode.code)}&template=1" class="btn" style="height:31px;font-size:12px">${icon("download")}下载模板</a>
              ${activeNode.has_data && boot.access?.can_export_data !== false && detail ? `<a id="db-export-filtered" href="/api/platform/export-node?code=${esc(activeNode.code)}&period=${encodeURIComponent(detail.period)}&q=${encodeURIComponent(detail.query || "")}${dbState.masked ? "&masked=1" : ""}" class="btn btn-primary" style="height:31px;font-size:12px">${icon("download")}${detail.query ? "导出匹配" : "导出本表"} (.xlsx)</a>` : ""}
            </div>
          </div>
          <div class="db-top-split">
            <div class="db-meta-box">
              <div>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                  <span class="db-code-pill" style="font-size:12px;padding:3px 8px">${esc(activeNode.code)}</span>
                  <h2 style="margin:0;font-size:19px;font-weight:750">${esc(activeNode.name)}</h2>
                  ${activeNode.for_dashboard ? `<span class="mint-pill">看板用核心表</span>` : ""}
                  <span class="${modBadgeClass(activeNode.module)}">${esc(activeNode.layer)} · ${esc(activeNode.team)}</span>
                  ${activeNode.governance?.tier === "master_data"
                    ? `<span class="mint-pill">主数据底座 · SSOT</span>`
                    : activeNode.governance?.tier === "merged_retired"
                      ? `<span class="mod-badge mod-badge-att">已归并停用（成都）</span>`
                      : activeNode.governance?.tier === "standby"
                        ? `<span class="tag-soft">标准契约保留（待启用）</span>`
                        : ""}
                  ${activeNode.is_derived
                    ? `<span class="mod-badge mod-badge-pay">${esc(periodLabel)} 自动汇总 ${activeNode.row_count} 条</span>`
                    : activeNode.has_data
                      ? `<span class="mint-pill">${esc(periodLabel)} 已存 ${activeNode.row_count} 条</span>`
                      : activeNode.for_dashboard
                        ? `<span class="mod-badge mod-badge-att">看板待补</span>`
                        : `<span class="tag-soft">暂不用补（不影响看板）</span>`}
                </div>
                ${activeNode.code.startsWith("S") && activeNode.governance && activeNode.governance.tier !== "merged_retired" ? `
                  <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">
                    ${activeNode.governance.required_keys?.length ? `<span class="mod-badge mod-badge-pay">必填主键：${esc(activeNode.governance.required_keys.join(" · "))}</span>` : ""}
                    ${activeNode.governance.required_fields?.length ? `<span class="tag-soft">必填业务：${esc(activeNode.governance.required_fields.join(" · "))}</span>` : ""}
                    ${activeNode.governance.auto_enrich_fields?.length ? `<span class="mint-pill">自动回填（可留空）：${esc(activeNode.governance.auto_enrich_fields.join(" · "))}</span>` : ""}
                  </div>
                ` : ""}
              </div>

              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                <a href="/api/platform/export-node?code=${esc(activeNode.code)}&template=1" class="btn">${icon("download")}下载标准模板 (.xlsx)</a>
                ${canEditRows && activePeriod !== "all" ? `<button type="button" class="btn" id="btn-toggle-inline-add">${icon("plus")}在线录入一行</button>` : ""}
                ${activeNode.has_data ? `
                  ${boot.access?.can_export_data !== false && detail ? `<a id="db-export-filtered" href="/api/platform/export-node?code=${esc(activeNode.code)}&period=${encodeURIComponent(detail.period)}&q=${encodeURIComponent(detail.query || "")}${dbState.masked ? "&masked=1" : ""}" class="btn btn-primary">${icon("download")}${detail.query ? "导出匹配记录" : "导出本表数据"} (.xlsx)</a>` : ""}
                  ${!activeNode.is_derived ? `<button type="button" class="btn" id="btn-clear-node-data" data-clear-code="${esc(activeNode.code)}">${icon("trash")}${activePeriod === "all" ? "清空全部账期" : "清空当期"}</button>` : ""}
                ` : ""}
                ${activeNode.layer === "产出" && activeNode.code !== "P06" && !GATED_DELIVERIES.has(activeNode.code) ? `
                  <a href="/api/platform/export-bundle?code=${esc(activeNode.code)}&period=${encodeURIComponent(activePeriod)}${dbState.masked ? "&masked=1" : ""}" class="btn">${icon("package")}导出多表合并交付包 (.xlsx)</a>
                ` : ""}
                ${activeNode.code === "S28" || activeNode.code === "S29" ? `
                  <a href="/legacy" target="_blank" rel="noopener" class="btn">${icon("external")}维护大主管职场映射</a>
                ` : ""}
              </div>
            </div>

            ${activeNode.governance?.tier === "merged_retired" ? `<p class="mod-badge mod-badge-att" style="margin:0">${esc(activeNode.governance.merged_reason)}</p>` : ""}
            ${["H28", "P02"].includes(activeNode.code) ? `<p class="tag-soft">按事件日期滚动汇总。请更新 S17、S18 源表或在劳动风险看板登记人工会签。</p>` : ""}
            ${["P01", "P06"].includes(activeNode.code) ? `
              <div class="db-dropzone">
                <strong>由 S03 花名册、S19 离职登记和核验结论生成</strong>
                ${activeNode.code === "P06" ? `
                  <span>${detail?.monthly_report ? `已确认第 ${detail.monthly_report.version} 版` : "未确认月报"}</span>
                  <a href="#/board/BD_ER_3">查看绩效月报与确认记录 →</a>
                ` : ""}
              </div>
            ` : `
            ${activePeriod === "all" ? `<div class="db-dropzone"><span>请选择一个具体账期后再导入 Excel。</span></div>` : `
            <div class="db-dropzone" id="db-upload-dropzone" data-upload-code="${esc(activeNode.code)}">
              <div style="font-size:13px;font-weight:650;color:var(--fg)">
                拖拽或选择 Excel 导入（${esc(activePeriod)} 账期）
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
                  <label style="display:inline-flex;align-items:center;gap:4px;font-size:12px;color:var(--fg-secondary);cursor:pointer">
                    <input type="checkbox" id="chk-precheck-mode" ${dbState.precheckBeforeImport !== false ? "checked" : ""}> 导入前检查
                  </label>
                  <label style="display:inline-flex;align-items:center;gap:4px;font-size:12px;color:var(--fg-secondary);cursor:pointer">
                    <input type="checkbox" id="chk-append-mode" ${dbState.appendMode ? "checked" : ""}> 追加导入
                  </label>
                </div>
                <input type="file" id="db-file-input" accept=".xlsx,.xlsm,.csv" multiple hidden>
                <button type="button" class="btn btn-primary" style="height:32px;padding:0 13px;font-size:12.5px" id="btn-pick-excel">${icon("upload")}选择 Excel 导入</button>
              </div>
            </div>`}
            `}
          </div>

          ${GATED_DELIVERIES.has(activeNode.code) ? renderDeliveryGate(activeNode.code, activeNode.delivery_gate, activePeriod, boot.access, dbState.masked) : ""}

          ${emailDraft ? `
            <div class="precheck-panel" style="background:var(--surface-subtle)">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
                <strong style="font-size:13.5px;color:var(--teal-ink)">已自动生成《月度人力成本汇报邮件正文草稿》</strong>
                <button type="button" class="btn" style="height:30px;padding:0 11px;font-size:12px" data-copy-text="${esc(emailDraft)}">${icon("copy")}复制邮件正文</button>
              </div>
              <pre style="margin:6px 0 0;white-space:pre-wrap;font-family:var(--font-sans);font-size:12.5px;color:var(--fg-secondary);line-height:1.6">${esc(emailDraft)}</pre>
            </div>
          ` : ""}

          <!-- 导入前表头与多 Sheet 选择 + 异常核查确认卡 -->
          ${precheck ? `
            <div class="precheck-panel">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                  <strong style="font-size:14.5px;color:var(--teal-ink)">导入前检查：《${esc(precheck.filename)}》（共 ${precheck.row_count} 行 → 账期 ${esc(precheck.period)}）</strong>
                  ${(precheck.sheets || []).length > 1 ? `
                    <label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600">
                      工作表：
                      <select id="sel-precheck-sheet" class="snapshot-select" style="height:30px;min-width:140px">
                        ${precheck.sheets.map(sh => `<option value="${esc(sh.name)}" ${sh.name === precheck.sheet ? "selected" : ""}>${esc(sh.name)} (${sh.row_count}行 · 匹配${sh.matched_std}列)</option>`).join("")}
                      </select>
                    </label>
                  ` : `<span class="tag-soft">工作表：${esc(precheck.sheet)}</span>`}
                </div>
                <div style="display:flex;gap:8px">
                  <button type="button" class="btn" id="btn-cancel-precheck">取消重选</button>
                  <button type="button" class="btn btn-primary" id="btn-confirm-precheck" ${dbState.checkingSingle || dbState.uploadingSingle || precheck.roster_issue || precheck.period !== activePeriod ? "disabled" : ""}>${icon("check")}确认无误，写入数据库</button>
                </div>
              </div>

              <div style="display:flex;flex-wrap:wrap;gap:6px">
                <span class="mint-pill">已匹配标准列 ${precheck.matched_std.length}/${precheck.std_total}</span>
                ${precheck.governance_report ? (
                  precheck.governance_report.contract_passed
                    ? `<span class="mint-pill">治理契约通过</span>`
                    : (precheck.governance_report.missing_required || []).map(c => `<span class="mod-badge mod-badge-att">缺必填列：${esc(c)}</span>`).join("")
                ) : ""}
                ${precheck.governance_report?.auto_enrich_fields?.length ? `<span class="tag-soft">入库自动回填：${esc(precheck.governance_report.auto_enrich_fields.slice(0, 5).join("、"))}</span>` : ""}
                ${precheck.alias_mappings.map(m => `<span class="mod-badge mod-badge-pay">自动识别列名：${esc(m.from)} → ${esc(m.to)}</span>`).join("")}
                ${precheck.missing_std.map(c => `<span class="tag-soft">未见列：${esc(c)}（保留空白列）</span>`).join("")}
                ${precheck.extra_cols.map(c => `<span class="tag-soft">扩展列：${esc(c)}</span>`).join("")}
              </div>

              ${precheck.roster_issue ? `<p class="mod-badge mod-badge-att">${esc(precheck.roster_issue)}</p>` : ""}
              ${precheck.roster_day && !precheck.roster_issue ? `<p class="tag-soft">花名册快照 ${esc(precheck.roster_day)}</p>` : ""}
              ${renderQualityAlertBlock(precheck.quality)}

              ${precheck.preview_rows.length ? `
                <div class="data-grid-wrap">
                  <table class="data-grid-table">
                    <thead><tr>${precheck.preview_columns.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead>
                    <tbody>
                      ${precheck.preview_rows.map(r => `<tr>${precheck.preview_columns.map(c => `<td>${esc(r[c] ?? "")}</td>`).join("")}</tr>`).join("")}
                    </tbody>
                  </table>
                </div>
              ` : ""}
            </div>
          ` : ""}

          ${!precheck && detail?.quality?.total_issues ? renderQualityAlertBlock(detail.quality, activeNode.code, activePeriod, boot.access?.can_export_data !== false, dbState.masked) : ""}

          <!-- 历史批次版本留档与一键回退栏 -->
          ${snapshots.length ? `
            <div class="snapshot-bar">
              <div style="font-size:12.5px;color:var(--fg-secondary)">
                <strong>${esc(activePeriod)} 历史批次（${snapshots.length} 版）</strong>
              </div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                <select id="sel-snapshot-id" class="snapshot-select" aria-label="选择历史导入批次">
                  ${snapshots.map((s, i) => `<option value="${s.snap_id}">${i === 0 ? "【最新】" : `【历史#${snapshots.length - i}】`}${esc(s.batch_label)} · 恢复 ${s.row_count} 条</option>`).join("")}
                </select>
                <button type="button" class="btn" style="height:32px;padding:0 12px;font-size:12px" id="btn-restore-snapshot" data-restore-code="${esc(activeNode.code)}">${icon("diff")}回退本账期至选中批次</button>
              </div>
            </div>
          ` : ""}

          ${dbState.lastReceipt && dbState.lastReceipt.node_code === activeNode.code ? `
            <div class="receipt-banner">
              <div>
                <strong>${dbState.lastReceipt.mode === "historical_snapshot" ? "历史快照已补录" : "入库成功"}</strong>
                · ${dbState.lastReceipt.rows_imported} 条 · ${esc(dbState.lastReceipt.snapshot_day || dbState.lastReceipt.period)}（本账期最新版本 ${dbState.lastReceipt.total_rows} 条）
              </div>
              <span style="font-size:12px">${esc(dbState.lastReceipt.updated_at)}</span>
            </div>
          ` : ""}

          ${(dbState.showAddForm || editingRow) && canEditRows ? `
            <form class="inline-add-form" id="form-inline-add-row" data-row-period="${esc(editingRow?._period_ym || "")}" data-add-code="${esc(activeNode.code)}" data-edit-row-id="${editingRow ? editingRow._row_id : ""}">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <strong>${editingRow ? `修改《${esc(activeNode.name)}》记录（行 ID: ${editingRow._row_id}）` : `在线向《${esc(activeNode.name)}》新增一条记录（直接存入 hr_dw.db）`}</strong>
                <button type="button" class="icon-btn" id="btn-cancel-inline-add" aria-label="收起">${icon("close")}</button>
              </div>
              <div class="inline-add-fields">
                ${cols.map(c => `
                  <div class="inline-field">
                    <label>${esc(c)}</label>
                    <input type="text" name="${esc(c)}" placeholder="输入${esc(c)}" value="${esc(editingRow ? (editingRow[c] ?? "") : "")}">
                  </div>
                `).join("")}
              </div>
              <div style="display:flex;justify-content:flex-end;gap:8px">
                <button type="submit" class="btn btn-primary">${icon("check")}${editingRow ? "保存修改" : "保存写入中央数据库"}</button>
              </div>
            </form>
          ` : ""}

          <!-- 数据表格区 -->
          <div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;flex-wrap:wrap">
              <div style="font-weight:750;font-size:14.5px">
                ${activeNode.has_data
                  ? `${activeNode.is_derived ? "上游源表自动汇总结果" : "数据库查询结果"}（共匹配 ${totalRows} 条）`
                  : `标准模板表头结构预览（共 ${cols.length} 列，导入后直接在此处查询）`}
              </div>
              ${activeNode.has_data ? `
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                  <input type="search" class="search-box" style="height:32px" id="db-row-search" placeholder="输入工号、姓名、部门或任意值筛选…" value="${esc(dbState.rowQ || "")}">
                  ${detail && detail.pages > 1 ? `
                    <button type="button" class="btn" style="height:32px;padding:0 10px" data-db-page="${Math.max(1, detail.page - 1)}" ${detail.page <= 1 ? "disabled" : ""}>上一页</button>
                    <span style="font-size:12px;color:var(--fg-muted)">第 ${detail.page}/${detail.pages} 页</span>
                    <button type="button" class="btn" style="height:32px;padding:0 10px" data-db-page="${Math.min(detail.pages, detail.page + 1)}" ${detail.page >= detail.pages ? "disabled" : ""}>下一页</button>
                  ` : ""}
                </div>
              ` : ""}
            </div>

            <div class="data-grid-wrap">
              <table class="data-grid-table">
                <thead>
                  <tr>
                    <th style="width:46px">#</th>
                    ${cols.map((c, idx) => `<th><span style="color:var(--teal);font-family:var(--font-mono);font-size:11px;margin-right:4px">${idx + 1}.</span>${esc(c)}</th>`).join("")}
                    ${activeNode.has_data && canEditRows ? `<th style="width:118px">操作</th>` : ""}
                  </tr>
                </thead>
                <tbody>
                  ${activeNode.has_data ? (
                    rows.length ? rows.map((r, idx) => `
                      <tr>
                        <td style="color:var(--fg-muted)">${((detail?.page || 1) - 1) * 50 + idx + 1}</td>
                        ${cols.map(c => `<td title="${esc(r[c] ?? "")}">${esc(r[c] ?? "")}</td>`).join("")}
                        ${canEditRows ? `
                          <td>
                            ${r._row_id ? `
                              <div style="display:inline-flex;gap:4px">
                                <button type="button" class="btn" style="height:25px;padding:0 8px;font-size:11.5px" data-edit-row="${r._row_id}" data-edit-code="${esc(activeNode.code)}">编辑</button>
                                <button type="button" class="btn" style="height:25px;padding:0 8px;font-size:11.5px" data-del-row="${r._row_id}" data-row-period="${esc(r._period_ym || "")}" data-del-code="${esc(activeNode.code)}">删除</button>
                              </div>
                            ` : ""}
                          </td>
                        ` : ""}
                      </tr>
                    `).join("") : `
                      <tr>
                        <td colspan="${cols.length + (canEditRows ? 2 : 1)}" style="text-align:center;padding:24px;color:var(--fg-muted)">当前筛选条件下未找到匹配记录</td>
                      </tr>
                    `
                  ) : `
                    <tr>
                      <td style="color:var(--fg-muted)">示例</td>
                      ${cols.map(c => `<td style="color:var(--fg-muted);font-style:italic">待导入（${esc(c)}）</td>`).join("")}
                    </tr>
                  `}
                </tbody>
              </table>
            </div>
          </div>

          <!-- 底部双栏：本表上下游关系 + 关联看板与小工具 -->
          <div class="db-context-grid">
            <div class="db-context-box">
              <h3>本表在中央数据库中的上下游关系</h3>
              <div style="display:flex;flex-direction:column;gap:8px">
                <div style="font-size:12px;color:var(--fg-secondary)">
                  <strong>上游来源：</strong>
                  ${upNodes.length
                    ? upNodes.map(u => `<button type="button" class="rep-chip" style="padding:3px 9px;font-size:12px;margin:2px;background:var(--surface)" data-select-db-node="${esc(u.code)}">${esc(u.code)} · ${esc(u.name)}</button>`).join("")
                    : `<span>源头采集表（输入渠道：${esc(activeNode.channel)}）</span>`}
                </div>
                <div style="font-size:12px;color:var(--fg-secondary)">
                  <strong>下游去向：</strong>
                  ${downNodes.length
                    ? downNodes.map(d => `<button type="button" class="rep-chip" style="padding:3px 9px;font-size:12px;margin:2px;background:var(--surface)" data-select-db-node="${esc(d.code)}">${esc(d.code)} · ${esc(d.name)}</button>`).join("")
                    : `<span>业务交付出口（${esc(activeNode.delivery)}）</span>`}
                </div>
              </div>
            </div>

            <div class="db-context-box">
              <h3>关联业务看板与日常小工具</h3>
              <div class="rep-chips">
                ${linkedBoards.map(b => `<a href="#/board/${esc(b.id)}" class="rep-chip" style="padding:4px 10px;font-size:12px;background:var(--surface)"><span class="dot-kind"></span><span>看板：${esc(b.name)}</span></a>`).join("")}
                ${linkedTools.map(t => `<button type="button" class="rep-chip" style="padding:4px 10px;font-size:12px;background:var(--surface)" data-open-tool="${esc(t.id)}">工具：${esc(t.name)}</button>`).join("")}
                ${!linkedBoards.length && !linkedTools.length ? `<span style="font-size:12px;color:var(--fg-muted)">作为中央数据库标准台账供跨模块核算与查询</span>` : ""}
              </div>
            </div>
          </div>
        </section>
      </div>
    ` : `
      <!-- 跨表搜索模式（同时覆盖直接导入表与自动汇总表） -->
      <section class="white-card anim-in" style="--i:3">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:18px">
          <h2 style="margin:0;font-size:18px;font-weight:750">跨表搜索</h2>

          <form id="form-global-db-search" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <input type="search" class="search-box" style="min-width:300px" id="global-db-q" placeholder="输入工号、姓名、部门或任意关键词…" value="${esc(dbState.globalQ || "")}">
            <button type="submit" class="btn btn-primary">${icon("search")}搜索全部表</button>
          </form>
        </div>

        ${!gRes || gRes.imported_table_count === 0 ? `
          <div style="padding:32px 24px;text-align:center;border-radius:var(--radius-md);background:var(--surface-subtle);border:1px solid var(--border)">
            <div style="font-size:15px;font-weight:700;margin-bottom:6px">当前中央数据库尚无已导入的数据</div>
            <div style="font-size:13px;color:var(--fg-secondary);margin-bottom:16px">您可以切换到「按表下载模板 · 导入与查询明细」上传 Excel，或直接点击下方按钮载入虚构示例数据立即体验跨表搜索：</div>
            <div style="display:inline-flex;gap:10px;flex-wrap:wrap;justify-content:center">
              <button type="button" class="btn btn-primary" data-db-mode="table">去选择模板并导入数据 →</button>
              <button type="button" class="btn" id="btn-seed-demo-empty">${icon("plus")}载入示例数据立即体验</button>
            </div>
          </div>
        ` : gRes.tables.length === 0 ? `
          <div style="padding:32px;text-align:center;color:var(--fg-muted)">在当前有数据的 ${gRes.imported_table_count} 张表中未检索到包含「${esc(gRes.query)}」的记录</div>
        ` : `
          <div style="margin-bottom:14px;font-size:13px;color:var(--teal-ink);font-weight:600">
            共在 ${gRes.matched_table_count} 张数据表（含自动汇总表）中检索到 ${gRes.total_hits} 条记录：
          </div>
          <div style="display:flex;flex-direction:column;gap:16px">
            ${gRes.tables.map(tb => `
              <div style="border:1px solid var(--border);border-radius:var(--radius-md);padding:16px 18px">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;flex-wrap:wrap">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                    <span class="db-code-pill">${esc(tb.code)}</span>
                    <strong style="font-size:15px">${esc(tb.name)}</strong>
                    ${tb.is_derived
                      ? `<span class="mod-badge mod-badge-pay">自动汇总表 · 命中 ${tb.matched_count} / ${tb.table_total} 条</span>`
                      : `<span class="mint-pill">已导入表 · 命中 ${tb.matched_count} / ${tb.table_total} 条</span>`}
                  </div>
                  <button type="button" class="btn" style="height:30px;padding:0 12px;font-size:12px" data-jump-db-table="${esc(tb.code)}">打开单表完整视图 →</button>
                </div>
                <div class="data-grid-wrap">
                  <table class="data-grid-table">
                    <thead>
                      <tr>
                        ${tb.columns.filter(c => c !== "_row_id" && c !== "_period_ym").map(c => `<th>${esc(c)}</th>`).join("")}
                      </tr>
                    </thead>
                    <tbody>
                      ${tb.rows.map(r => `
                        <tr>
                          ${tb.columns.filter(c => c !== "_row_id" && c !== "_period_ym").map(c => `<td>${esc(r[c] ?? "")}</td>`).join("")}
                        </tr>
                      `).join("")}
                    </tbody>
                  </table>
                </div>
              </div>
            `).join("")}
          </div>
        `}
      </section>
    `}
  `;
}

/* ==========================================================================
   中央数据库全链路流向工作台
   ========================================================================== */
export function renderFlowStudioView(boot, fstate) {
  const q = (fstate.q || "").trim().toLowerCase();
  const modShort = { rec: "招聘", er: "员工关系", pay: "薪酬" };

  const filtered = boot.nodes.filter(n => {
    if (fstate.mod !== "all" && n.module !== fstate.mod && !(n.extra_modules || []).includes(fstate.mod)) return false;
    if (q && !(n.name.toLowerCase().includes(q) || n.subgroup.toLowerCase().includes(q) || n.team.toLowerCase().includes(q))) return false;
    return true;
  });

  const renderCol = (layerKey, title) => {
    const items = filtered.filter(n => n.layer === layerKey);
    const groups = new Map();
    items.forEach(n => {
      if (!groups.has(n.subgroup)) groups.set(n.subgroup, []);
      groups.get(n.subgroup).push(n);
    });

    return `
      <div>
        <h2 class="flow-col-title">${esc(title)}（${items.length}）</h2>
        ${Array.from(groups.entries()).map(([gname, list]) => `
          <div class="flow-group">
            <div class="flow-group-name">${esc(gname)}</div>
            <div class="flow-items">
              ${list.map(n => `
                <button type="button" class="flow-pill" data-flow-node="${esc(n.code)}" data-open-node="${esc(n.code)}">
                  <span>${esc(n.name)}</span>
                  <span class="flow-mod-tag">${n.is_derived ? "已汇总" : n.has_data ? "已入库" : esc(modShort[n.module] || n.team)}</span>
                </button>
              `).join("")}
            </div>
          </div>
        `).join("")}
      </div>
    `;
  };

  return `
    <header class="ed-header anim-in" style="--i:0">
      <div>
        <h1>数据流向图</h1>
      </div>
      <div class="ed-actions">
        <a href="#/" class="btn">← 返回首页</a>
        <a href="#/db" class="btn btn-primary">${icon("db")}模板导入与查询</a>
      </div>
    </header>

    <div class="filter-row anim-in" style="--i:1">
      <div class="seg-bar">
        ${[
          ["all", `全部模块 (${boot.nodes.length})`],
          ["rec", "招聘模块"],
          ["er", "员工关系模块"],
          ["pay", "薪酬模块"],
        ].map(([k, lbl]) => `
          <button type="button" class="seg-pill ${fstate.mod === k ? "is-active" : ""}" data-flow-mod="${k}">${lbl}</button>
        `).join("")}
      </div>

      <input type="search" class="search-box" id="flow-search-input" placeholder="搜索报表或需求名称…" value="${esc(fstate.q || "")}">
    </div>

    <div class="flow-board anim-in" style="--i:2" id="flow-canvas-wrap">
      <svg class="flow-svg" id="flow-svg-overlay"></svg>
      <div class="flow-cols">
        ${renderCol("源表", "1. 数据来源")}
        ${renderCol("汇总表", "2. 报表汇总")}
        ${renderCol("产出", "3. 项目需求")}
      </div>
    </div>
    <div class="flow-popover" id="flow-lineage-popover" hidden role="dialog" aria-label="数据血缘悬浮卡片"></div>
  `;
}

/* ==========================================================================
   右侧滑出详情抽屉（20 款小工具全打通工作台 & 数据库节点详情）
   ========================================================================== */
const ONLINE_TOOL_BUTTON_LABELS = {
  T01: "在线核对打车订单合规性 (读取 S45/S44)",
  T02: "在线统计三期阶段与到期提醒 (读取 S21/S03)",
  T06: "在线运行红黄绿风险分级 (读取 S17/S18/S21)",
  T08: "在线生成月度成本汇总与汇报邮件 (读取 S15/S41/S45)",
  T09: "在线合并核对绩效花名册 (读取 S03/S19/S33/S34)",
  T10: "在线生成各队列人数周报汇总 (读取 S03/S02)",
  T11: "在线核对满90天内推结算名单 (读取 S47/S48/S19)",
  T14: "在线查看法定三薪日并核对出勤 (读取 S06/S07/S41)",
  T15: "在线汇总四家供应商入职与结算 (读取 S27/S41)",
  T18: "在线校验排班班次与漏提请假 (读取 S06/S12)",
  T19: "在线交叉核对年假余额与请假单 (读取 S10/S12/S40)",
};

export function renderToolDetailDrawer(tool, nodeMap) {
  const tm = TOOL_META[tool.id] || { modTag: tool.func_label, modFilter: "common", oneLiner: tool.scene };
  const inNodes = (tool.input_nodes || []).map(c => nodeMap[c]).filter(Boolean);
  const outNodes = (tool.output_nodes || []).map(c => nodeMap[c]).filter(Boolean);
  const reconcileCandidates = [...outNodes, ...inNodes];

  const allBoards = Object.values(MODULE_BOARDS).flat();
  const linkedBoard = tool.board_id ? allBoards.find(b => b.id === tool.board_id) : null;
  const onlineBtnLabel = ONLINE_TOOL_BUTTON_LABELS[tool.id] || "";
  const smbShareUrl = tool.share_root
    ? "smb://" + String(tool.share_root).replace(/^\\\\+/, "").replace(/\\/g, "/")
    : "";

  const renderCommonNavLinks = () => `
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      ${linkedBoard ? `<a href="#/board/${esc(linkedBoard.id)}" class="btn btn-primary" data-close-drawer="1">${icon("board")}进入看板：${esc(linkedBoard.name)}</a>` : ""}
      ${tool.id === "T16" ? `<a href="#/db" class="btn btn-primary" data-close-drawer="1">${icon("db")}进入中央数据库工作台</a>` : ""}
      ${inNodes[0] ? `<a href="#/db?code=${esc(inNodes[0].code)}" class="btn" data-close-drawer="1">${icon("upload")}去导入源表 (${esc(inNodes[0].name)})</a>` : ""}
      ${outNodes[0] ? `<a href="#/db?code=${esc(outNodes[0].code)}" class="btn" data-close-drawer="1">${icon("table")}查看结果表 (${esc(outNodes[0].name)})</a>` : ""}
      ${inNodes.length ? `<a href="/api/platform/export-bundle?code=${esc(tool.id)}&tool=1" class="btn">${icon("download")}打包下载所需底表 (.xlsx)</a>` : ""}
      ${tool.local_launch === "raw_inbox_dir" ? `<button type="button" class="btn btn-primary" data-launch-local="raw_inbox_dir">${icon("folder")}在 Finder 打开本机原始表目录</button>` : ""}
      ${tool.local_launch === "interview_dir" ? `<button type="button" class="btn" data-launch-local="interview_dir">${icon("folder")}打开本机项目目录</button>` : ""}
      ${tool.id === "T05" || tool.id === "T16" ? `<a href="/legacy" target="_blank" rel="noopener" class="btn">${icon("external")}打开大主管职场映射维护页</a>` : ""}
      ${tool.external_url ? `<a href="${esc(tool.external_url)}" target="_blank" rel="noopener" class="btn" title="${esc(tool.external_note || "需公司内网环境访问")}">${icon("external")}打开内网系统（${esc(tool.external_note || "需公司内网")}）</a>` : ""}
    </div>
    ${tool.share_root ? `
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding-top:6px">
        <span style="font-size:12px;color:var(--fg-muted)">团队共享盘工具包地址：</span>
        <button type="button" class="btn" style="height:28px;padding:0 10px;font-size:11.5px" data-copy-text="${esc(smbShareUrl)}">${icon("copy")}复制 Mac 访达地址 (smb://)</button>
        <button type="button" class="btn" style="height:28px;padding:0 10px;font-size:11.5px" data-copy-text="${esc(tool.share_root)}">${icon("copy")}复制 Win 路径</button>
      </div>
    ` : ""}
  `;

  return {
    head: `
      <div>
        <h2>${esc(tool.name)}</h2>
        <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <span class="${modBadgeClass(tm.modFilter)}">使用模块：${esc(tm.modTag)}</span>
          <span class="tag-soft">${esc(tool.delivery)}</span>
          ${tool.owner ? `<span class="tag-soft">维护人：${esc(tool.owner)}</span>` : ""}
        </div>
      </div>
      <button type="button" class="icon-btn" id="btn-close-sheet" aria-label="关闭">${icon("close")}</button>
    `,
    body: `
      <p style="margin:0 0 16px;font-size:14px;color:var(--fg-secondary)">${esc(tm.oneLiner)}</p>

      <div class="tool-runner-card">
        <strong style="font-size:14.5px;color:var(--teal-ink)">在线运行与快捷入口</strong>

        ${tool.embedded_app ? `
          <div style="display:flex;flex-direction:column;gap:8px;padding:12px 14px;background:var(--teal-soft);border:1px solid var(--teal);border-radius:10px;max-width:100%;box-sizing:border-box">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
              <strong style="font-size:13px;color:var(--teal-ink)">${esc(tool.embedded_app.name)}</strong>
              <span class="mint-pill" style="font-size:11px;padding:2px 8px">${tool.embedded_app.mode === "static" ? "同源直开" : "本机服务自动拉起"}</span>
            </div>
            <a href="#/tool/${esc(tool.id)}" class="btn btn-primary" id="btn-open-embedded-tool" style="width:100%;justify-content:center;box-sizing:border-box">${icon("external")}打开内置完整工作台</a>
          </div>
        ` : ""}

        ${tool.id === "T04" ? `
          <div style="font-size:12.5px;color:var(--fg-secondary)">在浏览器选择任意包含姓名、工号、手机、身份证或薪资的 Excel，立即扫描敏感列或下载脱敏工作簿：</div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <input type="file" id="tool-des-file" accept=".xlsx,.xlsm" style="font-size:12px;max-width:210px">
            <select id="tool-des-money" class="snapshot-select" style="min-width:130px;height:34px">
              <option value="keep">金额列：保留原值</option>
              <option value="jitter">金额列：区间脱敏</option>
            </select>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn" id="btn-run-des-scan">${icon("search")}扫描敏感列</button>
            <button type="button" class="btn btn-primary" id="btn-run-des-download">${icon("download")}一键脱敏并下载 (.xlsx)</button>
            <button type="button" class="btn" data-launch-local="desensitize_app">打开本机 数据脱敏.app</button>
          </div>
          <div id="tool-runner-output"></div>
        ` : tool.id === "T05" ? `
          <div style="font-size:12.5px;color:var(--fg-secondary)">读取中央数据库的《HR系统花名册 (S03)》与《星图人员明细表 (S02)》，在线比对部门、队列与考勤主管差异：</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-primary" id="btn-run-org-compare">${icon("diff")}立即运行花名册 vs 人员明细比对</button>
            ${linkedBoard ? `<a href="#/board/${esc(linkedBoard.id)}" class="btn" data-close-drawer="1">${icon("board")}查看档案与异动看板</a>` : ""}
            <a href="/legacy" target="_blank" rel="noopener" class="btn">${icon("external")}维护大主管职场映射</a>
            <a href="/api/platform/export-bundle?code=T05&tool=1" class="btn">${icon("download")}打包下载所需底表</a>
          </div>
          <div id="tool-runner-output"></div>
        ` : tool.id === "T13" ? `
          <div style="font-size:12.5px;color:var(--fg-secondary)">填写或修改下方招聘信息，实时预览并一键下载高清宣传海报图片（支持内聘与外聘）：</div>
          <div class="poster-studio-grid">
            <div style="display:flex;flex-direction:column;gap:8px">
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
                <div class="inline-field">
                  <label>招聘类型标签</label>
                  <select id="poster-badge" class="snapshot-select" style="height:32px;min-width:0">
                    <option value="内部竞聘热招">内部竞聘热招</option>
                    <option value="外部社招急聘">外部社招急聘</option>
                    <option value="伯乐内推悬赏">伯乐内推悬赏</option>
                  </select>
                </div>
                <div class="inline-field">
                  <label>海报配色风格</label>
                  <select id="poster-theme" class="snapshot-select" style="height:32px;min-width:0">
                    <option value="teal">松石青（默认）</option>
                    <option value="cobalt">深海蓝</option>
                    <option value="indigo">靛青紫</option>
                  </select>
                </div>
              </div>
              <div class="inline-field">
                <label>岗位名称</label>
                <input type="text" id="poster-title" value="资深客诉处理专员（5名）">
              </div>
              <div class="inline-field">
                <label>部门与工作职场</label>
                <input type="text" id="poster-dept" value="客户服务中心 · 升级投诉组 · 成都职场">
              </div>
              <div class="inline-field">
                <label>岗位亮点（用 · 分隔）</label>
                <input type="text" id="poster-perks" value="标准行政班次 · 晋升通道清晰 · 带教导师一对一辅导">
              </div>
              <div class="inline-field">
                <label>任职要求摘要</label>
                <input type="text" id="poster-req" value="在职满 6 个月，近两次绩效 B+ 及以上，沟通表达清晰">
              </div>
              <div class="inline-field">
                <label>报名方式 / 截止说明</label>
                <input type="text" id="poster-apply" value="飞书联系招聘 HR 谢维报名 · 截止本月 25 日">
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
                <button type="button" class="btn btn-primary" id="btn-download-poster">${icon("download")}下载高清宣传海报 (.png)</button>
                <a href="#/db?code=S54" class="btn" data-close-drawer="1">${icon("table")}查看内聘需求表 (S54)</a>
              </div>
            </div>

            <div class="poster-preview-card" id="poster-live-preview" data-poster-tone="teal">
              <div class="poster-prev-badge" id="prev-p-badge">内部竞聘热招</div>
              <div class="poster-prev-title" id="prev-p-title">资深客诉处理专员（5名）</div>
              <div class="poster-prev-dept" id="prev-p-dept">客户服务中心 · 升级投诉组 · 成都职场</div>
              <div class="poster-prev-box">
                <div class="poster-prev-sec">岗位亮点</div>
                <div id="prev-p-perks">标准行政班次 · 晋升通道清晰 · 带教导师一对一辅导</div>
                <div class="poster-prev-sec" style="margin-top:8px">报名条件</div>
                <div id="prev-p-req">在职满 6 个月，近两次绩效 B+ 及以上，沟通表达清晰</div>
              </div>
              <div class="poster-prev-foot" id="prev-p-apply">飞书联系招聘 HR 谢维报名 · 截止本月 25 日</div>
            </div>
          </div>
        ` : `
          ${onlineBtnLabel ? `
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <button type="button" class="btn btn-primary" data-run-online-tool="${esc(tool.id)}">${icon("check")}${esc(onlineBtnLabel)}</button>
            </div>
          ` : ""}
          ${renderCommonNavLinks()}
          <div id="tool-runner-output"></div>

          ${reconcileCandidates.length ? `
            <div style="padding-top:10px;border-top:1px solid var(--border);display:flex;flex-direction:column;gap:8px">
              <div style="font-size:12.5px;font-weight:650">在线 A/B 逐人逐列对数核验器（上传手工 Excel 与中央数据库结果核对）：</div>
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                <select id="tool-rec-code" class="snapshot-select" style="min-width:165px;height:34px">
                  ${reconcileCandidates.map(n => `<option value="${esc(n.code)}">${esc(n.code)} · ${esc(n.name)}</option>`).join("")}
                </select>
                <input type="file" id="tool-rec-file" accept=".xlsx,.xlsm" style="font-size:12px;max-width:190px">
                <button type="button" class="btn" id="btn-run-ab-reconcile">${icon("check")}执行对数</button>
              </div>
            </div>
          ` : ""}
        `}
      </div>

      ${(tool.sop || []).length ? `
        <div style="margin-bottom:20px">
          <h3 style="margin:0 0 10px;font-size:14px">操作步骤说明</h3>
          <div style="display:flex;flex-direction:column;gap:8px">
            ${tool.sop.map((s, i) => `
              <div style="padding:10px 14px;border-radius:var(--radius-sm);background:var(--surface-subtle);font-size:13px">
                ${i + 1}. ${esc(s)}
              </div>
            `).join("")}
          </div>
        </div>
      ` : ""}

      <div class="lineage-flow-box">
        <div class="lineage-tier">
          <span class="lineage-tier-label">读取的中央数据库上游报表</span>
          <div class="rep-chips">
            ${inNodes.length
              ? inNodes.map(n => `<button type="button" class="rep-chip" data-open-node="${esc(n.code)}"><span>${esc(n.code)} · ${esc(n.name)}</span></button>`).join("")
              : `<span class="tag-soft">本机采集原始邮件或独立文件输入</span>`}
          </div>
        </div>

        <div class="lineage-tier">
          <span class="lineage-tier-label">输出更新的汇总表与项目需求</span>
          <div class="rep-chips">
            ${outNodes.length
              ? outNodes.map(n => `<button type="button" class="rep-chip" data-open-node="${esc(n.code)}"><span>${esc(n.code)} · ${esc(n.name)}</span></button>`).join("")
              : `<span class="tag-soft">输出通用脱敏文件供各场景使用</span>`}
          </div>
        </div>
      </div>
    `,
  };
}

export function renderNodeDetailDrawer(node, nodeMap, allTools, boot = {}, masked = false) {
  const ups = (node.upstreams || []).map(c => nodeMap[c]).filter(Boolean);
  const downs = (node.downstreams || []).map(c => nodeMap[c]).filter(Boolean);
  const relatedTools = allTools.filter(
    t => (t.input_nodes || []).includes(node.code) || (t.output_nodes || []).includes(node.code)
  );
  const tCols = node.template_columns || [];

  return {
    head: `
      <div>
        <div style="display:flex;align-items:center;gap:8px">
          <span class="db-code-pill">${esc(node.code)}</span>
          <h2>${esc(node.name)}</h2>
        </div>
        <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <span class="${modBadgeClass(node.module)}">${esc(node.layer)}</span>
          <span class="tag-soft">${esc(node.subgroup)}</span>
          <span class="tag-soft">负责模块：${esc(node.team)}</span>
          ${node.is_derived
            ? `<span class="mod-badge mod-badge-pay">已自动汇总 ${node.row_count} 条</span>`
            : node.has_data
              ? `<span class="mint-pill">已入库 ${node.row_count} 条</span>`
              : ""}
        </div>
      </div>
      <button type="button" class="icon-btn" id="btn-close-sheet" aria-label="关闭">${icon("close")}</button>
    `,
    body: `
      ${node.demand_desc ? `<p style="margin:0 0 16px;font-size:14px;color:var(--fg-secondary)">${esc(node.demand_desc)}</p>` : ""}

      <div style="padding:16px;border-radius:var(--radius-md);background:var(--teal-soft);border:1px solid var(--border-strong);margin-bottom:18px">
        <div style="font-weight:750;font-size:14px;color:var(--teal-ink);margin-bottom:6px">中央数据库模板与数据操作</div>
        <div style="font-size:12.5px;color:var(--fg-secondary);margin-bottom:12px">
          本表已生成专属 Excel 标准模板（含 ${tCols.length} 个标准字段），导入后保存在 <code>db/hr_dw.db</code>。
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <a href="/api/platform/export-node?code=${esc(node.code)}&template=1" class="btn" style="background:var(--surface)">${icon("download")}下载标准模板 (.xlsx)</a>
          <a href="#/db?code=${esc(node.code)}" class="btn btn-primary" data-close-drawer="1">${icon("db")}${node.has_data ? `查看本表数据 (${node.row_count}条)` : "前往导入或查询此表"} →</a>
          ${node.has_data ? `<a href="/api/platform/export-node?code=${esc(node.code)}" class="btn" style="background:var(--surface)">${icon("download")}导出本表数据</a>` : ""}
          ${node.layer === "产出" && !GATED_DELIVERIES.has(node.code) ? `<a href="/api/platform/export-bundle?code=${esc(node.code)}" class="btn" style="background:var(--surface)">${icon("package")}导出多表合并交付包</a>` : ""}
        </div>
      </div>

      ${GATED_DELIVERIES.has(node.code) ? renderDeliveryGate(node.code, node.delivery_gate, boot.periods?.active, boot.access, masked) : ""}

      <div style="margin-bottom:18px">
        <div class="bento-sublabel">标准模板字段结构（${tCols.length} 列）</div>
        <div class="rep-chips">
          ${tCols.map(c => `<span class="tag-soft">${esc(c)}</span>`).join("")}
        </div>
      </div>

      <div class="lineage-flow-box">
        <div class="lineage-tier">
          <span class="lineage-tier-label">上游数据来源</span>
          <div class="rep-chips">
            ${ups.length
              ? ups.map(u => `<button type="button" class="rep-chip" data-open-node="${esc(u.code)}"><span class="dot-kind ${u.layer === "源表" ? "is-src" : ""}"></span><span>${esc(u.code)} · ${esc(u.name)}</span></button>`).join("")
              : `<span class="tag-soft">源头输入表（渠道：${esc(node.channel)}）</span>`}
          </div>
        </div>

        <div style="color:var(--fg-muted);font-size:12.5px">↓ 经中央数据库流转</div>

        <div class="lineage-tier">
          <span class="lineage-tier-label">当前节点</span>
          <div><span class="mint-pill" style="font-size:13.5px;padding:6px 13px">${esc(node.code)} · ${esc(node.name)}</span></div>
        </div>

        <div style="color:var(--fg-muted);font-size:12.5px">↓ 向下游供给</div>

        <div class="lineage-tier">
          <span class="lineage-tier-label">下游汇总表与项目需求</span>
          <div class="rep-chips">
            ${downs.length
              ? downs.map(d => `<button type="button" class="rep-chip" data-open-node="${esc(d.code)}"><span>${esc(d.code)} · ${esc(d.name)}</span></button>`).join("")
              : `<span class="tag-soft">业务交付出口（${esc(node.delivery)}）</span>`}
          </div>
        </div>
      </div>

      ${relatedTools.length ? `
        <div style="margin-top:20px">
          <h3 style="margin:0 0 10px;font-size:14px">关联的日常小工具</h3>
          <div style="display:flex;flex-direction:column;gap:10px">
            ${relatedTools.map(t => {
              const tm = TOOL_META[t.id] || { modTag: t.func_label, modFilter: "common", oneLiner: t.scene };
              return `
                <button type="button" class="lark-card" style="padding:14px 16px" data-open-tool="${esc(t.id)}">
                  <div class="lark-card-top" style="width:100%">
                    <strong>${esc(t.name)}</strong>
                    <span class="${modBadgeClass(tm.modFilter)}">${esc(tm.modTag)}</span>
                  </div>
                  <p class="lark-card-desc" style="margin-top:4px">${esc(tm.oneLiner)}</p>
                </button>
              `;
            }).join("")}
          </div>
        </div>
      ` : ""}
    `,
  };
}

/* ==========================================================================
   员工 360° 全景档案（固定视口双栏独立滚动 + 分页签结构化排版 + 全员总表导出）
   ========================================================================== */
function renderSimpleTable(rows, emptyText = "暂无记录") {
  if (!rows || !rows.length) {
    return `<div style="padding:18px 4px;color:var(--fg-muted);font-size:13px">${esc(emptyText)}</div>`;
  }
  const cols = Object.keys(rows[0]);
  const isNumCol = c => rows.some(r => typeof r[c] === "number");
  const fmtCell = (val, num) => {
    if (val === null || val === undefined || val === "") return "—";
    if (num && typeof val === "number") {
      return Number.isInteger(val) ? String(val) : val.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return String(val);
  };
  return `
    <div class="emp360-table-wrap">
      <table class="emp360-table">
        <thead>
          <tr>${cols.map(c => `<th class="${isNumCol(c) ? "is-num" : ""}">${esc(c)}</th>`).join("")}</tr>
        </thead>
        <tbody>
          ${rows.map(r => `<tr>${cols.map(c => {
            const num = isNumCol(c);
            return `<td class="${num ? "is-num" : ""}">${esc(fmtCell(r[c], num))}</td>`;
          }).join("")}</tr>`).join("")}
        </tbody>
      </table>
    </div>
  `;
}

export function renderEmployee360View(boot, empState) {
  const listData = empState.list || { items: [], total_employees: 0, active_count: 0 };
  const items = listData.items || [];
  const prof = empState.profile;
  const masked = !!empState.masked;
  const canExport = boot.access?.can_export_data !== false;
  const activeTab = empState.tab || "overview";
  const isHq = !!(boot.access?.is_hq_view || boot.access?.city === "beijing");
  const curCenter = empState.center || "all";
  const cityCnts = listData.city_counts || {};
  const activeTotal = listData.active_people ?? listData.active_count ?? 0;

  const toneColor = {
    teal: "var(--teal-ink)",
    blue: "#1D4ED8",
    amber: "#B45309",
    purple: "#7C3AED",
    red: "#B91C1C",
  };

  return `
    <section class="emp360-topbar anim-in">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
        <h1 style="margin:0;font-size:21px;font-weight:750">员工 360° 全景档案</h1>
        <span class="mint-pill">${isHq ? "三地在职有效档案" : "在职有效档案"} ${activeTotal} 人</span>
        ${isHq ? `
          <div class="seg-bar" style="padding:3px">
            <button type="button" class="seg-pill ${curCenter === "all" ? "is-active" : ""}" style="padding:4px 11px;font-size:12px" data-emp360-center="all">全部三地</button>
            <button type="button" class="seg-pill ${curCenter === "chengdu" ? "is-active" : ""}" style="padding:4px 11px;font-size:12px" data-emp360-center="chengdu">成都 (${cityCnts.chengdu ?? 0})</button>
            <button type="button" class="seg-pill ${curCenter === "nantong" ? "is-active" : ""}" style="padding:4px 11px;font-size:12px" data-emp360-center="nantong">南通 (${cityCnts.nantong ?? 0})</button>
            <button type="button" class="seg-pill ${curCenter === "wuhan" ? "is-active" : ""}" style="padding:4px 11px;font-size:12px" data-emp360-center="wuhan">武汉 (${cityCnts.wuhan ?? 0})</button>
          </div>
        ` : ""}
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <form id="form-emp360-search" style="display:flex;gap:8px;align-items:center">
          <input type="search" id="emp360-search-input" class="search-box" style="min-width:230px" placeholder="输入工号、姓名或队列（如 Q177151）…" value="${esc(empState.q || "")}">
          <button type="submit" class="btn btn-primary">${icon("search")}查询</button>
        </form>
        ${canExport ? `
          <a href="/api/platform/export-all-employees-360?q=${encodeURIComponent(empState.q || "")}${masked ? "&masked=1" : ""}" class="btn">
            ${icon("download")}${empState.q ? "导出匹配员工360总表" : "导出全员360全景总表"} (.xlsx)
          </a>
        ` : ""}
      </div>
    </section>

    <div class="emp360-shell anim-in" style="--i:1">
      <!-- 左侧：固定高度独立滚动员工列表 -->
      <aside class="emp360-sidebar">
        <div class="emp360-sidebar-head">
          <strong style="font-size:13px">${empState.q ? `搜索结果 (${items.length})` : `在职代表名单 (${items.length})`}</strong>
          ${empState.q ? `<button type="button" class="btn" id="btn-emp360-clear-q" style="height:24px;padding:0 8px;font-size:11.5px">重置</button>` : `<span style="font-size:11.5px;color:var(--fg-muted)">下滑浏览</span>`}
        </div>
        <div class="emp360-list">
          ${items.map(it => `
            <button type="button" class="db-table-item ${it.emp_id === empState.activeId ? "is-active" : ""}" data-select-emp360="${esc(it.emp_id)}" data-select-emp360-city="${esc(it.city || "")}">
              <div style="display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:0">
                <div style="display:flex;align-items:center;gap:6px;width:100%">
                  <span class="db-code-pill">${esc(it.emp_id)}</span>
                  <strong style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(it.name || "—")}</strong>
                  ${it.city_label ? `<span class="tag-soft" style="padding:1px 6px;font-size:10.5px">${esc(it.city_label)}</span>` : ""}
                </div>
                <span style="font-size:11.5px;color:var(--fg-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:165px">${esc(it.queue || it.dept || "—")}</span>
              </div>
              <span class="mint-pill" style="padding:2px 7px;font-size:11px;flex-shrink:0">${it.table_count}表</span>
            </button>
          `).join("") || `<div style="padding:24px;text-align:center;color:var(--fg-muted);font-size:12.5px">无匹配员工</div>`}
        </div>
      </aside>

      <!-- 右侧：固定视口独立滚动全景档案区 -->
      <section class="emp360-main">
        ${empState.loading ? `<div class="emp360-card" style="padding:32px;text-align:center;color:var(--fg-muted)">正在聚合全库档案…</div>` :
          empState.error ? `<div class="precheck-panel" role="alert"><p>${esc(empState.error)}</p></div>` :
          !prof ? `<div class="emp360-card" style="padding:32px;text-align:center;color:var(--fg-muted)">请在左侧选择任意员工，或上方输入工号/姓名查看全景档案。</div>` : (() => {
            const b = prof.base;
            const s = prof.summary;
            const tabs = [
              ["overview", `全景概览`],
              ["comp", `薪酬与津贴 (${s.pay_months + s.allowance_count})`],
              ["att", `考勤与假期 (${prof.attendance.monthly.length + prof.attendance.leaves.length})`],
              ["mob", `晋升与异动 (${s.mobility_count})`],
              ["er", `风险与违纪 (${s.er_count})`],
              ["tables", `关联源表 (${s.table_count})`],
            ];
            return `
              <!-- 1. 重点突出身份头卡 -->
              <div class="emp360-hero">
                <div class="emp360-hero-top">
                  <div class="emp360-identity">
                    <div class="emp360-avatar" aria-hidden="true">${esc((b.name || "?").slice(0, 1))}</div>
                    <div style="min-width:0">
                      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                        <h2 style="margin:0;font-size:21px;font-weight:750">${esc(b.name)}</h2>
                        <span class="db-code-pill" style="font-size:12px;padding:2px 8px">${esc(b.emp_id)}</span>
                        <span class="${b.status === "在职" ? "mint-pill" : "tag-soft"}">${esc(b.status)}</span>
                        ${b.level && b.level !== "—" ? `<span class="tag-soft" style="font-weight:650">${esc(b.level)}</span>` : ""}
                        ${b.tenure && b.tenure !== "—" ? `<span class="emp360-tenure-pill">司龄 ${esc(b.tenure)}</span>` : ""}
                      </div>
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:6px">
                        <span class="mod-badge mod-badge-pay">${esc(b.nature)}${b.vendor && b.vendor !== "—" ? ` · ${esc(b.vendor)}` : ""}</span>
                        ${b.is_virtual ? `<span class="mod-badge mod-badge-att">虚拟入职</span>` : ""}
                        ${b.work_hour_type && b.work_hour_type !== "—" ? `<span class="tag-soft" style="font-size:11.5px">${esc(b.work_hour_type)}</span>` : ""}
                      </div>
                    </div>
                  </div>
                  ${canExport ? `<a href="/api/platform/export-employee-360?emp_id=${encodeURIComponent(b.emp_id)}${masked ? "&masked=1" : ""}" class="btn btn-primary">${icon("download")}导出个人档案 (.xlsx)</a>` : ""}
                </div>

                <!-- 3 栏核心信息聚焦条（突出队列 / 岗位汇报 / 入职背景，自动过滤空值） -->
                <div class="emp360-highlights">
                  <div class="emp360-hl-card">
                    <span class="emp360-hl-kicker">组织归属</span>
                    <strong class="emp360-hl-main" title="${esc(b.queue || b.dept_l3)}">${esc(b.queue && b.queue !== "—" ? b.queue : b.dept_l3)}</strong>
                    <span class="emp360-hl-sub">${esc([b.dept_l3, b.cost_center, b.work_location].filter(x => x && x !== "—").join(" · ") || "—")}</span>
                  </div>
                  <div class="emp360-hl-card">
                    <span class="emp360-hl-kicker">岗位与汇报线</span>
                    <strong class="emp360-hl-main" title="${esc(b.position)}">${esc(b.position && b.position !== "—" ? b.position : "—")}</strong>
                    <span class="emp360-hl-sub">${esc([b.manager && b.manager !== "—" ? `主管 ${b.manager}` : "", b.director && b.director !== "—" && b.director !== b.manager ? `大主管 ${b.director}` : ""].filter(Boolean).join(" · ") || "汇报线待补")}</span>
                  </div>
                  <div class="emp360-hl-card">
                    <span class="emp360-hl-kicker">入职与教育背景</span>
                    <strong class="emp360-hl-main">${esc(b.hire_date && b.hire_date !== "—" ? `${b.hire_date} 入职` : "入职日期未录")}</strong>
                    <span class="emp360-hl-sub">${esc([b.education, b.school, b.major].filter(x => x && x !== "—").join(" · ") || "学历信息未录")}</span>
                  </div>
                </div>

                <!-- 6列整齐指标条 -->
                <div class="emp360-kpi-row">
                  <div class="emp360-kpi-card">
                    <div class="emp360-kpi-lbl">关联中央库表</div>
                    <div class="emp360-kpi-val">${s.table_count} 张</div>
                  </div>
                  <div class="emp360-kpi-card">
                    <div class="emp360-kpi-lbl">最近绩效等级</div>
                    <div class="emp360-kpi-val">${esc(s.latest_perf)} <span style="font-size:12px;font-weight:500;color:var(--fg-muted)">(${s.perf_count}期)</span></div>
                  </div>
                  <div class="emp360-kpi-card">
                    <div class="emp360-kpi-lbl">薪酬/结算记录</div>
                    <div class="emp360-kpi-val">${s.pay_months} 月</div>
                  </div>
                  <div class="emp360-kpi-card">
                    <div class="emp360-kpi-lbl">岗位津贴/补贴</div>
                    <div class="emp360-kpi-val">${s.allowance_count} 项</div>
                  </div>
                  <div class="emp360-kpi-card">
                    <div class="emp360-kpi-lbl">晋升/异动/转自有</div>
                    <div class="emp360-kpi-val">${s.mobility_count} 次</div>
                  </div>
                  <div class="emp360-kpi-card">
                    <div class="emp360-kpi-lbl">红黄绿风险状态</div>
                    <div class="emp360-kpi-val" style="font-size:15px;margin-top:5px;color:${s.risk_badge.includes("红") ? "#B91C1C" : s.risk_badge.includes("黄") ? "#B45309" : "var(--teal-ink)"}">${esc(s.risk_badge)}</div>
                  </div>
                </div>
              </div>

              <!-- 2. 分维度切换页签 -->
              <div class="emp360-tabs" role="tablist">
                ${tabs.map(([k, lbl]) => `
                  <button type="button" class="emp360-tab ${activeTab === k ? "is-active" : ""}" data-emp360-tab="${k}">${lbl}</button>
                `).join("")}
              </div>

              <!-- 3. 当前页签内容区（独立滚动，上方身份头卡与页签始终固定） -->
              <div class="emp360-body">
              ${activeTab === "overview" ? (() => {
                const tlCat = empState.tlCat || "all";
                const allTl = prof.timeline || [];
                const catDefs = [
                  ["all", "全部"],
                  ["role", "岗位与职级"],
                  ["comp", "薪资与津贴"],
                  ["honor", "荣誉与绩效"],
                  ["risk", "违纪与风险"],
                  ["lifecycle", "入离职与三期"],
                ];
                const catCounts = Object.fromEntries(catDefs.map(([k]) => [
                  k,
                  k === "all" ? allTl.length : allTl.filter(ev => (ev.cat || "lifecycle") === k).length,
                ]));
                const shownTl = tlCat === "all" ? allTl : allTl.filter(ev => (ev.cat || "lifecycle") === tlCat);
                return `
                <div style="display:flex;flex-direction:column;gap:14px">
                  <!-- 上半区：整行横向滑动全生命周期时间轴（支持按事件分类筛选） -->
                  <div class="emp360-card">
                    <div class="emp360-card-head" style="flex-wrap:wrap;gap:10px">
                      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                        <h3>全生命周期时间轴</h3>
                        <span class="tag-soft">${shownTl.length} / ${allTl.length} 条</span>
                      </div>
                      <div class="emp360-tl-cats" role="tablist" aria-label="时间轴事件分类">
                        ${catDefs.filter(([k]) => k === "all" || catCounts[k] > 0).map(([k, lbl]) => `
                          <button type="button" class="emp360-tl-cat ${tlCat === k ? "is-active" : ""}" data-emp360-tl-cat="${k}">
                            ${lbl} <span>${catCounts[k]}</span>
                          </button>
                        `).join("")}
                      </div>
                      ${shownTl.length > 3 ? `
                        <div class="emp360-tl-nav">
                          <button type="button" class="emp360-tl-btn" id="btn-emp360-tl-left" title="向左滑动">‹</button>
                          <button type="button" class="emp360-tl-btn" id="btn-emp360-tl-right" title="向右滑动">›</button>
                        </div>
                      ` : ""}
                    </div>
                    ${shownTl.length ? `
                      <div class="emp360-timeline-h" id="emp360-timeline-track">
                        ${shownTl.map(ev => {
                          const dotColor = toneColor[ev.tone] || "var(--teal)";
                          return `
                            <div class="emp360-tl-h-item">
                              <div class="emp360-tl-h-axis">
                                <span class="emp360-tl-h-dot" style="background:${dotColor}"></span>
                                <span class="emp360-tl-h-date">${esc(ev.date)}</span>
                              </div>
                              <div class="emp360-tl-h-card">
                                <span class="tag-soft" style="font-size:11px;color:${dotColor};align-self:flex-start">${esc(ev.tag)}</span>
                                <div class="emp360-tl-h-title" title="${esc(ev.title)}">${esc(ev.title)}</div>
                                ${ev.detail ? `<div class="emp360-tl-h-detail" title="${esc(ev.detail)}">${esc(ev.detail)}</div>` : ""}
                              </div>
                            </div>
                          `;
                        }).join("")}
                      </div>
                    ` : `<div style="color:var(--fg-muted);font-size:13px;padding:8px 2px">该分类下暂无时间轴事件</div>`}
                  </div>

                  <!-- 下半区：双栏等宽并排（绩效带教 + 晋升异动） -->
                  <div class="emp360-overview-cols">
                    <div class="emp360-card">
                      <div class="emp360-card-head">
                        <h3>绩效与带教（S38 / S34）</h3>
                        <span class="tag-soft">${prof.performance.monthly.length} 期绩效</span>
                      </div>
                      ${renderSimpleTable(prof.performance.monthly, "暂无月度绩效记录")}
                      ${prof.performance.mentor.length ? `<div style="margin-top:10px">${renderSimpleTable(prof.performance.mentor)}</div>` : ""}
                    </div>
                    <div class="emp360-card">
                      <div class="emp360-card-head">
                        <h3>晋升、定岗、异动与转自有</h3>
                        <span class="tag-soft">${prof.mobility.length} 条</span>
                      </div>
                      ${renderSimpleTable(prof.mobility, "暂无晋升或异动记录")}
                    </div>
                  </div>
                </div>
              `; })() : activeTab === "comp" ? `
                <div style="display:flex;flex-direction:column;gap:14px">
                  <div class="emp360-card">
                    <div class="emp360-card-head">
                      <h3>月度薪酬 / 外包结算明细（S15 / S41）</h3>
                      <span class="tag-soft">共 ${s.pay_months} 个月</span>
                    </div>
                    ${prof.compensation.own.length ? renderSimpleTable(prof.compensation.own) : ""}
                    ${prof.compensation.vendor.length ? `<div style="${prof.compensation.own.length ? "margin-top:12px" : ""}">${renderSimpleTable(prof.compensation.vendor)}</div>` : ""}
                    ${!prof.compensation.own.length && !prof.compensation.vendor.length ? `<div style="padding:14px 4px;color:var(--fg-muted);font-size:13px">暂无薪酬/结算记录</div>` : ""}
                  </div>
                  <div class="emp360-card">
                    <div class="emp360-card-head">
                      <h3>岗位津贴与补贴（S23 / S24 / S26 / H29 / S42）</h3>
                      <span class="tag-soft">${prof.compensation.allowances.length} 项</span>
                    </div>
                    ${renderSimpleTable(prof.compensation.allowances, "暂无津贴或补贴记录")}
                  </div>
                </div>
              ` : activeTab === "att" ? `
                <div style="display:flex;flex-direction:column;gap:14px">
                  <div class="emp360-card">
                    <div class="emp360-card-head">
                      <h3>月度考勤汇总（S07）</h3>
                      ${prof.attendance.daily_stats ? `
                        <div style="display:flex;gap:6px;flex-wrap:wrap">
                          <span class="tag-soft">日考勤明细 ${prof.attendance.daily_stats["明细记录数"]} 天</span>
                          <span class="tag-soft">待核异常 ${prof.attendance.daily_stats["待核异常次"]} 次</span>
                          <span class="tag-soft">翻班/夜班 ${prof.attendance.daily_stats["翻班/夜班次"]} 次</span>
                        </div>
                      ` : ""}
                    </div>
                    ${renderSimpleTable(prof.attendance.monthly, "暂无月度考勤汇总")}
                  </div>
                  <div class="emp360-card">
                    <div class="emp360-card-head">
                      <h3>年假与专项休假（S40 / S12）</h3>
                      <span class="tag-soft">${prof.attendance.leaves.length} 条</span>
                    </div>
                    ${renderSimpleTable(prof.attendance.leaves, "暂无年假或休假记录")}
                  </div>
                </div>
              ` : activeTab === "mob" ? `
                <div class="emp360-card">
                  <div class="emp360-card-head">
                    <h3>晋升、定岗、队列转岗与外包转自有（P04 / S32 / S33 / S22 / S50 / S58）</h3>
                    <span class="tag-soft">${prof.mobility.length} 条</span>
                  </div>
                  ${renderSimpleTable(prof.mobility, "暂无晋升或异动记录")}
                </div>
              ` : activeTab === "er" ? `
                <div class="emp360-card">
                  <div class="emp360-card-head">
                    <h3>员工关系、违纪、风险 Case 与三期（P02 / S17–S21 / S30–S31）</h3>
                    <span class="tag-soft">当前判级：${esc(s.risk_badge)}</span>
                  </div>
                  ${renderSimpleTable(prof.risk_er.events, "无违纪、风险或离职记录")}
                </div>
              ` : `
                <div class="emp360-card">
                  <div class="emp360-card-head">
                    <h3>该员工在中央数据库命中的全部源表（点击直达核对）</h3>
                    <span class="tag-soft">${prof.linked_tables.length} 张表</span>
                  </div>
                  <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px">
                    ${prof.linked_tables.map(t => `
                      <a href="#/db?code=${esc(t.code)}" class="db-table-item" style="text-decoration:none;border:1px solid var(--border);border-radius:10px;padding:10px 12px">
                        <div style="display:flex;align-items:center;gap:8px;min-width:0">
                          <span class="db-code-pill">${esc(t.code)}</span>
                          <span style="font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.name)}</span>
                        </div>
                        <span class="mint-pill" style="font-size:11px;padding:2px 7px">${t.count}条</span>
                      </a>
                    `).join("")}
                  </div>
                </div>
              `}
              </div>
            `;
          })()}
      </section>
    </div>
  `;
}

/* ==========================================================================
   内置完整工具工作台（全视口内嵌运行 T06 / T07 / T11 / T12 / T13 / T15）
   ========================================================================== */
export function renderEmbeddedToolView(tool, embedState) {
  const title = embedState?.name || tool?.embedded_app?.name || tool?.name || "内置工具";
  const url = embedState?.url || "";
  const bridge = tool?.bridge || null;
  const period = embedState?.period || "";
  const masked = embedState?.masked ? "&masked=1" : "";
  const backHref = embedState?.backHref || "#/module/tools";
  const backLabel = embedState?.backLabel || "← 返回工具库";
  const tabs = embedState?.tabs || [];
  const fullToolHref = embedState?.fullToolHref || "";
  return `
    <section class="emp360-topbar anim-in" style="margin-bottom:10px">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
        <a href="${esc(backHref)}" class="btn">${esc(backLabel)}</a>
        <span class="db-code-pill">${esc(tool?.id || "")}</span>
        <h1 style="margin:0;font-size:19px;font-weight:750">${esc(title)}</h1>
        ${tabs.length ? `
          <div class="seg-bar" style="padding:3px" id="embedded-board-tabs">
            ${tabs.map(t => `
              <button type="button" class="seg-pill ${t.active ? "is-active" : ""}" style="padding:4px 12px;font-size:12.5px" data-embed-tab="${esc(t.key)}">${esc(t.label)}</button>
            `).join("")}
          </div>
        ` : ""}
        ${embedState?.loading
          ? `<span class="tag-soft">正在拉起本地工作台…</span>`
          : embedState?.error
            ? `<span class="mod-badge mod-badge-att">启动失败</span>`
            : `<span class="mint-pill">${esc(embedState?.statusText || "运行中")}</span>`}
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        ${fullToolHref ? `<a href="${esc(fullToolHref)}" class="btn">完整处理工作台 →</a>` : ""}
        ${bridge?.sync_label ? `<button type="button" class="btn btn-primary" id="btn-tool-bridge-sync">${icon("refresh")}${esc(bridge.sync_label)}</button>` : ""}
        ${bridge?.bundle_label ? `<a href="/api/platform/export-tool-bundle?id=${encodeURIComponent(tool?.id || "")}&period=${encodeURIComponent(period)}${masked}" class="btn">${icon("download")}${esc(bridge.bundle_label)}</a>` : ""}
        ${url ? `<button type="button" class="btn" id="btn-reload-embedded-iframe">刷新工作台</button>` : ""}
        ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener" class="btn">${icon("external")}新窗口全屏</a>` : ""}
      </div>
    </section>

    ${embedState?.loading ? `
      <div class="emp360-card" style="padding:48px;text-align:center;color:var(--fg-muted)">
        正在自动启动内置工作台服务，首次启动约需 1–2 秒…
      </div>
    ` : embedState?.error ? `
      <div class="precheck-panel" role="alert">
        <p>${esc(embedState.error)}</p>
        <button type="button" class="btn btn-primary" id="btn-retry-embedded-tool">重试启动</button>
      </div>
    ` : `
      <div style="${embedState?.seamless
        ? "background:transparent;border:0;border-radius:0;overflow:hidden;height:calc(100vh - 148px);min-height:620px"
        : "background:var(--surface);border:1px solid var(--border);border-radius:14px;overflow:hidden;box-shadow:var(--shadow-card);height:calc(100vh - 168px);min-height:580px"}">
        <iframe id="embedded-tool-iframe" src="${esc(url)}" title="${esc(title)}" style="width:100%;height:100%;border:0;display:block;background:${embedState?.seamless ? "var(--bg)" : "#fff"}"></iframe>
      </div>
    `}
  `;
}
