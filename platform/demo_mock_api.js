/* 100% 静态虚拟数据演示拦截器（无后端、无真实数据） */
(function initStaticDemoMock() {
  const realFetch = window.fetch.bind(window);
  let _dataPromise = null;
  function loadDemoData() {
    if (!_dataPromise) {
      _dataPromise = realFetch("./platform/demo_data.json?v=20261211c").then(r => r.json());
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

    if (p === "/api/platform/employee-search") {
      const qStr = (q.get("q") || "").trim().toLowerCase();
      const center = (q.get("center") || "all").toLowerCase();
      const limit = Math.min(200, Math.max(10, Number(q.get("limit") || 60)));
      const baseList = curCity === "beijing"
        ? demo.employees
        : demo.employees.filter(e => e.centerCity === curCity);
      const cityCounts = { chengdu: 0, nantong: 0, wuhan: 0 };
      for (const e of baseList) {
        if (cityCounts[e.centerCity] !== undefined) cityCounts[e.centerCity]++;
      }
      const filtered = baseList.filter(e => {
        if (center && center !== "all" && e.centerCity !== center) return false;
        if (!qStr) return true;
        return [e.id, e.name, e.deptL3, e.deptL4, e.deptL5, e.centerLabel, e.level]
          .some(v => String(v || "").toLowerCase().includes(qStr));
      });
      const items = filtered.slice(0, limit).map((e, idx) => ({
        emp_id: e.id,
        name: e.name,
        city: e.centerCity,
        city_label: e.centerLabel,
        queue: e.deptL5 || e.deptL4,
        dept: e.deptL3,
        table_count: 9 + (idx % 4),
      }));
      return jsonResp({
        ok: true,
        query: q.get("q") || "",
        total_employees: baseList.length,
        active_count: baseList.length,
        active_people: baseList.length,
        city_counts: cityCounts,
        items,
      });
    }

    if (p === "/api/platform/employee-360") {
      const eid = (q.get("emp_id") || "").toUpperCase();
      const hit = demo.employees.find(e => e.id.toUpperCase() === eid) || demo.employees[0];
      const seed = Number(String(hit.id).replace(/\D/g, "")) || 10001;
      const isOut = String(hit.employeeType || "").includes("外包");
      const sal = Number(hit.monthlySalary) || 7800;
      const hireYr = Number((hit.hireDate || "2023-06-01").slice(0, 4)) || 2023;
      const tenureYr = Math.max(0.2, (2026.95 - hireYr)).toFixed(1) + "年";
      const schools = ["四川大学(示例)", "西南财经大学(示例)", "南通大学(示例)", "武汉理工大学(示例)", "华中师范大学(示例)"];
      const majors = ["工商管理", "旅游管理", "汉语言文学", "电子商务", "人力资源管理"];
      const riskBadge = hit.turnoverRisk === "高" ? "黄灯关注（绩效/违纪预警）" : "绿灯正常";

      const months6 = ["2026-12", "2026-11", "2026-10", "2026-09", "2026-08", "2026-07"];
      const perfGrades = [hit.performance || "A", "A", "B", "B", "A", "B"];
      const perfRows = months6.map((m, i) => ({
        账期: m,
        绩效等级: perfGrades[i],
        绩效得分: perfGrades[i] === "S" ? 96 : perfGrades[i] === "A" ? 89 : perfGrades[i] === "B" ? 81 : 72,
        考核队列: hit.deptL4,
        考核人: hit.directManager || "区域主管(示例)",
      }));
      const mentorRows = [
        { 账期: "2026-10", 角色: "业务带教导师", 带教人数: 2, 带教评价: "优秀（虚拟示例）" },
      ];
      const ownPayRows = isOut ? [] : months6.map((m, i) => ({
        账期: m,
        基本工资: Math.round(sal * 0.62),
        绩效奖金: Math.round(sal * (0.24 + (i % 2) * 0.04)),
        津贴补贴: 450,
        应发合计: Math.round(sal * (0.95 + (i % 3) * 0.03)),
        实发合计: Math.round(sal * (0.81 + (i % 3) * 0.03)),
      }));
      const vendorPayRows = isOut ? months6.map((m, i) => ({
        账期: m,
        供应商: "示例外包服务商A",
        结算工时: 168 + (i % 3) * 4,
        应发小计: Math.round(sal * 0.92),
        管理费: 320,
        结算总计: Math.round(sal * 0.92 + 320),
      })) : [];
      const allowanceRows = [
        { 账期: "2026-12", 津贴类型: "夜班与排班补贴", 金额: 300, 状态: "已随薪发放" },
        { 账期: "2026-11", 津贴类型: "高峰期稳岗激励", 金额: 200, 状态: "已随薪发放" },
      ];
      const attMonthly = months6.map((m, i) => ({
        账期: m,
        应出勤天数: 21.75,
        实际出勤天数: i === 2 ? 20.75 : 21.75,
        迟到早退次数: i === 4 ? 1 : 0,
        请假天数: i === 2 ? 1.0 : 0,
        加班工时: 4.5 + (i % 3) * 2,
      }));
      const leaveRows = [
        { 起始日期: "2026-10-14", 结束日期: "2026-10-14", 假期类型: "年休假", 天数: 1.0, 审批状态: "已通过" },
        { 起始日期: "2026-06-05", 结束日期: "2026-06-05", 假期类型: "调休", 天数: 0.5, 审批状态: "已通过" },
      ];
      const mobilityRows = [
        { 生效日期: "2026-09-01", 异动类型: "职级晋升 / 调薪", 原部门或岗位: `${hit.deptL4} · 专员`, 新部门或岗位: `${hit.deptL4} · ${hit.position}`, 备注: "窗口期评审通过（虚拟示例）" },
        { 生效日期: "2025-07-01", 异动类型: "队列轮岗", 原部门或岗位: `${hit.deptL3} · 综合组`, 新部门或岗位: `${hit.deptL5}`, 备注: "跨技能培养" },
      ];
      const erEvents = hit.turnoverRisk === "高"
        ? [{ 日期: "2026-11-18", 类型: "黄灯预警", 级别: "一般关注", 摘要: "连续两月绩效波动，已安排主管 1v1 辅导跟进（虚拟示例）", 状态: "跟进中" }]
        : [{ 日期: "2026-08-10", 类型: "合规核验", 级别: "正常", 摘要: "年度劳动合同与考勤合规复核通过（虚拟示例）", 状态: "已归档" }];

      const timeline = [
        { date: "2026-12-01", cat: "comp", tone: "teal", badge: "薪酬", title: `2026-12 月度薪酬核算完成`, detail: `月度应发约 ¥${sal.toLocaleString()}（虚拟示例）`, source: "S15 薪酬月报" },
        { date: "2026-11-15", cat: "honor", tone: "blue", badge: "绩效", title: `月度绩效评定：${perfGrades[0]} 档`, detail: `考核队列 ${hit.deptL4}，综合表现稳健`, source: "S38 绩效明细" },
        { date: "2026-09-01", cat: "role", tone: "purple", badge: "晋升", title: `职级与岗位调整为 ${hit.levelCode} · ${hit.position}`, detail: `通过窗口期评估并完成定岗`, source: "S36 人才盘点" },
        { date: "2026-08-10", cat: "risk", tone: hit.turnoverRisk === "高" ? "amber" : "teal", badge: "风控", title: erEvents[0].类型, detail: erEvents[0].摘要, source: "S31 风险台账" },
        { date: hit.hireDate || "2023-06-15", cat: "lifecycle", tone: "teal", badge: "入职", title: `入职 ${hit.centerLabel} · ${hit.deptL3}`, detail: `分配至 ${hit.deptL5}，用工性质：${hit.employeeType}`, source: "S03 花名册" },
      ];

      const linkedTables = [
        { code: "S03", name: "HR系统花名册", count: 12 },
        { code: "S15", name: "薪酬月报", count: 6 },
        { code: "S38", name: "绩效考核明细", count: 6 },
        { code: "S06", name: "考勤月度汇总", count: 6 },
        { code: "S36", name: "人才盘点记录", count: 1 },
        { code: "S32", name: "管理与支撑岗名单", count: 1 },
        { code: "S28", name: "架构对应表", count: 1 },
        { code: "S31", name: "风险Case台账", count: erEvents.length },
      ];

      return jsonResp({
        ok: true,
        emp_id: hit.id,
        masked: false,
        base: {
          emp_id: hit.id,
          name: hit.name,
          status: "在职",
          level: `${hit.levelCode} · ${hit.level}`,
          tenure: tenureYr,
          nature: hit.employeeType || "自有员工",
          vendor: isOut ? "示例外包服务商A" : "—",
          is_virtual: false,
          work_hour_type: "标准工时制",
          queue: hit.deptL5 || hit.deptL4,
          dept_l3: hit.deptL3,
          cost_center: `CC-${hit.centerCity.toUpperCase()}-0${1 + (seed % 5)}`,
          work_location: hit.workLocation,
          position: hit.position,
          manager: hit.directManager || "区域主管(示例)",
          director: "交付中心负责人(示例)",
          hire_date: hit.hireDate,
          education: hit.education,
          school: schools[seed % schools.length],
          major: majors[seed % majors.length],
        },
        summary: {
          table_count: linkedTables.length,
          perf_count: perfRows.length,
          latest_perf: perfRows[0]["绩效等级"],
          pay_months: ownPayRows.length + vendorPayRows.length,
          allowance_count: allowanceRows.length,
          mobility_count: mobilityRows.length,
          er_count: erEvents.length,
          risk_badge: riskBadge,
        },
        linked_tables: linkedTables,
        timeline,
        performance: { monthly: perfRows, mentor: mentorRows },
        compensation: { own: ownPayRows, vendor: vendorPayRows, allowances: allowanceRows },
        attendance: {
          monthly: attMonthly,
          daily_stats: { avg_hours: 8.1, late_cnt: 1, early_cnt: 0 },
          leaves: leaveRows,
        },
        mobility: mobilityRows,
        risk_er: { risk_badge: riskBadge, events: erEvents },
        missing_sources: [],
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
