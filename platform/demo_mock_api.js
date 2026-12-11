/* 100% 静态虚拟数据演示拦截器（无后端、无真实数据） */
(function initStaticDemoMock() {
  const realFetch = window.fetch.bind(window);
  let _dataPromise = null;
  function loadDemoData() {
    if (!_dataPromise) {
      _dataPromise = realFetch("./platform/demo_data.json").then(r => r.json());
    }
    return _dataPromise;
  }

  function jsonResp(obj, status = 200) {
    return new Response(JSON.stringify(obj), {
      status,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }

  function getCityFromUrl() {
    const sp = new URLSearchParams(location.search);
    const c = (sp.get("city") || "beijing").toLowerCase();
    return ["beijing", "chengdu", "nantong", "wuhan"].includes(c) ? c : "beijing";
  }

  function cityLabel(c) {
    return { beijing: "北京总部（三地汇总）", chengdu: "成都", nantong: "南通", wuhan: "武汉" }[c] || "北京总部（三地汇总）";
  }

  window.fetch = async function (input, init) {
    const urlStr = typeof input === "string" ? input : (input && input.url) || "";
    let u;
    try {
      u = new URL(urlStr, location.origin);
    } catch (_) {
      return realFetch(input, init);
    }
    if (!u.pathname.startsWith("/api/")) {
      return realFetch(input, init);
    }
    const p = u.pathname;
    const q = u.searchParams;
    const demo = await loadDemoData();
    const curCity = getCityFromUrl();
    const reqPeriod = q.get("period") || demo.periods.active || "2026-12";
    const effSlice = curCity === "beijing" ? (q.get("city_slice") || "all") : curCity;

    if (p === "/api/platform/bootstrap") {
      const isHq = curCity === "beijing";
      const access = {
        username: "preview_guest",
        city: curCity,
        city_label: cityLabel(curCity),
        cities: demo.cities,
        role: "hrbp",
        role_label: "演示访客 · 虚拟数据",
        can_write: false,
        can_export_data: false,
        can_manage_accounts: false,
        is_super_admin: false,
        is_hq_view: isHq,
        demo: true,
        demo_presenter: false,
      };
      const visTools = (demo.tools || []).filter(t =>
        isHq || !Array.isArray(t.cities) || t.cities.includes(curCity)
      );
      return jsonResp({
        ok: true,
        access,
        calendar: { today: "2026-12-11", att_period: "2026-12", perf_month: "2026-12", natural_month: "2026-12", day_type: "工作日" },
        periods: { active: reqPeriod, stored: demo.periods.stored, options: demo.periods.options },
        nodes: demo.nodes,
        edges: [],
        tools: visTools,
        boards: [],
        board_live: {},
        boards_live: { BD_ER_1: { chart: { red_cnt: 3, yellow_cnt: 46, green_cnt: 0, maternity_cnt: 85 } } },
        hq_city_counts: {
          chengdu: { label: "成都", period: "2026-12", lit: 16, total: 16 },
          nantong: { label: "南通", period: "2026-12", lit: 16, total: 16 },
          wuhan: { label: "武汉", period: "2026-12", lit: 16, total: 16 },
        },
        talent_summary: { has_data: true, count: demo.employees.length, period: "2026-12" },
        storage: { imported_tables: 16, derived_tables: 4, imported_rows: 12860 },
        auto_folder: { enabled: false, watch_root: "在线虚拟演示模式（无本地文件读取）", synced_files: 0, total_rows: 0 },
      });
    }

    if (p === "/api/platform/work-dashboard") {
      const base = JSON.parse(JSON.stringify(demo.work[effSlice] || demo.work.all));
      base.can_slice = curCity === "beijing";
      base.active_slice = effSlice;
      if (reqPeriod && reqPeriod !== "2026-12" && !reqPeriod.endsWith("ALL") && reqPeriod !== "all") {
        base.rec.rec_month = reqPeriod;
      }
      return jsonResp(base);
    }

    if (p === "/api/platform/present-data") {
      const sl = curCity === "beijing" ? "all" : curCity;
      return jsonResp(JSON.parse(JSON.stringify(demo.present[sl] || demo.present.all)));
    }

    if (p === "/api/platform/talent-archive") {
      const emps = curCity === "beijing"
        ? demo.employees
        : demo.employees.filter(e => e.centerCity === curCity);
      return jsonResp({
        ok: true,
        city: curCity,
        city_label: cityLabel(curCity),
        period: reqPeriod === "all" || reqPeriod.endsWith("ALL") ? "2026-12" : reqPeriod,
        requested_period: reqPeriod,
        stored_periods: demo.periods.stored,
        has_data: true,
        is_demo_preview: true,
        source: "在线虚拟示例库（100% 脱敏虚拟数据）",
        updated_at: "2026-12-11",
        employees: emps,
        org_nodes: [],
        period_cost_history: [],
      });
    }

    if (p === "/api/platform/employee-360") {
      const eid = q.get("emp_id") || "";
      const hit = demo.employees.find(e => e.id === eid) || demo.employees[0];
      return jsonResp({
        ok: true,
        employee: hit,
        summary: {
          emp_id: hit.id, name: hit.name, city: hit.centerLabel,
          dept_l3: hit.deptL3, dept_l4: hit.deptL4, level: hit.level,
          status: "在职", hire_date: hit.hireDate,
        },
        timeline: [
          { date: hit.hireDate, type: "入职", title: `入职 ${hit.centerLabel} · ${hit.deptL4}` },
          { date: "2026-09-01", type: "绩效", title: `2026H1 绩效评定：${hit.performance || "B"}（虚拟演示）` },
        ],
      });
    }

    if (p === "/api/platform/node") {
      const code = (q.get("code") || "S03").toUpperCase();
      const rows = demo.employees.slice(0, 30).map((e, i) => ({
        _row_id: i + 1,
        工号: e.id, 姓名: e.name, 城市: e.centerLabel,
        三级部门: e.deptL3, 四级部门: e.deptL4, 职级: e.level, 在职状态: "在职",
      }));
      return jsonResp({
        ok: true, code, period: reqPeriod, total: rows.length, page: 1, page_size: 50,
        columns: ["工号", "姓名", "城市", "三级部门", "四级部门", "职级", "在职状态"],
        rows, snapshots: [],
      });
    }

    if (p === "/api/platform/embedded-tool") {
      const tid = (q.get("id") || "T06").toUpperCase();
      const tObj = (demo.tools || []).find(t => t.id === tid) || { id: tid, name: `${tid} 工具工作台`, scene: "在线演示模式", saved_hours_month: 8 };
      const frameUrl = `./platform/tool_demo_frame.html?id=${encodeURIComponent(tObj.id)}&name=${encodeURIComponent(tObj.name)}&scene=${encodeURIComponent(tObj.scene || "")}&save=${encodeURIComponent(tObj.saved_hours_month || 8)}`;
      return jsonResp({
        ok: true, id: tObj.id, name: tObj.name, running: true, url: frameUrl, badge: "在线虚拟演示",
      });
    }

    if (p === "/api/platform/run-tool") {
      const rows = demo.employees.slice(0, 15).map((e, i) => ({
        _row_id: i + 1,
        工号: e.id, 姓名: e.name, 城市: e.centerLabel,
        部门: e.deptL4, 职级: e.level, 核验结果: i % 5 === 0 ? "待复核（虚拟示例）" : "通过（虚拟示例）",
      }));
      return jsonResp({
        ok: true, period: reqPeriod, total: rows.length,
        summary: "已完成虚拟数据示例运行（共 15 条示例结果）",
        columns: ["工号", "姓名", "城市", "部门", "职级", "核验结果"],
        rows,
      });
    }

    if (p === "/api/platform/auto-folder-status") {
      return jsonResp({ ok: true, enabled: false, watch_root: "在线虚拟演示模式", synced_files: 0, total_rows: 0 });
    }

    return jsonResp({ ok: true, demo_readonly: true, message: "在线演示预览模式仅支持浏览，不支持写入修改。" });
  };
})();
