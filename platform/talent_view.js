import { icon } from "./icons.js";
import { esc, renderPeriodBarHtml } from "./views.js";

export const TALENT_BU_LIST = ["国内一线", "国际一线", "国内投诉", "国际投诉", "二线客服", "支撑运营"];
export const TALENT_MANAGE_LEVELS = ["经理", "大主管", "主管", "员工"];
export const TALENT_ALL_LEVELS = ["经理", "大主管", "主管", "组长", "员工"];

const PERF_TEXT = {
  S: "超出预期",
  A: "高于预期",
  B: "符合预期",
  C: "待改进",
  D: "不符合预期",
};

const POT_TEXT = {
  "高": "3.75+",
  "中": "3.5–3.74",
  "低": "<3.5",
};

const GRID9_NAMES = [
  ["差距员工", "勉强胜任", "待发展者"],
  ["待观察者", "中坚力量", "明日之星"],
  ["熟练工作者", "绩效之星", "超级明星"],
];

export function formatPerfLabel(perf) {
  if (!perf || perf === "-") return "—";
  return PERF_TEXT[perf] ? `${perf} · ${PERF_TEXT[perf]}` : perf;
}

export function formatPotLabel(pot) {
  if (!pot || pot === "-") return "—";
  return POT_TEXT[pot] ? `${pot} · ${POT_TEXT[pot]}` : pot;
}

export function normalizeManageLevel(lv) {
  const s = String(lv || "").trim();
  if (!s || s === "组长") return "员工";
  if (TALENT_MANAGE_LEVELS.includes(s)) return s;
  return "员工";
}

export function calcAgeYears(birthDate, refDateStr = "") {
  if (!birthDate) return null;
  const b = new Date(birthDate);
  if (Number.isNaN(b.getTime())) return null;
  const ref = refDateStr ? new Date(refDateStr) : new Date();
  let age = ref.getFullYear() - b.getFullYear();
  const m = ref.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && ref.getDate() < b.getDate())) age--;
  return age >= 0 && age < 100 ? age : null;
}

export function calcTenureYears(hireDate, refDateStr = "") {
  if (!hireDate) return null;
  const h = new Date(hireDate);
  if (Number.isNaN(h.getTime())) return null;
  const ref = refDateStr ? new Date(refDateStr) : new Date();
  const yrs = (ref.getTime() - h.getTime()) / (365.25 * 24 * 3600 * 1000);
  return yrs >= 0 ? yrs : 0;
}

export function isCoreBackbone(e) {
  return (e.performance === "A" || e.performance === "S") && e.isKeyPost === "是";
}

export function isHighPotential(e) {
  return (e.performance === "A" || e.performance === "S") && e.potential === "高";
}

export function isHighRisk(e) {
  return e.performance === "C" || e.performance === "D" || e.turnoverRisk === "高";
}

function validGroupVal(v) {
  if (v == null) return false;
  const s = String(v).trim();
  return s !== "" && !["#n/a", "n/a", "-", "--", "—"].includes(s.toLowerCase());
}

export function getManageGroup(e) {
  if (validGroupVal(e.deptL5)) return String(e.deptL5).trim();
  if (validGroupVal(e.deptL4)) return String(e.deptL4).trim();
  if (validGroupVal(e.department)) return String(e.department).trim();
  return "未分组";
}

function getEchelonStatus(bu, row) {
  if (bu === "支撑运营") return { text: "扁平结构", tone: "ok" };
  if (row["主管"] === 0 && (row["员工"] || 0) > 0) return { text: "主管待补", tone: "warn" };
  const mgrCount = row["经理"] + row["大主管"] + row["主管"];
  const total = mgrCount + row["员工"];
  if (total > 0 && mgrCount / total < 0.08) return { text: "管理缺口", tone: "bad" };
  return { text: "梯队完整", tone: "ok" };
}

export function computeTalentStats(list, refDate = "", periodCostHistory = []) {
  const total = list.length;
  const inventoried = list.filter(e => e.isInventoried === "是").length;
  const coreBackbone = list.filter(isCoreBackbone);
  const highPotential = list.filter(isHighPotential);
  const highRisk = list.filter(isHighRisk);
  const inventoryRate = total > 0 ? Number(((inventoried / total) * 100).toFixed(1)) : 0;

  // 业务板块 × 管理层矩阵
  const matrix = {};
  TALENT_BU_LIST.forEach(bu => {
    matrix[bu] = { "经理": 0, "大主管": 0, "主管": 0, "员工": 0 };
  });
  for (const e of list) {
    const bu = e.businessUnit || "支撑运营";
    const lv = normalizeManageLevel(e.level);
    if (!matrix[bu]) matrix[bu] = { "经理": 0, "大主管": 0, "主管": 0, "员工": 0 };
    matrix[bu][lv] = (matrix[bu][lv] || 0) + 1;
  }

  const buKeys = [
    ...TALENT_BU_LIST,
    ...Object.keys(matrix).filter(k => !TALENT_BU_LIST.includes(k) && Object.values(matrix[k]).some(v => v > 0)),
  ];

  const matrixRows = buKeys.map(bu => {
    const r = matrix[bu] || { "经理": 0, "大主管": 0, "主管": 0, "员工": 0 };
    const mgrTotal = r["经理"] + r["大主管"] + r["主管"];
    const rowTotal = mgrTotal + r["员工"];
    const span = mgrTotal > 0 ? r["员工"] / mgrTotal : null;
    return {
      bu,
      manager: r["经理"],
      seniorSupervisor: r["大主管"],
      supervisor: r["主管"],
      mgrTotal,
      employee: r["员工"],
      total: rowTotal,
      span,
      spanText: span === null ? "—" : span.toFixed(1),
      status: getEchelonStatus(bu, r),
    };
  });

  // 五级部门管理配比
  const groupMap = new Map();
  for (const e of list) {
    const group = getManageGroup(e);
    const bu = e.businessUnit || "支撑运营";
    const lv = normalizeManageLevel(e.level);
    const key = `${bu}||${group}`;
    if (!groupMap.has(key)) {
      groupMap.set(key, { group, bu, manager: 0, seniorSupervisor: 0, supervisor: 0, employee: 0, total: 0 });
    }
    const g = groupMap.get(key);
    g.total++;
    if (lv === "经理") g.manager++;
    else if (lv === "大主管") g.seniorSupervisor++;
    else if (lv === "主管") g.supervisor++;
    else g.employee++;
  }

  const manageGroups = Array.from(groupMap.values()).map(g => {
    const mgrTotal = g.manager + g.seniorSupervisor + g.supervisor;
    const span = mgrTotal > 0 ? g.employee / mgrTotal : null;
    let status;
    if (mgrTotal === 0) status = { text: "无管理者", tone: "bad" };
    else if (span !== null && span > 12) status = { text: "跨度偏大", tone: "warn" };
    else status = { text: "配比合理", tone: "ok" };
    return { ...g, mgrTotal, span, spanText: span === null ? "—" : span.toFixed(1), status };
  }).sort((a, b) => b.total - a.total || b.mgrTotal - a.mgrTotal);

  const mgrManagerCount = list.filter(e => normalizeManageLevel(e.level) === "经理").length;
  const mgrSeniorCount = list.filter(e => normalizeManageLevel(e.level) === "大主管").length;
  const mgrSupCount = list.filter(e => normalizeManageLevel(e.level) === "主管").length;
  const mgrEmpCount = list.filter(e => normalizeManageLevel(e.level) === "员工").length;
  const mgrTotalAll = mgrManagerCount + mgrSeniorCount + mgrSupCount;

  const manageTotals = {
    manager: mgrManagerCount,
    seniorSupervisor: mgrSeniorCount,
    supervisor: mgrSupCount,
    employee: mgrEmpCount,
    total,
    groupCount: manageGroups.length,
    mgrTotal: mgrTotalAll,
    avgSpan: mgrTotalAll > 0 ? mgrEmpCount / mgrTotalAll : null,
    mgrRate: total > 0 ? (mgrTotalAll / total) * 100 : 0,
    noMgrGroups: manageGroups.filter(g => g.mgrTotal === 0 && g.employee >= 5).length,
    overSpanGroups: manageGroups.filter(g => g.span !== null && g.span > 12).length,
  };

  // 四维人口分布（同时保留对应人员名单支持点击下钻）
  const eduOrder = ["博士", "硕士", "本科", "大专", "高中及以下", "未知"];
  const eduBuckets = Object.fromEntries(eduOrder.map(k => [k, []]));
  for (const e of list) {
    const k = eduOrder.includes(e.education) ? e.education : (e.education || "未知");
    if (!eduBuckets[k]) eduBuckets[k] = [];
    eduBuckets[k].push(e);
  }
  const educationDist = Object.entries(eduBuckets)
    .filter(([, arr]) => arr.length > 0)
    .map(([name, people]) => ({ name, value: people.length, people }));

  const tenureDefs = [
    { name: "10年以上", min: 10, max: Infinity, people: [] },
    { name: "5–10年", min: 5, max: 10, people: [] },
    { name: "3–5年", min: 3, max: 5, people: [] },
    { name: "1–3年", min: 1, max: 3, people: [] },
    { name: "1年以内", min: 0, max: 1, people: [] },
  ];
  for (const e of list) {
    const t = calcTenureYears(e.hireDate, refDate);
    if (t == null) continue;
    const hit = tenureDefs.find(b => t >= b.min && t < b.max);
    if (hit) hit.people.push(e);
  }
  const tenureDist = tenureDefs.map(b => ({ name: b.name, value: b.people.length, people: b.people }));

  const genderBuckets = new Map();
  for (const e of list) {
    const g = e.gender || "未知";
    if (!genderBuckets.has(g)) genderBuckets.set(g, []);
    genderBuckets.get(g).push(e);
  }
  const genderDist = Array.from(genderBuckets.entries()).map(([name, people]) => ({ name, value: people.length, people }));

  const ageDefs = [
    { name: "25岁以下", min: 0, max: 25, people: [] },
    { name: "25–30岁", min: 25, max: 30, people: [] },
    { name: "30–35岁", min: 30, max: 35, people: [] },
    { name: "35–40岁", min: 35, max: 40, people: [] },
    { name: "40岁及以上", min: 40, max: Infinity, people: [] },
  ];
  for (const e of list) {
    const a = calcAgeYears(e.birthDate, refDate);
    if (a == null) continue;
    const hit = ageDefs.find(b => a >= b.min && a < b.max);
    if (hit) hit.people.push(e);
  }
  const ageDist = ageDefs.map(b => ({ name: b.name, value: b.people.length, people: b.people }));

  // 九宫格落位
  const grid9 = Array.from({ length: 3 }, () =>
    Array.from({ length: 3 }, () => ({ count: 0, people: [] }))
  );
  let validAssessment = 0;
  for (const e of list) {
    if (!e.performance || !e.potential) continue;
    validAssessment++;
    const pi = (e.performance === "S" || e.performance === "A") ? 2 : (e.performance === "B" ? 1 : 0);
    const pj = e.potential === "高" ? 2 : (e.potential === "中" ? 1 : 0);
    grid9[pi][pj].count++;
    grid9[pi][pj].people.push(e);
  }
  const validRate = total > 0 ? Number(((validAssessment / total) * 100).toFixed(1)) : 0;

  const deptRatio = buKeys.map(bu => {
    const people = list.filter(e => (e.businessUnit || "支撑运营") === bu);
    return { name: bu, value: people.length, people };
  }).filter(d => d.value > 0);

  const cityPalette = { "成都": "#0B6B63", "南通": "#1F5F8B", "武汉": "#C67D15" };
  const cityRatio = ["成都", "南通", "武汉"].map(cname => {
    const people = list.filter(e => e.centerLabel === cname);
    return { name: cname, value: people.length, people, color: cityPalette[cname] };
  }).filter(d => d.value > 0);

  const l3Palette = ["#0B6B63", "#1F5F8B", "#C67D15", "#47599E", "#2D8A68", "#6C7D76"];
  const l3Map = new Map();
  for (const e of list) {
    const k = String(e.deptL3 || "").trim() || e.centerLabel || e.businessUnit || "未归属";
    if (!l3Map.has(k)) l3Map.set(k, []);
    l3Map.get(k).push(e);
  }
  const deptL3Ratio = Array.from(l3Map.entries())
    .sort((a, b) => b[1].length - a[1].length)
    .map(([name, people], idx) => ({ name, value: people.length, people, color: l3Palette[idx % l3Palette.length] }));

  // 人力成本与构成
  const totalSalary = list.reduce((s, e) => s + (Number(e.monthlySalary) || 0), 0);
  const totalSalaryWan = totalSalary / 10000;
  const avgSalaryWan = total > 0 ? totalSalaryWan / total : 0;
  const baseSalaryWan = totalSalaryWan * 0.60;
  const socialInsuranceWan = totalSalaryWan * 0.24;
  const performanceBonusWan = totalSalaryWan * 0.20;
  const overtimeWan = totalSalaryWan * 0.13;
  const welfareTrainingWan = totalSalaryWan * 0.09;
  const recruitmentWan = totalSalaryWan * 0.07;
  const totalCostWan = baseSalaryWan + socialInsuranceWan + performanceBonusWan + overtimeWan + welfareTrainingWan + recruitmentWan;

  const costComposition = [
    { name: "基本工资", value: Number(baseSalaryWan.toFixed(1)), color: "var(--teal)" },
    { name: "社保公积金", value: Number(socialInsuranceWan.toFixed(1)), color: "var(--cobalt)" },
    { name: "绩效奖金", value: Number(performanceBonusWan.toFixed(1)), color: "var(--indigo)" },
    { name: "加班费补贴", value: Number(overtimeWan.toFixed(1)), color: "var(--amber)" },
    { name: "福利培训", value: Number(welfareTrainingWan.toFixed(1)), color: "#2D8A68" },
    { name: "招聘及其他", value: Number(recruitmentWan.toFixed(1)), color: "#647870" },
  ];

  const deptCost = buKeys.map(bu => {
    const buList = list.filter(e => (e.businessUnit || "支撑运营") === bu);
    const buSalWan = buList.reduce((s, e) => s + (Number(e.monthlySalary) || 0), 0) / 10000;
    return { name: bu, value: Number((buSalWan * 1.33).toFixed(1)), count: buList.length };
  }).filter(d => d.count > 0 || d.value > 0);

  // 确定性预算系数（按板块字符哈希固定在 1.04–1.08 之间，避免每次刷新跳变）
  const budgetData = deptCost.map(d => {
    const codeSum = Array.from(d.name).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const factor = 1.04 + (codeSum % 5) * 0.01;
    const budget = Number((d.value * factor).toFixed(1));
    return { bu: d.name, budget, actual: d.value };
  });

  // 近6个月趋势（融合已存实盘账期与前序基线月份，始终保持完整 6 期对比）
  const trendItems = [];
  const historyMap = new Map((periodCostHistory || []).map(h => [h.period, h]));
  const ref = refDate ? new Date(refDate) : new Date();
  for (let i = 5; i >= 0; i--) {
    const dtObj = new Date(ref.getFullYear(), ref.getMonth() - i, 1);
    const ymKey = `${dtObj.getFullYear()}-${String(dtObj.getMonth() + 1).padStart(2, "0")}`;
    const real = historyMap.get(ymKey);
    if (real) {
      trendItems.push({
        label: `${dtObj.getMonth() + 1}月`,
        total: real.totalWan,
        base: real.baseWan,
        bonus: real.bonusWan,
        social: real.socialWan,
        isReal: true,
      });
    } else {
      const ratio = 0.925 + (5 - i) * 0.015;
      trendItems.push({
        label: `${dtObj.getMonth() + 1}月`,
        total: Number((totalCostWan * ratio).toFixed(1)),
        base: Number((baseSalaryWan * (0.94 + (5 - i) * 0.012)).toFixed(1)),
        bonus: Number((performanceBonusWan * (0.91 + (5 - i) * 0.018)).toFixed(1)),
        social: Number((socialInsuranceWan * (0.95 + (5 - i) * 0.01)).toFixed(1)),
        isReal: false,
      });
    }
  }

  const departureCostWan = Number((highRisk.length * avgSalaryWan * 2.5).toFixed(1));
  const trainingPerPerson = total > 0 ? Math.round((welfareTrainingWan * 10000) / total) : 0;

  return {
    total,
    inventoried,
    inventoryRate,
    coreBackbone,
    highPotential,
    highRisk,
    validAssessment,
    validRate,
    matrixRows,
    manageGroups,
    manageTotals,
    educationDist,
    tenureDist,
    genderDist,
    ageDist,
    grid9,
    grid9Names: GRID9_NAMES,
    deptRatio,
    cityRatio,
    deptL3Ratio,
    totalCostWan: Number(totalCostWan.toFixed(1)),
    avgCostWan: Number((total > 0 ? totalCostWan / total : 0).toFixed(2)),
    avgSalaryWan: Number(avgSalaryWan.toFixed(2)),
    baseSalaryRatio: totalCostWan > 0 ? Number(((baseSalaryWan / totalCostWan) * 100).toFixed(1)) : 0,
    trainingPerPerson,
    departureCostWan,
    costComposition,
    deptCost,
    budgetData,
    trendItems,
  };
}

/* ── 横向 7 层组织架构 SVG 构建器（Editorial 明亮留白与深色自适应） ── */
export function buildHorizontalOrgSvg(allNodes, forExport = false) {
  if (!allNodes || !allNodes.length) return "";
  const root = allNodes.find(n => !n.parentId) || allNodes[0];
  const NODE_W = 156;
  const NODE_H = 50;
  const H_GAP = 48;
  const V_GAP = 10;

  const childrenMap = new Map();
  allNodes.forEach(n => {
    const pid = n.parentId || "__root__";
    if (!childrenMap.has(pid)) childrenMap.set(pid, []);
    childrenMap.get(pid).push(n);
  });

  const heightMemo = new Map();
  function calcSubtreeH(nodeId) {
    if (heightMemo.has(nodeId)) return heightMemo.get(nodeId);
    const kids = childrenMap.get(nodeId) || [];
    if (!kids.length) {
      heightMemo.set(nodeId, NODE_H);
      return NODE_H;
    }
    const sum = kids.reduce((acc, c) => acc + calcSubtreeH(c.id), 0) + (kids.length - 1) * V_GAP;
    const h = Math.max(NODE_H, sum);
    heightMemo.set(nodeId, h);
    return h;
  }

  const positions = new Map();
  function layout(nodeId, x, yTop) {
    const node = allNodes.find(n => n.id === nodeId);
    const kids = childrenMap.get(nodeId) || [];
    const h = calcSubtreeH(nodeId);
    if (kids.length) {
      let curY = yTop;
      const childX = x + NODE_W + H_GAP;
      for (const child of kids) {
        const ch = calcSubtreeH(child.id);
        layout(child.id, childX, curY);
        curY += ch + V_GAP;
      }
    }
    // 根节点与二级中心锚定在首屏可视带（不沉入千像素底部），展开即见全链路
    let cy = yTop + h / 2;
    if (!forExport && node && (node.level === 1 || node.level === 2) && h > 420) {
      const firstChild = kids[0] ? positions.get(kids[0].id) : null;
      cy = firstChild ? Math.max(yTop + NODE_H / 2 + 24, Math.min(yTop + 210, firstChild.cy + 60)) : yTop + 160;
    }
    positions.set(nodeId, { x, y: cy - NODE_H / 2, cy });
  }

  const totalH = calcSubtreeH(root.id);
  layout(root.id, 20, 20);
  let maxRight = 0;
  positions.forEach(p => { maxRight = Math.max(maxRight, p.x + NODE_W); });
  const svgW = maxRight + 28;
  const svgH = totalH + 40;

  const splitTitle = str => {
    const s = String(str || "");
    if (s.length <= 10) return [s];
    const mid = Math.ceil(s.length / 2);
    return [s.slice(0, mid), s.slice(mid)];
  };

  const paletteForLevel = lv => {
    if (lv === 1) return { fill: "#0A6C65", stroke: "#085751", title: "#FFFFFF", meta: "#D9F2EE" };
    if (lv === 2) return { fill: "#1A5276", stroke: "#154360", title: "#FFFFFF", meta: "#DCEAF5" };
    if (lv === 3) return { fill: "#EAF3F0", stroke: "#8ABBB4", title: "#103A36", meta: "#35635E" };
    if (lv === 5 || lv === 6) return { fill: "#FDF6E7", stroke: "#DFB86B", title: "#5E420B", meta: "#7D5A18" };
    return { fill: "#FFFFFF", stroke: "#CFD8D3", title: "#182420", meta: "#556660" };
  };

  let lines = "";
  let nodesSvg = "";
  const strokeLine = forExport ? "#8FA8A1" : "var(--border-strong)";

  allNodes.forEach(node => {
    const pos = positions.get(node.id);
    if (!pos) return;
    if (node.parentId && positions.has(node.parentId)) {
      const pPos = positions.get(node.parentId);
      const x1 = pPos.x + NODE_W;
      const y1 = pPos.cy;
      const x2 = pos.x;
      const y2 = pos.cy;
      const midX = Math.round((x1 + x2) / 2);
      lines += `<path d="M${x1},${y1} L${midX},${y1} L${midX},${y2} L${x2},${y2}" fill="none" stroke="${strokeLine}" stroke-width="1.5"/>`;
    }

    const pal = paletteForLevel(node.level);
    const tLines = splitTitle(node.name);
    const yTitle = tLines.length > 1 ? pos.y + 19 : pos.y + 24;
    const metaStr = `${node.leader ? `${node.leader} · ` : ""}${node.headcount ?? 0}人`;

    nodesSvg += `
      <g class="talent-org-svg-node" data-org-node="${esc(node.id)}" style="cursor:pointer">
        <rect x="${pos.x}" y="${pos.y}" width="${NODE_W}" height="${NODE_H}" rx="10" ry="10"
              fill="${pal.fill}" stroke="${pal.stroke}" stroke-width="1.3"/>
        <text x="${pos.x + NODE_W / 2}" y="${yTitle}" text-anchor="middle"
              fill="${pal.title}" font-size="12.5" font-weight="700" font-family="-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif">${esc(tLines[0])}</text>
        ${tLines[1] ? `<text x="${pos.x + NODE_W / 2}" y="${yTitle + 14}" text-anchor="middle" fill="${pal.title}" font-size="12" font-weight="700" font-family="-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif">${esc(tLines[1])}</text>` : ""}
        <text x="${pos.x + NODE_W / 2}" y="${pos.y + NODE_H - 10}" text-anchor="middle"
              fill="${pal.meta}" font-size="11" font-weight="500" font-family="-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif">${esc(metaStr)}</text>
      </g>
    `;
  });

  return `<svg width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" xmlns="http://www.w3.org/2000/svg">${lines}${nodesSvg}</svg>`;
}

export function exportOrgTreePng(orgNodes, cityLabel = "本城", periodLabel = "") {
  if (!orgNodes || !orgNodes.length) return false;
  const svgMarkup = buildHorizontalOrgSvg(orgNodes, true);
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgMarkup, "image/svg+xml");
  const svgEl = doc.documentElement;
  const svgW = parseFloat(svgEl.getAttribute("width")) || 1200;
  const svgH = parseFloat(svgEl.getAttribute("height")) || 800;

  const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const targetW = Math.max(2000, Math.min(3200, svgW * 1.6));
  const scale = targetW / svgW;
  const targetH = Math.ceil(svgH * scale);
  const pad = 44;
  const canvas = document.createElement("canvas");
  const dpr = 2;
  canvas.width = (targetW + pad * 2) * dpr;
  canvas.height = (targetH + pad * 2 + 36) * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.fillStyle = "#F4F7F5";
  ctx.fillRect(0, 0, targetW + pad * 2, targetH + pad * 2 + 36);
  ctx.fillStyle = "#182420";
  ctx.font = "bold 20px -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.fillText(`${cityLabel}职场 · 人员组织架构图${periodLabel ? `（${periodLabel}）` : ""}`, pad, 36);

  const img = new Image();
  img.onload = () => {
    ctx.drawImage(img, pad, pad + 20, targetW, targetH);
    URL.revokeObjectURL(url);
    canvas.toBlob(pngBlob => {
      if (!pngBlob) return;
      const dl = URL.createObjectURL(pngBlob);
      const a = document.createElement("a");
      a.href = dl;
      a.download = `${cityLabel}_人员组织架构图_${(periodLabel || "当前").replace(/[^0-9A-Za-z_-]/g, "")}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(dl);
    }, "image/png");
  };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
  return true;
}

/* ── SVG 环形图生成器（零外部依赖，自适应色彩） ── */
function renderDonutSvg(items, centerTop, centerSub, drillPrefix = "") {
  const total = items.reduce((s, x) => s + (Number(x.value) || 0), 0);
  if (!total) {
    return `<div class="talent-empty-mini">暂无分布数据</div>`;
  }
  const colors = ["#0B6B63", "#1F5F8B", "#47599E", "#C67D15", "#2D8A68", "#6C7D76"];
  const R = 52;
  const C = 2 * Math.PI * R;
  let offset = 0;

  const circles = items.map((it, idx) => {
    const frac = it.value / total;
    const dash = Math.max(0, frac * C - (items.length > 1 ? 2 : 0));
    const seg = `<circle cx="68" cy="68" r="${R}" fill="none" stroke="${it.color || colors[idx % colors.length]}"
      stroke-width="18" stroke-dasharray="${dash.toFixed(2)} ${C.toFixed(2)}"
      stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 68 68)"
      ${drillPrefix ? `data-talent-drill="${esc(`${drillPrefix}:${it.name}`)}" style="cursor:pointer"` : ""}/>`;
    offset += frac * C;
    return seg;
  }).join("");

  return `
    <div class="talent-donut-row">
      <svg viewBox="0 0 136 136" width="132" height="132" class="talent-donut-svg" aria-hidden="true">
        <circle cx="68" cy="68" r="${R}" fill="none" stroke="var(--surface-subtle)" stroke-width="18"/>
        ${circles}
        <text x="68" y="65" text-anchor="middle" fill="var(--fg)" font-size="18" font-weight="800">${esc(String(centerTop))}</text>
        <text x="68" y="83" text-anchor="middle" fill="var(--fg-muted)" font-size="11">${esc(centerSub)}</text>
      </svg>
      <div class="talent-donut-legend">
        ${items.map((it, idx) => {
          const pct = ((it.value / total) * 100).toFixed(1);
          const clickable = Boolean(drillPrefix);
          return `
            <button type="button" class="talent-legend-btn ${clickable ? "is-clickable" : ""}"
                    ${clickable ? `data-talent-drill="${esc(`${drillPrefix}:${it.name}`)}"` : "disabled"}>
              <span class="talent-legend-left">
                <span class="talent-legend-dot" style="background:${it.color || colors[idx % colors.length]}"></span>
                <span>${esc(it.name)}</span>
              </span>
              <span class="talent-legend-val">${esc(String(it.value))}${it.unit || "人"} (${pct}%)</span>
            </button>
          `;
        }).join("")}
      </div>
    </div>
  `;
}

/* ── 主页面渲染器 ── */
export function renderTalentArchiveModuleView(boot, tState) {
  const payload = tState.data;
  const access = boot.access || { city: "beijing", city_label: "北京", cities: [], can_write: true, can_export_data: true };

  if (tState.loading && !payload) {
    return `
      <header class="ed-header">
        <div>
          <h1>组织与人才发展</h1>
          <p class="ed-header-sub">正在读取当期组织架构与 93 列人才档案明细…</p>
        </div>
      </header>
      <section class="white-card" style="padding:36px;text-align:center;color:var(--fg-muted)">正在加载数据…</section>
    `;
  }

  const allEmployees = payload?.employees || [];
  const orgNodes = payload?.org_nodes || [];
  const hasRealData = Boolean(payload?.has_data);
  const isDemoPreview = Boolean(payload?.is_demo_preview);
  const hasDisplayData = allEmployees.length > 0;
  const activeTab = tState.tab || "structure";
  const refDate = boot.calendar?.today || "";

  // 全局筛选（作用于结构分析与管理配比）
  const filteredEmployees = allEmployees.filter(e => {
    if (tState.bu && e.businessUnit !== tState.bu) return false;
    if (tState.level && normalizeManageLevel(e.level) !== tState.level) return false;
    return true;
  });

  const stats = computeTalentStats(filteredEmployees, refDate, payload?.period_cost_history || []);

  // 九宫格独立筛选
  const grid9Filtered = filteredEmployees.filter(e => {
    if (tState.grid9Bu && e.businessUnit !== tState.grid9Bu) return false;
    if (tState.grid9Level && normalizeManageLevel(e.level) !== tState.grid9Level) return false;
    return true;
  });
  const grid9Stats = (tState.grid9Bu || tState.grid9Level)
    ? computeTalentStats(grid9Filtered, refDate)
    : stats;

  const activePeriod = payload?.period || boot.periods?.active || "";
  const exportHref = `/api/platform/export-talent-archive?period=${encodeURIComponent(activePeriod)}${tState.masked ? "&masked=1" : ""}`;

  return `
    ${isDemoPreview ? `
      <div class="ed-alert-strip anim-in" style="--i:0.2">
        <div class="ed-alert-left">
          <span class="ed-alert-dot"></span>
          <span>当前展示 <strong>${esc(access.city_label)}职场 · 客户服务交付中心（${allEmployees.length} 人只读演示预览）</strong>，未写入正式数据库。导入真实宽表或同步中央库后即切换为实盘数据。</span>
        </div>
        <button type="button" class="ed-alert-link" style="border:none;background:transparent;cursor:pointer;padding:0" id="btn-exit-talent-demo">退出演示预览 ×</button>
      </div>
    ` : ""}

    <header class="ed-header anim-in" style="--i:0.4">
      <div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <h1>组织与人才发展</h1>
          <span class="mint-pill">${esc(access.city_label)}职场 · 客户服务交付中心</span>
          ${hasRealData ? `<span class="tag-soft">已入库 ${allEmployees.length} 人 · ${esc(activePeriod)}</span>` : (isDemoPreview ? `<span class="tag-soft">演示预览 · ${allEmployees.length} 人</span>` : `<span class="tag-soft">待导入当期宽表</span>`)}
        </div>
      </div>

      <div class="ed-actions">
        ${renderPeriodBarHtml(boot)}
        <button type="button" class="btn ${tState.masked ? "btn-primary" : ""}" id="btn-talent-mask" title="切换姓名、手机与薪资脱敏显示">
          ${icon(tState.masked ? "eyeOff" : "eye")}${tState.masked ? "已开启脱敏" : "脱敏视图"}
        </button>
        ${access.can_write ? `
          <button type="button" class="btn" id="btn-open-talent-import">${icon("upload")}导入宽表 / 模板</button>
          ${payload?.central_s03_count ? `<button type="button" class="btn" id="btn-sync-talent-central" title="从当期中央数据库 S03/S02/S36/S33/S19 同步">${icon("db")}同步中央库 (${payload.central_s03_count}人)</button>` : ""}
        ` : ""}
        ${hasRealData && access.can_export_data !== false ? `
          <a href="${exportHref}" class="btn">${icon("download")}导出名册 (.xlsx)</a>
        ` : `<a href="/api/platform/export-talent-template" class="btn">${icon("download")}下载 93 列模板</a>`}
      </div>
    </header>

    ${tState.showImportPanel ? renderTalentImportPanel(tState, activePeriod, payload) : ""}

    <!-- 顶部页签切换栏（南通完整保留原版四页签；其余地区移除重复的人力成本页签） -->
    <div class="talent-subnav-bar anim-in" style="--i:0.8">
      <div class="seg-bar" role="tablist" aria-label="组织与人才发展视图切换">
        ${(access.city === "nantong" ? [
          ["structure", "人员结构与组织架构", icon("talent")],
          ["span", "管理配比分析", icon("gov")],
          ["cost", "人力成本总览", icon("pay")],
          ["roster", `全息档案名册 (${allEmployees.length})`, icon("table")],
          ["overview", "组织与人才总览", icon("board")],
        ] : [
          ["overview", "组织与人才总览", icon("board")],
          ["structure", "组织架构树", icon("talent")],
          ["span", "管理配比分析", icon("gov")],
          ["roster", `详细人才档案 (${allEmployees.length})`, icon("table")],
        ]).map(([k, lbl, ico]) => `
          <button type="button" role="tab" aria-selected="${activeTab === k}"
                  class="seg-pill ${activeTab === k ? "is-active" : ""}"
                  data-talent-tab="${k}">${ico}${esc(lbl)}</button>
        `).join("")}
      </div>

      ${hasDisplayData && (activeTab === "structure" || activeTab === "span") ? `
        <div class="talent-global-filters">
          <select id="sel-talent-bu" class="snapshot-select" aria-label="按业务线筛选">
            <option value="">全部业务线</option>
            ${TALENT_BU_LIST.map(bu => `<option value="${esc(bu)}" ${tState.bu === bu ? "selected" : ""}>${esc(bu)}</option>`).join("")}
          </select>
          <select id="sel-talent-level" class="snapshot-select" aria-label="按管理层级筛选">
            <option value="">全部管理层级</option>
            ${TALENT_MANAGE_LEVELS.map(lv => `<option value="${esc(lv)}" ${tState.level === lv ? "selected" : ""}>${esc(lv)}</option>`).join("")}
          </select>
          ${(tState.bu || tState.level) ? `<button type="button" class="btn" style="height:32px;padding:0 10px;font-size:12px" id="btn-reset-talent-filter">重置</button>` : ""}
          <span class="talent-filter-count">
            ${(tState.bu || tState.level) ? `筛选 <strong>${filteredEmployees.length}</strong> / ${allEmployees.length} 人` : `共 <strong>${allEmployees.length}</strong> 人`}
          </span>
        </div>
      ` : ""}
    </div>

    ${!hasDisplayData ? renderTalentEmptyState(access, payload) : (
      activeTab === "structure" ? renderStructureTab(stats, grid9Stats, orgNodes, tState, access, activePeriod)
      : activeTab === "span" ? renderSpanTab(stats, tState)
      : activeTab === "cost" ? renderCostTab(stats, payload)
      : renderRosterTab(allEmployees, stats, tState, access, exportHref)
    )}
  `;
}

function renderTalentEmptyState(access, payload) {
  const s03Cnt = payload?.central_s03_count || 0;
  return `
    <section class="white-card talent-empty-card anim-in" style="--i:1">
      <div class="talent-empty-main">
        <span class="sq-icon" style="width:44px;height:44px;border-radius:12px">${icon("talent")}</span>
        <div>
          <h2>当前城市与账期尚未导入人才档案宽表</h2>
          <p>支持直接上传《HR人才档案看板_标准导入模板.xlsx》（含 93 列人员档案 +「组织架构图」双 Sheet），也可从本城中央数据库一键同步生成，或直接预览本城演示看板效果。</p>
        </div>
      </div>
      <div class="talent-empty-actions">
        ${access.can_write ? `<button type="button" class="btn btn-primary" id="btn-empty-open-import">${icon("upload")}上传 93 列宽表 / CSV</button>` : ""}
        ${access.can_write && s03Cnt > 0 ? `<button type="button" class="btn" id="btn-empty-sync-central">${icon("db")}从中央库 S03 花名册同步 (${s03Cnt}人)</button>` : ""}
        <a href="/api/platform/export-talent-template" class="btn">${icon("download")}下载双 Sheet 标准模板 (.xlsx)</a>
        <button type="button" class="btn" id="btn-preview-talent-demo">${icon("play")}预览本城演示看板</button>
      </div>
    </section>
  `;
}

function renderTalentImportPanel(tState, activePeriod, payload) {
  const pre = tState.precheck;
  return `
    <section class="white-card talent-import-panel anim-in" style="--i:0.6;margin-bottom:18px">
      <div class="white-card-head">
        <div>
          <h2>导入人才档案宽表（写入账期：${esc(activePeriod === "all" ? "请先选具体月份" : activePeriod)}）</h2>
          <p style="margin:4px 0 0;font-size:12.5px;color:var(--fg-secondary)">支持 .xlsx / .csv，自动识别 93 项人员与节点列；若工作簿内含「组织架构图」Sheet，将同步构建 7 层架构树。</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <a href="/api/platform/export-talent-template" class="btn">${icon("download")}下载标准双 Sheet 模板</a>
          <button type="button" class="btn" id="btn-close-talent-import">收起</button>
        </div>
      </div>

      <div class="talent-dropzone" id="talent-upload-dropzone">
        <input type="file" id="inp-talent-file" accept=".xlsx,.xlsm,.csv,.tsv" hidden>
        <div>
          <strong style="font-size:14px;color:var(--fg)">点击选择或将 Excel / CSV 拖拽至此处预检</strong>
        </div>
      </div>

      ${tState.checking ? `<div style="margin-top:12px;font-size:13px;color:var(--teal-ink)">正在解析表格与检测组织架构 Sheet…</div>` : ""}
      ${tState.importError ? `<div style="margin-top:12px;font-size:13px;color:#A6281B" role="alert">${esc(tState.importError)}</div>` : ""}

      ${pre ? `
        <div class="talent-precheck-box">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              <span class="mint-pill">预检通过 · ${pre.total} 人</span>
              <span class="tag-soft">工作表：${esc(pre.sheet)}</span>
              <span class="tag-soft">自动映射 ${pre.mapped_field_count} 列</span>
              <span class="tag-soft">${pre.has_org_sheet ? `已识别「组织架构图」Sheet（${pre.org_node_count} 个节点）` : `按人员班组自动聚合架构（${pre.org_node_count} 个节点）`}</span>
            </div>
            <button type="button" class="btn btn-primary" id="btn-confirm-talent-upload" ${activePeriod === "all" ? "disabled" : ""}>
              ${icon("check")}确认导入 ${pre.total} 人至 ${esc(activePeriod)}
            </button>
          </div>
          <div class="data-grid-wrap">
            <table class="data-grid-table">
              <thead><tr><th>工号</th><th>姓名</th><th>业务板块</th><th>五级班组</th><th>职级</th><th>绩效</th><th>潜力</th><th>月度薪酬</th></tr></thead>
              <tbody>
                ${(pre.preview_rows || []).map(r => `
                  <tr>
                    <td>${esc(r.empId)}</td>
                    <td><strong>${esc(r.name)}</strong></td>
                    <td>${esc(r.businessUnit)}</td>
                    <td>${esc(r.deptL5 || r.deptL4 || r.department || "—")}</td>
                    <td>${esc(r.level)}</td>
                    <td>${esc(formatPerfLabel(r.performance))}</td>
                    <td>${esc(formatPotLabel(r.potential))}</td>
                    <td style="font-variant-numeric:tabular-nums">${r.monthlySalary ? `¥${Number(r.monthlySalary).toLocaleString("zh-CN")}` : "—"}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      ` : ""}

      ${payload?.central_s03_count ? `
        <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
          <span style="font-size:12.5px;color:var(--fg-secondary)">当期中央数据库已有 <strong>${payload.central_s03_count}</strong> 条 S03 花名册记录，可直接融合 S02/S33/S36/S19 生成人才档案。</span>
          <button type="button" class="btn" id="btn-panel-sync-central">${icon("db")}从本城中央数据库同步</button>
        </div>
      ` : ""}
    </section>
  `;
}

/* ── 子视图 1：人员结构与组织架构 ── */
function renderStructureTab(stats, grid9Stats, orgNodes, tState, access, activePeriod) {
  const level3Nodes = orgNodes.filter(n => n.level === 3);
  const previewNodes = level3Nodes.length ? level3Nodes : orgNodes.filter(n => n.parentId);

  const kpis = [
    {
      label: "在职总人数",
      val: stats.total,
      unit: "人",
      sub: `已完成盘点 ${stats.inventoried} 人 · 覆盖率 ${stats.inventoryRate}%`,
      drill: "",
    },
    {
      label: "核心骨干",
      val: stats.coreBackbone.length,
      unit: "人",
      sub: `关键岗位 + S/A 绩效 · 占比 ${stats.total ? ((stats.coreBackbone.length / stats.total) * 100).toFixed(1) : 0}%`,
      drill: "kpi:backbone",
    },
    {
      label: "高潜人才",
      val: stats.highPotential.length,
      unit: "人",
      sub: `S/A 绩效 + 高潜力 · 占比 ${stats.total ? ((stats.highPotential.length / stats.total) * 100).toFixed(1) : 0}%`,
      drill: "kpi:highpot",
    },
    {
      label: "高风险关注",
      val: stats.highRisk.length,
      unit: "人",
      sub: `C/D 绩效或高离职风险`,
      drill: "kpi:highrisk",
      warn: stats.highRisk.length > 0,
    },
    {
      label: "盘点覆盖率",
      val: stats.inventoryRate,
      unit: "%",
      sub: `${stats.inventoried} 人落位 · ${Math.max(0, stats.total - stats.inventoried)} 人待补录`,
      drill: "",
    },
  ];

  // 九宫格行顺序（高绩效 -> 中绩效 -> 低绩效）
  const perfRows = [
    { idx: 2, label: "高绩效 (S/A)" },
    { idx: 1, label: "中绩效 (B)" },
    { idx: 0, label: "低绩效 (C/D)" },
  ];
  const potCols = ["低潜力", "中潜力", "高潜力"];
  const cellTones = [
    ["tone-steady", "tone-star", "tone-super"],
    ["tone-watch", "tone-core", "tone-rising"],
    ["tone-gap", "tone-watch", "tone-dev"],
  ];

  const maxAge = Math.max(...stats.ageDist.map(d => d.value), 1);
  const maxTenure = Math.max(...stats.tenureDist.map(d => d.value), 1);

  return `
    <!-- 顶部 5 联指标卡 -->
    <section class="talent-kpi-row anim-in" style="--i:1">
      ${kpis.map(k => `
        <div class="ed-kpi-card ${k.drill ? "is-drillable" : ""} ${k.warn ? "is-warn" : ""}"
             ${k.drill ? `data-talent-drill="${k.drill}" role="button" tabindex="0"` : ""}>
          <div class="ed-card-top">
            <span class="ed-card-label">${esc(k.label)}</span>
            ${k.drill ? `<span class="talent-drill-pill">名单 →</span>` : ""}
          </div>
          <div class="ed-kpi-num-row">
            <span class="ed-kpi-num">${esc(String(k.val))}</span>
            <span class="ed-kpi-unit">${esc(k.unit)}</span>
          </div>
          <div class="ed-kpi-foot"><span>${esc(k.sub)}</span></div>
        </div>
      `).join("")}
    </section>

    <!-- 人员组织架构卡片（支持预览卡片 + 展开 7 层横向 SVG 树 + 导出 PNG） -->
    <section class="white-card anim-in" style="--i:1.4;margin-bottom:18px">
      <div class="white-card-head">
        <div>
          <h2>人员组织架构 · ${esc(access.city_label)}客户服务交付中心</h2>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${orgNodes.length && access.can_export_data !== false ? `
            <button type="button" class="btn" id="btn-export-org-png">${icon("download")}下载架构图 (.png)</button>
          ` : ""}
          ${orgNodes.length ? `
            <button type="button" class="btn ${tState.orgExpanded ? "btn-primary" : ""}" id="btn-toggle-org-tree">
              ${icon("flow")}${tState.orgExpanded ? "收起完整架构树" : `展开完整架构树 (${orgNodes.length}节点)`}
            </button>
          ` : ""}
        </div>
      </div>

      ${previewNodes.length ? `
        <div class="talent-org-strip">
          ${previewNodes.map(n => `
            <button type="button" class="talent-org-pill-card" data-org-node="${esc(n.id)}">
              <div class="talent-org-pill-name">${esc(n.name)}</div>
              <div class="talent-org-pill-meta">
                ${n.leader ? `<span>${esc(n.leader)}</span><span>·</span>` : ""}
                <strong>${n.headcount ?? 0} 人</strong>
              </div>
            </button>
          `).join("")}
        </div>
      ` : `<div class="talent-empty-mini">暂无组织架构节点数据</div>`}

      ${tState.orgExpanded && orgNodes.length ? `
        <div class="talent-org-tree-stage" id="talent-org-tree-stage">
          ${buildHorizontalOrgSvg(orgNodes, false)}
        </div>
      ` : ""}
    </section>

    <!-- 人员分布四维结构（2×2 卡片） -->
    <section class="talent-quad-grid anim-in" style="--i:1.8">
      <div class="white-card">
        <div class="white-card-head">
          <h3>学历结构分布</h3>
        </div>
        ${renderDonutSvg(stats.educationDist, stats.total, "总人数", "edu")}
      </div>

      <div class="white-card">
        <div class="white-card-head">
          <h3>司龄阶梯分布</h3>
        </div>
        <div class="talent-hbar-list">
          ${stats.tenureDist.map((d, idx) => {
            const pct = stats.total ? ((d.value / stats.total) * 100).toFixed(1) : "0.0";
            const w = Math.max(4, Math.round((d.value / maxTenure) * 100));
            const colors = ["var(--teal)", "var(--cobalt)", "var(--indigo)", "#2D8A68", "var(--amber)"];
            return `
              <button type="button" class="talent-hbar-row" data-talent-drill="${esc(`tenure:${d.name}`)}">
                <span class="talent-hbar-label">${esc(d.name)}</span>
                <span class="talent-hbar-track"><span class="talent-hbar-fill" style="width:${w}%;background:${colors[idx % colors.length]}"></span></span>
                <span class="talent-hbar-val">${d.value}人 (${pct}%)</span>
              </button>
            `;
          }).join("")}
        </div>
      </div>

      <div class="white-card">
        <div class="white-card-head">
          <h3>性别比例分布</h3>
        </div>
        ${renderDonutSvg(
          stats.genderDist.map((g, i) => ({ ...g, color: i === 0 ? "#1F5F8B" : "#0B6B63" })),
          stats.total,
          "在册人数",
          "gender"
        )}
      </div>

      <div class="white-card">
        <div class="white-card-head">
          <h3>年龄梯队分布</h3>
        </div>
        <div class="talent-vbar-stage">
          ${stats.ageDist.map((d, idx) => {
            const h = Math.max(12, Math.round((d.value / maxAge) * 86));
            const colors = ["#2D8A68", "var(--teal)", "var(--cobalt)", "var(--indigo)", "var(--amber)"];
            return `
              <button type="button" class="talent-vbar-col" data-talent-drill="${esc(`age:${d.name}`)}">
                <span class="talent-vbar-num">${d.value}人</span>
                <span class="talent-vbar-track">
                  <span class="talent-vbar-fill" style="height:${h}%;background:${colors[idx % colors.length]}"></span>
                </span>
                <span class="talent-vbar-lbl">${esc(d.name)}</span>
              </button>
            `;
          }).join("")}
        </div>
      </div>
    </section>

    <!-- 九宫格人才落位 + 各板块人员占比 -->
    <section class="talent-grid9-split anim-in" style="--i:2.2">
      <div class="white-card">
        <div class="white-card-head" style="flex-wrap:wrap;gap:10px">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <h2>九宫格人才盘点落位</h2>
            <span class="tag-soft">有效评定 ${grid9Stats.validAssessment} 人 (${grid9Stats.validRate}%)</span>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <select id="sel-grid9-bu" class="snapshot-select" aria-label="九宫格业务线筛选">
              <option value="">全部业务线</option>
              ${TALENT_BU_LIST.map(bu => `<option value="${esc(bu)}" ${tState.grid9Bu === bu ? "selected" : ""}>${esc(bu)}</option>`).join("")}
            </select>
            <select id="sel-grid9-level" class="snapshot-select" aria-label="九宫格层级筛选">
              <option value="">全部层级</option>
              ${TALENT_MANAGE_LEVELS.map(lv => `<option value="${esc(lv)}" ${tState.grid9Level === lv ? "selected" : ""}>${esc(lv)}</option>`).join("")}
            </select>
          </div>
        </div>

        <div class="talent-grid9-board">
          <div class="talent-grid9-head">
            <span class="talent-grid9-corner">绩效 \\ 潜力</span>
            ${potCols.map(c => `<span class="talent-grid9-col-lbl">${esc(c)}</span>`).join("")}
          </div>
          ${perfRows.map((pr, rIdx) => `
            <div class="talent-grid9-row">
              <span class="talent-grid9-row-lbl">${esc(pr.label)}</span>
              ${[0, 1, 2].map(potIdx => {
                const cell = grid9Stats.grid9[pr.idx][potIdx];
                const title = grid9Stats.grid9Names[pr.idx][potIdx];
                const pct = grid9Stats.validAssessment ? ((cell.count / grid9Stats.validAssessment) * 100).toFixed(1) : "0.0";
                const barW = grid9Stats.validAssessment ? Math.min(100, Math.round((cell.count / grid9Stats.validAssessment) * 220)) : 0;
                return `
                  <button type="button" class="talent-grid9-cell ${cellTones[rIdx][potIdx]}"
                          data-talent-drill="grid9:${pr.idx}:${potIdx}">
                    <div class="talent-grid9-cell-top">
                      <strong>${esc(title)}</strong>
                      <span class="talent-grid9-cnt">${cell.count}<small>人</small></span>
                    </div>
                    <div class="talent-grid9-sub">${pct}%</div>
                    <div class="talent-grid9-meter"><span style="width:${barW}%"></span></div>
                  </button>
                `;
              }).join("")}
            </div>
          `).join("")}
        </div>
      </div>

      <div class="white-card" style="display:flex;flex-direction:column">
        <div class="white-card-head">
          <h2>各三级部门人员占比</h2>
          <button type="button" class="ed-alert-link" style="border:none;background:transparent;cursor:pointer;padding:0" data-talent-tab="span">查看管理配比 →</button>
        </div>
        <div style="flex:1;display:flex;align-items:center;padding:8px 4px">
          <div style="width:100%">
            ${renderDonutSvg(stats.deptL3Ratio?.length ? stats.deptL3Ratio : stats.deptRatio, stats.total, "总人数", stats.deptL3Ratio?.length ? "l3" : "bu")}
          </div>
        </div>
      </div>
    </section>
  `;
}

/* ── 子视图 2：管理配比分析（Span of Control） ── */
function renderSpanTab(stats, tState) {
  const t = stats.manageTotals;
  const mode = tState.spanMode || "group";
  const rows = mode === "bu"
    ? stats.matrixRows.map(r => ({
        group: r.bu,
        bu: r.bu,
        manager: r.manager,
        seniorSupervisor: r.seniorSupervisor,
        supervisor: r.supervisor,
        mgrTotal: r.mgrTotal,
        employee: r.employee,
        span: r.span,
        spanText: r.spanText,
        status: r.status,
      }))
    : stats.manageGroups;

  const toneBadge = tone => {
    if (tone === "ok") return "mint-pill";
    if (tone === "warn") return "mod-badge mod-badge-pay";
    return "mod-badge mod-badge-att";
  };

  return `
    <section class="talent-kpi-row anim-in" style="--i:1">
      <div class="ed-kpi-card">
        <div class="ed-card-top"><span class="ed-card-label">管理者总人数</span></div>
        <div class="ed-kpi-num-row"><span class="ed-kpi-num">${t.mgrTotal}</span><span class="ed-kpi-unit">人</span></div>
        <div class="ed-kpi-foot"><span>经理 ${t.manager} · 大主管 ${t.seniorSupervisor} · 主管 ${t.supervisor}</span></div>
      </div>
      <div class="ed-kpi-card">
        <div class="ed-card-top"><span class="ed-card-label">一线员工人数</span></div>
        <div class="ed-kpi-num-row"><span class="ed-kpi-num">${t.employee}</span><span class="ed-kpi-unit">人</span></div>
        <div class="ed-kpi-foot"><span>组长及班副统一归入员工口径</span></div>
      </div>
      <div class="ed-kpi-card">
        <div class="ed-card-top"><span class="ed-card-label">平均管理幅度</span></div>
        <div class="ed-kpi-num-row"><span class="ed-kpi-num">${t.avgSpan === null ? "—" : t.avgSpan.toFixed(1)}</span><span class="ed-kpi-unit">${t.avgSpan === null ? "" : "倍"}</span></div>
        <div class="ed-kpi-foot"><span>一线员工 ÷ 管理者合计（参考基准 1:10.5）</span></div>
      </div>
      <div class="ed-kpi-card">
        <div class="ed-card-top"><span class="ed-card-label">管理者占比</span></div>
        <div class="ed-kpi-num-row"><span class="ed-kpi-num">${t.mgrRate.toFixed(1)}</span><span class="ed-kpi-unit">%</span></div>
        <div class="ed-kpi-foot"><span>覆盖 ${t.groupCount} 个最小组织单元</span></div>
      </div>
      <div class="ed-kpi-card ${(t.noMgrGroups + t.overSpanGroups) > 0 ? "is-warn" : ""}">
        <div class="ed-card-top"><span class="ed-card-label">配比关注单元</span></div>
        <div class="ed-kpi-num-row"><span class="ed-kpi-num">${t.noMgrGroups + t.overSpanGroups}</span><span class="ed-kpi-unit">个</span></div>
        <div class="ed-kpi-foot"><span>无管理者(≥5人) ${t.noMgrGroups} 个 · 跨度>12倍 ${t.overSpanGroups} 个</span></div>
      </div>
    </section>

    <section class="white-card anim-in" style="--i:1.5">
      <div class="white-card-head" style="flex-wrap:wrap;gap:10px">
        <h2>组织单元管理配比与梯队健康度明细</h2>
        <div class="seg-bar" style="padding:3px">
          <button type="button" class="seg-pill ${mode === "group" ? "is-active" : ""}" data-span-mode="group">按五级部门（最小班组）</button>
          <button type="button" class="seg-pill ${mode === "bu" ? "is-active" : ""}" data-span-mode="bu">按业务板块汇总</button>
        </div>
      </div>

      <div class="data-grid-wrap">
        <table class="data-grid-table talent-span-table">
          <thead>
            <tr>
              <th>${mode === "bu" ? "业务板块" : "五级部门 / 最小组织单元"}</th>
              ${mode === "bu" ? "" : "<th>所属业务线</th>"}
              <th>经理</th>
              <th>大主管</th>
              <th>主管</th>
              <th>管理者合计</th>
              <th>员工（含组长）</th>
              <th>管理幅度 (1:N)</th>
              <th>梯队状态</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => {
              const mkCell = (num, lvLabel) => {
                if (!num) return `<td style="color:var(--fg-muted);font-variant-numeric:tabular-nums">0</td>`;
                const drillKey = `span:${mode}:${r.bu}:${mode === "bu" ? "" : r.group}:${lvLabel}`;
                return `<td><button type="button" class="talent-num-link" data-talent-drill="${esc(drillKey)}">${num}</button></td>`;
              };
              const spanWarn = r.span === null ? "is-bad" : (r.span > 12 ? "is-warn" : "");
              return `
                <tr>
                  <td><strong>${esc(r.group)}</strong></td>
                  ${mode === "bu" ? "" : `<td>${esc(r.bu)}</td>`}
                  ${mkCell(r.manager, "经理")}
                  ${mkCell(r.seniorSupervisor, "大主管")}
                  ${mkCell(r.supervisor, "主管")}
                  ${mkCell(r.mgrTotal, "管理者")}
                  ${mkCell(r.employee, "员工")}
                  <td><span class="talent-span-val ${spanWarn}">${r.span === null ? "—" : `1 : ${r.spanText}`}</span></td>
                  <td><span class="${toneBadge(r.status.tone)}">${esc(r.status.text)}</span></td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

/* ── 子视图 3：人力成本总览 ── */
function renderCostTab(stats, payload) {
  const maxDeptCost = Math.max(...stats.deptCost.map(d => d.value), 1);
  const maxTrend = Math.max(...stats.trendItems.map(t => t.total), 1);
  const maxBudget = Math.max(...stats.budgetData.flatMap(b => [b.budget, b.actual]), 1);

  return `
    <section class="talent-kpi-row anim-in" style="--i:1">
      <div class="ed-kpi-card">
        <div class="ed-card-top"><span class="ed-card-label">月度人力总成本</span></div>
        <div class="ed-kpi-num-row"><span class="ed-kpi-num">${stats.totalCostWan.toFixed(1)}</span><span class="ed-kpi-unit">万元</span></div>
        <div class="ed-kpi-foot"><span>含基本薪资、社保公积金、奖金及福利附加</span></div>
      </div>
      <div class="ed-kpi-card">
        <div class="ed-card-top"><span class="ed-card-label">人均月综合成本</span></div>
        <div class="ed-kpi-num-row"><span class="ed-kpi-num">${stats.avgCostWan.toFixed(2)}</span><span class="ed-kpi-unit">万元</span></div>
        <div class="ed-kpi-foot"><span>档案人均月薪 ${stats.avgSalaryWan.toFixed(2)} 万元</span></div>
      </div>
      <div class="ed-kpi-card">
        <div class="ed-card-top"><span class="ed-card-label">基本工资占比</span></div>
        <div class="ed-kpi-num-row"><span class="ed-kpi-num">${stats.baseSalaryRatio.toFixed(1)}</span><span class="ed-kpi-unit">%</span></div>
        <div class="ed-kpi-foot"><span>固定薪资占全口径人力成本比重</span></div>
      </div>
      <div class="ed-kpi-card">
        <div class="ed-card-top"><span class="ed-card-label">培训及福利人均投入</span></div>
        <div class="ed-kpi-num-row"><span class="ed-kpi-num">${stats.trainingPerPerson.toLocaleString("zh-CN")}</span><span class="ed-kpi-unit">元</span></div>
        <div class="ed-kpi-foot"><span>按在册 ${stats.total} 人均摊测算</span></div>
      </div>
      <div class="ed-kpi-card ${stats.highRisk.length > 0 ? "is-warn" : ""}" data-talent-drill="kpi:highrisk" role="button" tabindex="0">
        <div class="ed-card-top">
          <span class="ed-card-label">潜在离职替换成本估算</span>
          <span class="talent-drill-pill">高风险 ${stats.highRisk.length}人 →</span>
        </div>
        <div class="ed-kpi-num-row"><span class="ed-kpi-num">${stats.departureCostWan.toFixed(1)}</span><span class="ed-kpi-unit">万元</span></div>
        <div class="ed-kpi-foot"><span>按高风险人数 × 人均月薪 2.5 倍测算</span></div>
      </div>
    </section>

    <section class="talent-quad-grid anim-in" style="--i:1.5">
      <div class="white-card">
        <div class="white-card-head">
          <h3>人力成本月度趋势</h3>
          <span class="tag-soft">${(payload?.period_cost_history || []).length >= 2 ? "多账期实盘汇总" : "近 6 个月基线趋势"}</span>
        </div>
        <div class="talent-vbar-stage">
          ${stats.trendItems.map((it, idx) => {
            const h = Math.max(18, Math.round((it.total / maxTrend) * 86));
            const isLast = idx === stats.trendItems.length - 1;
            return `
              <div class="talent-vbar-col" style="cursor:default">
                <span class="talent-vbar-num">${it.total}万</span>
                <span class="talent-vbar-track">
                  <span class="talent-vbar-fill" style="height:${h}%;background:${isLast ? "var(--teal)" : "var(--cobalt)"};opacity:${isLast ? "1" : "0.72"}"></span>
                </span>
                <span class="talent-vbar-lbl">${esc(it.label)}</span>
              </div>
            `;
          }).join("")}
        </div>
      </div>

      <div class="white-card">
        <div class="white-card-head">
          <h3>各业务板块人力成本分布</h3>
          <span class="tag-soft">单位：万元</span>
        </div>
        <div class="talent-hbar-list">
          ${stats.deptCost.map((d, idx) => {
            const w = Math.max(6, Math.round((d.value / maxDeptCost) * 100));
            const colors = ["var(--teal)", "var(--cobalt)", "var(--indigo)", "var(--amber)", "#2D8A68", "#6C7D76"];
            return `
              <button type="button" class="talent-hbar-row" data-talent-drill="${esc(`bu:${d.name}`)}">
                <span class="talent-hbar-label">${esc(d.name)}</span>
                <span class="talent-hbar-track"><span class="talent-hbar-fill" style="width:${w}%;background:${colors[idx % colors.length]}"></span></span>
                <span class="talent-hbar-val">${d.value}万 (${d.count}人)</span>
              </button>
            `;
          }).join("")}
        </div>
      </div>

      <div class="white-card">
        <div class="white-card-head">
          <h3>人力成本六项构成分析</h3>
          <span class="tag-soft">合计 ${stats.totalCostWan.toFixed(1)} 万元</span>
        </div>
        ${renderDonutSvg(
          stats.costComposition.map(c => ({ ...c, unit: "万" })),
          `${stats.totalCostWan.toFixed(0)}万`,
          "月总成本",
          ""
        )}
      </div>

      <div class="white-card">
        <div class="white-card-head">
          <h3>各板块预算与实际执行对比</h3>
          <span class="tag-soft">预算 vs 实际（万元）</span>
        </div>
        <div class="talent-hbar-list">
          ${stats.budgetData.map(b => {
            const wBudget = Math.max(6, Math.round((b.budget / maxBudget) * 100));
            const wActual = Math.max(6, Math.round((b.actual / maxBudget) * 100));
            const rate = b.budget > 0 ? ((b.actual / b.budget) * 100).toFixed(1) : "0.0";
            return `
              <div class="talent-budget-row">
                <div class="talent-budget-head">
                  <strong>${esc(b.bu)}</strong>
                  <span>实际 ${b.actual}万 / 预算 ${b.budget}万（执行率 ${rate}%）</span>
                </div>
                <div class="talent-budget-bars">
                  <span class="talent-budget-bar is-budget" style="width:${wBudget}%"></span>
                  <span class="talent-budget-bar is-actual" style="width:${wActual}%"></span>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    </section>
  `;
}

/* ── 子视图 4：全息档案名册 ── */
function renderRosterTab(allEmployees, stats, tState, access, exportHref) {
  const kw = (tState.q || "").trim().toLowerCase();
  let filtered = allEmployees.filter(e => {
    if (tState.rosterBu && e.businessUnit !== tState.rosterBu) return false;
    if (tState.rosterLevel && e.level !== tState.rosterLevel) return false;
    if (tState.rosterPerf && e.performance !== tState.rosterPerf) return false;
    if (tState.rosterPot && e.potential !== tState.rosterPot) return false;
    if (kw) {
      const hay = `${e.name || ""} ${e.empId || ""} ${e.department || ""} ${e.deptL4 || ""} ${e.deptL5 || ""} ${e.directManager || ""}`.toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    return true;
  });

  if (tState.sortKey) {
    const dir = tState.sortDir === "desc" ? -1 : 1;
    const sk = tState.sortKey;
    filtered = [...filtered].sort((a, b) => {
      if (sk === "monthlySalary") return ((Number(a.monthlySalary) || 0) - (Number(b.monthlySalary) || 0)) * dir;
      if (sk === "age") return ((calcAgeYears(a.birthDate) || 0) - (calcAgeYears(b.birthDate) || 0)) * dir;
      if (sk === "tenure") return ((calcTenureYears(a.hireDate) || 0) - (calcTenureYears(b.hireDate) || 0)) * dir;
      return String(a[sk] || "").localeCompare(String(b[sk] || ""), "zh-CN") * dir;
    });
  }

  const pageSize = tState.pageSize || 20;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const curPage = Math.min(Math.max(1, tState.page || 1), totalPages);
  const pageRows = filtered.slice((curPage - 1) * pageSize, curPage * pageSize);

  const qualityFields = [
    ["empId", "工号"], ["name", "姓名"], ["deptL5", "五级部门"], ["businessUnit", "业务板块"],
    ["level", "职级"], ["education", "学历"], ["birthDate", "出生日期"], ["hireDate", "入职日期"],
    ["performance", "绩效"], ["potential", "潜力"], ["directManager", "直接主管"], ["monthlySalary", "月薪"],
  ];

  const sortTh = (key, label) => {
    const active = tState.sortKey === key;
    const arrow = active ? (tState.sortDir === "desc" ? " ↓" : " ↑") : "";
    return `<th data-talent-sort="${key}" style="cursor:pointer;user-select:none">${esc(label)}${arrow}</th>`;
  };

  return `
    <!-- 核心字段完整度概览 -->
    <section class="white-card anim-in" style="--i:1;margin-bottom:18px">
      <div class="white-card-head">
        <h3>档案关键字段完整度核查（共 93 列标准模型）</h3>
      </div>
      <div class="talent-quality-grid">
        ${qualityFields.map(([fk, fl]) => {
          const filled = allEmployees.filter(e => {
            const v = e[fk];
            if (fk === "monthlySalary") return Number(v) > 0;
            return v != null && String(v).trim() !== "";
          }).length;
          const rate = allEmployees.length ? Math.round((filled / allEmployees.length) * 100) : 0;
          return `
            <div class="talent-quality-chip">
              <div style="display:flex;justify-content:space-between;font-size:12px">
                <span>${esc(fl)}</span>
                <strong style="font-variant-numeric:tabular-nums">${rate}%</strong>
              </div>
              <div class="mini-meter" style="height:6px;margin-top:5px">
                <span style="width:${rate}%;background:${rate >= 80 ? "var(--teal)" : (rate >= 40 ? "var(--cobalt)" : "var(--amber)")}"></span>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    </section>

    <section class="white-card anim-in" style="--i:1.4">
      <div class="talent-roster-toolbar">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <input type="search" id="inp-talent-q" class="search-input" style="width:220px"
                 placeholder="搜姓名、工号、五级班组、主管…" value="${esc(tState.q || "")}">
          <select id="sel-roster-bu" class="snapshot-select">
            <option value="">全部板块</option>
            ${TALENT_BU_LIST.map(bu => `<option value="${esc(bu)}" ${tState.rosterBu === bu ? "selected" : ""}>${esc(bu)}</option>`).join("")}
          </select>
          <select id="sel-roster-lv" class="snapshot-select">
            <option value="">全部职级</option>
            ${TALENT_ALL_LEVELS.map(lv => `<option value="${esc(lv)}" ${tState.rosterLevel === lv ? "selected" : ""}>${esc(lv)}</option>`).join("")}
          </select>
          <select id="sel-roster-perf" class="snapshot-select">
            <option value="">全部绩效</option>
            ${["S", "A", "B", "C", "D"].map(p => `<option value="${p}" ${tState.rosterPerf === p ? "selected" : ""}>${esc(formatPerfLabel(p))}</option>`).join("")}
          </select>
          <select id="sel-roster-pot" class="snapshot-select">
            <option value="">全部潜力</option>
            ${["高", "中", "低"].map(p => `<option value="${p}" ${tState.rosterPot === p ? "selected" : ""}>${esc(formatPotLabel(p))}</option>`).join("")}
          </select>
        </div>

        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <span style="font-size:12.5px;color:var(--fg-secondary);font-variant-numeric:tabular-nums">匹配 <strong>${filtered.length}</strong> 人</span>
          ${tState.data?.has_data && access.can_export_data !== false ? `
            <a href="${exportHref}" class="btn">${icon("download")}导出 Excel</a>
          ` : ""}
          ${tState.data?.has_data && access.can_write ? `
            <button type="button" class="btn" id="btn-clear-talent-period">${icon("trash")}清空当期档案</button>
          ` : ""}
        </div>
      </div>

      <div class="data-grid-wrap">
        <table class="data-grid-table">
          <thead>
            <tr>
              ${sortTh("empId", "工号")}
              ${sortTh("name", "姓名")}
              <th>五级部门 / 班组</th>
              ${sortTh("businessUnit", "业务板块")}
              ${sortTh("level", "职级")}
              ${sortTh("education", "学历")}
              <th>性别</th>
              ${sortTh("age", "年龄")}
              ${sortTh("tenure", "司龄")}
              ${sortTh("performance", "绩效等级")}
              ${sortTh("potential", "潜力评估")}
              <th>离职风险</th>
              <th>关键岗</th>
              ${sortTh("monthlySalary", "月度薪酬")}
            </tr>
          </thead>
          <tbody>
            ${pageRows.length ? pageRows.map(e => {
              const age = calcAgeYears(e.birthDate);
              const ten = calcTenureYears(e.hireDate);
              return `
                <tr>
                  <td style="font-variant-numeric:tabular-nums">${esc(e.empId || "—")}</td>
                  <td>
                    <button type="button" class="talent-person-link" data-open-talent-emp="${esc(e.empId)}">
                      ${esc(e.name)}
                    </button>
                  </td>
                  <td>${esc(e.deptL5 || e.deptL4 || e.department || "—")}</td>
                  <td>${esc(e.businessUnit || "—")}</td>
                  <td>${esc(e.level || "—")}</td>
                  <td>${esc(e.education || "—")}</td>
                  <td>${esc(e.gender || "—")}</td>
                  <td style="font-variant-numeric:tabular-nums">${age != null ? `${age}岁` : "—"}</td>
                  <td style="font-variant-numeric:tabular-nums">${ten != null ? `${ten.toFixed(1)}年` : "—"}</td>
                  <td><span class="talent-perf-pill is-${esc((e.performance || "B").toLowerCase())}">${esc(formatPerfLabel(e.performance))}</span></td>
                  <td>${esc(formatPotLabel(e.potential))}</td>
                  <td>${esc(e.turnoverRisk || "—")}</td>
                  <td>${esc(e.isKeyPost || "否")}</td>
                  <td style="font-variant-numeric:tabular-nums">${e.monthlySalary ? `¥${Number(e.monthlySalary).toLocaleString("zh-CN")}` : "—"}</td>
                </tr>
              `;
            }).join("") : `<tr><td colspan="14" style="padding:28px;text-align:center;color:var(--fg-muted)">无符合筛选条件的人员记录</td></tr>`}
          </tbody>
        </table>
      </div>

      <div class="talent-pagination-bar">
        <span style="font-size:12.5px;color:var(--fg-secondary);font-variant-numeric:tabular-nums">
          第 ${curPage} / ${totalPages} 页 · 每页 ${pageSize} 条
        </span>
        <div style="display:flex;gap:6px;align-items:center">
          <select id="sel-talent-pagesize" class="snapshot-select" style="height:30px">
            ${[20, 50, 100].map(sz => `<option value="${sz}" ${pageSize === sz ? "selected" : ""}>${sz} 条/页</option>`).join("")}
          </select>
          <button type="button" class="btn" style="height:30px;padding:0 10px" data-talent-page="${curPage - 1}" ${curPage <= 1 ? "disabled" : ""}>上一页</button>
          <button type="button" class="btn" style="height:30px;padding:0 10px" data-talent-page="${curPage + 1}" ${curPage >= totalPages ? "disabled" : ""}>下一页</button>
        </div>
      </div>
    </section>
  `;
}

/* ── 右侧抽屉 1：下钻人员名单与组织节点详情 ── */
export function renderTalentPeopleDrawer(title, subtitle, people, metaNode = null) {
  const head = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;width:100%">
      <div>
        <span class="mint-pill" style="margin-bottom:6px;display:inline-flex">下钻人员名单 · 共 ${people.length} 人</span>
        <h2 style="margin:0;font-size:18px;font-weight:750">${esc(title)}</h2>
        ${subtitle ? `<p style="margin:4px 0 0;font-size:12.5px;color:var(--fg-secondary)">${esc(subtitle)}</p>` : ""}
      </div>
      <button type="button" class="icon-btn" id="btn-close-sheet" aria-label="关闭面板">${icon("close")}</button>
    </div>
  `;

  const body = `
    ${metaNode ? `
      <div class="talent-drawer-meta-bar">
        ${metaNode.leader ? `<div><span>节点负责人</span><strong>${esc(metaNode.leader)}</strong></div>` : ""}
        <div><span>架构统计人数</span><strong>${metaNode.headcount ?? people.length} 人</strong></div>
        <div><span>已匹配档案</span><strong>${people.length} 人</strong></div>
      </div>
    ` : ""}

    ${people.length ? `
      <div style="margin-bottom:10px">
        <input type="search" id="inp-talent-drawer-q" class="search-input" style="width:100%" placeholder="在当前 ${people.length} 人名单中搜索姓名、工号或班组…">
      </div>
      <div class="data-grid-wrap">
        <table class="data-grid-table" id="tbl-talent-drawer-list">
          <thead>
            <tr><th>姓名</th><th>工号</th><th>业务板块</th><th>五级班组</th><th>职级</th><th>绩效</th><th>潜力</th></tr>
          </thead>
          <tbody>
            ${people.map(p => `
              <tr data-drawer-search="${esc(`${p.name} ${p.empId} ${p.deptL5 || ""} ${p.businessUnit || ""}`.toLowerCase())}">
                <td><button type="button" class="talent-person-link" data-drawer-open-emp="${esc(p.empId)}">${esc(p.name)}</button></td>
                <td style="font-variant-numeric:tabular-nums">${esc(p.empId || "—")}</td>
                <td>${esc(p.businessUnit || "—")}</td>
                <td>${esc(p.deptL5 || p.deptL4 || p.department || "—")}</td>
                <td>${esc(p.level || "—")}</td>
                <td><span class="talent-perf-pill is-${esc((p.performance || "B").toLowerCase())}">${esc(p.performance || "—")}</span></td>
                <td>${esc(p.potential || "—")}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    ` : `<div style="padding:28px;text-align:center;color:var(--fg-muted)">当前分类下暂无匹配人员记录</div>`}
  `;

  return { head, body };
}

/* ── 右侧抽屉 2：93 列员工全生命周期人才档案卡（5 大板块完整呈现） ── */
export function renderEmployeeDossierDrawer(person, hasBackList = false) {
  const age = calcAgeYears(person.birthDate);
  const tenure = calcTenureYears(person.hireDate);
  const ageStr = age != null ? `${age} 岁` : "—";
  const tenureStr = tenure != null ? `${tenure.toFixed(1)} 年` : "—";
  const salStr = person.monthlySalary ? `¥${Number(person.monthlySalary).toLocaleString("zh-CN")}` : "—";

  const tags = [];
  if (isCoreBackbone(person)) tags.push({ text: "核心骨干", cls: "mint-pill" });
  if (isHighPotential(person)) tags.push({ text: "高潜人才", cls: "mod-badge mod-badge-rec" });
  if (isHighRisk(person)) tags.push({ text: "高风险关注", cls: "mod-badge mod-badge-att" });
  if (person.isKeyPost === "是") tags.push({ text: "关键岗位", cls: "mod-badge mod-badge-er" });
  tags.push({ text: person.isInventoried === "是" ? "已完成盘点" : "待盘点", cls: "tag-soft" });

  const perfTier = (person.performance === "S" || person.performance === "A") ? "高绩效"
    : (person.performance === "B" ? "中绩效" : (person.performance ? "低绩效" : ""));
  const potTier = person.potential ? `${person.potential}潜力` : "";
  const grid9Map = {
    "高绩效·高潜力": "超级明星",
    "高绩效·中潜力": "绩效之星",
    "高绩效·低潜力": "熟练工作者",
    "中绩效·高潜力": "明日之星",
    "中绩效·中潜力": "中坚力量",
    "中绩效·低潜力": "待观察者",
    "低绩效·高潜力": "待发展者",
    "低绩效·中潜力": "勉强胜任",
    "低绩效·低潜力": "差距员工",
  };
  const grid9Coord = perfTier && potTier ? `${perfTier}·${potTier}` : "暂未评定";
  const grid9Title = grid9Map[grid9Coord] || "待双维落位";

  const records = Array.isArray(person.transferRecords) ? person.transferRecords : [];

  const renderFieldGrid = items => `
    <div class="talent-dossier-kv-grid">
      ${items.map(([k, v]) => `
        <div class="talent-dossier-kv">
          <span class="talent-dossier-k">${esc(k)}</span>
          <strong class="talent-dossier-v ${!v || v === "—" ? "is-muted" : ""}">${esc(v != null && String(v).trim() !== "" ? String(v) : "—")}</strong>
        </div>
      `).join("")}
    </div>
  `;

  const head = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;width:100%">
      <div style="display:flex;gap:12px;align-items:center;min-width:0">
        <span class="talent-avatar-lg">${esc((person.name || "员").charAt(0))}</span>
        <div style="min-width:0">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <h2 style="margin:0;font-size:19px;font-weight:800">${esc(person.name || "未知")}</h2>
            <span class="db-code-pill">${esc(person.empId || "—")}</span>
          </div>
          <div style="font-size:12.5px;color:var(--fg-secondary);margin-top:3px">
            ${esc([person.businessUnit, person.deptL4, person.deptL5, person.position || person.level].filter(Boolean).join(" · "))}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:7px">
            ${tags.map(t => `<span class="${t.cls}">${esc(t.text)}</span>`).join("")}
          </div>
        </div>
      </div>
      <div style="display:flex;gap:6px;align-items:center;flex-shrink:0">
        ${hasBackList ? `<button type="button" class="btn" style="height:30px;padding:0 10px;font-size:12px" id="btn-talent-back-list">← 返回名单</button>` : ""}
        <button type="button" class="icon-btn" id="btn-close-sheet" aria-label="关闭档案">${icon("close")}</button>
      </div>
    </div>
  `;

  const body = `
    <div class="talent-dossier-body">
      <!-- 概览三联卡 -->
      <div class="talent-dossier-stat-strip">
        <div><span>年龄</span><strong>${esc(ageStr)}</strong></div>
        <div><span>在司司龄</span><strong>${esc(tenureStr)}</strong></div>
        <div><span>月度薪酬</span><strong>${esc(salStr)}</strong></div>
      </div>

      <!-- 1. 管理梯队与汇报关系 -->
      <section class="talent-dossier-sec">
        <h3>管理梯队与汇报关系</h3>
        <div class="talent-dossier-stat-strip" style="margin-bottom:10px">
          <div><span>团队整体人数</span><strong>${person.teamTotalCount ?? 0} 人</strong></div>
          <div><span>直接下属</span><strong>${person.directReportCount ?? 0} 人</strong></div>
          <div><span>间接下属</span><strong>${person.indirectReportCount ?? 0} 人</strong></div>
        </div>
        ${renderFieldGrid([
          ["直接主管", person.directManager],
          ["部门总监 / 大主管", person.deptDirector],
          ["部门 VP", person.deptVP],
          ["部门 HRBP", person.deptHRBP],
        ])}
      </section>

      <!-- 2. 员工在司履历（多段异动时间轴） -->
      <section class="talent-dossier-sec">
        <h3>员工在司履历（共 ${records.length} 段记录）</h3>
        ${records.length ? `
          <div class="data-grid-wrap">
            <table class="data-grid-table">
              <thead>
                <tr><th>生效日期</th><th>间隔</th><th>异动类型</th><th>异动后部门</th><th>职级</th><th>职务</th><th>序列</th></tr>
              </thead>
              <tbody>
                ${records.map(r => `
                  <tr>
                    <td style="font-variant-numeric:tabular-nums">${esc(r.date || "—")}</td>
                    <td>${esc(r.interval || "—")}</td>
                    <td><span class="${/晋升|提干/.test(r.type || "") ? "mint-pill" : "tag-soft"}">${esc(r.type || "—")}</span></td>
                    <td>${esc(r.department || "—")}</td>
                    <td>${esc(r.level || "—")}</td>
                    <td>${esc(r.position || "—")}</td>
                    <td>${esc(r.sequence || "—")}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        ` : `<div class="talent-empty-mini">暂无司内调岗或晋升异动记录</div>`}
      </section>

      <!-- 3. 人才盘点与九宫格落位 -->
      <section class="talent-dossier-sec">
        <h3>人才盘点与九宫格落位</h3>
        <div class="talent-dossier-grid9-banner">
          <div>
            <span>当前九宫格落位</span>
            <strong>${esc(grid9Title)}</strong>
            <small>${esc(grid9Coord)}</small>
          </div>
          <div style="text-align:right">
            <span>绩效 · 潜力</span>
            <strong>${esc(formatPerfLabel(person.performance))} / ${esc(formatPotLabel(person.potential))}</strong>
            <small>离职风险：${esc(person.turnoverRisk || "低")} · 关键岗：${esc(person.isKeyPost || "否")}</small>
          </div>
        </div>
      </section>

      <!-- 4. 个人基础、学历学位与前雇主信息 -->
      <section class="talent-dossier-sec">
        <h3>个人基础与户籍联系信息</h3>
        ${renderFieldGrid([
          ["出生日期", person.birthDate],
          ["性别", person.gender],
          ["民族", person.ethnicity],
          ["政治面貌", person.politicalStatus],
          ["籍贯", person.nativePlace],
          ["婚姻状况", person.maritalStatus],
          ["户口类别", person.householdType],
          ["户口所在地", person.householdLocation],
          ["联系电话", person.phone],
          ["个人邮箱", person.email],
          ["紧急联系人", person.emergencyContact],
          ["紧急联系人电话", person.emergencyPhone],
          ["现居住地", person.currentResidence],
          ["工作地点", person.workLocation],
          ["首次参加工作", person.firstWorkDate],
          ["累计社会工龄", person.socialTenure != null ? `${person.socialTenure} 年` : ""],
        ])}
      </section>

      <section class="talent-dossier-sec">
        <h3>教育背景与上家工作经历</h3>
        ${renderFieldGrid([
          ["毕业院校", person.school],
          ["所学专业", person.major],
          ["最高学历", person.education],
          ["所获学位", person.degree],
          ["入学日期", person.educationStartDate],
          ["毕业日期", person.graduationDate],
          ["是否最高学历", person.isHighestEducation],
          ["是否第一学历", person.isFirstDegree],
          ["学习形式", person.educationType],
          ["上家工作单位", person.prevCompany],
          ["上家担任职务", person.prevPosition],
          ["上家任职周期", (person.prevStartDate || person.prevEndDate) ? `${person.prevStartDate || "?"} 至 ${person.prevEndDate || "?"}` : ""],
        ])}
      </section>

      <!-- 5. 雇佣合同与历史离职信息 -->
      <section class="talent-dossier-sec">
        <h3>雇佣合同、工时与历史离职信息</h3>
        ${renderFieldGrid([
          ["人员性质", person.employeeType],
          ["工时制类型", person.workHourType],
          ["职位序列", person.sequence],
          ["职级编码 / 职能编码", [person.levelCode, person.functionCode].filter(Boolean).join(" / ")],
          ["最近入职类型", person.lastHireType],
          ["校招 / 社招", person.isFreshGrad],
          ["最近雇佣日期", person.lastEmployDate || person.hireDate],
          ["司龄起算日期", person.tenureStartDate || person.hireDate],
          ["当前合同签署主体", person.contractCompany],
          ["当前合同类型", person.contractType],
          ["合同开始日期", person.contractStartDate],
          ["合同预计结束日期", person.contractEndDate || "无固定期限"],
          ["已签合同次数", person.contractSignCount != null ? `${person.contractSignCount} 次` : ""],
          ["试用期起止", (person.probationStartDate || person.probationEndDate) ? `${person.probationStartDate || ""} 至 ${person.probationEndDate || ""}` : ""],
          ["转正状态", person.probationStatus],
          ["最后工作日", person.lastWorkDay],
          ["离职类型 / 真实类型", [person.resignType, person.resignRealType].filter(Boolean).join(" · ")],
          ["HRBP 离职主因", person.resignReasonHRBP],
          ["再次雇佣禁止期", person.rehireBanPeriod],
          ["离职结算日 / 审批人", [person.resignSettleDate, person.resignHRBP].filter(Boolean).join(" · ")],
          ["离职补偿成本", person.resignCost != null ? `¥${Number(person.resignCost).toLocaleString("zh-CN")}` : ""],
        ])}
      </section>
    </div>
  `;

  return { head, body };
}


/* ==========================================================================
   大人力看板 · 人力看板总览（老板视角全盘经营驾驶舱，挂载于 #/）
   ========================================================================== */
export function renderExecutiveOverviewView(boot, execState) {
  const data = execState?.data;
  const access = boot.access || { city: "beijing", city_label: "北京", cities: [] };

  if (execState?.loading && !data) {
    return `
      <header class="ed-header">
        <div>
          <h1>人力看板总览</h1>
          <p class="ed-header-sub">正在汇总全盘人员规模、人力成本、招聘交付、人才梯队与劳动风控指标…</p>
        </div>
      </header>
      <section class="white-card" style="padding:36px;text-align:center;color:var(--fg-muted)">正在加载大人力看板数据…</section>
    `;
  }

  const k = data?.kpis || {
    headcount: 0, own_count: 0, out_count: 0, own_pct: 0, hc_delta: 0,
    total_cost_wan: 0, avg_cost_wan: 0, cost_mom_pct: null,
    open_hc: 0, offer_cnt: 0, join_cnt: 0, rec_rate_pct: 0,
    backbone_cnt: 0, high_pot_cnt: 0, inventory_rate_pct: 0, avg_span: 0,
    sep_cnt: 0, turnover_rate_pct: 0, risk_alert_cnt: 0, red_yellow_cnt: 0, maternity_cnt: 0,
  };
  const canToggleAll = Boolean(data?.can_toggle_all_cities);
  const scopeMode = data?.scope_mode || "all_cities";
  const scopeLabel = data?.scope_label || `${access.city_label}职场`;
  const activePeriod = data?.period || boot.periods?.active || "";
  const dimTab = execState?.dimTab || (canToggleAll && scopeMode === "all_cities" ? "city" : "bu");

  const trend = data?.cost_trend || [];
  const maxTrend = Math.max(...trend.map(t => Number(t.total_wan) || 0), 1);
  const selTrendIdx = trend.length ? trend.length - 1 : 0;
  const selTrend = trend[selTrendIdx];

  const cityRows = data?.city_comparison || [];
  const buRows = data?.bu_summary || [];
  const domains = data?.domains || {};
  const rawFunnel = domains.funnel || [];
  const funnel = rawFunnel.length > 1 ? rawFunnel.slice(1) : rawFunnel;
  const maxFunnel = Math.max(...funnel.map(f => Number(f.count) || 0), 1);
  const grid9 = domains.grid9 || [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const grid9Valid = domains.grid9_valid || 0;
  const sepReasons = domains.sep_reasons || [];
  const maxSep = Math.max(...sepReasons.map(s => Number(s.count) || 0), 1);
  const riskCounts = domains.risk_counts || { red: 0, yellow: 0, green: 0, maternity: 0, high_turnover: 0 };
  const costParts = domains.cost_parts || [];
  const costPartsSum = Math.max(costParts.reduce((s, x) => s + (Number(x.value) || 0), 0), 0.1);

  const perfRowDefs = [
    { idx: 2, label: "高绩效 (S/A)" },
    { idx: 1, label: "中绩效 (B)" },
    { idx: 0, label: "低绩效 (C/D)" },
  ];
  const cellTones = [
    ["tone-steady", "tone-star", "tone-super"],
    ["tone-watch", "tone-core", "tone-rising"],
    ["tone-gap", "tone-watch", "tone-dev"],
  ];

  return `
    <header class="ed-header anim-in" style="--i:0">
      <div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <h1>人力看板总览</h1>
          <span class="mint-pill">${esc(scopeLabel)}</span>
          <span class="tag-soft">账期 ${esc(activePeriod)}</span>
        </div>
      </div>

      <div class="ed-actions">
        ${canToggleAll ? `
          <div class="seg-bar" role="tablist" aria-label="统计范围切换">
            <button type="button" class="seg-pill ${scopeMode === "all_cities" ? "is-active" : ""}" data-exec-scope="all">四地全盘</button>
            <button type="button" class="seg-pill ${scopeMode !== "all_cities" ? "is-active" : ""}" data-exec-scope="city">仅${esc(access.city_label)}</button>
          </div>
        ` : ""}
        ${renderPeriodBarHtml(boot)}
        <a href="#/db-home" class="btn">${icon("db")}中央数据库首页</a>
      </div>
    </header>

    ${!data?.has_data ? `
      <section class="white-card talent-empty-card anim-in" style="--i:0.5;margin-bottom:18px">
        <div class="talent-empty-main">
          <span class="sq-icon" style="width:44px;height:44px;border-radius:12px">${icon("board")}</span>
          <div>
            <h2>当前账期暂无在册与成本数据</h2>
            <p>前往中央数据库导入花名册(S03)、薪酬成本(S15/S41)或上传 93 列人才档案后，大人力看板将自动计算全盘经营指标。</p>
          </div>
        </div>
        <div class="talent-empty-actions">
          <a href="#/db-home" class="btn btn-primary">${icon("db")}进入中央数据库首页</a>
          <a href="#/module/talent" class="btn">${icon("talent")}导入人才档案宽表</a>
          ${boot.access?.demo ? `<a href="#/walkthrough" class="btn">${icon("play")}打开演示导览载入样例</a>` : ""}
        </div>
      </section>
    ` : ""}

    <!-- 第 1 行：5 大老板核心关注指标卡 -->
    <section class="exec-kpi-strip anim-in" style="--i:0.6" aria-label="核心人力经营指标">
      <a href="#/module/talent" class="ed-kpi-card exec-kpi-link">
        <div class="ed-card-top exec-kpi-top">
          <span class="ed-card-label">在职总人数</span>
          <span class="mint-pill exec-mini-pill">${k.hc_delta >= 0 ? `+${k.hc_delta}` : k.hc_delta} 人环比</span>
        </div>
        <div class="ed-kpi-num-row">
          <span class="ed-kpi-num" style="font-variant-numeric:tabular-nums">${k.headcount.toLocaleString("zh-CN")}</span>
          <span class="ed-kpi-unit">人</span>
        </div>
        <div class="ed-kpi-foot exec-kpi-foot">
          <span>自有 ${k.own_count} (${k.own_pct}%) · 外包 ${k.out_count}</span>
          <span class="ed-kpi-idx">档案 →</span>
        </div>
      </a>

      <a href="#/board/BD_PAY_1" class="ed-kpi-card exec-kpi-link">
        <div class="ed-card-top exec-kpi-top">
          <span class="ed-card-label">月度总成本</span>
          <span class="tag-soft exec-mini-pill">${k.cost_mom_pct != null ? `${k.cost_mom_pct >= 0 ? "+" : ""}${k.cost_mom_pct}% 环比` : "当期核算"}</span>
        </div>
        <div class="ed-kpi-num-row">
          <span class="ed-kpi-num" style="font-variant-numeric:tabular-nums">¥${k.total_cost_wan.toLocaleString("zh-CN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span>
          <span class="ed-kpi-unit">万</span>
        </div>
        <div class="ed-kpi-foot exec-kpi-foot">
          <span>人均综合 ¥${k.avg_cost_wan.toFixed(2)} 万/月</span>
          <span class="ed-kpi-idx">成本 →</span>
        </div>
      </a>

      <a href="#/board/BD_REC_1" class="ed-kpi-card exec-kpi-link">
        <div class="ed-card-top exec-kpi-top">
          <span class="ed-card-label">HC 到岗率</span>
          <span class="tag-soft exec-mini-pill">Offer ${k.offer_cnt} 人</span>
        </div>
        <div class="ed-kpi-num-row">
          <span class="ed-kpi-num" style="font-variant-numeric:tabular-nums">${k.rec_rate_pct}</span>
          <span class="ed-kpi-unit">%</span>
        </div>
        <div class="ed-kpi-foot exec-kpi-foot">
          <span>到岗 ${k.join_cnt} / 需求 ${k.open_hc} HC</span>
          <span class="ed-kpi-idx">招聘 →</span>
        </div>
      </a>

      <a href="#/module/talent?tab=span" class="ed-kpi-card exec-kpi-link">
        <div class="ed-card-top exec-kpi-top">
          <span class="ed-card-label">骨干与高潜</span>
          <span class="mint-pill exec-mini-pill">盘点 ${k.inventory_rate_pct}%</span>
        </div>
        <div class="ed-kpi-num-row">
          <span class="ed-kpi-num" style="font-variant-numeric:tabular-nums">${k.backbone_cnt}</span>
          <span class="ed-kpi-unit">人</span>
        </div>
        <div class="ed-kpi-foot exec-kpi-foot">
          <span>高潜 ${k.high_pot_cnt} 人 · 幅度 1:${k.avg_span}</span>
          <span class="ed-kpi-idx">梯队 →</span>
        </div>
      </a>

      <a href="#/board/BD_ER_1" class="ed-kpi-card exec-kpi-link ${k.red_yellow_cnt > 0 ? "is-warn" : ""}">
        <div class="ed-card-top exec-kpi-top">
          <span class="ed-card-label">离职与风控</span>
          <span class="${k.red_yellow_cnt > 0 ? "mod-badge mod-badge-att" : "tag-soft"} exec-mini-pill">红黄灯 ${k.red_yellow_cnt}</span>
        </div>
        <div class="ed-kpi-num-row">
          <span class="ed-kpi-num" style="font-variant-numeric:tabular-nums">${k.turnover_rate_pct}</span>
          <span class="ed-kpi-unit">%</span>
        </div>
        <div class="ed-kpi-foot exec-kpi-foot">
          <span>离职 ${k.sep_cnt} 人 · 三期 ${k.maternity_cnt} 人</span>
          <span class="ed-kpi-idx">风控 →</span>
        </div>
      </a>
    </section>

    <!-- 第 2 行：左列近 6 个月总成本趋势 + 右列四地职场 / 六大板块横评 -->
    <section class="exec-mid-split anim-in" style="--i:1.1">
      <div class="ed-trend-card" data-ed-chart-group="exec-cost">
        <div class="ed-card-top">
          <h2>近 6 个月人力总成本趋势</h2>
          <span class="tag-soft" data-ed-selected-hint>${selTrend ? `${esc(selTrend.ym)} · ¥${selTrend.total_wan} 万` : ""}</span>
        </div>
        <div class="ed-trend-hero">
          <div class="ed-trend-total" style="font-variant-numeric:tabular-nums">
            ¥${k.total_cost_wan.toLocaleString("zh-CN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
            <span style="font-size:14px;font-weight:600;color:var(--fg-muted)">万元 / 当月总成本</span>
          </div>
          <span class="ed-trend-delta">${k.cost_mom_pct != null ? `较上月 ${k.cost_mom_pct >= 0 ? "+" : ""}${k.cost_mom_pct}%` : ""}</span>
        </div>
        <div class="ed-bars-stage" style="--bar-count:${Math.max(trend.length, 1)}">
          ${trend.map((t, idx) => {
            const hPct = Math.max(22, Math.round(((Number(t.total_wan) || 0) / maxTrend) * 88));
            const valText = `¥${t.total_wan} 万`;
            return `
              <button type="button" class="ed-bar-item ${idx === selTrendIdx ? "is-selected" : ""}"
                      data-ed-bar="${esc(t.ym)}"
                      data-bar-label="${esc(t.ym)}"
                      data-bar-val="${esc(valText)}">
                <div class="ed-bar-track">
                  <div class="ed-bar-pillar" style="height:${hPct}%">
                    <span class="ed-bar-callout"><small>${esc(t.label)}</small>${esc(valText)}</span>
                  </div>
                </div>
                <span class="ed-bar-lbl">${esc(t.label)}</span>
              </button>
            `;
          }).join("")}
        </div>
      </div>

      <div class="white-card exec-compare-card">
        <div class="ed-card-top" style="margin-bottom:12px;flex-wrap:wrap;gap:8px">
          <div>
            <h2 style="margin:0;font-size:16.5px;font-weight:750">${dimTab === "city" && cityRows.length > 1 ? "四地职场人力规模、成本与人效横评" : "各业务线规模、幅度与成本分布"}</h2>
          </div>
          <div class="seg-bar" style="padding:3px">
            ${cityRows.length > 1 ? `<button type="button" class="seg-pill ${dimTab === "city" ? "is-active" : ""}" style="padding:4px 11px;font-size:12px" data-exec-dim="city">四地职场 (${cityRows.length})</button>` : ""}
            <button type="button" class="seg-pill ${dimTab === "bu" || cityRows.length <= 1 ? "is-active" : ""}" style="padding:4px 11px;font-size:12px" data-exec-dim="bu">各业务线 (${buRows.length})</button>
          </div>
        </div>

        ${dimTab === "city" && cityRows.length > 1 ? `
          <div class="data-grid-wrap">
            <table class="data-grid-table exec-compact-table">
              <thead>
                <tr>
                  <th>职场</th>
                  <th>在职 (自有%)</th>
                  <th>月度总成本</th>
                  <th>人均成本</th>
                  <th>管理幅度</th>
                  <th>骨干 / 到岗</th>
                  <th>查看</th>
                </tr>
              </thead>
              <tbody>
                ${cityRows.map(r => `
                  <tr>
                    <td><strong>${esc(r.city_label)}</strong></td>
                    <td style="font-variant-numeric:tabular-nums"><strong>${r.headcount}</strong> 人 (${Math.round(r.own_pct)}%)</td>
                    <td style="font-variant-numeric:tabular-nums">¥${r.total_cost_wan.toFixed(1)} 万</td>
                    <td style="font-variant-numeric:tabular-nums">¥${r.avg_cost_wan.toFixed(2)} 万</td>
                    <td style="font-variant-numeric:tabular-nums">1:${r.avg_span}</td>
                    <td style="font-variant-numeric:tabular-nums">${r.backbone_cnt}人 / ${r.rec_rate_pct}%</td>
                    <td>
                      <button type="button" class="talent-person-link" data-exec-switch-city="${esc(r.city)}">单城 →</button>
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        ` : `
          <div class="data-grid-wrap">
            <table class="data-grid-table exec-compact-table">
              <thead>
                <tr>
                  <th>业务线</th>
                  <th>在职 (占比)</th>
                  <th>管理者</th>
                  <th>一线员工</th>
                  <th>幅度</th>
                  <th>月度成本</th>
                  <th>骨干 / 关注</th>
                </tr>
              </thead>
              <tbody>
                ${buRows.map(b => {
                  const staffCnt = Math.max(0, (b.headcount || 0) - (b.mgr_cnt || 0));
                  return `
                  <tr>
                    <td><strong>${esc(b.bu)}</strong></td>
                    <td style="font-variant-numeric:tabular-nums"><strong>${b.headcount}</strong> 人 (${b.share_pct}%)</td>
                    <td style="font-variant-numeric:tabular-nums">${b.mgr_cnt} 人</td>
                    <td style="font-variant-numeric:tabular-nums">${staffCnt} 人</td>
                    <td style="font-variant-numeric:tabular-nums">${b.bu === "支撑运营" || !b.avg_span ? "扁平" : `1:${b.avg_span}`}</td>
                    <td style="font-variant-numeric:tabular-nums">¥${b.cost_wan.toFixed(1)} 万</td>
                    <td style="font-variant-numeric:tabular-nums">${b.backbone_cnt} / ${b.high_risk_cnt}</td>
                  </tr>
                `;
                }).join("")}
              </tbody>
            </table>
          </div>
          ${buRows.length <= 3 ? `
            <div class="exec-bu-summary">
              <div class="exec-bu-ratio-head">
                <span>用工结构分布</span>
                <strong>自有 ${k.own_count} 人 (${Number(k.own_pct || 0).toFixed(1)}%) · 外包 ${k.out_count} 人 (${(100 - Number(k.own_pct || 0)).toFixed(1)}%)</strong>
              </div>
              <div class="exec-stacked-bar" aria-hidden="true">
                <span style="width:${Math.max(4, Number(k.own_pct || 0)).toFixed(1)}%;background:var(--teal)"></span>
                <span style="width:${Math.max(4, 100 - Number(k.own_pct || 0)).toFixed(1)}%;background:var(--cobalt)"></span>
              </div>
              <div class="exec-mini-stats">
                <div class="exec-mini-stat"><span>管理幅度</span><strong>1:${k.avg_span || "—"}</strong></div>
                <div class="exec-mini-stat"><span>人均月成本</span><strong>¥${Number(k.avg_cost_wan || 0).toFixed(2)} 万</strong></div>
                <div class="exec-mini-stat"><span>骨干人才</span><strong>${k.backbone_cnt || 0} 人</strong></div>
                <div class="exec-mini-stat"><span>盘点覆盖率</span><strong>${k.inventory_rate_pct || 0}%</strong></div>
              </div>
            </div>
          ` : ""}
        `}
      </div>
    </section>

    <!-- 第 3 行：四大核心业务域 2×2 决策驾驶舱 -->
    <section class="exec-domain-grid anim-in" style="--i:1.6">
      <!-- 01 招聘交付漏斗 -->
      <div class="white-card exec-domain-card">
        <div class="ed-card-top">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <h2>招聘漏斗与编制交付</h2>
            <span class="tag-soft">需求 ${k.open_hc} HC</span>
          </div>
          <a href="#/board/BD_REC_1" class="ed-alert-link">招聘看板 →</a>
        </div>
        <div class="exec-bar-list">
          ${funnel.map((st, idx) => {
            const pct = Math.max(8, Math.round(((Number(st.count) || 0) / maxFunnel) * 100));
            const colors = ["var(--cobalt)", "var(--teal)", "#0E8A84", "var(--indigo)", "var(--amber)"];
            return `
              <div class="exec-bar-row">
                <span class="exec-bar-name">${esc(st.label)}</span>
                <div class="exec-bar-track">
                  <div class="exec-bar-fill" style="width:${pct}%;background:${colors[idx % colors.length]}"></div>
                </div>
                <strong class="exec-bar-val">${st.count} ${esc(st.unit)}</strong>
              </div>
            `;
          }).join("")}
        </div>
        ${(() => {
          const c0 = Number(funnel[0]?.count) || 0;
          const c1 = Number(funnel[1]?.count) || 0;
          const c2 = Number(funnel[2]?.count) || 0;
          const c3 = Number(funnel[3]?.count) || 0;
          const rInt = c0 > 0 ? ((c1 / c0) * 100).toFixed(1) : "0.0";
          const rOff = c1 > 0 ? ((c2 / c1) * 100).toFixed(1) : "0.0";
          const rJoin = c2 > 0 ? ((c3 / c2) * 100).toFixed(1) : "0.0";
          const hcGap = Math.max(0, (Number(k.open_hc) || 0) - (Number(k.join_cnt) || 0));
          return `
            <div class="exec-funnel-foot">
              <div class="exec-mini-stats">
                <div class="exec-mini-stat"><span>简历→面试</span><strong>${rInt}%</strong></div>
                <div class="exec-mini-stat"><span>面试→Offer</span><strong>${rOff}%</strong></div>
                <div class="exec-mini-stat"><span>Offer→到岗</span><strong>${rJoin}%</strong></div>
                <div class="exec-mini-stat"><span>待补编制缺口</span><strong>${hcGap} HC</strong></div>
              </div>
              <div class="exec-hc-progress">
                <div class="exec-bu-ratio-head">
                  <span>当期编制交付进度（到岗 ${k.join_cnt} / 需求 ${k.open_hc} HC）</span>
                  <strong>${k.rec_rate_pct}%</strong>
                </div>
                <div class="exec-bar-track" style="height:8px">
                  <div class="exec-bar-fill" style="width:${Math.min(100, Math.max(3, Number(k.rec_rate_pct) || 0))}%;background:var(--teal)"></div>
                </div>
              </div>
            </div>
          `;
        })()}
      </div>

      <!-- 02 人才盘点九宫格 -->
      <div class="white-card exec-domain-card">
        <div class="ed-card-top">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <h2>人才盘点九宫格分布</h2>
            <span class="tag-soft">已落位 ${grid9Valid} 人</span>
          </div>
          <a href="#/module/talent" class="ed-alert-link">人才档案 →</a>
        </div>
        <div class="exec-grid9-mini">
          ${perfRowDefs.map((pr, rVisual) =>
            [0, 1, 2].map(cIdx => {
              const cnt = grid9[pr.idx]?.[cIdx] || 0;
              const pct = grid9Valid > 0 ? ((cnt / grid9Valid) * 100).toFixed(1) : "0.0";
              const title = GRID9_NAMES[pr.idx][cIdx];
              return `
                <a href="#/module/talent" class="exec-g9-cell ${cellTones[rVisual][cIdx]}">
                  <span class="exec-g9-name">${esc(title)}</span>
                  <strong class="exec-g9-num">${cnt} 人</strong>
                  <small class="exec-g9-pct">${pct}%</small>
                </a>
              `;
            }).join("")
          ).join("")}
        </div>
      </div>

      <!-- 03 离职原因与红黄绿劳动风控 -->
      <div class="white-card exec-domain-card">
        <div class="ed-card-top">
          <h2>人员流失与红黄绿风控</h2>
          <a href="#/board/BD_ER_1" class="ed-alert-link">员工关系 →</a>
        </div>
        <div class="exec-risk-strip">
          <a href="#/board/BD_ER_1" class="exec-risk-pill">
            <span>红灯确认</span>
            <strong style="color:#A6281B">${riskCounts.red} 人</strong>
          </a>
          <a href="#/board/BD_ER_1" class="exec-risk-pill">
            <span>黄灯预警</span>
            <strong style="color:#8F5B0A">${riskCounts.yellow} 人</strong>
          </a>
          <a href="#/module/talent" class="exec-risk-pill">
            <span>高流失关注</span>
            <strong>${riskCounts.high_turnover} 人</strong>
          </a>
          <a href="#/board/BD_ER_1" class="exec-risk-pill">
            <span>三期保护</span>
            <strong style="color:var(--teal-ink)">${riskCounts.maternity} 人</strong>
          </a>
        </div>
        <div class="exec-bar-list" style="margin-top:12px">
          ${sepReasons.map(sr => {
            const pct = sr.count > 0 ? Math.max(12, Math.round((sr.count / maxSep) * 100)) : 0;
            return `
              <div class="exec-bar-row">
                <span class="exec-bar-name">${esc(sr.label)}</span>
                <div class="exec-bar-track">
                  <div class="exec-bar-fill" style="width:${pct}%;background:var(--indigo)"></div>
                </div>
                <strong class="exec-bar-val">${sr.count} 人</strong>
              </div>
            `;
          }).join("")}
        </div>
      </div>

      <!-- 04 薪酬成本六项构成 -->
      <div class="white-card exec-domain-card">
        <div class="ed-card-top">
          <h2>薪酬与外包成本构成</h2>
          <a href="#/board/BD_PAY_1" class="ed-alert-link">薪酬看板 →</a>
        </div>
        <div class="exec-stacked-bar" aria-hidden="true">
          ${costParts.map(cp => {
            const w = Math.max(2, ((Number(cp.value) || 0) / costPartsSum) * 100);
            return `<span style="width:${w.toFixed(2)}%;background:${cp.color}" title="${esc(cp.name)}：¥${cp.value}万"></span>`;
          }).join("")}
        </div>
        <div class="exec-cost-legend">
          ${costParts.map(cp => {
            const share = (((Number(cp.value) || 0) / costPartsSum) * 100).toFixed(1);
            return `
              <div class="exec-cost-item">
                <span class="exec-cost-left">
                  <span class="talent-legend-dot" style="background:${cp.color}"></span>
                  <span>${esc(cp.name)}</span>
                </span>
                <strong style="font-variant-numeric:tabular-nums">¥${Number(cp.value).toFixed(1)} 万 <small>(${share}%)</small></strong>
              </div>
            `;
          }).join("")}
        </div>
        <div class="exec-cost-foot">
          <div class="exec-mini-stats exec-mini-stats-3">
            <div class="exec-mini-stat"><span>当期总成本</span><strong>¥${Number(k.total_cost_wan || 0).toFixed(1)} 万</strong></div>
            <div class="exec-mini-stat"><span>综合人均成本</span><strong>¥${Number(k.avg_cost_wan || 0).toFixed(2)} 万/月</strong></div>
            <div class="exec-mini-stat"><span>在职计薪基数</span><strong>${k.headcount || 0} 人</strong></div>
          </div>
        </div>
      </div>
    </section>
  `;
}
