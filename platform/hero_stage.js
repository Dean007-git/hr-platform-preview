/* ==========================================================================
   HR 平台首页微缩产品舞台 (Built with Stageshow Vanilla Kit)
   构图：Corner Bleed 主窗口 + 跨界左侧边栏的下游派生回执卫星卡 (Satellite)
   叙事（4 拍约 11.5 秒循环）：
     1. 识别并点击纠偏表头别名（员工编号 → 工号）
     2. 点击「一键导入入库」写入 hr_dw.db，行状态级联点亮
     3. 连线脉冲传导至左侧卫星卡，滚动点亮 128 条下游汇总与看板
     4. 定格展示 2.2 秒后平顺复位，无跳帧接缝；支持暂停定格海报帧与重播
   ========================================================================== */

import { mountStage, ssBar, ssCursorHtml, animateCount } from "./stageshow.js";

const INITIAL_STATE = {
  aliasFixed: false,
  imported: false,
  row0Ready: false,
  row1Ready: false,
  derived: false,
  count: 0,
};

// 海报静帧（用于 prefers-reduced-motion 或用户点击暂停时定格在高光结果帧）
const POSTER_STATE = {
  aliasFixed: true,
  imported: true,
  row0Ready: true,
  row1Ready: true,
  derived: true,
  count: 128,
};

export function renderHeroStageHtml(boot) {
  const realRowsCount = Number(boot?.kpis?.imported_rows_total) || 128;
  const targetCount = realRowsCount > 0 ? realRowsCount : 128;

  return `
    <div class="hero-stage-wrap" data-target-count="${targetCount}">
      <div class="ss-fit hr-hero-fit" id="hr-hero-stage-fit">
        <div class="ss-stage hr-hero-stage" role="img" aria-label="中央数据库模板预检入库并自动派生汇总看板流程演示">
          <div class="ss-ground"></div>

          <!-- 播放/暂停小控件 -->
          <div class="ss-ctrl-bar">
            <button type="button" class="ss-ctrl-btn" id="btn-stage-toggle" title="暂停或继续播放产品演示">
              <span id="lbl-stage-toggle">暂停定格</span>
            </button>
          </div>

          <!-- Hero 主窗口：左上留出呼吸间距，右侧与底部自然出血裁切 (Corner Bleed) -->
          <div class="ss-win hr-stage-win" id="hr-stage-win">
            <div class="ss-win-bar">
              <div class="ss-win-dots" aria-hidden="true"><span></span><span></span><span></span></div>
              <div class="ss-win-title">中央数据库 · S03 HR系统花名册</div>
              <span class="hr-stage-ver">自动留存备份</span>
            </div>

            <div class="hr-stage-body">
              <!-- 左侧纯骨架导航栏：承载跨界卫星卡遮挡，不放真实文字避免抢戏 -->
              <div class="hr-stage-side" aria-hidden="true">
                <div class="hr-side-item is-active">${ssBar("76%", 6, 4)}</div>
                <div class="hr-side-item">${ssBar("58%", 5, 2)}</div>
                <div class="hr-side-item">${ssBar("68%", 5, 2)}</div>
                <div class="hr-side-item">${ssBar("50%", 5, 2)}</div>
                <div class="hr-side-item">${ssBar("64%", 5, 2)}</div>
              </div>

              <!-- 右侧主操作区：所有真实文字均严格处于裁切线内侧 -->
              <div class="hr-stage-main">
                <div class="hr-precheck-bar">
                  <button type="button" class="hr-alias-chip" data-target="fix-alias" data-cursor="hand" data-aim-x="0.86" data-aim-y="0.54" tabindex="-1">
                    <span class="ss-states">
                      <span class="hr-chip-warn" data-state-alias="raw" data-active="true">表头匹配：员工编号 → 工号</span>
                      <span class="hr-chip-ok" data-state-alias="fixed" data-active="false">✓ 工号列名已对齐</span>
                    </span>
                  </button>

                  <button type="button" class="hr-import-btn" data-target="import-btn" data-cursor="hand" data-aim-x="0.84" data-aim-y="0.56" tabindex="-1">
                    <span class="ss-states">
                      <span data-state-imp="idle" data-active="true">导入数据库</span>
                      <span data-state-imp="done" data-active="false">✓ 已存入本机库</span>
                    </span>
                  </button>
                </div>

                <!-- 表格预览区：2 行真实业务锚点 + 底部错落骨架条渐隐出血 -->
                <div class="hr-stage-rows ss-fade-b" style="--ss-fade:38px">
                  <div class="hr-stage-row" data-row-idx="0">
                    <span class="hr-row-dot"></span>
                    <span class="hr-row-code">Q10248</span>
                    <span class="hr-row-dept">客服一队</span>
                    ${ssBar("52px", 6, 2)}
                    <span class="hr-row-tag">在册</span>
                  </div>
                  <div class="hr-stage-row" data-row-idx="1">
                    <span class="hr-row-dot"></span>
                    <span class="hr-row-code">Q10319</span>
                    <span class="hr-row-dept">机酒专席</span>
                    ${ssBar("40px", 6, 2)}
                    <span class="hr-row-tag">在册</span>
                  </div>
                  <div class="hr-stage-row is-filler" aria-hidden="true">
                    <span class="hr-row-dot"></span>
                    ${ssBar("46px", 6, 2)}
                    ${ssBar("62px", 6, 2)}
                    ${ssBar("48px", 6, 1)}
                    ${ssBar("38px", 6, 2)}
                  </div>
                  <div class="hr-stage-row is-filler" aria-hidden="true">
                    <span class="hr-row-dot"></span>
                    ${ssBar("42px", 6, 2)}
                    ${ssBar("54px", 6, 2)}
                    ${ssBar("58px", 6, 1)}
                    ${ssBar("36px", 6, 1)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 联动脉冲导线 -->
          <svg class="hr-stage-connector" viewBox="0 0 556 248" fill="none" aria-hidden="true">
            <path class="hr-conn-base" d="M 210 92 C 168 92, 148 102, 128 118" />
            <path class="hr-conn-pulse" id="hr-conn-pulse" d="M 210 92 C 168 92, 148 102, 128 118" />
            <circle class="hr-conn-dot" id="hr-conn-dot" cx="128" cy="118" r="3.5" />
          </svg>

          <!-- 跨界卫星卡 (Satellite)：跨坐主窗口左缘骨架区，承接汇总结果 -->
          <div class="ss-satellite hr-stage-sat" id="hr-stage-sat">
            <div class="hr-sat-head">
              <span class="ss-states">
                <span class="hr-sat-pill is-wait" data-sat-state="wait" data-active="true">等待导入</span>
                <span class="hr-sat-pill is-live" data-sat-state="live" data-active="false">汇总表已更新</span>
              </span>
            </div>
            <div class="hr-sat-metric">
              <span class="ss-count hr-sat-num" id="hr-stage-count">0</span>
              <span class="hr-sat-unit">条记录</span>
            </div>
          </div>

          ${ssCursorHtml()}
        </div>
      </div>
    </div>
  `;
}

export function initHeroStage() {
  const fitEl = document.getElementById("hr-hero-stage-fit");
  if (!fitEl) return null;

  const wrapEl = fitEl.closest(".hero-stage-wrap");
  const targetCount = Number(wrapEl?.dataset.targetCount) || 128;
  const poster = { ...POSTER_STATE, count: targetCount };

  const applyState = (stageEl, s) => {
    // 1. Alias precheck pill morph
    const rawAlias = stageEl.querySelector('[data-state-alias="raw"]');
    const fixedAlias = stageEl.querySelector('[data-state-alias="fixed"]');
    if (rawAlias && fixedAlias) {
      rawAlias.dataset.active = String(!s.aliasFixed);
      fixedAlias.dataset.active = String(Boolean(s.aliasFixed));
    }
    stageEl.querySelector(".hr-alias-chip")?.classList.toggle("is-fixed", Boolean(s.aliasFixed));

    // 2. Primary import button morph
    const impIdle = stageEl.querySelector('[data-state-imp="idle"]');
    const impDone = stageEl.querySelector('[data-state-imp="done"]');
    if (impIdle && impDone) {
      impIdle.dataset.active = String(!s.imported);
      impDone.dataset.active = String(Boolean(s.imported));
    }
    stageEl.querySelector(".hr-import-btn")?.classList.toggle("is-done", Boolean(s.imported));

    // 3. Staggered row indicators
    stageEl.querySelector('[data-row-idx="0"]')?.classList.toggle("is-ready", Boolean(s.row0Ready));
    stageEl.querySelector('[data-row-idx="1"]')?.classList.toggle("is-ready", Boolean(s.row1Ready));

    // 4. Satellite & connector state
    const satWait = stageEl.querySelector('[data-sat-state="wait"]');
    const satLive = stageEl.querySelector('[data-sat-state="live"]');
    if (satWait && satLive) {
      satWait.dataset.active = String(!s.derived);
      satLive.dataset.active = String(Boolean(s.derived));
    }
    stageEl.querySelector("#hr-stage-sat")?.classList.toggle("is-active", Boolean(s.derived));
    stageEl.querySelector("#hr-conn-pulse")?.classList.toggle("is-active", Boolean(s.derived));
    stageEl.querySelector("#hr-conn-dot")?.classList.toggle("is-active", Boolean(s.derived));

    const cntEl = stageEl.querySelector("#hr-stage-count");
    if (cntEl && typeof s.count === "number" && !s._animatingCount) {
      cntEl.textContent = s.count.toLocaleString("zh-CN");
    }
  };

  const controller = mountStage(fitEl, {
    width: 556,
    height: 248,
    initial: INITIAL_STATE,
    poster,
    rest: { x: 506, y: 214 },
    applyState,
    script: async act => {
      await act.wait(550);

      // Beat 1: 光标从边缘弧线入场，点击纠偏表头别名
      await act.enter("fix-alias");
      await act.wait(160);
      await act.click();
      await act.set({ aliasFixed: true });
      await act.wait(420);

      // Beat 2: 浅弧线移至「一键导入入库」点击写入 hr_dw.db，两行记录错落点亮
      await act.click("import-btn");
      await act.set({ imported: true });
      await act.stagger(["row0Ready", "row1Ready"], async key => {
        await act.set({ [key]: true });
      }, 75);
      await act.wait(220);

      // Beat 3: 连线脉冲激活跨界卫星卡，数字平滑滚动至目标条数，光标退至空白停驻位
      await act.set({ derived: true, _animatingCount: true });
      const countTask = act.count("#hr-stage-count", targetCount, { from: 0, duration: 640 });
      const moveRestTask = act.move({ x: 506, y: 214 }, { duration: 520 });
      await Promise.all([countTask, moveRestTask]);
      await act.set({ count: targetCount, _animatingCount: false });

      // Beat 4: 定格展示完整收益帧 2.3s，随后按逆序柔和复位形成无缝闭环
      await act.wait(2300);
      await act.set({ derived: false, _animatingCount: false, count: 0 });
      await act.wait(70);
      await act.set({ row1Ready: false, row0Ready: false });
      await act.wait(70);
      await act.set({ imported: false, aliasFixed: false });
      await act.wait(450);
    },
  });

  const toggleBtn = document.getElementById("btn-stage-toggle");
  const toggleLbl = document.getElementById("lbl-stage-toggle");
  if (toggleBtn && controller) {
    if (!controller.isPlaying && toggleLbl) {
      toggleLbl.textContent = "播放演示";
    }
    toggleBtn.addEventListener("click", e => {
      e.stopPropagation();
      const nowPlaying = controller.toggle();
      if (toggleLbl) {
        toggleLbl.textContent = nowPlaying ? "暂停定格" : "重播演示";
      }
    });
  }

  return controller;
}
