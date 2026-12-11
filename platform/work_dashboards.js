/* ==========================================================================
   日常工作模式（Daily Work Mode）· 五大板块统一浅色 ECharts 看板
   灰绿留白编辑台风格（#EDF1EE 画布 · #FFFFFF 纯白圆角卡片 · #146E64 松林青主色）
   ========================================================================== */

const esc = s => String(s ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

let _workCharts = [];

export function disposeWorkCharts() {
  _workCharts.forEach(c => { try { c.dispose(); } catch (_) {} });
  _workCharts = [];
}

function mkChart(el, opt) {
  if (!el || typeof window.echarts === "undefined") return null;
  const inst = window.echarts.init(el, null, { renderer: "svg" });
  inst.setOption(opt);
  _workCharts.push(inst);
  return inst;
}

const LT_AXIS = {
  axisLine: { lineStyle: { color: "#DCE3DE" } },
  axisTick: { show: false },
  axisLabel: { color: "#5B6E67", fontSize: 11.5 },
  splitLine: { lineStyle: { color: "#EBF0EC", type: "dashed" } },
};

const LT_TIP = {
  backgroundColor: "#FFFFFF",
  borderColor: "#DCE3DE",
  textStyle: { color: "#14201C", fontSize: 12.5 },
};

function renderSliceBar(data, activeSlice) {
  if (!data?.can_slice) return "";
  const items = [
    ["all", "全部三地"],
    ["chengdu", "成都"],
    ["nantong", "南通"],
    ["wuhan", "武汉"],
  ];
  return `
    <div class="seg-bar" style="padding:3px">
      ${items.map(([k, lbl]) => `
        <button type="button" class="seg-pill ${activeSlice === k ? "is-active" : ""}" style="padding:5px 13px;font-size:12.5px" data-work-city-slice="${k}">${lbl}</button>
      `).join("")}
    </div>
  `;
}

function renderToolsStrip(tools, title = "常用工具") {
  if (!tools || !tools.length) return "";
  return `
    <section class="white-card anim-in" style="padding:18px 20px;margin-top:16px">
      <div class="ed-card-top" style="margin-bottom:12px">
        <strong style="font-size:15.5px;font-weight:750;color:var(--fg)">${esc(title)}</strong>
        <span class="tag-soft">共 ${tools.length} 款</span>
      </div>
      <div class="card-grid">
        ${tools.map(t => `
          <button type="button" class="lark-card" data-open-tool="${esc(t.id)}">
            <div>
              <div class="lark-card-top">
                <h3>${esc(t.name)}</h3>
                <span class="tag-soft">${esc(t.city_scope_label || t.func_label || t.id)}</span>
              </div>
            </div>
            <div class="lark-card-foot">
              <span class="lark-foot-meta">维护人：${esc(t.owner || "—")}</span>
              <span class="lark-foot-link">打开使用 →</span>
            </div>
          </button>
        `).join("")}
      </div>
    </section>
  `;
}

function showDeptL3Modal(title, rows) {
  const old = document.getElementById("wk-l3-modal");
  if (old) old.remove();
  const mask = document.createElement("div");
  mask.id = "wk-l3-modal";
  mask.style.cssText = "position:fixed;inset:0;z-index:900;background:rgba(20,32,28,.38);display:flex;align-items:center;justify-content:center;padding:20px";
  mask.innerHTML = `
    <div style="background:#fff;border:1px solid var(--border);border-radius:16px;width:min(620px,100%);max-height:80vh;overflow:auto;padding:20px 22px;box-shadow:0 18px 48px rgba(0,0,0,.16)">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
        <strong style="font-size:16px;font-weight:750">${esc(title)}（按三级部门下钻）</strong>
        <button type="button" class="btn" id="wk-l3-close" style="height:30px;padding:0 12px">关闭</button>
      </div>
      <div style="border:1px solid var(--border);border-radius:10px;overflow:hidden">
        <table class="data-table" style="width:100%;border-collapse:collapse">
          <thead><tr><th>三级部门</th><th style="text-align:right">内招</th><th style="text-align:right">外聘</th><th style="text-align:right">合计</th></tr></thead>
          <tbody>
            ${(rows || []).map(r => `
              <tr>
                <td><strong>${esc(r.dept)}</strong></td>
                <td style="text-align:right">${r.internal}</td>
                <td style="text-align:right">${r.external}</td>
                <td style="text-align:right"><strong>${r.total}</strong></td>
              </tr>
            `).join("") || `<tr><td colspan="4" style="text-align:center;padding:24px;color:var(--fg-muted)">暂无三级部门明细</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
  mask.addEventListener("click", e => { if (e.target === mask) mask.remove(); });
  mask.querySelector("#wk-l3-close")?.addEventListener("click", () => mask.remove());
  document.body.appendChild(mask);
}

/* ==========================================================================
   1. 全局总览（#/` — 北京三地与单城统一极简管理版式，无小字说明）
   ========================================================================== */
export function renderWorkOverview(vp, boot, data, onSliceChange) {
  disposeWorkCharts();
  const ov = data.overview || {};
  const activeSlice = data.active_slice || "all";

  vp.innerHTML = `
    <header class="ed-header anim-in" style="--i:0;margin-bottom:14px">
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
        <h1 style="margin:0">人力看板总览</h1>
        ${renderSliceBar(data, activeSlice)}
      </div>
      <div class="ed-actions">
        <a href="#/module/rec" class="btn">招聘</a>
        <a href="#/module/er" class="btn">员工关系</a>
        <a href="#/module/talent" class="btn">组织与人才发展</a>
        <a href="#/module/pay" class="btn">薪酬</a>
      </div>
    </header>

    ${(() => {
      const am = ov.annual_hc_monitor || {};
      const yr = esc(am.year || "2026");
      return `
        <section class="wk-kpi-grid anim-in" style="--i:0.5;grid-template-columns:repeat(5,minmax(0,1fr))">
          <a href="#/module/talent" class="wk-kpi-card">
            <span class="wk-kpi-lbl">总人数</span>
            <div class="wk-kpi-val">${(ov.total_active || 0).toLocaleString()}<small>人</small></div>
            <span class="wk-kpi-meta">管理层 ${ov.total_mgr || 0} · 员工 ${ov.total_staff || 0}</span>
          </a>
          <a href="#/module/rec" class="wk-kpi-card">
            <span class="wk-kpi-lbl">自有 / 外包占比</span>
            <div class="wk-kpi-val">${ov.own_pct || 0}%<small>/ ${ov.out_pct || 0}%</small></div>
            <span class="wk-kpi-meta">自有 ${ov.own_cnt || 0} · 外包 ${ov.out_cnt || 0}</span>
          </a>
          <a href="#/module/er" class="wk-kpi-card">
            <span class="wk-kpi-lbl">新 / 老人流失率</span>
            <div class="wk-kpi-val">${ov.new_sep_rate || 0}%<small>/ ${ov.old_sep_rate || 0}%</small></div>
            <span class="wk-kpi-meta">最新完整月新人(&lt;1年) vs 老人</span>
          </a>
          <a href="#/module/rec" class="wk-kpi-card">
            <span class="wk-kpi-lbl">${yr} 全年累计入职</span>
            <div class="wk-kpi-val">${(am.join || 0).toLocaleString()}<small>人</small></div>
            <span class="wk-kpi-meta">开放 ${am.open_hc || 0} HC · 完成率 ${am.rate || 0}%</span>
          </a>
          <a href="#/module/pay" class="wk-kpi-card">
            <span class="wk-kpi-lbl">月度人力总成本</span>
            <div class="wk-kpi-val">¥${ov.monthly_cost_wan || 0}<small>万</small></div>
            <span class="wk-kpi-meta">含自有、外包及灵活用工</span>
          </a>
        </section>
      `;
    })()}

    <section class="wk-chart-grid anim-in" style="--i:1">
      <div class="wk-card">
        <div class="wk-card-head">
          <h3>近一年人力成本趋势</h3>
          <a href="#/module/pay" class="ed-alert-link">薪酬明细 →</a>
        </div>
        <div class="wk-chart" id="wk-ov-cost"></div>
      </div>

      <div class="wk-card">
        <div class="wk-card-head">
          <h3>A/B/C/D 四类离职率趋势</h3>
          <a href="#/module/er" class="ed-alert-link">员工关系 →</a>
        </div>
        <div class="wk-chart" id="wk-ov-sep"></div>
      </div>

      <div class="wk-card">
        <div class="wk-card-head">
          <h3>近六月劳动风险变化趋势</h3>
          <a href="#/board/BD_ER_1" class="ed-alert-link">红黄绿看板 →</a>
        </div>
        <div class="wk-chart" id="wk-ov-risk"></div>
      </div>

      <div class="wk-card">
        <div class="wk-card-head">
          <h3>管幅与组织健康度（整体 1 : ${ov.overall_span || 0}）</h3>
          <a href="#/module/talent" class="ed-alert-link">组织与人才 →</a>
        </div>
        <div class="wk-chart" id="wk-ov-span"></div>
      </div>
    </section>
  `;

  vp.querySelectorAll("[data-work-city-slice]").forEach(btn => {
    btn.addEventListener("click", () => onSliceChange(btn.dataset.workCitySlice));
  });

  requestAnimationFrame(() => {
    const c12 = ov.cost_12m || [];
    mkChart(vp.querySelector("#wk-ov-cost"), {
      tooltip: { ...LT_TIP, trigger: "axis", axisPointer: { type: "shadow" } },
      legend: { top: 0, right: 0, textStyle: { color: "#5B6E67", fontSize: 11.5 } },
      grid: { left: 52, right: 16, top: 38, bottom: 26 },
      xAxis: { ...LT_AXIS, type: "category", data: c12.map(x => x.period) },
      yAxis: { ...LT_AXIS, type: "value", axisLabel: { color: "#5B6E67", formatter: "{value}万" } },
      series: [
        { name: "自有", type: "bar", stack: "c", barMaxWidth: 26, itemStyle: { color: "#146E64" }, data: c12.map(x => x.own) },
        { name: "外包", type: "bar", stack: "c", barMaxWidth: 26, itemStyle: { color: "#6E9A94" }, data: c12.map(x => x.out) },
        { name: "兼职", type: "bar", stack: "c", barMaxWidth: 26, itemStyle: { color: "#B2CEC9", borderRadius: [3, 3, 0, 0] }, data: c12.map(x => x.pt) },
        {
          name: "总成本趋势", type: "line", smooth: true, symbol: "circle", symbolSize: 6,
          lineStyle: { color: "#14201C", width: 2 },
          itemStyle: { color: "#14201C" },
          label: { show: true, position: "top", distance: 6, color: "#14201C", fontSize: 11, fontWeight: 650, formatter: "{c}万" },
          data: c12.map(x => x.total),
        },
      ],
    });

    const sep = ov.sep_abcd_trend || [];
    const sepLbl = col => ({
      show: true, position: "top", distance: 4, fontSize: 10, color: col, fontWeight: 600,
      formatter: p => (Number(p.value) > 0 ? `${p.value}%` : ""),
    });
    const sepLayout = { hideOverlap: true, moveOverlap: "shiftY" };
    mkChart(vp.querySelector("#wk-ov-sep"), {
      tooltip: { ...LT_TIP, trigger: "axis", valueFormatter: v => `${v}%` },
      legend: { top: 0, right: 0, textStyle: { color: "#5B6E67", fontSize: 11 } },
      grid: { left: 46, right: 18, top: 38, bottom: 26 },
      xAxis: { ...LT_AXIS, type: "category", data: sep.map(x => x.month) },
      yAxis: { ...LT_AXIS, type: "value", axisLabel: { color: "#5B6E67", formatter: "{value}%" } },
      series: [
        { name: "A·个人原因", type: "line", smooth: true, symbolSize: 5, itemStyle: { color: "#146E64" }, label: sepLbl("#146E64"), labelLayout: sepLayout, data: sep.map(x => x.A) },
        { name: "B·薪酬发展", type: "line", smooth: true, symbolSize: 5, itemStyle: { color: "#3B7EA1" }, label: sepLbl("#3B7EA1"), labelLayout: sepLayout, data: sep.map(x => x.B) },
        { name: "C·业务适应", type: "line", smooth: true, symbolSize: 5, itemStyle: { color: "#D98A2B" }, label: sepLbl("#B36B16"), labelLayout: sepLayout, data: sep.map(x => x.C) },
        { name: "D·被动解除", type: "line", smooth: true, symbolSize: 5, itemStyle: { color: "#C9534F" }, label: sepLbl("#C9534F"), labelLayout: sepLayout, data: sep.map(x => x.D) },
      ],
    });

    const r6 = ov.risk_6m_trend || [];
    mkChart(vp.querySelector("#wk-ov-risk"), {
      tooltip: { ...LT_TIP, trigger: "axis", axisPointer: { type: "shadow" } },
      legend: { top: 0, right: 0, textStyle: { color: "#5B6E67", fontSize: 11.5 } },
      grid: { left: 42, right: 14, top: 34, bottom: 26 },
      xAxis: { ...LT_AXIS, type: "category", data: r6.map(x => x.month) },
      yAxis: { ...LT_AXIS, type: "value" },
      series: [
        { name: "违纪事件", type: "bar", stack: "r", barMaxWidth: 26, itemStyle: { color: "#3B7A73" }, data: r6.map(x => x.disc) },
        {
          name: "劳资Case", type: "bar", stack: "r", barMaxWidth: 26,
          itemStyle: { color: "#D96B66", borderRadius: [4, 4, 0, 0] },
          label: { show: true, position: "top", color: "#3E5049", fontSize: 11, formatter: p => { const x = r6[p.dataIndex]; return x && x.total ? `${x.total}` : ""; } },
          data: r6.map(x => x.case),
        },
      ],
    });

    const sp = (ov.span_by_bu || []).slice().reverse();
    mkChart(vp.querySelector("#wk-ov-span"), {
      tooltip: { ...LT_TIP, trigger: "axis", formatter: p => { const x = sp[p[0].dataIndex]; return `${x.name}<br/>管幅比 1:${x.ratio}（管理${x.mgr}/员工${x.staff}）`; } },
      grid: { left: 112, right: 48, top: 8, bottom: 20 },
      xAxis: { ...LT_AXIS, type: "value", axisLabel: { color: "#5B6E67", formatter: "1:{value}" } },
      yAxis: { ...LT_AXIS, type: "category", data: sp.map(x => x.name) },
      series: [{ type: "bar", barMaxWidth: 16, data: sp.map(x => x.ratio), itemStyle: { color: "#146E64", borderRadius: [0, 4, 4, 0] }, label: { show: true, position: "right", color: "#3E5049", formatter: "1:{c}" } }],
    });
  });
}

/* ==========================================================================
   2. 招聘模块（#/module/rec` — 一页直出：三级部门下钻 + 漏斗/四级转化 + 国内酒店灵活用工）
   ========================================================================== */
export function renderRecruitingWorkView(vp, boot, data, tools, onOpenTool, onSliceChange) {
  disposeWorkCharts();
  const rec = data.rec || {};
  const ohc = rec.open_hc || { total: 0, internal: 0, external: 0, by_dept_l3: [] };
  const join = rec.actual_join || { total: 0, internal: 0, external: 0, by_dept_l3: [] };
  const flex = rec.flex_hotel_domestic || {};

  vp.innerHTML = `
    <header class="ed-header anim-in" style="--i:0;margin-bottom:14px">
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
        <h1 style="margin:0">招聘模块</h1>
        ${rec.rec_month ? `<span class="tag-soft" style="background:rgba(20,110,100,.12);color:#146E64;font-weight:700">${esc(rec.rec_month)} 单月统计</span>` : ""}
        ${renderSliceBar(data, data.active_slice)}
      </div>
      <div class="ed-actions">
        <a href="#/" class="btn">← 返回总览</a>
        <a href="#/db?mod=rec" class="btn">招聘数据表</a>
        <a href="#/flow?mod=rec" class="btn wk-btn-primary">流向图</a>
      </div>
    </header>

    <section class="wk-kpi-grid anim-in" style="--i:0.5">
      <button type="button" class="wk-kpi-card is-btn" id="wk-rec-drill-hc">
        <span class="wk-kpi-lbl">当月实际开放 HC <span class="wk-drill-tag">下钻三级部门 ↗</span></span>
        <div class="wk-kpi-val">${ohc.total}<small>HC</small></div>
        <span class="wk-kpi-meta">内招 ${ohc.internal} · 外聘 ${ohc.external}</span>
      </button>
      <button type="button" class="wk-kpi-card is-btn" id="wk-rec-drill-join">
        <span class="wk-kpi-lbl">当月实际入职 <span class="wk-drill-tag">下钻三级部门 ↗</span></span>
        <div class="wk-kpi-val">${join.total}<small>人</small></div>
        <span class="wk-kpi-meta">内招 ${join.internal} · 外聘 ${join.external}</span>
      </button>
      <div class="wk-kpi-card">
        <span class="wk-kpi-lbl">当月招聘达成率</span>
        <div class="wk-kpi-val">${rec.fill_rate || 0}<small>%</small></div>
        <span class="wk-kpi-meta">${(rec.fill_overflow || 0) > 0 ? `已满额达成（超录 ${rec.fill_overflow} 人）` : "实际入职 / 开放 HC（上限 100%）"}</span>
      </div>
      <div class="wk-kpi-card">
        <span class="wk-kpi-lbl">当月新人流失率</span>
        <div class="wk-kpi-val">${rec.new_hire_turnover_rate || 0}<small>%</small></div>
        <span class="wk-kpi-meta">最新完整月新人(&lt;1年)流失率</span>
      </div>
    </section>

    <section class="wk-chart-grid anim-in" style="--i:1">
      <div class="wk-card">
        <div class="wk-card-head">
          <h3>整体招聘转化漏斗</h3>
          <span class="tag-soft">各环节转化率</span>
        </div>
        <div class="wk-chart" id="wk-rec-funnel"></div>
      </div>
      <div class="wk-card">
        <div class="wk-card-head">
          <h3>分四级部门转化率对比</h3>
          <span class="tag-soft">入职 / 需求 (%)</span>
        </div>
        <div class="wk-chart" id="wk-rec-l4"></div>
      </div>
    </section>

    <!-- 灵活用工 · 国内酒店人效与单位成本直出卡片（单击跳转 T08 详细测算） -->
    <a href="#/board/BD_REC_4?tab=hc" class="wk-flex-banner anim-in" style="--i:1.5">
      <div class="wk-flex-head">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <strong style="font-size:16px;font-weight:750;color:var(--fg)">灵活用工 · 人效与单位成本（国内酒店实盘）</strong>
            <span class="mint-pill">在岗 ${flex.total_hc || 0} 人</span>
          </div>
        </div>
        <span class="btn wk-btn-primary" style="height:32px;font-size:12.5px">进入详细 HC 与周期测算 →</span>
      </div>
      <div class="wk-flex-stats">
        <div class="wk-flex-stat"><small>国内酒店月度总成本</small><strong>¥${flex.total_cost_wan || 0} 万</strong></div>
        <div class="wk-flex-stat"><small>综合单位人均成本</small><strong>¥${flex.unit_cost_wan || 0} 万/人</strong></div>
        <div class="wk-flex-stat"><small>自有员工 (${flex.own_hc || 0}人)</small><strong>¥${flex.own_unit_wan || 0} 万/人</strong></div>
        <div class="wk-flex-stat"><small>外包/灵活 (${(flex.out_hc || 0) + (flex.pt_hc || 0)}人)</small><strong>¥${flex.out_unit_wan || 0} 万/人</strong></div>
      </div>
    </a>

    ${renderToolsStrip(tools, "招聘常用工具")}
  `;

  vp.querySelectorAll("[data-work-city-slice]").forEach(btn => btn.addEventListener("click", () => onSliceChange(btn.dataset.workCitySlice)));
  vp.querySelector("#wk-rec-drill-hc")?.addEventListener("click", () => showDeptL3Modal("当月实际开放 HC", ohc.by_dept_l3));
  vp.querySelector("#wk-rec-drill-join")?.addEventListener("click", () => showDeptL3Modal("实际入职人数", join.by_dept_l3));
  vp.querySelectorAll("[data-open-tool]").forEach(btn => btn.addEventListener("click", () => onOpenTool(btn.dataset.openTool)));

  requestAnimationFrame(() => {
    const f = rec.funnel || [];
    const pal = ["#0F524A", "#146E64", "#3B8E84", "#7BB8B0"];
    mkChart(vp.querySelector("#wk-rec-funnel"), {
      tooltip: { ...LT_TIP, trigger: "item", formatter: p => { const x = f[p.dataIndex] || {}; return `${p.name}: ${p.value} 人（环节转化 ${x.conv_pct ?? 0}%）`; } },
      series: [{
        type: "funnel", sort: "none", left: "6%", right: "28%", top: 10, bottom: 10, minSize: "24%", gap: 5,
        label: {
          show: true, position: "right", color: "#14201C", fontSize: 12,
          formatter: p => {
            const x = f[p.dataIndex] || {};
            return p.dataIndex === 0 ? `${p.name}  ${p.value}人` : `${p.name}  ${p.value}人（${x.conv_pct ?? 0}%）`;
          },
        },
        itemStyle: { borderColor: "#FFFFFF", borderWidth: 2 },
        data: f.map((x, i) => ({ name: x.name, value: x.value, itemStyle: { color: pal[i % pal.length] } })),
      }],
    });
    const l4 = rec.conv_by_dept_l4 || [];
    mkChart(vp.querySelector("#wk-rec-l4"), {
      tooltip: { ...LT_TIP, trigger: "axis", formatter: p => { const x = l4[p[0].dataIndex]; return `${x.name}<br/>转化率 ${x.rate}%（入职${x.join}/需求${x.req}）`; } },
      grid: { left: 44, right: 14, top: 20, bottom: 44 },
      xAxis: { ...LT_AXIS, type: "category", data: l4.map(x => x.name), axisLabel: { color: "#5B6E67", interval: 0, rotate: 18, fontSize: 11 } },
      yAxis: { ...LT_AXIS, type: "value", max: 100, axisLabel: { color: "#5B6E67", formatter: "{value}%" } },
      series: [{ type: "bar", barMaxWidth: 28, data: l4.map(x => x.rate), itemStyle: { color: "#146E64", borderRadius: [4, 4, 0, 0] }, label: { show: true, position: "top", color: "#3E5049", fontSize: 11.5, formatter: "{c}%" } }],
    });
  });
}

/* ==========================================================================
   3. 员工关系模块（#/module/er` — 四类离职率 + 红黄绿分布 + 试用期/内聘提醒）
   ========================================================================== */
export function renderErWorkView(vp, boot, data, tools, onOpenTool, onSliceChange) {
  disposeWorkCharts();
  const er = data.er || {};
  const probList = er.probation_list || [];
  const intList = er.internal_list || [];

  vp.innerHTML = `
    <header class="ed-header anim-in" style="--i:0;margin-bottom:14px">
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
        <h1 style="margin:0">员工关系模块</h1>
        ${renderSliceBar(data, data.active_slice)}
      </div>
      <div class="ed-actions">
        <a href="#/" class="btn">← 返回总览</a>
        <a href="#/db-employee" class="btn">员工 360° 档案</a>
        <a href="#/board/BD_ER_1" class="btn wk-btn-primary">红黄绿看板 →</a>
      </div>
    </header>

    <section class="wk-kpi-grid anim-in" style="--i:0.5">
      <a href="#/board/BD_ER_1" class="wk-kpi-card">
        <span class="wk-kpi-lbl">红黄绿风险预警</span>
        <div class="wk-kpi-val" style="color:${(er.red || 0) > 0 ? "#C83E3B" : "var(--amber)"}">${er.red || 0}<small>红 / ${er.yellow || 0}黄</small></div>
        <span class="wk-kpi-meta">绿灯 ${er.green || 0} · 三期保护 ${er.maternity || 0}</span>
      </a>
      <div class="wk-kpi-card">
        <span class="wk-kpi-lbl">当月综合离职率</span>
        <div class="wk-kpi-val">${er.sep_rate || 0}<small>%</small></div>
        <span class="wk-kpi-meta">${er.sep_month ? `${esc(er.sep_month)} 离职` : "最近完整月离职"} ${er.sep_cnt || 0} 人</span>
      </div>
      <div class="wk-kpi-card">
        <span class="wk-kpi-lbl">试用期到期提醒</span>
        <div class="wk-kpi-val">${er.probation_due_cnt || 0}<small>人临期</small></div>
        <span class="wk-kpi-meta">当前在试用期共 ${er.probation_total || 0} 人</span>
      </div>
      <div class="wk-kpi-card">
        <span class="wk-kpi-lbl">内聘定岗待确认</span>
        <div class="wk-kpi-val">${er.internal_pending_cnt || 0}<small>条</small></div>
        <span class="wk-kpi-meta">内聘/定岗/转岗累计 ${er.internal_total || 0} 条</span>
      </div>
    </section>

    <section class="wk-chart-grid anim-in" style="--i:1">
      <div class="wk-card">
        <div class="wk-card-head">
          <h3>四类离职原因月度趋势</h3>
          <span class="tag-soft">A/B/C/D 分类 (%)</span>
        </div>
        <div class="wk-chart" id="wk-er-sep"></div>
      </div>
      <div class="wk-card">
        <div class="wk-card-head">
          <h3>${data.active_slice === "all" ? "各城市红黄灯风险分布" : "红黄灯风险四级部门分布"}</h3>
          <a href="#/board/BD_ER_1" class="ed-alert-link">进入红黄绿完整看板 →</a>
        </div>
        <div class="wk-chart" id="wk-er-risk"></div>
      </div>
    </section>

    <section class="wk-chart-grid anim-in" style="--i:1.5;margin-top:16px">
      <div class="wk-card">
        <div class="wk-card-head">
          <h3>试用期到期提醒名单</h3>
          <span class="tag-soft">共 ${er.probation_due_cnt ?? probList.length} 人临期</span>
        </div>
        ${probList.length ? `
          <div style="overflow:auto;max-height:240px">
            <table class="data-table" style="width:100%;border-collapse:collapse">
              <thead><tr><th>员工</th><th>部门</th><th>预计转正日</th><th>剩余</th></tr></thead>
              <tbody>
                ${probList.map(p => `
                  <tr>
                    <td><a href="#/db-employee" style="font-weight:650;color:var(--teal-ink)">${esc(p.name)}</a> <span style="font-size:11px;color:var(--fg-muted)">${esc(p.emp_id)}</span></td>
                    <td>${esc(p.dept)}</td>
                    <td>${esc(p.due_date)}</td>
                    <td><span class="mod-badge ${p.days_left <= 7 ? "mod-badge-att" : "mod-badge-pay"}">${p.days_left < 0 ? `超期${Math.abs(p.days_left)}天` : `剩${p.days_left}天`}</span></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        ` : `<div style="padding:28px;text-align:center;color:var(--fg-muted);font-size:13px">近期暂无临近到期转正人员（在试用期共 ${er.probation_total || 0} 人）</div>`}
      </div>

      <div class="wk-card">
        <div class="wk-card-head">
          <h3>内聘定岗与转岗提醒</h3>
          <span class="tag-soft">共 ${er.internal_pending_cnt ?? intList.length} 条待跟进</span>
        </div>
        ${intList.length ? `
          <div style="overflow:auto;max-height:240px">
            <table class="data-table" style="width:100%;border-collapse:collapse">
              <thead><tr><th>员工</th><th>类型</th><th>目标岗位/队列</th><th>预计定岗日期</th><th>状态</th></tr></thead>
              <tbody>
                ${intList.map(x => `
                  <tr>
                    <td><a href="#/db-employee" style="font-weight:650;color:var(--teal-ink)">${esc(x.name)}</a> <span style="font-size:11px;color:var(--fg-muted)">${esc(x.emp_id)}</span></td>
                    <td><span class="tag-soft">${esc(x.type)}</span></td>
                    <td>${esc(x.target)}</td>
                    <td style="font-variant-numeric:tabular-nums">${esc(x.expected_date || x.date || "—")}</td>
                    <td>${esc(x.status)}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        ` : `<div style="padding:28px;text-align:center;color:var(--fg-muted);font-size:13px">当前暂无待确认内聘定岗记录</div>`}
      </div>
    </section>

    ${renderToolsStrip(tools, "员工关系常用工具")}
  `;

  vp.querySelectorAll("[data-work-city-slice]").forEach(btn => btn.addEventListener("click", () => onSliceChange(btn.dataset.workCitySlice)));
  vp.querySelectorAll("[data-open-tool]").forEach(btn => btn.addEventListener("click", () => onOpenTool(btn.dataset.openTool)));

  requestAnimationFrame(() => {
    const sep = er.sep_abcd_trend || [];
    const sepLbl = col => ({
      show: true, position: "top", distance: 4, fontSize: 10, color: col, fontWeight: 600,
      formatter: p => (Number(p.value) > 0 ? `${p.value}%` : ""),
    });
    const sepLayout = { hideOverlap: true, moveOverlap: "shiftY" };
    mkChart(vp.querySelector("#wk-er-sep"), {
      tooltip: { ...LT_TIP, trigger: "axis", valueFormatter: v => `${v}%` },
      legend: { top: 0, right: 0, textStyle: { color: "#5B6E67", fontSize: 11 } },
      grid: { left: 46, right: 18, top: 38, bottom: 26 },
      xAxis: { ...LT_AXIS, type: "category", data: sep.map(x => x.month) },
      yAxis: { ...LT_AXIS, type: "value", axisLabel: { color: "#5B6E67", formatter: "{value}%" } },
      series: [
        { name: "A·个人原因", type: "line", smooth: true, symbolSize: 5, itemStyle: { color: "#146E64" }, label: sepLbl("#146E64"), labelLayout: sepLayout, data: sep.map(x => x.A) },
        { name: "B·薪酬发展", type: "line", smooth: true, symbolSize: 5, itemStyle: { color: "#3B7EA1" }, label: sepLbl("#3B7EA1"), labelLayout: sepLayout, data: sep.map(x => x.B) },
        { name: "C·业务适应", type: "line", smooth: true, symbolSize: 5, itemStyle: { color: "#D98A2B" }, label: sepLbl("#B36B16"), labelLayout: sepLayout, data: sep.map(x => x.C) },
        { name: "D·被动解除", type: "line", smooth: true, symbolSize: 5, itemStyle: { color: "#C9534F" }, label: sepLbl("#C9534F"), labelLayout: sepLayout, data: sep.map(x => x.D) },
      ],
    });
    const rl4 = (data.active_slice === "all"
      ? (er.risk_by_dept_l4 || [])
      : (er.risk_by_dept_l4 || []).filter(x => (x.red || 0) + (x.yellow || 0) > 0)
    ).slice().reverse();
    mkChart(vp.querySelector("#wk-er-risk"), {
      tooltip: { ...LT_TIP, trigger: "axis", axisPointer: { type: "shadow" } },
      legend: { top: 0, right: 0, textStyle: { color: "#5B6E67", fontSize: 11 } },
      grid: { left: 108, right: 36, top: 30, bottom: 20 },
      xAxis: { ...LT_AXIS, type: "value" },
      yAxis: { ...LT_AXIS, type: "category", data: rl4.map(x => x.name) },
      series: [
        { name: "红灯", type: "bar", stack: "r", barMaxWidth: 18, itemStyle: { color: "#C9534F" }, data: rl4.map(x => x.red) },
        {
          name: "黄灯", type: "bar", stack: "r", barMaxWidth: 18,
          itemStyle: { color: "#D98A2B", borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: "right", color: "#3E5049", fontSize: 11, formatter: p => { const x = rl4[p.dataIndex]; const tot = (x?.red || 0) + (x?.yellow || 0); return tot ? `${tot}人` : ""; } },
          data: rl4.map(x => x.yellow),
        },
      ],
    });
  });
}

/* ==========================================================================
   4. 薪酬模块（#/module/pay` — 直连 T08 12 期成本趋势 + 构成与板块 Top 8）
   ========================================================================== */
export function renderPayWorkView(vp, boot, data, tools, onOpenTool, onSliceChange) {
  disposeWorkCharts();
  const pay = data.pay || {};
  const momSign = (pay.mom_pct || 0) > 0 ? `+${pay.mom_pct}%` : `${pay.mom_pct || 0}%`;

  vp.innerHTML = `
    <header class="ed-header anim-in" style="--i:0;margin-bottom:14px">
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
        <h1 style="margin:0">薪酬模块</h1>
        ${renderSliceBar(data, data.active_slice)}
      </div>
      <div class="ed-actions">
        <a href="#/" class="btn">← 返回总览</a>
        <a href="#/board/BD_PAY_1?tab=forecast" class="btn">成本预估 →</a>
        <a href="#/board/BD_PAY_1?tab=cost" class="btn wk-btn-primary">详细成本分析 →</a>
      </div>
    </header>

    <section class="wk-kpi-grid anim-in" style="--i:0.5">
      <a href="#/board/BD_PAY_1?tab=cost" class="wk-kpi-card">
        <span class="wk-kpi-lbl">当月总人力成本</span>
        <div class="wk-kpi-val">¥${pay.latest_cost_wan || 0}<small>万</small></div>
        <span class="wk-kpi-meta">含自有、外包及灵活用工</span>
      </a>
      <div class="wk-kpi-card">
        <span class="wk-kpi-lbl">较上月环比</span>
        <div class="wk-kpi-val" style="color:${(pay.mom_pct || 0) > 5 ? "var(--amber)" : "var(--teal-ink)"}">${momSign}</div>
        <span class="wk-kpi-meta">对比上一已归档账期</span>
      </div>
      <div class="wk-kpi-card">
        <span class="wk-kpi-lbl">自有 / 外包成本占比</span>
        <div class="wk-kpi-val">${pay.own_cost_pct || 0}%<small>/ ${pay.out_cost_pct || 0}%</small></div>
        <span class="wk-kpi-meta">自有 vs 外包与兼职</span>
      </div>
      <div class="wk-kpi-card">
        <span class="wk-kpi-lbl">人均月度人力成本</span>
        <div class="wk-kpi-val">¥${pay.percap_cost_wan || 0}<small>万/人</small></div>
        <span class="wk-kpi-meta">综合口径人均成本</span>
      </div>
    </section>

    <section class="wk-chart-grid anim-in" style="--i:1">
      <div class="wk-card">
        <div class="wk-card-head">
          <h3>近 12 个月人力成本堆叠趋势</h3>
          <a href="#/board/BD_PAY_1?tab=cost" class="ed-alert-link">进入详细分析 →</a>
        </div>
        <div class="wk-chart" id="wk-pay-trend"></div>
      </div>
      <div class="wk-card">
        <div class="wk-card-head">
          <h3>当期成本构成与板块成本</h3>
          <a href="#/board/BD_PAY_1?tab=forecast" class="ed-alert-link">进入成本预估 →</a>
        </div>
        <div class="wk-chart" id="wk-pay-comp"></div>
      </div>
    </section>

    ${renderToolsStrip(tools, "薪酬常用工具")}
  `;

  vp.querySelectorAll("[data-work-city-slice]").forEach(btn => btn.addEventListener("click", () => onSliceChange(btn.dataset.workCitySlice)));
  vp.querySelectorAll("[data-open-tool]").forEach(btn => btn.addEventListener("click", () => onOpenTool(btn.dataset.openTool)));

  requestAnimationFrame(() => {
    const tr = pay.cost_12m || [];
    mkChart(vp.querySelector("#wk-pay-trend"), {
      tooltip: { ...LT_TIP, trigger: "axis", axisPointer: { type: "shadow" } },
      legend: { top: 0, right: 0, textStyle: { color: "#5B6E67", fontSize: 11.5 } },
      grid: { left: 52, right: 16, top: 38, bottom: 26 },
      xAxis: { ...LT_AXIS, type: "category", data: tr.map(x => x.period) },
      yAxis: { ...LT_AXIS, type: "value", axisLabel: { color: "#5B6E67", formatter: "{value}万" } },
      series: [
        { name: "自有成本", type: "bar", stack: "c", barMaxWidth: 26, itemStyle: { color: "#146E64" }, data: tr.map(x => x.own) },
        { name: "外包成本", type: "bar", stack: "c", barMaxWidth: 26, itemStyle: { color: "#6E9A94" }, data: tr.map(x => x.out) },
        { name: "兼职灵活", type: "bar", stack: "c", barMaxWidth: 26, itemStyle: { color: "#B2CEC9", borderRadius: [3, 3, 0, 0] }, data: tr.map(x => x.pt) },
        {
          name: "总成本趋势", type: "line", smooth: true, symbol: "circle", symbolSize: 6,
          lineStyle: { color: "#14201C", width: 2 },
          itemStyle: { color: "#14201C" },
          label: { show: true, position: "top", distance: 6, color: "#14201C", fontSize: 11, fontWeight: 650, formatter: "{c}万" },
          data: tr.map(x => x.total),
        },
      ],
    });
    const comp = (pay.cost_comp || []).filter(x => (x.value || 0) > 0);
    const compSum = comp.reduce((s, x) => s + (x.value || 0), 0) || 1;
    const compPal = ["#146E64", "#D98A2B", "#3B7EA1", "#7C6BA8"];
    mkChart(vp.querySelector("#wk-pay-comp"), {
      tooltip: { ...LT_TIP, trigger: "item", formatter: "{b}: ¥{c}万 ({d}%)" },
      legend: {
        orient: "vertical", right: 12, top: "center", itemGap: 14,
        textStyle: { color: "#14201C", fontSize: 12.5 },
        formatter: name => {
          const it = comp.find(x => x.name === name);
          if (!it) return name;
          return `${name}  ¥${it.value}万 (${(it.value / compSum * 100).toFixed(1)}%)`;
        },
      },
      series: [{
        type: "pie", radius: ["44%", "68%"], center: ["32%", "50%"],
        itemStyle: { borderColor: "#FFFFFF", borderWidth: 2 },
        label: { show: true, position: "outside", color: "#14201C", fontSize: 11.5, fontWeight: 600, formatter: "{b}\n{d}%" },
        labelLine: { length: 12, length2: 10 },
        labelLayout: { hideOverlap: true },
        data: comp.map((x, i) => ({ name: x.name, value: x.value, itemStyle: { color: compPal[i % compPal.length] } })),
      }],
    });
  });
}

/* ==========================================================================
   5. 组织与人才发展（#/module/talent` 新增总览视图：盘点/高潜/管幅/窗口期/学历司龄）
   ========================================================================== */
export function renderOrgTalentOverviewPanel(container, data, onOpenArchiveTab, onOpenOrgTab, onSliceChange) {
  disposeWorkCharts();
  const td = data.talent || {};
  const winList = td.window_list || [];

  container.innerHTML = `
    <header class="ed-header anim-in" style="--i:0;margin-bottom:14px">
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
        <h1 style="margin:0">组织与人才发展</h1>
        ${renderSliceBar(data, data.active_slice)}
      </div>
      <div class="ed-actions">
        <button type="button" class="btn wk-btn-primary" data-otd-tab="overview">组织与人才总览</button>
        <button type="button" class="btn" data-otd-tab="org">组织架构树</button>
        <button type="button" class="btn" data-otd-tab="archive">详细人才档案 (${td.total || 0}人)</button>
      </div>
    </header>

    <section class="wk-kpi-grid anim-in" style="--i:0.5">
      <div class="wk-kpi-card">
        <span class="wk-kpi-lbl">人才盘点覆盖率</span>
        <div class="wk-kpi-val">${td.inventory_rate || 0}<small>%</small></div>
        <span class="wk-kpi-meta">主管已盘点 ${td.inventoried || 0} / ${td.mgmt_support_total || 0} 人</span>
      </div>
      <div class="wk-kpi-card">
        <span class="wk-kpi-lbl">高潜员工规模</span>
        <div class="wk-kpi-val">${td.high_potential || 0}<small>人 (${td.high_potential_rate || 0}%)</small></div>
        <span class="wk-kpi-meta">核心骨干 ${td.core_backbone || 0} 人</span>
      </div>
      <div class="wk-kpi-card">
        <span class="wk-kpi-lbl">整体管幅比 <strong style="color:#146E64;margin-left:4px">1 : ${td.overall_span || 0}</strong></span>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:8px">
          <div style="background:#F5F8F6;border-radius:8px;padding:6px 4px;text-align:center">
            <div style="font-size:11px;color:#5B6E67">经理 (${td.span_tiers?.manager_cnt || 0})</div>
            <div style="font-size:15px;font-weight:750;color:#14201C;margin-top:2px">1:${td.span_tiers?.manager_span || 0}</div>
          </div>
          <div style="background:#F5F8F6;border-radius:8px;padding:6px 4px;text-align:center">
            <div style="font-size:11px;color:#5B6E67">大主管 (${td.span_tiers?.senior_cnt || 0})</div>
            <div style="font-size:15px;font-weight:750;color:#14201C;margin-top:2px">1:${td.span_tiers?.senior_span || 0}</div>
          </div>
          <div style="background:#F5F8F6;border-radius:8px;padding:6px 4px;text-align:center">
            <div style="font-size:11px;color:#5B6E67">主管 (${td.span_tiers?.supervisor_cnt || 0})</div>
            <div style="font-size:15px;font-weight:750;color:#14201C;margin-top:2px">1:${td.span_tiers?.supervisor_span || 0}</div>
          </div>
        </div>
      </div>
      <div class="wk-kpi-card">
        <span class="wk-kpi-lbl">晋升窗口期跟踪</span>
        <div class="wk-kpi-val">${td.window_count || 0}<small>人</small></div>
        <span class="wk-kpi-meta">近期符合晋升窗口期人员</span>
      </div>
    </section>

    <section class="wk-chart-grid anim-in" style="--i:1">
      <div class="wk-card">
        <div class="wk-card-head"><h3>${data.active_slice === "all" ? "各城市管幅比（1 : N）" : "各业务板块管幅比（1 : N）"}</h3><span class="tag-soft">${data.active_slice === "all" ? "成都 / 南通 / 武汉" : "核心四级部门"}</span></div>
        <div class="wk-chart" id="wk-td-span"></div>
      </div>
      <div class="wk-card">
        <div class="wk-card-head"><h3>各部门高潜员工分布</h3><span class="tag-soft">四大核心四级部门</span></div>
        <div class="wk-chart" id="wk-td-hp"></div>
      </div>
      <div class="wk-card">
        <div class="wk-card-head"><h3>学历分布</h3><span class="tag-soft">${(() => {
          const eSum = (td.education_dist || []).reduce((s, x) => s + (x.value || 0), 0);
          const eTot = td.total || 0;
          const ePct = eTot ? ((eSum / eTot) * 100).toFixed(1) : "0.0";
          return `已登记学历 ${eSum}/${eTot} (${ePct}%)`;
        })()}</span></div>
        <div class="wk-chart" id="wk-td-edu"></div>
      </div>
      <div class="wk-card">
        <div class="wk-card-head"><h3>司龄分布</h3><span class="tag-soft">稳定度结构</span></div>
        <div class="wk-chart" id="wk-td-ten"></div>
      </div>
    </section>

    <section class="white-card anim-in" style="padding:18px 20px;margin-top:16px">
      <div class="ed-card-top" style="margin-bottom:12px;flex-wrap:wrap;gap:10px">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <strong style="font-size:15.5px;font-weight:750">晋升窗口期跟踪名单 <span id="wk-win-count" class="tag-soft" style="margin-left:8px;font-weight:600">共 ${td.window_count || winList.length} 人</span></strong>
          ${winList.length ? (() => {
            const cities = Array.from(new Set([...(data.active_slice === "all" ? ["成都", "南通", "武汉"] : []), ...winList.map(w => w.city).filter(Boolean)]));
            const levels = Array.from(new Set(winList.map(w => String(w.level || "").trim()).filter(Boolean)))
              .sort((a, b) => a.localeCompare(b, "zh-CN", { numeric: true }));
            return `
              <select id="wk-win-city" class="snapshot-select" aria-label="按区域筛选" style="height:28px;padding:0 8px;font-size:12px;border-radius:7px">
                <option value="">全部区域</option>
                ${cities.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}
              </select>
              <select id="wk-win-level" class="snapshot-select" aria-label="按职级筛选" style="height:28px;padding:0 8px;font-size:12px;border-radius:7px">
                <option value="">全部职级</option>
                ${levels.map(lv => `<option value="${esc(lv)}">${esc(lv)}</option>`).join("")}
              </select>
            `;
          })() : ""}
        </div>
        <button type="button" class="btn" data-otd-tab="archive" style="height:30px;font-size:12px">查看全部详细人才档案 →</button>
      </div>
      ${winList.length ? `
        <div style="overflow:auto;max-height:300px;border:1px solid #DCE3DE;border-radius:10px;background:#FFFFFF">
          <table class="data-table" style="width:100%;border-collapse:collapse;table-layout:fixed">
            <thead>
              <tr style="background:#F5F8F6">
                <th style="position:sticky;top:0;z-index:2;background:#F5F8F6;padding:10px 14px;text-align:left;width:24%;border-bottom:1px solid #DCE3DE;color:#3E5049;font-size:12px">员工</th>
                <th style="position:sticky;top:0;z-index:2;background:#F5F8F6;padding:10px 12px;text-align:left;width:12%;border-bottom:1px solid #DCE3DE;color:#3E5049;font-size:12px">地域</th>
                <th style="position:sticky;top:0;z-index:2;background:#F5F8F6;padding:10px 12px;text-align:left;width:20%;border-bottom:1px solid #DCE3DE;color:#3E5049;font-size:12px">部门</th>
                <th style="position:sticky;top:0;z-index:2;background:#F5F8F6;padding:10px 12px;text-align:center;width:14%;border-bottom:1px solid #DCE3DE;color:#3E5049;font-size:12px">当前职级</th>
                <th style="position:sticky;top:0;z-index:2;background:#F5F8F6;padding:10px 14px;text-align:left;width:30%;border-bottom:1px solid #DCE3DE;color:#3E5049;font-size:12px">窗口期状态</th>
              </tr>
            </thead>
            <tbody id="wk-win-tbody">
              ${winList.map(w => `
                <tr style="border-bottom:1px solid #EEF2EF">
                  <td style="padding:9px 14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><a href="#/db-employee" style="font-weight:650;color:#146E64;text-decoration:none">${esc(w.name)}</a> <span style="font-size:11.5px;color:#6B7D76;margin-left:4px">${esc(w.emp_id)}</span></td>
                  <td style="padding:9px 12px;color:#3E5049">${esc(w.city)}</td>
                  <td style="padding:9px 12px;color:#14201C">${esc(w.dept)}</td>
                  <td style="padding:9px 12px;text-align:center"><span class="db-code-pill" style="display:inline-block;min-width:44px;text-align:center">${esc(w.level)}</span></td>
                  <td style="padding:9px 14px"><span style="display:inline-block;background:rgba(20,110,100,.10);color:#146E64;border-radius:6px;padding:3px 10px;font-size:12px;font-weight:600">${esc(w.window)}</span></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      ` : `<div style="padding:22px;text-align:center;color:var(--fg-muted);font-size:13px">当前暂无窗口期人员记录</div>`}
    </section>
  `;

  container.querySelectorAll("[data-work-city-slice]").forEach(btn => btn.addEventListener("click", () => onSliceChange(btn.dataset.workCitySlice)));
  container.querySelectorAll("[data-otd-tab='archive']").forEach(btn => btn.addEventListener("click", () => onOpenArchiveTab()));
  container.querySelectorAll("[data-otd-tab='org']").forEach(btn => btn.addEventListener("click", () => onOpenOrgTab()));

  const winCitySel = container.querySelector("#wk-win-city");
  const winLevelSel = container.querySelector("#wk-win-level");
  const winTbody = container.querySelector("#wk-win-tbody");
  const winCntEl = container.querySelector("#wk-win-count");
  if (winTbody && (winCitySel || winLevelSel)) {
    const applyWinFilter = () => {
      const fCity = winCitySel ? winCitySel.value : "";
      const fLevel = winLevelSel ? winLevelSel.value : "";
      const filtered = winList.filter(w =>
        (!fCity || String(w.city || "") === fCity) &&
        (!fLevel || String(w.level || "").trim() === fLevel)
      );
      if (winCntEl) {
        const tot = td.window_count || winList.length;
        winCntEl.textContent = (fCity || fLevel) ? `筛选 ${filtered.length} / ${tot} 人` : `共 ${tot} 人`;
      }
      winTbody.innerHTML = filtered.length ? filtered.map(w => `
        <tr style="border-bottom:1px solid #EEF2EF">
          <td style="padding:9px 14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><a href="#/db-employee" style="font-weight:650;color:#146E64;text-decoration:none">${esc(w.name)}</a> <span style="font-size:11.5px;color:#6B7D76;margin-left:4px">${esc(w.emp_id)}</span></td>
          <td style="padding:9px 12px;color:#3E5049">${esc(w.city)}</td>
          <td style="padding:9px 12px;color:#14201C">${esc(w.dept)}</td>
          <td style="padding:9px 12px;text-align:center"><span class="db-code-pill" style="display:inline-block;min-width:44px;text-align:center">${esc(w.level)}</span></td>
          <td style="padding:9px 14px"><span style="display:inline-block;background:rgba(20,110,100,.10);color:#146E64;border-radius:6px;padding:3px 10px;font-size:12px;font-weight:600">${esc(w.window)}</span></td>
        </tr>
      `).join("") : `<tr><td colspan="5" style="padding:20px;text-align:center;color:#6B7D76;font-size:13px">当前筛选条件下暂无匹配人员</td></tr>`;
    };
    winCitySel?.addEventListener("change", applyWinFilter);
    winLevelSel?.addEventListener("change", applyWinFilter);
  }

  requestAnimationFrame(() => {
    const sp = (td.span_by_bu || []).slice().reverse();
    mkChart(container.querySelector("#wk-td-span"), {
      tooltip: { ...LT_TIP, trigger: "axis", formatter: p => { const x = sp[p[0].dataIndex]; return `${x.name}<br/>综合管幅 1:${x.ratio}（经理${x.mgr_cnt || 0} / 大主管${x.senior_cnt || 0} / 主管${x.sup_cnt || 0} · 员工${x.staff}）`; } },
      grid: { left: 96, right: 52, top: 8, bottom: 20 },
      xAxis: { ...LT_AXIS, type: "value", axisLabel: { color: "#5B6E67", formatter: "1:{value}" } },
      yAxis: { ...LT_AXIS, type: "category", data: sp.map(x => x.name) },
      series: [{ type: "bar", barMaxWidth: 20, data: sp.map(x => x.ratio), itemStyle: { color: "#146E64", borderRadius: [0, 4, 4, 0] }, label: { show: true, position: "right", color: "#3E5049", formatter: "1:{c}" } }],
    });
    const hp = (td.highpot_by_bu || []).slice().reverse();
    mkChart(container.querySelector("#wk-td-hp"), {
      tooltip: { ...LT_TIP, trigger: "axis", axisPointer: { type: "shadow" } },
      grid: { left: 96, right: 48, top: 8, bottom: 20 },
      xAxis: { ...LT_AXIS, type: "value" },
      yAxis: { ...LT_AXIS, type: "category", data: hp.map(x => x.name) },
      series: [{ type: "bar", barMaxWidth: 20, data: hp.map(x => x.value), itemStyle: { color: "#3B7A73", borderRadius: [0, 4, 4, 0] }, label: { show: true, position: "right", color: "#3E5049", formatter: "{c}人" } }],
    });
    const edu = td.education_dist || [];
    const eduSum = edu.reduce((s, x) => s + (x.value || 0), 0) || 1;
    const eduPal = ["#146E64", "#3B7EA1", "#D98A2B"];
    mkChart(container.querySelector("#wk-td-edu"), {
      tooltip: { ...LT_TIP, trigger: "item", formatter: "{b}: {c}人 ({d}%)" },
      legend: {
        orient: "vertical", right: 12, top: "center", itemGap: 14, textStyle: { color: "#14201C", fontSize: 12.5 },
        formatter: name => {
          const it = edu.find(x => x.name === name);
          if (!it) return name;
          return `${name}  ${it.value}人 (${(it.value / eduSum * 100).toFixed(1)}%)`;
        },
      },
      series: [{
        type: "pie", radius: ["44%", "68%"], center: ["32%", "50%"],
        itemStyle: { borderColor: "#FFFFFF", borderWidth: 2 },
        label: { show: true, position: "outside", color: "#14201C", fontSize: 11.5, fontWeight: 600, formatter: "{d}%" },
        labelLine: { length: 12, length2: 8 },
        labelLayout: { hideOverlap: true },
        data: edu.map((x, i) => ({ name: x.name, value: x.value, itemStyle: { color: eduPal[i % eduPal.length] } })),
      }],
    });
    const ten = td.tenure_dist || [];
    mkChart(container.querySelector("#wk-td-ten"), {
      tooltip: { ...LT_TIP, trigger: "axis", axisPointer: { type: "shadow" } },
      grid: { left: 46, right: 14, top: 20, bottom: 26 },
      xAxis: { ...LT_AXIS, type: "category", data: ten.map(x => x.name) },
      yAxis: { ...LT_AXIS, type: "value" },
      series: [{ type: "bar", barMaxWidth: 36, data: ten.map(x => x.value), itemStyle: { color: "#4A6F7D", borderRadius: [4, 4, 0, 0] }, label: { show: true, position: "top", color: "#3E5049", formatter: "{c}人" } }],
    });
  });
}

window.addEventListener("resize", () => {
  _workCharts.forEach(c => { try { c.resize(); } catch (_) {} });
});
