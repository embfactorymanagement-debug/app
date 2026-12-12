(function () {
  "use strict";

  // ---------- helpers ----------
  const BN = { "0":"০","1":"১","2":"২","3":"৩","4":"৪","5":"৫","6":"৬","7":"৭","8":"৮","9":"৯" };
  const bn = (x) => String(x).replace(/[0-9]/g, d => BN[d]);
  const fmt = (n) => bn(Number(n).toLocaleString("en-US"));
  const money = (n) => {
    const s = fmt(Math.abs(n).toFixed(2).replace(/\.00$/, ""));
    return n < 0 ? "−" + s : s;
  };
  const cls = (n) => n > 0 ? "pos" : n < 0 ? "neg" : "zero";
  // money in integer paisa internally
  const roundHalfUpPaisa = (x) => Math.round(x);
  const toPaisa = (taka) => Math.round(taka * 100);
  const billPaisa = (stitches, ratePer1000Paisa) => roundHalfUpPaisa(stitches * ratePer1000Paisa / 1000);
  const absenceDeduction = (salary, days) => Math.round(salary / 30 * days);
  const toast = (msg) => {
    const t = document.getElementById("toast");
    t.textContent = msg; t.style.display = "block";
    clearTimeout(toast._t); toast._t = setTimeout(() => t.style.display = "none", 3000);
  };
  const $ = (id) => document.getElementById(id);

  // ---------- sample data ----------
  const staff = [
    { id: 1, code: "EMP001", name: "করিম উদ্দিন",   desig: "অপারেটর",        shift: "দিন",  salary: 14000, mobile: "01711000001", advance: 0 },
    { id: 2, code: "EMP002", name: "রফিকুল ইসলাম",  desig: "অপারেটর",        shift: "দিন",  salary: 13500, mobile: "01711000002", advance: 0 },
    { id: 3, code: "EMP003", name: "সুমন মিয়া",     desig: "হেলপার",          shift: "দিন",  salary: 9000,  mobile: "01711000003", advance: 2000 },
    { id: 4, code: "EMP004", name: "নাসির আহমেদ",   desig: "হেলপার",          shift: "রাত",  salary: 9000,  mobile: "01711000004", advance: 0 },
    { id: 5, code: "EMP005", name: "জাহিদ হাসান",    desig: "QC ম্যানেজার",    shift: "দিন",  salary: 16000, mobile: "",            advance: 0 },
    { id: 6, code: "EMP006", name: "মাহবুব আলম",     desig: "সুপারভাইজার",     shift: "দিন",  salary: 18000, mobile: "01711000006", advance: 0 }
  ];
  const machines = [
    { no: "M01", heads: 20, active: true }, { no: "M02", heads: 15, active: true }, { no: "M03", heads: 30, active: true }, { no: "M04", heads: 40, active: true }
  ];
  const rates = { flat: 60, seq: 80, cord: 120 }; // paisa per 1000 stitches
  const rateName = { flat: "ফ্ল্যাট", seq: "সিকোয়েন্স", cord: "কর্ড" };

  // attendance per date: { id: { st: "present"|"absent"|"none", sh: "day"|"night" } }
  const TODAY = "2026-12-11";
  const attByDate = {
    "2026-12-10": { 1: { st: "present", sh: "day" }, 2: { st: "present", sh: "day" }, 3: { st: "present", sh: "day" }, 4: { st: "absent", sh: "night" }, 5: { st: "present", sh: "day" }, 6: { st: "present", sh: "day" } },
    [TODAY]: { 5: { st: "present", sh: "day" }, 6: { st: "present", sh: "day" } }
  };
  const attUnlocked = {}; // past dates the admin has approved for correction
  const attStatusOrder = ["present", "late", "absent", "leave", "none"];
  const attLabel = { present: "উপস্থিত", late: "দেরি", absent: "অনুপস্থিত", leave: "ছুটি", none: "বাকি" };

  // last 4 shifts per machine, oldest first; the last row is the current (bold) shift
  const machHist = {
    M01: [{ op: "কবির", st: 20000 }, { off: true }, { op: "কবির", st: 23000 }, { op: "আসিফ", st: 27000 }],
    M02: [{ op: "রফিকুল ইসলাম", st: 28000 }, { op: "রফিকুল ইসলাম", st: 24000 }, { op: "রফিকুল ইসলাম", st: 26000 }, { op: "রফিকুল ইসলাম", st: 30000 }],
    M03: [{ op: "মাহবুব আলম", st: 40000 }, { op: "মাহবুব আলম", st: 42000 }, { op: "মাহবুব আলম", st: 38000 }, { op: "মাহবুব আলম", st: 45000 }],
    M04: [{ op: "নাসির আহমেদ", st: 40000 }, { op: "নাসির আহমেদ", st: 38000 }, { op: "নাসির আহমেদ", st: 41000 }, { off: true }]
  };
  const histHtml = no => {
    const h = machHist[no] || [];
    return h.map((x, i) => {
      let cls = i === h.length - 1 ? "mh cur" : (i === 0 && h.length > 1 ? "mh faded" : "mh");
      if (x.off) {
        cls += " off";
        return `<div class="${cls}"><span>—</span><span>বন্ধ</span></div>`;
      }
      return `<div class="${cls}"><span>${x.op}</span><span>${fmt(x.st)}</span></div>`;
    }).join("");
  };
  // ---- demo: 1 month (1–11 Dec 2026), all 4 machines, stitches ----
  const DAY_OPS = { M01: ["কবির", "আসিফ"], M02: ["রফিকুল ইসলাম"], M03: ["মাহবুব আলম"], M04: ["নাসির আহমেদ"] };
  const NIGHT_OPS = { M01: ["আসিফ"] };
  const monthEntries = [];
  for (let d = 1; d <= 11; d++) {
    ["M01", "M02", "M03", "M04"].forEach((m, i) => {
      const ops = DAY_OPS[m];
      monthEntries.push({ date: d, mach: m, shift: "দিন", op: ops[d % ops.length], stitches: 40000 + ((d * 7 + i * 5) % 16) * 1000 });
    });
    if (d % 2 === 0) monthEntries.push({ date: d, mach: "M01", shift: "রাত", op: NIGHT_OPS.M01[0], stitches: 15000 + (d % 4) * 1000 });
  }
  const dayLabel = d => bn(d) + " ডিসে";
  // today (11 Dec) = dashboard entries
  const prodEntries = monthEntries.filter(e => e.date === 11 && e.mach !== "M04").map((e, i) => ({
    mach: e.mach, op: e.op, order: dayLabel(e.date), stitches: e.stitches,
    bill: billPaisa(e.stitches, rates.flat) / 100, sync: i % 3 === 1 ? "pending" : "ok", shift: e.shift
  }));

  const parties = [
    { id: 1, code: "P001", name: "আলফা গার্মেন্টস", mobile: "01811000001", invoiced: 150000, paid: 100000 },
    { id: 2, code: "P002", name: "বেস্ট ফ্যাশন",      mobile: "",             invoiced: 60000,  paid: 60000 },
    { id: 3, code: "P003", name: "নূর টেক্সটাইল",     mobile: "01811000003",  invoiced: 85000,  paid: 40000 }
  ];
  const ledger = {
    1: [
      { d: "০৩ ডিসেম্বর", t: "চালান", amt: 100000, bal: 100000, sms: "গেছে" },
      { d: "০৫ ডিসেম্বর", t: "চালান", amt: 50000, bal: 150000, sms: "গেছে" },
      { d: "০৮ ডিসেম্বর", t: "পেমেন্ট", amt: 50000, bal: 100000, sms: "গেছে" }
    ],
    2: [{ d: "০২ ডিসেম্বর", t: "পেমেন্ট", amt: 60000, bal: 0, sms: "মোবাইল নেই" }],
    3: [{ d: "০৪ ডিসেম্বর", t: "চালান", amt: 85000, bal: 85000, sms: "no_balance" }]
  };

  const advances = [
    { name: "জাহিদ হাসান", given: "০১ ডিসেম্বর", amt: 6000, inst: 3, bal: 6000, status: "চলমান" },
    { name: "সুমন মিয়া",   given: "১০ নভেম্বর", amt: 6000, inst: 3, bal: 2000, status: "চলমান" }
  ];

  const smsHist = [
    { d: "১১ ডিসে", to: "করিম উদ্দিন", t: "বেতন (আংশিক)", st: "গেছে", c: 0.30 },
    { d: "১০ ডিসে", to: "আলফা গার্মেন্টস", t: "পার্টি হিসাব", st: "গেছে", c: 0.60 },
    { d: "০৯ ডিসে", to: "নাসির আহমেদ", t: "বেতন (পূর্ণ)", st: "no_balance", c: 0 }
  ];
  let smsBalance = 12.00; // taka
  const SMS_COST = 0.30;

  const users = [
    { name: "আব্দুল্লাহ (মালিক)", role: "মালিক", perms: null }, // null = all
    { name: "মনিরুল (ম্যানেজার)", role: "ম্যানেজার", perms: ["attendance.enter", "production.enter", "machines.view"] },
    { name: "শাহীন (হিসাব রক্ষক)", role: "হিসাব রক্ষক", perms: ["salary.view", "salary.pay", "party.ledger", "supplier.enter", "stock.manage", "costs.manage"] }
  ];
  const permList = [
    ["attendance.enter", "হাজিরা ওঠানো"], ["production.enter", "প্রোডাকশন এন্ট্রি"],
    ["salary.view", "বেতন দেখা"], ["salary.pay", "বেতন পেমেন্ট"],
    ["party.ledger", "পার্টির চালান ও পেমেন্ট"], ["supplier.enter", "সাপ্লায়ার এন্ট্রি"],
    ["stock.manage", "মজুদ"], ["costs.manage", "প্রোডাকশন খরচ"], ["machines.view", "মেশিন দেখা"]
  ];

  const attn = [
    { id: 1, text: "বেতন পেমেন্ট ৳১৫,০০০ — নিট বেতনের (১২,৬০০) বেশি। অফলাইনে এন্ট্রি, সিঙ্কে বাতিল।", kind: "danger" },
    { id: 2, text: "হাজিরা দ্বন্দ্ব: করিম উদ্দিন (০৯ ডিসে, দিন)। দুই ফোনে ভিন্ন অবস্থা। শেষ সেভ: উপস্থিত।", kind: "warn" }
  ];

  // ---------- renderers ----------
  function renderStaff() {
    $("staffTbl").innerHTML = staff.filter(s => !s.left).map(s => `
      <tr><td>${bn(s.code.slice(3))}</td><td>${s.name}</td><td>${s.desig}</td>
      <td class="num">${money(s.salary)}</td></tr>`).join("");
  }

  const attRec = (date, id) => (attByDate[date] || {})[id];
  const attHas = (date, id) => { const r = attRec(date, id); return !!r && r.st !== "none"; };
  const attLocked = (date, id) => date !== TODAY && !attUnlocked[date] && attHas(date, id);
  const defShift = s => (s.shift === "রাত" ? "night" : "day");
  function renderAtt() {
    const date = $("attDate").value;
    const rows = staff.filter(s => !s.left);
    $("attTbl").innerHTML = rows.map(s => {
      const r = attRec(date, s.id) || { st: "none", sh: defShift(s) };
      const dis = attLocked(date, s.id) ? "disabled" : "";
      return `<tr>
        <td><div>${s.name}</div>
          <select class="sh-sel" data-shift="${s.id}" ${dis} aria-label="শিফট">
            <option value="day" ${r.sh === "day" ? "selected" : ""}>ডে শিফট</option>
            <option value="night" ${r.sh === "night" ? "selected" : ""}>নাইট শিফট</option>
          </select></td>
        <td class="num"><input type="radio" name="att-${s.id}" value="present" data-att="${s.id}" ${r.st === "present" ? "checked" : ""} ${dis}></td>
        <td class="num"><input type="radio" name="att-${s.id}" value="absent" data-att="${s.id}" ${r.st === "absent" ? "checked" : ""} ${dis}></td>
      </tr>`;
    }).join("");
    const anyLocked = rows.some(s => attLocked(date, s.id));
    $("attReqBtn").hidden = !anyLocked;
    $("attMsg").textContent = anyLocked ? "এই তারিখের হাজিরা লক করা। বদলাতে অনুরোধ পাঠান।" : "";
  }

  function renderSalary() {
    $("salTbl").innerHTML = staff.filter(s => !s.left).map(s => {
      const absDays = s.id === 4 ? 2 : (s.id === 2 ? 1 : 0);
      const absDed = absenceDeduction(s.salary, absDays);
      const advDed = s.advance > 0 ? Math.min(2000, s.advance) : 0;
      const ded = absDed + advDed;
      const net = s.salary - ded;
      return `<tr>
        <td>${s.name}</td>
        <td class="num">${money(s.salary)}</td>
        <td class="num neg">${ded ? "−" + money(ded) : "০"}</td>
        <td class="num pos">${money(net)}</td>
        <td><button class="btn small" data-pay="${s.id}" data-net="${net}">পেমেন্ট</button></td>
      </tr>`;
    }).join("");
  }

  function renderAdv() {
    $("advStaff").innerHTML = staff.filter(s => !s.left).map(s => `<option value="${s.id}">${s.name}</option>`).join("");
    $("advTbl").innerHTML = advances.map(a => `<tr>
      <td>${a.name}</td><td>${a.given}</td><td class="num">${money(a.amt)}</td>
      <td class="num">${money(Math.round(a.amt / a.inst))}</td>
      <td class="num">${money(a.bal)}</td><td><span class="pill ok">${a.status}</span></td></tr>`).join("");
    updAdvMonthly();
  }
  function updAdvMonthly() {
    const amt = Number($("advAmt").value) || 0, inst = Number($("advInst").value) || 1;
    $("advMonthly").textContent = money(Math.round(amt / inst));
  }

  function fmtDateBn(iso) {
    const [y, mo, d] = (iso || "").split("-").map(Number);
    if (!y) return "—";
    const months = ["জানু", "ফেব্রু", "মার্চ", "এপ্রি", "মে", "জুন", "জুলাই", "আগ", "সেপ্টে", "অক্টো", "নভে", "ডিসে"];
    return bn(d) + " " + months[mo - 1];
  }
  function renderProdSelects() {
    $("pMach").innerHTML = machines.filter(m => m.active !== false).map(m => `<option value="${m.no}">${m.no}</option>`).join("");
    const ops = staff.filter(s => !s.left && s.desig === "অপারেটর").map(s => `<option>${s.name}</option>`).join("");
    $("pOp").innerHTML = ops;
    $("pHelp").innerHTML = `<option value="">নো হেল্পার</option>` + staff.filter(s => !s.left && s.desig === "হেলপার").map(s => `<option>${s.name}</option>`).join("");
    updProdCalc();
  }
  function updProdCalc() {
    const m = machines.find(x => x.no === $("pMach").value) || machines[0];
    const total = Number($("pSt").value) || 0;
    const bill = billPaisa(total, rates.flat) / 100;
    $("pTotal").textContent = fmt(total);
    $("pBill").textContent = money(bill);
  }
  // this month's total per machine (sample, stitches)
  function renderMonth() {
    $("monthTbl").innerHTML = machines.map(m => m.no).map(no => {
      const es = monthEntries.filter(e => e.mach === no);
      const tot = es.reduce((a, e) => a + e.stitches, 0);
      const ops = [...new Set(es.map(e => e.op))].join(", ") || "—";
      return `<tr id="mrow-${no}"><td><b>${no}</b></td><td>${ops}</td><td class="num pos">${lakh(tot)}</td></tr>`;
    }).join("");
    $("monthDetail").innerHTML = monthEntries.map(e => `<tr>
      <td>${dayLabel(e.date)}</td><td>${e.mach}</td><td>${e.shift}</td><td>${e.op}</td><td class="num">${fmt(e.stitches)}</td></tr>`).join("");
  }
  function renderProdList() {
    renderMonth();
    $("prodTbl").innerHTML = prodEntries.map(e => `<tr>
      <td>${e.mach}</td><td>${e.op}</td><td>${bn(e.order)}</td>
      <td class="num">${fmt(e.stitches)}</td><td class="num pos">${money(e.bill)}</td>
      <td>${e.sync === "ok" ? "<span class='pill ok'>সিঙ্ক হয়েছে</span>" : "<span class='pill pending'>সিঙ্ক হয়নি</span>"}</td></tr>`).join("");
  }

  function renderRates() {
    const st = Number($("rcSt").value) || 0;
    $("rcBill").textContent = money(billPaisa(st, rates.flat) / 100);
  }

  function renderParty() {
    let totDue = 0;
    $("partyTbl").innerHTML = parties.map(p => {
      const due = p.invoiced - p.paid; totDue += due;
      return `<tr><td class="hide-m">${bn(p.code.slice(1))}</td><td>${p.name}</td>
        <td class="hide-m">${p.mobile ? bn(p.mobile) : "<span class='muted'>নেই</span>"}</td>
        <td class="num">${money(p.invoiced)}</td><td class="num">${money(p.paid)}</td>
        <td class="num ${due > 0 ? "neg" : "zero"}">${money(due)}</td>
        <td><button class="btn small secondary" data-ledger="${p.id}">খতিয়ান</button></td></tr>`;
    }).join("");
    $("partySel").innerHTML = parties.map(p => `<option value="${p.id}">${p.name}</option>`).join("");
  }
  function renderLedger(pid) {
    const p = parties.find(x => x.id === pid);
    $("ledgerTitle").textContent = "খতিয়ান — " + p.name;
    const rows = ledger[pid] || [];
    $("ledgerTbl").innerHTML = rows.length ? rows.map(r => {
      const smsTag = r.sms === "গেছে" ? "<span class='pill ok'>গেছে</span>" :
                     r.sms === "মোবাইল নেই" ? "<span class='pill'>SMS যায়নি: মোবাইল নেই</span>" :
                     "<span class='pill bad'>no_balance</span>";
      return `<tr><td>${r.d}</td><td>${r.t}</td><td class="num">${money(r.amt)}</td><td class="num">${money(r.bal)}</td><td>${smsTag}</td></tr>`;
    }).join("") : "<tr><td colspan='5' class='muted'>কোনো এন্ট্রি নেই</td></tr>";
  }

  function renderSms() {
    $("smsBal").textContent = fmt(smsBalance.toFixed(2)) + " টাকা";
    $("smsCnt").textContent = fmt(Math.floor(smsBalance / SMS_COST));
    $("smsTbl").innerHTML = smsHist.map(h => `<tr><td>${h.d}</td><td>${h.to}</td><td>${h.t}</td>
      <td>${h.st === "গেছে" ? "<span class='pill ok'>গেছে</span>" : "<span class='pill bad'>no_balance</span>"}</td>
      <td class="num">${money(h.c)}</td></tr>`).join("");
    const low = smsBalance < 5;
    document.querySelector("#sec-dash .notice").style.display = low ? "block" : "none";
    document.querySelector("#sec-dash .notice").textContent =
      "SMS ব্যালেন্স কম: মাত্র " + fmt(Math.floor(smsBalance / SMS_COST)) + "টি SMS বাকি (ব্যালেন্স " + fmt(smsBalance.toFixed(2)) + " টাকা)। রিচার্জ করুন।";
  }

  function renderUsers() {
    $("permTbl").innerHTML = users.map((u, i) => `<div class="perm-card">
      <div class="perm-head"><b>${u.name}</b><span class="hint">${u.role}</span></div>
      <div class="perm-grid">` + permList.map(p => {
        const has = u.perms === null || u.perms.includes(p[0]);
        const disabled = u.perms === null ? "disabled" : "";
        return `<label class="perm-item"><input type="checkbox" ${has ? "checked" : ""} ${disabled} data-perm="${i}|${p[0]}"><span>${p[1]}</span></label>`;
      }).join("") + `</div></div>`).join("");
  }

  function renderAttn() {
    const list = attn.map(a => `<div class="notice ${a.kind === "danger" ? "danger" : "warn"}">
      <div>${a.text}</div>
      <div class="toolbar" style="margin:8px 0 0"><button class="btn small" data-accept="${a.id}">গ্রহণ করুন</button>
      <button class="btn small ghost" data-reject="${a.id}">বাতিল করুন (নোটসহ)</button></div></div>`).join("");
    $("attnList").innerHTML = list || "<p class='muted'>কিছু নেই।</p>";
    $("attnCount").textContent = attn.length;
  }

  // ---------- navigation ----------
  function show(sec) {
    if (document.body.classList.contains("staff-mode")) sec = "me";
    document.querySelectorAll(".section").forEach(s => s.classList.remove("show"));
    document.getElementById("sec-" + sec).classList.add("show");
    document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("active", b.dataset.sec === sec));
    markActive(sec);
    window.scrollTo({ top: 0 });
  }
  document.getElementById("nav").addEventListener("click", e => {
    const b = e.target.closest("button[data-sec]"); if (b) show(b.dataset.sec);
  });
  document.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => show(b.dataset.go)));
  document.querySelectorAll("[data-toast]").forEach(b => b.addEventListener("click", () => toast(b.dataset.toast)));
  document.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => b.closest("dialog").close()));

  // ---------- attendance ----------
  const touch = (id, patch) => {
    const date = $("attDate").value;
    attByDate[date] = attByDate[date] || {};
    const s = staff.find(x => x.id === id);
    const cur = attByDate[date][id] || { st: "none", sh: defShift(s) };
    attByDate[date][id] = Object.assign({}, cur, patch);
    $("attPending").style.display = "inline-block";
  };
  $("attTbl").addEventListener("change", e => {
    const a = e.target.dataset.att, sh = e.target.dataset.shift;
    if (a) touch(Number(a), { st: e.target.value });
    if (sh) touch(Number(sh), { sh: e.target.value });
  });
  $("attDate").addEventListener("change", renderAtt);
  $("attSave").addEventListener("click", () => {
    $("attPending").style.display = "none";
    $("attMsg").textContent = "সেভ হয়েছে (ডেমো)।";
    renderDash();
    toast("হাজিরা সেভ হয়েছে");
  });
  $("attReqBtn").addEventListener("click", () => {
    const date = $("attDate").value;
    const names = staff.filter(s => !s.left && attLocked(date, s.id)).map(s => s.name).join(", ");
    if (attn.some(x => x.type === "attReq" && x.date === date)) return toast("এই তারিখের অনুরোধ আগেই পাঠানো হয়েছে");
    attn.push({ id: Date.now(), text: `হাজিরা সংশোধন অনুরোধ — ${fmtDateBn(date)}: ${names}`, kind: "warn", type: "attReq", date });
    renderAttn();
    toast("অ্যাডমিনের কাছে অনুরোধ পাঠানো হয়েছে");
  });

  // ---------- staff view (demo: logged in as করিম উদ্দিন) ----------
  const ME_ID = 1;
  const monthPrefix = "2026-12";
  function renderMe() {
    const s = staff.find(x => x.id === ME_ID);
    const absDays = s.id === 4 ? 2 : (s.id === 2 ? 1 : 0);
    const absDed = absenceDeduction(s.salary, absDays);
    const advDed = s.advance > 0 ? Math.min(2000, s.advance) : 0;
    const advBal = advances.filter(a => a.name === s.name).reduce((t, a) => t + a.bal, 0);
    const days = Object.keys(attByDate).filter(d => d.startsWith(monthPrefix));
    const recs = days.map(d => attByDate[d][ME_ID]).filter(Boolean);
    $("meName").textContent = s.name;
    $("meInfo").textContent = s.code + " · " + s.desig;
    $("meNet").textContent = money(s.salary - absDed - advDed);
    $("meAdv").textContent = money(advBal);
    $("mePresent").textContent = bn(recs.filter(r => r.st === "present").length);
    $("meAbsent").textContent = bn(recs.filter(r => r.st === "absent").length);
    const d = $("meAttDate").value;
    $("meAttTbl").innerHTML = staff.filter(x => !x.left).map(x => {
      const r = attRec(d, x.id) || { st: "none", sh: defShift(x) };
      const st = r.st === "present" ? "উপস্থিত" : r.st === "absent" ? "অনুপস্থিত" : "—";
      return `<tr style="${x.id === ME_ID ? "font-weight:700" : ""}"><td>${x.name}</td><td>${r.sh === "night" ? "নাইট শিফট" : "ডে শিফট"}</td><td>${st}</td></tr>`;
    }).join("");
    const pd = Number($("meProdDate").value.split("-")[2]);
    const pe = monthEntries.filter(e => e.date === pd);
    $("meProdTbl").innerHTML = pe.length ? pe.map(e => `<tr style="${e.op === s.name ? "font-weight:700" : ""}">
      <td>${e.mach}</td><td>${e.op}</td><td>${e.shift === "রাত" ? "নাইট" : "ডে"}</td><td class="num">${fmt(e.stitches)}</td></tr>`).join("")
      : "<tr><td colspan='4' class='muted'>এই দিনে কোনো প্রোডাকশন নেই</td></tr>";
  }
  document.querySelectorAll("[data-mt]").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll("[data-mt]").forEach(x => { x.className = "btn small" + (x === b ? "" : " secondary"); });
    document.querySelectorAll("#sec-me .sp-pane").forEach(p => p.hidden = p.id !== b.dataset.mt);
  }));
  $("meAttDate").addEventListener("change", renderMe);
  $("meProdDate").addEventListener("change", renderMe);
  $("meReport").addEventListener("click", () => { $("rDlg").showModal(); });
  $("rSend").addEventListener("click", () => {
    const note = $("rNote").value.trim();
    if (!note) return toast("কী ভুল লিখুন");
    const s = staff.find(x => x.id === ME_ID);
    attn.push({ id: Date.now(), text: `ভুল জানানো হয়েছে — ${s.name}, ${fmtDateBn($("rDate").value)}: ${note}`, kind: "warn", type: "report" });
    $("rNote").value = "";
    $("rDlg").close(); renderAttn();
    toast("মালিককে জানানো হয়েছে");
  });
  function setStaffMode(on) {
    document.body.classList.toggle("staff-mode", on);
    $("avatar").textContent = on ? "ক" : "আ";
    if (on) { renderMe(); show("me"); } else { show("dash"); }
  }
  $("pMenu").addEventListener("click", e => {
    const b = e.target.closest("[data-pm]"); if (!b) return;
    if (b.dataset.pm === "view") { setStaffMode(!document.body.classList.contains("staff-mode")); }
  });

  // ---------- header: setup + profile menu ----------
  $("setupBtn").addEventListener("click", () => show("setup"));
  $("avatar").addEventListener("click", e => { e.stopPropagation(); $("pMenu").hidden = !$("pMenu").hidden; });
  document.addEventListener("click", () => { $("pMenu").hidden = true; });
  $("pMenu").addEventListener("click", e => {
    const b = e.target.closest("[data-pm]"); if (!b) return;
    $("pMenu").hidden = true;
    if (b.dataset.pm === "settings") show("settings");
    else if (b.dataset.pm === "view") return;
    else toast(b.dataset.pm === "profile" ? "প্রোফাইল (ডেমো)" : "লগআউট (ডেমো)");
  });
  $("sec-setup").addEventListener("click", e => { const b = e.target.closest("[data-sec]"); if (b) show(b.dataset.sec); });
  document.querySelectorAll("[data-sp]").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll("[data-sp]").forEach(x => { x.className = "btn small" + (x === b ? "" : " secondary"); });
    document.querySelectorAll(".sp-pane").forEach(p => p.hidden = p.id !== b.dataset.sp);
  }));

  // ---------- staff (setup) ----------
  let sEditId = null;
  function renderStaffSetup() {
    $("stfTbl").innerHTML = staff.filter(s => !s.left).map(s => `<tr>
      <td>${s.code}</td><td>${s.name}</td><td>${s.desig}</td><td class="num">${money(s.salary)}</td>
      <td><button class="btn small secondary" data-sedit="${s.id}">বদলান</button></td></tr>`).join("");
  }
  function refreshStaff() { renderStaff(); renderStaffSetup(); renderAtt(); renderSalary(); renderAdv(); renderProdSelects(); renderDash(); }
  function openStaffDlg(id) {
    sEditId = id ?? null;
    const s = id ? staff.find(x => x.id === id) : null;
    $("sTitle").textContent = s ? "স্টাফ বদলান — " + s.name : "নতুন স্টাফ";
    $("sName").value = s ? s.name : "";
    $("sDesig").value = s ? s.desig : "অপারেটর";
    $("sSalary").value = s ? s.salary : "";
    $("sMobile").value = s ? (s.mobile || "") : "";
    $("sLeave").hidden = !s;
    $("sDlg").showModal();
  }
  $("sAdd").addEventListener("click", () => openStaffDlg());
  $("sAddTop").addEventListener("click", () => openStaffDlg());
  $("stfTbl").addEventListener("click", e => { const b = e.target.closest("[data-sedit]"); if (b) openStaffDlg(Number(b.dataset.sedit)); });
  $("sSave").addEventListener("click", () => {
    const name = $("sName").value.trim();
    if (!name) return toast("নাম লিখুন");
    if ($("sSalary").value === "" || Number($("sSalary").value) < 0) return toast("মাসিক বেতন লিখুন");
    const salary = Number($("sSalary").value), desig = $("sDesig").value, mobile = $("sMobile").value.trim();
    if (sEditId) {
      Object.assign(staff.find(x => x.id === sEditId), { name, desig, salary, mobile });
      toast("স্টাফের তথ্য আপডেট হয়েছে");
    } else {
      const id = Math.max(...staff.map(x => x.id)) + 1;
      staff.push({ id, code: "EMP" + String(id).padStart(3, "0"), name, desig, shift: "দিন", salary, mobile, advance: 0 });
      toast("নতুন স্টাফ যোগ হয়েছে");
    }
    $("sDlg").close(); refreshStaff();
  });
  $("sLeave").addEventListener("click", () => {
    const s = staff.find(x => x.id === sEditId);
    s.left = true;
    $("sDlg").close(); refreshStaff();
    toast(s.name + " চাকরি ছাড়া হয়েছে। পুরোনো হিসাব থাকবে।");
  });

  // ---------- machines (setup) ----------
  let mEditNo = null;
  function renderMachines() {
    $("mTbl").innerHTML = machines.map(m => `<tr>
      <td><b>${m.no}</b></td><td class="num">${bn(m.heads)}</td>
      <td>${m.active === false ? "<span class='pill'>নিষ্ক্রিয়</span>" : "<span class='pill ok'>চলছে</span>"}</td>
      <td><button class="btn small secondary" data-medit="${m.no}">বদলান</button></td></tr>`).join("");
  }
  $("mAdd").addEventListener("click", () => {
    mEditNo = null;
    $("mTitle").textContent = "নতুন মেশিন";
    $("mNo").value = ""; $("mNo").disabled = false;
    $("mHeads").value = ""; $("mActive").value = "on";
    $("mDlg").showModal();
  });
  $("mTbl").addEventListener("click", e => {
    const b = e.target.closest("[data-medit]"); if (!b) return;
    const m = machines.find(x => x.no === b.dataset.medit); if (!m) return;
    mEditNo = m.no;
    $("mTitle").textContent = "মেশিন বদলান — " + m.no;
    $("mNo").value = m.no; $("mNo").disabled = true;
    $("mHeads").value = m.heads; $("mActive").value = m.active === false ? "off" : "on";
    $("mDlg").showModal();
  });
  $("mSave").addEventListener("click", () => {
    const no = $("mNo").value.trim();
    const heads = Math.floor(Number($("mHeads").value));
    const active = $("mActive").value === "on";
    if (!no) return toast("মেশিন নম্বর লিখুন");
    if (!(heads > 0)) return toast("হেড সংখ্যা ঠিক করে লিখুন");
    if (mEditNo) {
      const m = machines.find(x => x.no === mEditNo);
      if (m.heads !== heads) toast(`${m.no}: হেড ${bn(m.heads)} → ${bn(heads)}। বদল রেকর্ড হয়েছে`);
      else toast("মেশিন আপডেট হয়েছে");
      m.heads = heads; m.active = active;
    } else {
      if (machines.some(x => x.no === no)) return toast("এই নম্বরের মেশিন আগে থেকেই আছে");
      machines.push({ no, heads, active });
      toast("নতুন মেশিন যোগ হয়েছে");
    }
    $("mDlg").close();
    renderMachines(); renderProdSelects(); renderMonth(); renderDash();
  });

  // ---------- salary payment ----------
  let payCtx = null;
  $("salTbl").addEventListener("click", e => {
    const b = e.target.closest("[data-pay]"); if (!b) return;
    const s = staff.find(x => x.id === Number(b.dataset.pay));
    payCtx = { s, net: Number(b.dataset.net) };
    $("payTitle").textContent = "বেতন পেমেন্ট — " + s.name;
    $("payInfo").textContent = "নিট বেতন: " + money(payCtx.net) + " টাকা";
    $("payAmt").value = payCtx.net;
    updPaySms();
    $("payDlg").showModal();
  });
  function updPaySms() {
    if (!payCtx) return;
    const amt = Number($("payAmt").value) || 0;
    const full = amt >= payCtx.net;
    const text = full
      ? `${payCtx.s.name}, ${"ডিসেম্বর মাসের"} বেতন ৳${fmt(amt)} পরিশোধ হয়েছে। সম্পূর্ণ বেতন ক্লিয়ার। — AS Embroidery`
      : `${payCtx.s.name}, ডিসেম্বর মাসের বেতন থেকে ৳${fmt(amt)} পরিশোধ হয়েছে। বাকি ৳${fmt(payCtx.net - amt)}। — AS Embroidery`;
    $("paySms").textContent = "SMS প্রিভিউ:\n" + text + (payCtx.s.mobile ? "" : "\n(মোবাইল নেই — SMS যাবে না)");
  }
  $("payAmt").addEventListener("input", updPaySms);
  $("paySave").addEventListener("click", () => {
    if (!payCtx) return;
    const amt = Number($("payAmt").value) || 0;
    if (amt > payCtx.net) { toast("নিট বেতনের বেশি দেওয়া যাবে না (মালিকের অতিরিক্ত অনুমতি লাগবে)"); return; }
    if (payCtx.s.mobile) {
      if (smsBalance >= SMS_COST) {
        smsBalance -= SMS_COST;
        smsHist.unshift({ d: "আজ", to: payCtx.s.name, t: amt === payCtx.net ? "বেতন (পূর্ণ)" : "বেতন (আংশিক)", st: "গেছে", c: SMS_COST });
        toast("পেমেন্ট সেভ হয়েছে ও SMS গেছে");
      } else {
        smsHist.unshift({ d: "আজ", to: payCtx.s.name, t: "বেতন", st: "no_balance", c: 0 });
        toast("পেমেন্ট সেভ হয়েছে, SMS যায়নি (ব্যালেন্স নেই)");
      }
    } else {
      toast("পেমেন্ট সেভ হয়েছে (মোবাইল নেই, SMS যায়নি)");
    }
    $("payDlg").close();
    renderSms(); renderSalary();
  });

  // ---------- party invoice / payment ----------
  let partyMode = "inv";
  function openPartyDlg(mode) {
    partyMode = mode;
    $("partyDlgTitle").textContent = mode === "inv" ? "নতুন চালান" : "পেমেন্ট নিন";
    $("partyVal").parentElement.style.display = mode === "inv" ? "block" : "none";
    $("partyDlg").showModal();
    updPartySms();
  }
  $("btnInv").addEventListener("click", () => openPartyDlg("inv"));
  $("btnPay").addEventListener("click", () => openPartyDlg("pay"));
  function updPartySms() {
    const p = parties.find(x => x.id === Number($("partySel").value));
    const val = Number($("partyVal").value) || 0;
    const paid = Number($("partyPaid").value) || 0;
    const invoiced = p.invoiced + (partyMode === "inv" ? val : 0);
    const paidTot = p.paid + paid;
    const bal = invoiced - paidTot;
    const text = `প্রিয় ${p.name}, AS Embroidery: মোট চালান ৳${fmt(invoiced)} টাকা, পরিশোধ ৳${fmt(paidTot)} টাকা, বাকি ৳${fmt(bal)} টাকা।`;
    $("partySms").textContent = "SMS প্রিভিউ (২টি SMS পর্যন্ত):\n" + text + (p.mobile ? "" : "\n(মোবাইল নেই — SMS যাবে না)");
  }
  ["partySel", "partyVal", "partyPaid"].forEach(id => $(id).addEventListener("input", updPartySms));
  $("partySave").addEventListener("click", () => {
    const p = parties.find(x => x.id === Number($("partySel").value));
    if (partyMode === "inv") p.invoiced += Number($("partyVal").value) || 0;
    p.paid += Number($("partyPaid").value) || 0;
    if (p.mobile) {
      if (smsBalance >= SMS_COST * 2) { smsBalance -= SMS_COST * 2; toast("এন্ট্রি সেভ, পার্টিকে SMS গেছে (২টি)"); }
      else { toast("এন্ট্রি সেভ, SMS যায়নি (ব্যালেন্স নেই)"); }
    } else toast("এন্ট্রি সেভ (মোবাইল নেই, SMS যায়নি)");
    $("partyDlg").close();
    renderParty(); renderSms();
  });
  $("partyTbl").addEventListener("click", e => {
    const b = e.target.closest("[data-ledger]"); if (b) renderLedger(Number(b.dataset.ledger));
  });

  // ---------- advances ----------
  $("advAmt").addEventListener("input", updAdvMonthly);
  $("advInst").addEventListener("input", updAdvMonthly);
  $("advSave").addEventListener("click", () => {
    const s = staff.find(x => x.id === Number($("advStaff").value));
    advances.unshift({ name: s.name, given: "আজ", amt: Number($("advAmt").value), inst: Number($("advInst").value), bal: Number($("advAmt").value), status: "চলমান" });
    renderAdv(); toast("অগ্রিম সেভ হয়েছে");
  });

  // ---------- production ----------
  ["pMach", "pSt"].forEach(id => $(id).addEventListener("input", updProdCalc));
  $("pSave").addEventListener("click", () => {
    const m = machines.find(x => x.no === $("pMach").value);
    const total = Number($("pSt").value) || 0;
    const bill = billPaisa(total, rates.flat) / 100;
    prodEntries.unshift({ mach: m.no, op: $("pOp").value, order: fmtDateBn($("pDate").value), stitches: total, bill: bill, sync: "pending" });
    machHist[m.no] = [...(machHist[m.no] || []), { op: $("pOp").value, st: total }].slice(-4);
    renderProdList(); renderDash();
    toast("এন্ট্রি ফোনে সেভ হয়েছে। ইন্টারনেট এলে সিঙ্ক হবে।");
  });
  $("rcSt").addEventListener("input", renderRates);
  $("dMach").addEventListener("click", e => {
    const b = e.target.closest(".mno"); if (!b) return;
    show("prod");
    const row = document.getElementById("mrow-" + b.dataset.mno);
    if (!row) return;
    row.scrollIntoView({ behavior: "smooth", block: "center" });
    row.classList.add("flash");
    setTimeout(() => row.classList.remove("flash"), 1600);
  });

  // ---------- SMS top-up ----------
  $("topBtn").addEventListener("click", () => {
    if (!navigator.onLine && !offline) { /* real network check placeholder */ }
    if (offline) { $("topOffline").style.display = "block"; return; }
    const amt = Number($("topAmt").value) || 0;
    if (amt < 10) { toast("ন্যূনতম টপ-আপ ১০ টাকা"); return; }
    smsBalance += amt; renderSms(); toast("টপ-আপ সফল (ডেমো)");
  });

  // ---------- offline demo ----------
  let offline = false;
  $("offlineToggle").addEventListener("click", () => {
    offline = !offline;
    $("offlineToggle").textContent = offline ? "ইন্টারনেট চালু করুন" : "ইন্টারনেট বন্ধ করুন";
    const b = $("syncBadge");
    b.classList.toggle("offline", offline);
    b.textContent = offline ? "● অফলাইন" : "✓ সিঙ্ক হয়েছে";
    $("topOffline").style.display = offline ? "block" : "none";
    if (!offline) { prodEntries.forEach(e => e.sync = "ok"); $("attPending").style.display = "none"; renderProdList(); toast("সিঙ্ক শুরু হয়েছে"); }
  });
  $("syncBadge").addEventListener("click", () => show("attn"));

  // ---------- users ----------
  $("permTbl").addEventListener("change", e => {
    const v = e.target.dataset.perm; if (!v) return;
    const [i, key] = v.split("|");
    const u = users[Number(i)];
    if (u.perms === null) return;
    u.perms = e.target.checked ? [...new Set([...u.perms, key])] : u.perms.filter(k => k !== key);
    toast("অনুমতি বদলানো হয়েছে (সার্ভারে সেভ হবে)");
  });

  // ---------- needs attention ----------
  $("attnList").addEventListener("click", e => {
    const a = e.target.closest("[data-accept],[data-reject]"); if (!a) return;
    const id = Number((a.dataset.accept || a.dataset.reject));
    const idx = attn.findIndex(x => x.id === id);
    const item = idx >= 0 ? attn[idx] : null;
    if (idx >= 0) attn.splice(idx, 1);
    if (item && item.type === "attReq" && a.dataset.accept) { attUnlocked[item.date] = true; renderAtt(); }
    renderAttn();
    toast(a.dataset.accept ? "গ্রহণ করা হয়েছে, নিরীক্ষায় রেকর্ড হবে" : "বাতিল করা হয়েছে, নোটসহ রেকর্ড হবে");
  });

  // ---------- plan ----------
  // (static table; yearly = monthly × 12 × (1 − discount))

  // ---------- mobile tiles ----------
  const groupOf = { dash: "dash", staff: "staff", att: "staff", adv: "staff", salary: "staff",
    prod: "prod", rates: "prod", cost: "prod", party: "party", supp: "party",
    device: "manage", sms: "manage", users: "manage", plan: "manage", settings: "manage", attn: "attn" };
  function markActive(sec) {
    const g = groupOf[sec];
    document.querySelectorAll(".tile").forEach(t => {
      const key = t.dataset.sec || (t.dataset.group || "").replace("sub-", "");
      t.classList.toggle("active", key === g);
    });
    document.querySelectorAll(".subpanel button").forEach(b => b.classList.toggle("active", b.dataset.sec === sec));
  }
  function closeSubs() {
    document.querySelectorAll(".subpanel").forEach(p => p.classList.remove("open"));
    document.querySelectorAll(".tile").forEach(t => t.classList.remove("on"));
  }
  document.querySelectorAll(".tile[data-sec]").forEach(t => t.addEventListener("click", () => { closeSubs(); show(t.dataset.sec); }));
  document.querySelectorAll(".tile[data-group]").forEach(t => t.addEventListener("click", () => {
    const panel = document.getElementById(t.dataset.group);
    const wasOpen = panel.classList.contains("open");
    closeSubs();
    if (!wasOpen) {
      panel.classList.add("open"); t.classList.add("on");
      document.querySelectorAll(".tile").forEach(x => x.classList.toggle("active", x === t));
    }
  }));
  // picking a sub-item keeps its group row open, so the sub-menu stays visible
  document.querySelectorAll(".subpanel [data-sec]").forEach(b => b.addEventListener("click", () => { show(b.dataset.sec); }));
  // keep both counters in sync
  const origRenderAttn = renderAttn;
  renderAttn = function () { origRenderAttn(); $("attnCount2").textContent = attn.length; };

  // ---------- theme ----------
  document.querySelectorAll("[data-theme]").forEach(b => b.addEventListener("click", () => {
    const t = b.dataset.theme;
    if (t === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", t);
  }));

  // stitches shown in lakh (১ লাখ = ১,০০,০০০ স্টিচ), never taka
  function lakh(n) {
    const v = n / 100000;
    return bn(Number.isInteger(v) ? String(v) : v.toFixed(1)) + " লাখ";
  }
  function renderMach() {
    $("dMach").innerHTML = machines.filter(m => m.active !== false).map(m => {
      const es = prodEntries.filter(e => e.mach === m.no);
      const day = es.filter(e => e.shift !== "রাত").reduce((s, e) => s + e.stitches, 0);
      const night = es.filter(e => e.shift === "রাত").reduce((s, e) => s + e.stitches, 0);
      const tot = day + night;
      const pending = es.some(e => e.sync !== "ok");
      const hist = machHist[m.no] || [];
      const live = hist.filter(x => !x.off);
      const op = live.length ? live[live.length - 1].op : (es.find(e => e.shift !== "রাত") || es[0] || {}).op; // who runs the machine now
      return `<div class="card mach">
        <div class="mach-h"><div class="mh-name"><button class="mno" data-mno="${m.no}" type="button">${m.no}</button> <span class="hint">${op || "অপারেটর নেই"}</span></div><span class="hint">${bn(m.heads)} হেড</span></div>
        <div style="margin-top:8px">${histHtml(m.no)}</div>
        ${pending ? "<span class='pill pending'>সিঙ্ক হয়নি</span>" : ""}
      </div>`;
    }).join("");
  }

  function renderDash() {
    $("dStaff").textContent = bn(staff.filter(s => !s.left).length);
    $("dPresent").textContent = bn(Object.values(attByDate[TODAY] || {}).filter(r => r.st === "present").length);
    renderMach();
  }

  // ---------- init ----------
  renderStaff(); renderAtt(); renderSalary(); renderAdv(); renderProdSelects(); renderProdList();
  renderRates(); renderMachines(); renderStaffSetup(); renderParty(); renderLedger(1); renderSms(); renderUsers(); renderAttn(); renderDash();
  $("pMach").addEventListener("change", updProdCalc);
  updProdCalc();
  markActive("dash");
})();
