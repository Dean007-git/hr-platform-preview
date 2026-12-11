/* ==========================================================================
   管理汇报模式（Presentation Mode）· 5 幕深蓝低装饰高管驾驶舱
   对齐 Power BI / Tableau / 飞书高管汇报美学：无炫光、无 3D、大字指标 + 离线 ECharts + 自动经营结论
   ========================================================================== */

import { renderPeriodPickerHtml, bindPeriodPickers } from "./views.js";

const esc = s => String(s ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const PRESENT_SLIDES = [
  { key: "overview",   num: "01", label: "人力总览" },
  { key: "recruiting", num: "02", label: "招聘交付" },
  { key: "er",         num: "03", label: "员工关系与风险" },
  { key: "talent_dev", num: "04", label: "人才发展与梯队" },
  { key: "cost",       num: "05", label: "人力成本与效能" },
];

let _charts = [];

export function disposePresentCharts() {
  _charts.forEach(c => { try { c.dispose(); } catch (_) {} });
  _charts = [];
}

function makeChart(el, option) {
  if (!el || typeof window.echarts === "undefined") return null;
  const inst = window.echarts.init(el, null, { renderer: "svg" });
  inst.setOption(option);
  _charts.push(inst);
  return inst;
}

const DARK_AXIS = {
  axisLine: { lineStyle: { color: "#243450" } },
  axisTick: { show: false },
  axisLabel: { color: "#94A3B8", fontSize: 11.5 },
  splitLine: { lineStyle: { color: "#1A2740", type: "dashed" } },
};

const DARK_TIP = {
  backgroundColor: "#0F172A",
  borderColor: "#293B5C",
  textStyle: { color: "#F1F5F9", fontSize: 12.5 },
};

function renderKpiCards(items) {
  return `
    <div class="pr-kpi-grid">
      ${items.map(k => `
        <div class="pr-kpi-card ${k.tone ? `is-${k.tone}` : ""}">
          <div class="pr-kpi-label">${esc(k.label)}</div>
          <div class="pr-kpi-val-row">
            <span class="pr-kpi-val">${esc(k.val)}</span>
            ${k.unit ? `<span class="pr-kpi-unit">${esc(k.unit)}</span>` : ""}
          </div>
          <div class="pr-kpi-sub">${esc(k.sub || "")}</div>
        </div>
      `).join("")}
    </div>
  `;
}

function buildSlideHtml(data, slideKey) {
  if (slideKey === "overview") {
    const ov = data.overview || {};
    const t = ov.totals || {};
    const active = t.active || 0;
    const ownPct = active ? ((t.own / active) * 100).toFixed(1) : "0.0";
    const outPct = active ? ((t.outsource / active) * 100).toFixed(1) : "0.0";
    const mgrTot = (t.mgr_manager || 0) + (t.mgr_senior || 0) + (t.mgr_supervisor || 0);
    const top1 = ov.top_bu?.[0];
    const am = ov.annual_hc_monitor || {};
    const amTxt = am.open_hc ? `；${am.year || "2026"} 全年累计开放 ${am.open_hc} HC，累计入职 ${am.join || 0} 人（完成率 ${am.rate || 0}%）` : "";
    const insight = top1
      ? `经营摘要：当前纳管在职 ${active} 人（自有 ${ownPct}% / 外包 ${outPct}%），主力业务板块为「${top1.name}」（${top1.value} 人），已接入 ${t.ready_cities}/${t.total_cities} 个服务中心${amTxt}。`
      : `经营摘要：当前纳管在职 ${active} 人${amTxt}。`;

    return `
      <div class="pr-insight-bar">${esc(insight)}</div>
      ${renderKpiCards([
        { label: "在职总人数", val: active.toLocaleString(), unit: "人", sub: `已接入 ${t.ready_cities || 0}/${t.total_cities || 1} 个服务中心`, tone: "blue" },
        { label: "自有 / 外包结构", val: `${ownPct}%`, unit: "自有", sub: `自有 ${t.own || 0} 人 · 外包/灵活 ${t.outsource || 0} 人 (${outPct}%)`, tone: "teal" },
        { label: `${am.year || "2026"} 全年累积招聘完成`, val: `${am.rate || 0}%`, unit: "", sub: `累计开放 ${am.open_hc || 0} HC · 累计入职 ${am.join || 0} 人 · 管理层 ${mgrTot} 人`, tone: "purple" },
        { label: "重点风控关注", val: `${(t.red || 0) + (t.yellow || 0)}`, unit: "人", sub: `红灯 ${t.red || 0} · 黄灯 ${t.yellow || 0} · 三期保护 ${t.maternity || 0} 人`, tone: (t.red || 0) > 0 ? "red" : "amber" },
      ])}
      <div class="pr-chart-grid g-2">
        <div class="pr-card">
          <div class="pr-card-head"><h3>各服务中心规模与用工结构对比</h3><span>自有 vs 外包/灵活</span></div>
          <div class="pr-chart" id="pr-ov-cities"></div>
        </div>
        <div class="pr-card">
          <div class="pr-card-head"><h3>四大核心业务板块人力分布</h3><span>国内酒店（含外呼调研）/ 国际酒店 / 门票 / 度假</span></div>
          <div class="pr-chart" id="pr-ov-bu"></div>
        </div>
      </div>
      <div class="pr-chart-grid g-2" style="margin-top:14px">
        <div class="pr-card">
          <div class="pr-card-head"><h3>各服务中心核心经营指标对比</h3><span>规模 / 管幅 / 风控一览</span></div>
          <div class="pr-mini-table-wrap">
            <table class="pr-mini-table">
              <thead>
                <tr><th>服务中心</th><th>在职人数</th><th>自有占比</th><th>管理层</th><th>管幅比</th><th>红/黄灯</th><th>三期保护</th></tr>
              </thead>
              <tbody>
                ${(ov.cities || []).map(c => {
                  const pct = c.active ? `${((c.own / c.active) * 100).toFixed(1)}%` : "—";
                  return `
                    <tr>
                      <td><strong>${esc(c.label)}</strong></td>
                      <td>${c.active || 0} 人</td>
                      <td>${pct}</td>
                      <td>${c.mgr_cnt || 0} 人</td>
                      <td>${c.span_ratio ? `1 : ${c.span_ratio}` : "—"}</td>
                      <td><span class="pr-pill ${(c.red || 0) > 0 ? "is-red" : "is-amber"}">${c.red || 0}红 / ${c.yellow || 0}黄</span></td>
                      <td>${c.maternity || 0} 人</td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        </div>
        <div class="pr-card">
          <div class="pr-card-head"><h3>近 10 期人力成本总趋势（万元）</h3><span>最新 ¥${data.cost?.latest_total_wan || 0} 万</span></div>
          <div class="pr-chart short" id="pr-ov-cost-mini"></div>
        </div>
      </div>
    `;
  }

  if (slideKey === "recruiting") {
    const rec = data.recruiting || {};
    const am = rec.annual_hc_monitor || {};
    const ymLbl = rec.rec_month || "当月";
    const insight = `交付摘要：${ymLbl} 单月开放需求 ${rec.req_hc || 0} HC，发放 Offer ${rec.offer_cnt || 0} 人、实际入职 ${rec.join_cnt || 0} 人（当月达成率 ${rec.fill_rate || 0}%）；${am.year || "2026"} 全年累计开放 ${am.open_hc || 0} HC、累计入职 ${am.join || 0} 人（整年完成率 ${am.rate || 0}%）。`;
    return `
      <div class="pr-insight-bar">${esc(insight)}</div>
      ${renderKpiCards([
        { label: `${ymLbl} 实际入职`, val: `${rec.join_cnt || 0}`, unit: "人", sub: "单月外聘与内招实际到岗", tone: "blue" },
        { label: `${ymLbl} 开放需求`, val: `${rec.req_hc || 0}`, unit: "HC", sub: "单月外聘与内聘需求合计", tone: "teal" },
        { label: `${ymLbl} Offer 发放`, val: `${rec.offer_cnt || 0}`, unit: "人", sub: `当月到岗达成率 ${rec.fill_rate || 0}%`, tone: "purple" },
        { label: `${am.year || "2026"} 全年完成率`, val: `${am.rate || 0}%`, unit: "", sub: `全年累计 ${am.join || 0} / ${am.open_hc || 0} HC`, tone: "amber" },
      ])}
      <div class="pr-chart-grid g-2">
        <div class="pr-card">
          <div class="pr-card-head"><h3>${esc(ymLbl)} 招聘转化漏斗</h3><span>简历初筛 → 复试到场 → Offer 发放 → 实际入职</span></div>
          <div class="pr-chart" id="pr-rec-funnel"></div>
        </div>
        <div class="pr-card">
          <div class="pr-card-head"><h3>${esc(ymLbl)} 分四级部门转化率对比</h3><span>入职 / 开放需求（%）</span></div>
          <div class="pr-chart" id="pr-rec-bu"></div>
        </div>
      </div>
      <div class="pr-card" style="margin-top:14px">
        <div class="pr-card-head"><h3>各环节转化率阶梯</h3><span>Stage Conversion Rate</span></div>
        <div class="pr-chart short" id="pr-rec-stage"></div>
      </div>
    `;
  }

  if (slideKey === "er") {
    const er = data.er || {};
    const probList = er.probation_due_list || [];
    const intList = er.internal_list || [];
    const insight = `风控摘要：当前红灯 ${er.red || 0} 人、黄灯 ${er.yellow || 0} 人、三期保护 ${er.maternity || 0} 人；试用期在期 ${er.probation_total || 0} 人（30天内临期 ${er.probation_due_30d_cnt || 0} 人），内聘/定岗台账 ${er.internal_total || 0} 条（待定岗跟进 ${er.internal_pending_cnt || 0} 条）。`;

    return `
      <div class="pr-insight-bar">${esc(insight)}</div>
      ${renderKpiCards([
        { label: "红黄绿风险预警", val: `${er.red || 0} / ${er.yellow || 0}`, unit: "红/黄", sub: `绿灯 ${er.green || 0} 人 · 三期保护 ${er.maternity || 0} 人`, tone: (er.red || 0) > 0 ? "red" : "amber" },
        { label: "试用期到期提醒", val: `${er.probation_due_30d_cnt || 0}`, unit: "人 (60天内)", sub: `当前在试用期共 ${er.probation_total || 0} 人`, tone: "blue" },
        { label: "内聘定岗提醒", val: `${er.internal_pending_cnt || 0}`, unit: "条待跟进", sub: `内聘/定岗/转岗台账累计 ${er.internal_total || 0} 条`, tone: "purple" },
        { label: "累计离职台账", val: `${er.sep || 0}`, unit: "条", sub: `违纪 ${er.disc || 0} · 劳资 ${er.case || 0} · 工伤 ${er.injury || 0}`, tone: "teal" },
      ])}
      <div class="pr-chart-grid g-2">
        <div class="pr-card">
          <div class="pr-card-head"><h3>各类离职率月度趋势</h3><span>综合离职率 / 主动离职率 / 被动离职率 (%)</span></div>
          <div class="pr-chart" id="pr-er-sep-trend"></div>
        </div>
        <div class="pr-card">
          <div class="pr-card-head"><h3>三地红黄绿风险与三期分布</h3><span>横向风险对比</span></div>
          <div class="pr-chart" id="pr-er-city-risk"></div>
        </div>
      </div>
      <div class="pr-chart-grid g-2" style="margin-top:14px">
        <div class="pr-card">
          <div class="pr-card-head"><h3>试用期 60 天内到期提醒名单</h3><span>共 ${er.probation_due_30d_cnt || 0} 人</span></div>
          ${probList.length ? `
            <div class="pr-mini-table-wrap">
              <table class="pr-mini-table">
                <thead><tr><th>姓名</th><th>地域</th><th>部门</th><th>预计转正日</th><th>状态</th></tr></thead>
                <tbody>
                  ${probList.map(p => `
                    <tr>
                      <td><strong>${esc(p.name)}</strong> <span class="pr-muted">${esc(p.emp_id)}</span></td>
                      <td>${esc(p.city)}</td>
                      <td>${esc(p.dept)}</td>
                      <td>${esc(p.due_date)}</td>
                      <td><span class="pr-pill ${p.days_left <= 7 ? "is-red" : "is-amber"}">${p.days_left < 0 ? `超期${Math.abs(p.days_left)}天` : `剩${p.days_left}天`}</span></td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          ` : `<div class="pr-empty">未来 2 个月内暂无临近到期的试用期员工</div>`}
        </div>
        <div class="pr-card">
          <div class="pr-card-head"><h3>内聘定岗与转岗提醒</h3><span>待定岗 / 考察期跟进 (${er.internal_pending_cnt || 0})</span></div>
          ${intList.length ? `
            <div class="pr-mini-table-wrap">
              <table class="pr-mini-table">
                <thead><tr><th>姓名</th><th>地域</th><th>类型</th><th>目标岗位/队列</th><th>预计定岗日</th><th>状态</th></tr></thead>
                <tbody>
                  ${intList.map(x => `
                    <tr>
                      <td><strong>${esc(x.name)}</strong> <span class="pr-muted">${esc(x.emp_id)}</span></td>
                      <td>${esc(x.city)}</td>
                      <td><span class="pr-pill is-purple">${esc(x.type)}</span></td>
                      <td>${esc(x.target)}</td>
                      <td>${esc(x.expected_date || x.date || "—")}</td>
                      <td>${esc(x.status)}</td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          ` : `<div class="pr-empty">当前暂无待确认的内聘定岗记录</div>`}
        </div>
      </div>
    `;
  }

  if (slideKey === "talent_dev") {
    const td = data.talent_dev || {};
    const st = td.span_tiers || {};
    const insight = `人才发展摘要：主管层 ${td.mgmt_support_total || 0} 人中已完成人才盘点 ${td.inventoried || 0} 人（覆盖率 ${td.inventory_rate || 0}%），九宫格高潜员工（S/A + 高潜力）${td.high_potential || 0} 人，管幅比 经理 1:${st.manager_span || 0} · 大主管 1:${st.senior_span || 0} · 主管 1:${st.supervisor_span || 0}。`;
    return `
      <div class="pr-insight-bar">${esc(insight)}</div>
      ${renderKpiCards([
        { label: "人才盘点覆盖率", val: `${td.inventory_rate || 0}%`, unit: "", sub: `主管已盘点 ${td.inventoried || 0} / ${td.mgmt_support_total || 0} 人`, tone: "blue" },
        { label: "高潜员工规模", val: `${td.high_potential || 0}`, unit: "人", sub: `九宫格高绩效(S/A)+高潜力 · 核心骨干 ${td.core_backbone || 0} 人`, tone: "purple" },
        { label: "三层管幅比 (Span)", val: `1:${st.supervisor_span || 0}`, unit: "主管", sub: `经理 1:${st.manager_span || 0} (${st.manager_cnt || 0}人) · 大主管 1:${st.senior_span || 0} (${st.senior_cnt || 0}人)`, tone: "teal" },
        { label: "高风险人才关注", val: `${td.high_risk || 0}`, unit: "人", sub: "结合绩效与风险标签重点保留", tone: (td.high_risk || 0) > 0 ? "amber" : "teal" },
      ])}
      <div class="pr-chart-grid g-2">
        <div class="pr-card">
          <div class="pr-card-head"><h3>各业务板块管幅比（1 : N）</h3><span>四大核心四级部门</span></div>
          <div class="pr-chart" id="pr-td-span-bu"></div>
        </div>
        <div class="pr-card">
          <div class="pr-card-head"><h3>各部门高潜员工分布</h3><span>九宫格高潜梯队储备</span></div>
          <div class="pr-chart" id="pr-td-hp-bu"></div>
        </div>
      </div>
      <div class="pr-chart-grid g-2" style="margin-top:14px">
        <div class="pr-card">
          <div class="pr-card-head"><h3>四级管理梯队与三地管幅比对比</h3><span>经理 / 大主管 / 主管 / 一线员工</span></div>
          <div class="pr-chart short" id="pr-td-levels"></div>
        </div>
        <div class="pr-card">
          <div class="pr-card-head"><h3>人才盘点绩效等级分布</h3><span>最近绩效周期结构</span></div>
          <div class="pr-chart short" id="pr-td-perf"></div>
        </div>
      </div>
    `;
  }

  if (slideKey === "cost") {
    const c = data.cost || {};
    const momSign = (c.mom_pct || 0) > 0 ? `+${c.mom_pct}%` : `${c.mom_pct || 0}%`;
    const insight = `成本摘要：当期月总人力成本 ¥${c.latest_total_wan || 0} 万（较上期 ${momSign}），人均月成本 ¥${c.avg_cost_wan || 0} 万，已归档 ${(c.trend || []).length} 期月度趋势。`;
    return `
      <div class="pr-insight-bar">${esc(insight)}</div>
      ${renderKpiCards([
        { label: "当期月总人力成本", val: `¥${c.latest_total_wan || 0}`, unit: "万元", sub: "含自有、外包及灵活用工", tone: "blue" },
        { label: "较上期环比变动", val: momSign, unit: "", sub: "对比上一统计账期", tone: (c.mom_pct || 0) > 5 ? "amber" : "teal" },
        { label: "人均月度人力成本", val: `¥${c.avg_cost_wan || 0}`, unit: "万元/人", sub: "含自有/外包/兼职综合口径", tone: "purple" },
        { label: "已归档成本账期", val: `${(c.trend || []).length}`, unit: "期", sub: "覆盖年度月度成本趋势", tone: "teal" },
      ])}
      <div class="pr-chart-grid g-2">
        <div class="pr-card">
          <div class="pr-card-head"><h3>近 10 期人力成本堆叠趋势（万元）</h3><span>自有员工 / 外包服务 / 兼职灵活</span></div>
          <div class="pr-chart" id="pr-cost-trend"></div>
        </div>
        <div class="pr-card">
          <div class="pr-card-head"><h3>当期成本结构占比</h3><span>按用工/科目构成</span></div>
          <div class="pr-chart" id="pr-cost-comp"></div>
        </div>
      </div>
      <div class="pr-card" style="margin-top:14px">
        <div class="pr-card-head"><h3>各业务板块月度估算成本 Top 8（万元）</h3><span>辅助预算对标与效能复盘</span></div>
        <div class="pr-chart short" id="pr-cost-bu"></div>
      </div>
    `;
  }

  return "";
}

export function renderPresentOverlay(container, data, activeSlide, callbacks) {
  disposePresentCharts();
  const idx = Math.max(0, PRESENT_SLIDES.findIndex(s => s.key === activeSlide));
  const cur = PRESENT_SLIDES[idx] || PRESENT_SLIDES[0];
  const periodSelHtml = callbacks?.boot
    ? renderPeriodPickerHtml(callbacks.boot, { id: "pr-period-picker", dark: true, align: "right" })
    : "";

  container.innerHTML = `
    <div class="pr-shell">
      <header class="pr-topbar">
        <div class="pr-brand">
          <span class="pr-badge">演示模式</span>
          <div>
            <strong>${esc(data?.scope_label || "服务 HR 经营驾驶舱")}</strong>
            <span>实时实盘数据 · 更新于 ${esc(data?.generated_at || "")} · 快捷键 ← / → 翻页，ESC 退出</span>
          </div>
        </div>
        <nav class="pr-slide-tabs" role="tablist">
          ${PRESENT_SLIDES.map(s => `
            <button type="button" class="pr-tab ${s.key === cur.key ? "is-active" : ""}" data-pr-slide="${s.key}">
              <span class="pr-tab-num">${s.num}</span>${esc(s.label)}
            </button>
          `).join("")}
        </nav>
        <div class="pr-actions">
          ${periodSelHtml}
          <button type="button" class="pr-btn" id="pr-btn-prev" title="上一幕 (←)">←</button>
          <button type="button" class="pr-btn" id="pr-btn-next" title="下一幕 (→)">→</button>
          <button type="button" class="pr-btn" id="pr-btn-fullscreen">全屏</button>
          <button type="button" class="pr-btn is-exit" id="pr-btn-exit">退出演示 (ESC)</button>
        </div>
      </header>
      <main class="pr-stage">
        ${data ? buildSlideHtml(data, cur.key) : `<div class="pr-empty" style="padding:80px">正在汇总实盘数据…</div>`}
      </main>
    </div>
  `;

  if (callbacks?.boot && callbacks?.onPeriod) {
    bindPeriodPickers(container, callbacks.boot, ym => callbacks.onPeriod(ym));
  }

  container.querySelectorAll("[data-pr-slide]").forEach(btn => {
    btn.addEventListener("click", () => callbacks.onSlide(btn.dataset.prSlide));
  });
  container.querySelector("#pr-btn-prev")?.addEventListener("click", () => {
    const prev = PRESENT_SLIDES[(idx - 1 + PRESENT_SLIDES.length) % PRESENT_SLIDES.length];
    callbacks.onSlide(prev.key);
  });
  container.querySelector("#pr-btn-next")?.addEventListener("click", () => {
    const next = PRESENT_SLIDES[(idx + 1) % PRESENT_SLIDES.length];
    callbacks.onSlide(next.key);
  });
  container.querySelector("#pr-btn-fullscreen")?.addEventListener("click", () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });
  container.querySelector("#pr-btn-exit")?.addEventListener("click", () => callbacks.onExit());

  if (data) {
    requestAnimationFrame(() => mountSlideCharts(container, data, cur.key));
  }
}

function mountSlideCharts(root, data, slideKey) {
  if (slideKey === "overview") {
    const cities = data.overview?.cities || [];
    makeChart(root.querySelector("#pr-ov-cities"), {
      tooltip: { ...DARK_TIP, trigger: "axis", axisPointer: { type: "shadow" } },
      legend: { top: 0, right: 0, textStyle: { color: "#94A3B8" } },
      grid: { left: 48, right: 18, top: 34, bottom: 28 },
      xAxis: { ...DARK_AXIS, type: "category", data: cities.map(c => c.label) },
      yAxis: { ...DARK_AXIS, type: "value" },
      series: [
        { name: "自有员工", type: "bar", stack: "hc", barMaxWidth: 42, itemStyle: { color: "#3B82F6", borderRadius: [0, 0, 4, 4] }, data: cities.map(c => c.own) },
        { name: "外包/灵活", type: "bar", stack: "hc", barMaxWidth: 42, itemStyle: { color: "#14B8A6", borderRadius: [4, 4, 0, 0] }, label: { show: true, position: "top", color: "#E2E8F0", formatter: p => cities[p.dataIndex]?.active || "" }, data: cities.map(c => c.outsource) },
      ],
    });
    const bus = (data.overview?.top_bu || []).slice().reverse();
    makeChart(root.querySelector("#pr-ov-bu"), {
      tooltip: { ...DARK_TIP, trigger: "axis", axisPointer: { type: "shadow" } },
      grid: { left: 100, right: 52, top: 10, bottom: 20 },
      xAxis: { ...DARK_AXIS, type: "value" },
      yAxis: { ...DARK_AXIS, type: "category", data: bus.map(b => b.name) },
      series: [{ type: "bar", barMaxWidth: 22, data: bus.map(b => b.value), itemStyle: { color: "#3B82F6", borderRadius: [0, 4, 4, 0] }, label: { show: true, position: "right", color: "#CBD5E1", formatter: "{c} 人" } }],
    });
    const ctr = data.cost?.trend || [];
    makeChart(root.querySelector("#pr-ov-cost-mini"), {
      tooltip: { ...DARK_TIP, trigger: "axis", axisPointer: { type: "shadow" } },
      grid: { left: 50, right: 16, top: 28, bottom: 24 },
      xAxis: { ...DARK_AXIS, type: "category", data: ctr.map(x => x.period) },
      yAxis: { ...DARK_AXIS, type: "value", axisLabel: { color: "#94A3B8", formatter: "{value}万" } },
      series: [
        { name: "自有成本", type: "bar", stack: "mc", barMaxWidth: 22, itemStyle: { color: "#3B82F6" }, data: ctr.map(x => x.own) },
        { name: "外包/灵活", type: "bar", stack: "mc", barMaxWidth: 22, itemStyle: { color: "#14B8A6", borderRadius: [3, 3, 0, 0] }, data: ctr.map(x => Number(((x.out || 0) + (x.pt || 0)).toFixed(1))) },
        {
          name: "总成本趋势", type: "line", smooth: true, symbol: "circle", symbolSize: 5,
          lineStyle: { color: "#F8FAFC", width: 2 },
          itemStyle: { color: "#F8FAFC" },
          label: { show: true, position: "top", distance: 5, color: "#F8FAFC", fontSize: 10.5, formatter: "{c}万" },
          data: ctr.map(x => x.total),
        },
      ],
    });
  } else if (slideKey === "recruiting") {
    const f = data.recruiting?.funnel || [];
    const palette = ["#2563EB", "#0EA5E9", "#14B8A6", "#8B5CF6"];
    makeChart(root.querySelector("#pr-rec-funnel"), {
      tooltip: { ...DARK_TIP, trigger: "item", formatter: p => { const x = f[p.dataIndex] || {}; return `${p.name}: ${p.value} 人（环节转化 ${x.rate ?? 0}%）`; } },
      series: [{
        type: "funnel", sort: "none", left: "6%", right: "26%", top: 10, bottom: 10, minSize: "22%", gap: 5,
        label: {
          show: true, position: "right", color: "#E2E8F0", fontSize: 12,
          formatter: p => {
            const x = f[p.dataIndex] || {};
            return p.dataIndex === 0 ? `${p.name}  ${p.value}人` : `${p.name}  ${p.value}人（${x.rate ?? 0}%）`;
          },
        },
        itemStyle: { borderColor: "#111B2E", borderWidth: 2 },
        data: f.map((x, i) => ({ name: x.name, value: x.value, itemStyle: { color: palette[i % palette.length] } })),
      }],
    });
    const bu = data.recruiting?.by_bu || [];
    makeChart(root.querySelector("#pr-rec-bu"), {
      tooltip: {
        ...DARK_TIP, trigger: "axis", axisPointer: { type: "shadow" },
        formatter: p => {
          const x = bu[p[0].dataIndex] || {};
          return `${x.name || ""}<br/>开放需求 ${x.req ?? 0} HC · 实际入职 ${x.join ?? 0} 人<br/>转化率 ${x.rate ?? x.value ?? 0}%`;
        },
      },
      grid: { left: 48, right: 16, top: 20, bottom: 44 },
      xAxis: { ...DARK_AXIS, type: "category", data: bu.map(b => b.name), axisLabel: { color: "#94A3B8", interval: 0, rotate: 18, fontSize: 11 } },
      yAxis: { ...DARK_AXIS, type: "value", max: 100, axisLabel: { color: "#94A3B8", formatter: "{value}%" } },
      series: [{ type: "bar", barMaxWidth: 32, data: bu.map(b => b.rate ?? b.value ?? 0), itemStyle: { color: "#2563EB", borderRadius: [4, 4, 0, 0] }, label: { show: true, position: "top", color: "#E2E8F0", formatter: "{c}%" } }],
    });
    makeChart(root.querySelector("#pr-rec-stage"), {
      tooltip: { ...DARK_TIP, trigger: "axis" },
      grid: { left: 48, right: 20, top: 24, bottom: 28 },
      xAxis: { ...DARK_AXIS, type: "category", data: f.map(x => x.name) },
      yAxis: { ...DARK_AXIS, type: "value", max: 100, axisLabel: { color: "#94A3B8", formatter: "{value}%" } },
      series: [{
        type: "bar", barMaxWidth: 48,
        data: f.map((x, i) => ({ value: x.rate, itemStyle: { color: palette[i % palette.length], borderRadius: [5, 5, 0, 0] } })),
        label: { show: true, position: "top", color: "#E2E8F0", formatter: "{c}%" },
      }],
    });
  } else if (slideKey === "er") {
    const tr = data.er?.sep_trend || [];
    const prLbl = col => ({
      show: true, position: "top", distance: 4, fontSize: 10.5, color: col, fontWeight: 600,
      formatter: p => (Number(p.value) > 0 ? `${p.value}%` : ""),
    });
    const prLayout = { hideOverlap: true, moveOverlap: "shiftY" };
    makeChart(root.querySelector("#pr-er-sep-trend"), {
      tooltip: { ...DARK_TIP, trigger: "axis", valueFormatter: v => `${v}%` },
      legend: { top: 0, right: 0, textStyle: { color: "#94A3B8" } },
      grid: { left: 48, right: 20, top: 40, bottom: 28 },
      xAxis: { ...DARK_AXIS, type: "category", data: tr.map(x => x.month) },
      yAxis: { ...DARK_AXIS, type: "value", axisLabel: { color: "#94A3B8", formatter: "{value}%" } },
      series: [
        { name: "综合离职率", type: "line", smooth: true, symbolSize: 7, itemStyle: { color: "#3B82F6" }, areaStyle: { color: "rgba(59,130,246,0.12)" }, label: prLbl("#93C5FD"), labelLayout: prLayout, data: tr.map(x => x.total_rate) },
        { name: "主动离职率", type: "line", smooth: true, symbolSize: 6, itemStyle: { color: "#F59E0B" }, label: prLbl("#FCD34D"), labelLayout: prLayout, data: tr.map(x => x.voluntary_rate) },
        { name: "被动离职率", type: "line", smooth: true, symbolSize: 6, itemStyle: { color: "#EF4444" }, label: prLbl("#FCA5A5"), labelLayout: prLayout, data: tr.map(x => x.involuntary_rate) },
      ],
    });
    const cs = data.er?.by_city || [];
    makeChart(root.querySelector("#pr-er-city-risk"), {
      tooltip: { ...DARK_TIP, trigger: "axis", axisPointer: { type: "shadow" } },
      legend: { top: 0, right: 0, textStyle: { color: "#94A3B8" } },
      grid: { left: 44, right: 16, top: 34, bottom: 28 },
      xAxis: { ...DARK_AXIS, type: "category", data: cs.map(c => c.label) },
      yAxis: { ...DARK_AXIS, type: "value" },
      series: [
        { name: "红灯", type: "bar", barMaxWidth: 24, itemStyle: { color: "#EF4444", borderRadius: [3, 3, 0, 0] }, label: { show: true, position: "top", color: "#FCA5A5", fontSize: 10.5 }, data: cs.map(c => c.red) },
        { name: "黄灯", type: "bar", barMaxWidth: 24, itemStyle: { color: "#F59E0B", borderRadius: [3, 3, 0, 0] }, label: { show: true, position: "top", color: "#FCD34D", fontSize: 10.5 }, data: cs.map(c => c.yellow) },
        { name: "三期保护", type: "bar", barMaxWidth: 24, itemStyle: { color: "#8B5CF6", borderRadius: [3, 3, 0, 0] }, label: { show: true, position: "top", color: "#C4B5FD", fontSize: 10.5 }, data: cs.map(c => c.maternity) },
      ],
    });
  } else if (slideKey === "talent_dev") {
    const sbu = (data.talent_dev?.span_by_bu || []).slice().reverse();
    makeChart(root.querySelector("#pr-td-span-bu"), {
      tooltip: { ...DARK_TIP, trigger: "axis", formatter: p => { const x = sbu[p[0].dataIndex]; return `${x.name}<br/>管幅比：1 : ${x.ratio}<br/>管理层 ${x.mgr} 人 / 员工 ${x.staff} 人`; } },
      grid: { left: 128, right: 54, top: 10, bottom: 20 },
      xAxis: { ...DARK_AXIS, type: "value", axisLabel: { color: "#94A3B8", formatter: "1:{value}" } },
      yAxis: { ...DARK_AXIS, type: "category", data: sbu.map(x => x.name) },
      series: [{ type: "bar", barMaxWidth: 18, data: sbu.map(x => x.ratio), itemStyle: { color: "#14B8A6", borderRadius: [0, 4, 4, 0] }, label: { show: true, position: "right", color: "#E2E8F0", formatter: "1:{c}" } }],
    });
    const hp = (data.talent_dev?.highpot_by_bu || []).slice().reverse();
    makeChart(root.querySelector("#pr-td-hp-bu"), {
      tooltip: { ...DARK_TIP, trigger: "axis", axisPointer: { type: "shadow" } },
      grid: { left: 128, right: 48, top: 10, bottom: 20 },
      xAxis: { ...DARK_AXIS, type: "value" },
      yAxis: { ...DARK_AXIS, type: "category", data: hp.map(x => x.name) },
      series: [{ type: "bar", barMaxWidth: 18, data: hp.map(x => x.value), itemStyle: { color: "#8B5CF6", borderRadius: [0, 4, 4, 0] }, label: { show: true, position: "right", color: "#E2E8F0", formatter: "{c} 人" } }],
    });
    const lvs = data.talent_dev?.manage_levels || [];
    makeChart(root.querySelector("#pr-td-levels"), {
      tooltip: { ...DARK_TIP, trigger: "item", formatter: "{b}: {c} 人 ({d}%)" },
      legend: { orient: "vertical", right: 8, top: "center", textStyle: { color: "#94A3B8" } },
      series: [{
        type: "pie", radius: ["48%", "74%"], center: ["36%", "50%"],
        label: { show: false },
        data: lvs.map((x, i) => ({ name: x.name, value: x.value, itemStyle: { color: ["#8B5CF6", "#3B82F6", "#14B8A6", "#334155"][i % 4] } })),
      }],
    });
    const pf = data.talent_dev?.perf_dist || [];
    makeChart(root.querySelector("#pr-td-perf"), {
      tooltip: { ...DARK_TIP, trigger: "axis", axisPointer: { type: "shadow" } },
      grid: { left: 44, right: 16, top: 18, bottom: 28 },
      xAxis: { ...DARK_AXIS, type: "category", data: pf.map(x => x.name) },
      yAxis: { ...DARK_AXIS, type: "value" },
      series: [{ type: "bar", barMaxWidth: 34, data: pf.map(x => x.value), itemStyle: { color: "#3B82F6", borderRadius: [4, 4, 0, 0] }, label: { show: true, position: "top", color: "#E2E8F0" } }],
    });
  } else if (slideKey === "cost") {
    const tr = data.cost?.trend || [];
    makeChart(root.querySelector("#pr-cost-trend"), {
      tooltip: { ...DARK_TIP, trigger: "axis", axisPointer: { type: "shadow" } },
      legend: { top: 0, right: 0, textStyle: { color: "#94A3B8" } },
      grid: { left: 54, right: 18, top: 38, bottom: 28 },
      xAxis: { ...DARK_AXIS, type: "category", data: tr.map(x => x.period) },
      yAxis: { ...DARK_AXIS, type: "value", axisLabel: { color: "#94A3B8", formatter: "{value}万" } },
      series: [
        { name: "自有成本", type: "bar", stack: "c", barMaxWidth: 28, itemStyle: { color: "#3B82F6" }, data: tr.map(x => x.own) },
        { name: "外包成本", type: "bar", stack: "c", barMaxWidth: 28, itemStyle: { color: "#14B8A6" }, data: tr.map(x => x.out) },
        { name: "兼职灵活", type: "bar", stack: "c", barMaxWidth: 28, itemStyle: { color: "#64748B", borderRadius: [4, 4, 0, 0] }, data: tr.map(x => x.pt) },
        {
          name: "总成本趋势", type: "line", smooth: true, symbol: "circle", symbolSize: 6,
          lineStyle: { color: "#F8FAFC", width: 2 },
          itemStyle: { color: "#F8FAFC" },
          label: { show: true, position: "top", distance: 6, color: "#F8FAFC", fontSize: 11, fontWeight: 600, formatter: "{c}万" },
          data: tr.map(x => x.total),
        },
      ],
    });
    const comp = (data.cost?.composition || []).filter(x => (x.value || 0) > 0);
    const compSum = comp.reduce((s, x) => s + (x.value || 0), 0) || 1;
    makeChart(root.querySelector("#pr-cost-comp"), {
      tooltip: { ...DARK_TIP, trigger: "item", formatter: "{b}: ¥{c}万 ({d}%)" },
      legend: {
        orient: "vertical", right: 8, top: "center", textStyle: { color: "#CBD5E1", fontSize: 12 },
        formatter: name => {
          const it = comp.find(x => x.name === name);
          if (!it) return name;
          return `${name}  ¥${it.value}万 (${(it.value / compSum * 100).toFixed(1)}%)`;
        },
      },
      series: [{
        type: "pie", radius: ["44%", "68%"], center: ["30%", "50%"],
        label: { show: true, position: "outside", color: "#E2E8F0", fontSize: 11.5, formatter: "{d}%" },
        labelLine: { length: 10, length2: 8 },
        data: comp.map((x, i) => ({ name: x.name, value: x.value, itemStyle: { color: ["#3B82F6", "#14B8A6", "#64748B", "#8B5CF6", "#06B6D4"][i % 5] } })),
      }],
    });
    const bu = data.cost?.by_bu || [];
    makeChart(root.querySelector("#pr-cost-bu"), {
      tooltip: { ...DARK_TIP, trigger: "axis", axisPointer: { type: "shadow" } },
      grid: { left: 54, right: 18, top: 20, bottom: 40 },
      xAxis: { ...DARK_AXIS, type: "category", data: bu.map(x => x.name), axisLabel: { color: "#94A3B8", interval: 0, rotate: 16, fontSize: 11 } },
      yAxis: { ...DARK_AXIS, type: "value", axisLabel: { color: "#94A3B8", formatter: "{value}万" } },
      series: [{ type: "bar", barMaxWidth: 34, data: bu.map(x => x.value), itemStyle: { color: "#14B8A6", borderRadius: [4, 4, 0, 0] }, label: { show: true, position: "top", color: "#E2E8F0", formatter: "¥{c}万" } }],
    });
  }
}

window.addEventListener("resize", () => {
  _charts.forEach(c => { try { c.resize(); } catch (_) {} });
});
