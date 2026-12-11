/* ==========================================================================
   新手使用教程 · 4 步跟学互动演示台 (platform/guide_stage.js)
   设计目标：零基础同事 1 分钟看懂全流程，可自动连播，也可点击任意步骤单独观看并立即实操
   ========================================================================== */

import { icon } from "./icons.js";
import { mountStage, ssBar, ssCursorHtml } from "./stageshow.js";

const GUIDE_STEPS = [
  {
    num: "01",
    title: "先下标准模板",
    desc: "在「中央数据库」选表名，点下载拿到标准 Excel 表头。",
    winTitle: "中央数据库 · S03 HR系统花名册",
    ctaLabel: "去下载模板 →",
    ctaHref: "#/db?mode=table&layer=all",
  },
  {
    num: "02",
    title: "填好拖入上传",
    desc: "把填好的 Excel 拖进上传框，自动对齐列名并存入本机。",
    winTitle: "中央数据库 · 导入检查",
    ctaLabel: "去试试上传 →",
    ctaHref: "#/db?code=S03",
  },
  {
    num: "03",
    title: "点小工具算结果",
    desc: "打开脱敏、比对、打车审核或海报工具，一键出结果。",
    winTitle: "小工具汇总中心 · Excel数据脱敏",
    ctaLabel: "去用小工具 →",
    ctaHref: "#/module/tools",
  },
  {
    num: "04",
    title: "看看板或导出",
    desc: "汇总表与业务看板自动算出最新数字，点导出即可汇报。",
    winTitle: "业务看板 · 自动汇总与导出",
    ctaLabel: "去看业务看板 →",
    ctaHref: "#/board/BD_ER_1",
  },
];

const GUIDE_INITIAL = {
  step: 0,
  s0Done: false,
  s1Done: false,
  s2Done: false,
  s3Done: false,
  kpiEmp: 0,
  kpiSum: 0,
};

const GUIDE_POSTER = {
  step: 0,
  s0Done: true,
  s1Done: true,
  s2Done: true,
  s3Done: true,
  kpiEmp: 128,
  kpiSum: 23,
};

function renderGuideTheaterBody() {
  return `
    <section class="guide-theater-card anim-in" style="--i:0.5">
      <!-- 左侧：4 步点击切换栏 -->
      <div class="guide-steps-col">
        <div class="guide-steps-head">
          <strong>4 步学会日常使用</strong>
          <div class="guide-play-ctrls">
            <button type="button" class="btn" style="height:28px;padding:0 10px;font-size:12px" id="btn-guide-prev">上一步</button>
            <button type="button" class="btn" style="height:28px;padding:0 10px;font-size:12px" id="btn-guide-toggle">暂停连播</button>
            <button type="button" class="btn" style="height:28px;padding:0 10px;font-size:12px" id="btn-guide-next">下一步</button>
          </div>
        </div>

        <div class="guide-step-list" id="guide-step-list">
          ${GUIDE_STEPS.map((st, idx) => `
            <button type="button" class="guide-step-item ${idx === 0 ? "is-active" : ""}" data-guide-step="${idx}">
              <span class="guide-step-num">${st.num}</span>
              <div class="guide-step-text">
                <div class="guide-step-title">${st.title}</div>
                <div class="guide-step-desc">${st.desc}</div>
              </div>
            </button>
          `).join("")}
        </div>

        <div class="guide-step-cta-bar">
          <span style="font-size:13px;font-weight:650;color:var(--fg-secondary)" id="guide-cur-label">当前演示：第 1 / 4 步</span>
          <a href="#/db?mode=table&layer=all" class="btn btn-primary" id="guide-cur-cta">去下载模板 →</a>
        </div>
      </div>

      <!-- 右侧：动态仿真演示屏幕 -->
      <div class="guide-stage-col">
        <div class="ss-fit guide-stage-fit" id="guide-stage-fit">
          <div class="ss-stage guide-stage" role="img" aria-label="平台四步操作互动动画演示">
            <div class="ss-ground"></div>

            <div class="ss-win guide-win">
              <div class="ss-win-bar">
                <div class="ss-win-dots" aria-hidden="true"><span></span><span></span><span></span></div>
                <div class="ss-win-title" id="guide-win-title">中央数据库 · S03 HR系统花名册</div>
                <span class="hr-stage-ver" id="guide-win-badge">第 1 / 4 步</span>
              </div>

              <!-- 第 1 步画面：下载标准模板 -->
              <div class="guide-pane" data-guide-pane="0" data-pane-active="true">
                <div class="guide-mock-split">
                  <div class="guide-mock-list">
                    <div class="guide-mock-item is-sel"><span>S03</span><strong>HR系统花名册</strong></div>
                    <div class="guide-mock-item"><span>S02</span><span>人员明细表</span></div>
                    <div class="guide-mock-item"><span>S17</span><span>违纪登记表</span></div>
                    <div class="guide-mock-item"><span>S41</span><span>外包结算表</span></div>
                  </div>
                  <div class="guide-mock-main">
                    <div class="guide-mock-row-between">
                      <div>
                        <span class="guide-code-tag">S03 · 源表</span>
                        <div class="guide-pane-heading">HR系统花名册</div>
                      </div>
                      <button type="button" class="guide-sim-btn" data-target="guide-dl-btn" data-cursor="hand" data-aim-x="0.84" data-aim-y="0.54" tabindex="-1">
                        <span class="ss-states">
                          <span data-s0="idle" data-active="true">下载标准模板 (.xlsx)</span>
                          <span data-s0="done" data-active="false">✓ 模板已下载</span>
                        </span>
                      </button>
                    </div>

                    <div class="guide-excel-card" id="guide-s0-card">
                      <div class="guide-excel-title">导入模板_S03_HR系统花名册.xlsx</div>
                      <div class="guide-excel-cols">
                        <span>1. 工号</span>
                        <span>2. 姓名</span>
                        <span>3. 三级部门</span>
                        <span>4. 四级部门</span>
                        <span>5. 在职状态</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- 第 2 步画面：拖入上传并自动对齐列名 -->
              <div class="guide-pane" data-guide-pane="1" data-pane-active="false">
                <div class="guide-mock-full">
                  <div class="guide-drop-sim">
                    <div>
                      <div class="guide-pane-heading">已拖入《11月花名册.xlsx》（共 128 行）</div>
                      <div class="guide-tag-row">
                        <span class="guide-ok-pill">已自动识别列名：员工编号 → 工号</span>
                        <span class="guide-soft-pill">自动备份旧版</span>
                      </div>
                    </div>
                    <button type="button" class="guide-sim-btn" data-target="guide-imp-btn" data-cursor="hand" data-aim-x="0.84" data-aim-y="0.54" tabindex="-1">
                      <span class="ss-states">
                        <span data-s1="idle" data-active="true">确认写入数据库</span>
                        <span data-s1="done" data-active="false">✓ 已存入本机库</span>
                      </span>
                    </button>
                  </div>

                  <div class="guide-sim-table" id="guide-s1-rows">
                    <div class="guide-sim-tr is-head"><span>工号</span><span>姓名</span><span>业务部门</span><span>状态</span></div>
                    <div class="guide-sim-tr"><span>Q10248</span><span>林示例01</span><span>机酒服务部</span><span class="guide-state-dot">已入库</span></div>
                    <div class="guide-sim-tr"><span>Q10319</span><span>周示例02</span><span>综合客服部</span><span class="guide-state-dot">已入库</span></div>
                    <div class="guide-sim-tr"><span>Q20811</span><span>吴示例03</span><span>综合客服部</span><span class="guide-state-dot">已入库</span></div>
                  </div>
                </div>
              </div>

              <!-- 第 3 步画面：点开小工具一键出结果 -->
              <div class="guide-pane" data-guide-pane="2" data-pane-active="false">
                <div class="guide-mock-full">
                  <div class="guide-drop-sim">
                    <div>
                      <span class="guide-code-tag">全职能通用 · 无需导库也能用</span>
                      <div class="guide-pane-heading">Excel 数据脱敏工具</div>
                    </div>
                    <button type="button" class="guide-sim-btn" data-target="guide-tool-btn" data-cursor="hand" data-aim-x="0.84" data-aim-y="0.54" tabindex="-1">
                      <span class="ss-states">
                        <span data-s2="idle" data-active="true">一键脱敏并下载</span>
                        <span data-s2="done" data-active="false">✓ 已生成脱敏文件</span>
                      </span>
                    </button>
                  </div>

                  <div class="guide-sim-table" id="guide-s2-rows">
                    <div class="guide-sim-tr is-head"><span>识别字段</span><span>原始明文</span><span>脱敏结果</span><span>跨表一致</span></div>
                    <div class="guide-sim-tr"><span>工号</span><span>Q10248</span><strong>Q10***</strong><span class="guide-state-dot">一致</span></div>
                    <div class="guide-sim-tr"><span>姓名</span><span>林示例01</span><strong>林*01</strong><span class="guide-state-dot">一致</span></div>
                    <div class="guide-sim-tr"><span>手机号</span><span>13800138000</span><strong>138****8000</strong><span class="guide-state-dot">一致</span></div>
                  </div>
                </div>
              </div>

              <!-- 第 4 步画面：看板自动更新并导出 -->
              <div class="guide-pane" data-guide-pane="3" data-pane-active="false">
                <div class="guide-mock-full">
                  <div class="guide-mock-row-between">
                    <div>
                      <span class="guide-code-tag">自动汇总完成</span>
                      <div class="guide-pane-heading">业务看板与项目交付包</div>
                    </div>
                    <button type="button" class="guide-sim-btn" data-target="guide-exp-btn" data-cursor="hand" data-aim-x="0.84" data-aim-y="0.54" tabindex="-1">
                      <span class="ss-states">
                        <span data-s3="idle" data-active="true">导出交付包 (.xlsx)</span>
                        <span data-s3="done" data-active="false">✓ 已导出工作簿</span>
                      </span>
                    </button>
                  </div>

                  <div class="guide-kpi-row" id="guide-s3-kpis">
                    <div class="guide-kpi-box">
                      <div class="guide-kpi-lbl">在册总人数</div>
                      <div class="guide-kpi-val"><span id="guide-cnt-emp">0</span> 人</div>
                    </div>
                    <div class="guide-kpi-box">
                      <div class="guide-kpi-lbl">自动算出汇总表</div>
                      <div class="guide-kpi-val"><span id="guide-cnt-sum">0</span> 张</div>
                    </div>
                    <div class="guide-kpi-box">
                      <div class="guide-kpi-lbl">数据存储位置</div>
                      <div class="guide-kpi-val" style="font-size:15px">仅保存在本机</div>
                    </div>
                  </div>

                  <div class="guide-bars-preview" aria-hidden="true">
                    ${ssBar("88%", 10, 4)}
                    ${ssBar("66%", 10, 3)}
                    ${ssBar("48%", 10, 2)}
                  </div>
                </div>
              </div>
            </div>

            ${ssCursorHtml()}
          </div>
        </div>
      </div>
    </section>
  `;
}

export function renderDbGuideInlinePanel() {
  return `
    <div class="db-inline-guide-wrap anim-in" style="--i:0.4;margin-bottom:18px">
      <div class="db-inline-guide-head">
        <div>
          <strong>新手演示教程 · 4 步掌握中央数据库导入与联动</strong>
          <span>下载标准模板 → 拖入上传校验 → 运行小工具 → 自动生成汇总表与看板</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn" style="height:30px;padding:0 11px;font-size:12px" id="btn-guide-seed-top">${icon("play")}装入测试数据体验</button>
          <button type="button" class="btn" style="height:30px;padding:0 11px;font-size:12px" data-toggle-db-guide="1">收起教程 ×</button>
        </div>
      </div>
      ${renderGuideTheaterBody()}
    </div>
  `;
}

export function renderGuideView() {
  return `
    <header class="ed-header anim-in" style="--i:0">
      <div>
        <h1>新手演示教程</h1>
      </div>
      <div class="ed-actions">
        <a href="#/db-home" class="btn">← 返回中央数据库</a>
        <button type="button" class="btn btn-primary" id="btn-guide-seed-top">${icon("play")}装入测试数据动手试</button>
      </div>
    </header>

    ${renderGuideTheaterBody()}

    <!-- 3 个日常高频实操入口（零废话，点按钮直接用） -->
    <section class="guide-quick-grid anim-in" style="--i:2">
      <div class="white-card guide-action-card">
        <div>
          <span class="mod-badge mod-badge-common">不用导库 · 直接用</span>
          <h3>给表格一键脱敏</h3>
          <div class="guide-mini-flow">
            <span>① 打开工具</span><span>→</span><span>② 选 Excel</span><span>→</span><span>③ 下载脱敏表</span>
          </div>
        </div>
        <button type="button" class="btn btn-primary" data-open-tool="T04">${icon("shield")}打开 Excel 脱敏工具</button>
      </div>

      <div class="white-card guide-action-card">
        <div>
          <span class="mod-badge mod-badge-rec">改字即出图</span>
          <h3>制作招聘宣传海报</h3>
          <div class="guide-mini-flow">
            <span>① 填岗位名称</span><span>→</span><span>② 选配色</span><span>→</span><span>③ 下载高清图</span>
          </div>
        </div>
        <button type="button" class="btn btn-primary" data-open-tool="T13">${icon("download")}打开招聘海报编辑器</button>
      </div>

      <div class="white-card guide-action-card">
        <div>
          <span class="mod-badge mod-badge-pay">新手推荐 · 随时清空</span>
          <h3>装入假数据试玩全套功能</h3>
          <div class="guide-mini-flow">
            <span>① 装入示例表</span><span>→</span><span>② 试查人与看板</span><span>→</span><span>③ 一键清空还原</span>
          </div>
        </div>
        <button type="button" class="btn btn-primary" id="btn-guide-seed-card">${icon("play")}装入测试数据去体验</button>
      </div>
    </section>

    <!-- 3 个定心丸问答 -->
    <section class="guide-faq-grid anim-in" style="--i:3">
      <div class="guide-faq-box">
        <strong>表格传进来会发到网上吗？</strong>
        <div>不会。所有数据只存在你电脑本地文件里，断网也能正常查看和导出。</div>
      </div>
      <div class="guide-faq-box">
        <strong>不小心传错表、覆盖了怎么办？</strong>
        <div>每次导入都会自动备份历史版本，点「一键回退」或「清空本表」就能恢复。</div>
      </div>
      <div class="guide-faq-box">
        <strong>表头跟模板不完全一样能传吗？</strong>
        <div>能。像「员工编号 / Q号」会自动识别为「工号」，你多加的备注列也会保留。</div>
      </div>
    </section>
  `;
}

export function initGuideStage(onSeedPlay) {
  const fitEl = document.getElementById("guide-stage-fit");
  if (!fitEl) return null;

  let startStep = 0;
  let autoCycle = true;

  const syncOuterNav = stepIdx => {
    const info = GUIDE_STEPS[stepIdx] || GUIDE_STEPS[0];
    document.querySelectorAll("[data-guide-step]").forEach(btn => {
      btn.classList.toggle("is-active", Number(btn.dataset.guideStep) === stepIdx);
    });
    const curLbl = document.getElementById("guide-cur-label");
    if (curLbl) curLbl.textContent = `当前演示：第 ${stepIdx + 1} / 4 步 · ${info.title}`;
    const curCta = document.getElementById("guide-cur-cta");
    if (curCta) {
      curCta.textContent = info.ctaLabel;
      curCta.setAttribute("href", info.ctaHref);
    }
  };

  const applyState = (stageEl, s) => {
    const step = s.step || 0;
    const info = GUIDE_STEPS[step] || GUIDE_STEPS[0];
    syncOuterNav(step);

    const winTitle = stageEl.querySelector("#guide-win-title");
    if (winTitle) winTitle.textContent = info.winTitle;
    const winBadge = stageEl.querySelector("#guide-win-badge");
    if (winBadge) winBadge.textContent = `第 ${step + 1} / 4 步`;

    stageEl.querySelectorAll("[data-guide-pane]").forEach(p => {
      p.dataset.paneActive = String(Number(p.dataset.guidePane) === step);
    });

    // Step 0 state
    const s0Idle = stageEl.querySelector('[data-s0="idle"]');
    const s0Done = stageEl.querySelector('[data-s0="done"]');
    if (s0Idle && s0Done) {
      s0Idle.dataset.active = String(!s.s0Done);
      s0Done.dataset.active = String(Boolean(s.s0Done));
    }
    stageEl.querySelector("#guide-s0-card")?.classList.toggle("is-lit", Boolean(s.s0Done));
    stageEl.querySelector('[data-target="guide-dl-btn"]')?.classList.toggle("is-done", Boolean(s.s0Done));

    // Step 1 state
    const s1Idle = stageEl.querySelector('[data-s1="idle"]');
    const s1Done = stageEl.querySelector('[data-s1="done"]');
    if (s1Idle && s1Done) {
      s1Idle.dataset.active = String(!s.s1Done);
      s1Done.dataset.active = String(Boolean(s.s1Done));
    }
    stageEl.querySelector("#guide-s1-rows")?.classList.toggle("is-lit", Boolean(s.s1Done));
    stageEl.querySelector('[data-target="guide-imp-btn"]')?.classList.toggle("is-done", Boolean(s.s1Done));

    // Step 2 state
    const s2Idle = stageEl.querySelector('[data-s2="idle"]');
    const s2Done = stageEl.querySelector('[data-s2="done"]');
    if (s2Idle && s2Done) {
      s2Idle.dataset.active = String(!s.s2Done);
      s2Done.dataset.active = String(Boolean(s.s2Done));
    }
    stageEl.querySelector("#guide-s2-rows")?.classList.toggle("is-lit", Boolean(s.s2Done));
    stageEl.querySelector('[data-target="guide-tool-btn"]')?.classList.toggle("is-done", Boolean(s.s2Done));

    // Step 3 state
    const s3Idle = stageEl.querySelector('[data-s3="idle"]');
    const s3Done = stageEl.querySelector('[data-s3="done"]');
    if (s3Idle && s3Done) {
      s3Idle.dataset.active = String(!s.s3Done);
      s3Done.dataset.active = String(Boolean(s.s3Done));
    }
    stageEl.querySelector("#guide-s3-kpis")?.classList.toggle("is-lit", Boolean(s.s3Done));
    stageEl.querySelector('[data-target="guide-exp-btn"]')?.classList.toggle("is-done", Boolean(s.s3Done));

    if (!s._counting) {
      const empEl = stageEl.querySelector("#guide-cnt-emp");
      const sumEl = stageEl.querySelector("#guide-cnt-sum");
      if (empEl) empEl.textContent = String(s.kpiEmp || 0);
      if (sumEl) sumEl.textContent = String(s.kpiSum || 0);
    }
  };

  const runSingleStep = async (act, stepIdx) => {
    await act.snap({
      step: stepIdx,
      s0Done: false,
      s1Done: false,
      s2Done: false,
      s3Done: false,
      kpiEmp: stepIdx === 3 ? 0 : 128,
      kpiSum: stepIdx === 3 ? 0 : 23,
      _counting: false,
    });
    await act.wait(360);

    if (stepIdx === 0) {
      await act.enter("guide-dl-btn");
      await act.wait(150);
      await act.click();
      await act.set({ s0Done: true });
      await act.move({ x: 540, y: 270 }, { duration: 460 });
      await act.wait(1850);
    } else if (stepIdx === 1) {
      await act.enter("guide-imp-btn");
      await act.wait(150);
      await act.click();
      await act.set({ s1Done: true });
      await act.move({ x: 540, y: 270 }, { duration: 460 });
      await act.wait(1850);
    } else if (stepIdx === 2) {
      await act.enter("guide-tool-btn");
      await act.wait(150);
      await act.click();
      await act.set({ s2Done: true });
      await act.move({ x: 540, y: 270 }, { duration: 460 });
      await act.wait(1850);
    } else {
      await act.set({ _counting: true });
      await Promise.all([
        act.count("#guide-cnt-emp", 128, { from: 0, duration: 540 }),
        act.count("#guide-cnt-sum", 23, { from: 0, duration: 540 }),
        act.enter("guide-exp-btn"),
      ]);
      await act.set({ kpiEmp: 128, kpiSum: 23, _counting: false });
      await act.wait(140);
      await act.click();
      await act.set({ s3Done: true });
      await act.move({ x: 540, y: 270 }, { duration: 460 });
      await act.wait(2000);
    }
  };

  const controller = mountStage(fitEl, {
    width: 600,
    height: 316,
    initial: GUIDE_INITIAL,
    poster: GUIDE_POSTER,
    rest: { x: 540, y: 270 },
    applyState,
    script: async act => {
      if (!autoCycle) {
        await runSingleStep(act, startStep);
        await act.wait(900);
        return;
      }
      for (let offset = 0; offset < 4; offset++) {
        const idx = (startStep + offset) % 4;
        await runSingleStep(act, idx);
      }
    },
  });

  const toggleBtn = document.getElementById("btn-guide-toggle");
  const jumpToStep = idx => {
    startStep = ((idx % 4) + 4) % 4;
    autoCycle = false;
    if (toggleBtn) toggleBtn.textContent = "恢复四步连播";
    controller?.replay();
  };

  document.querySelectorAll("[data-guide-step]").forEach(btn => {
    btn.addEventListener("click", () => jumpToStep(Number(btn.dataset.guideStep)));
  });

  document.getElementById("btn-guide-prev")?.addEventListener("click", () => {
    const activeEl = document.querySelector(".guide-step-item.is-active");
    const cur = activeEl ? Number(activeEl.dataset.guideStep) : startStep;
    jumpToStep(cur - 1);
  });

  document.getElementById("btn-guide-next")?.addEventListener("click", () => {
    const activeEl = document.querySelector(".guide-step-item.is-active");
    const cur = activeEl ? Number(activeEl.dataset.guideStep) : startStep;
    jumpToStep(cur + 1);
  });

  toggleBtn?.addEventListener("click", () => {
    if (!autoCycle) {
      autoCycle = true;
      toggleBtn.textContent = "暂停连播";
      controller?.replay();
    } else {
      const nowPlaying = controller?.toggle();
      toggleBtn.textContent = nowPlaying ? "暂停连播" : "继续连播";
    }
  });

  if (typeof onSeedPlay === "function") {
    document.getElementById("btn-guide-seed-top")?.addEventListener("click", onSeedPlay);
    document.getElementById("btn-guide-seed-card")?.addEventListener("click", onSeedPlay);
  }

  return controller;
}
