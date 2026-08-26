/* ---------- Data ---------- */

let employees = JSON.parse(localStorage.getItem("employees")) || [
  { id: 1, name: "Maria Santos", position: "Cashier", department: "Sales", rate: 550 },
  { id: 2, name: "John Dela Cruz", position: "Inventory Staff", department: "Operations", rate: 600 },
  { id: 3, name: "Anna Reyes", position: "Admin Assistant", department: "Admin", rate: 650 }
];

let payrollHistory = JSON.parse(localStorage.getItem("payrollHistory")) || [];

let companySettings = JSON.parse(localStorage.getItem("companySettings")) || {
  name: "PayWise Payroll",
  address: "",
  contact: "",
  email: "",
  tin: ""
};

let deductionDefaults = JSON.parse(localStorage.getItem("deductionDefaults")) || {
  sss: 250,
  philhealth: 200,
  pagibig: 100
};

let empCodeCounter = Number(localStorage.getItem("empCodeCounter")) || 0;
let otherDeductionRowCount = 0;

/* ---------- Migration: fill in new fields on old data ---------- */

function migrateData() {
  let changed = false;
  employees.forEach(emp => {
    if (!emp.empCode) {
      empCodeCounter += 1;
      emp.empCode = "EMP-" + String(empCodeCounter).padStart(4, "0");
      changed = true;
    }
    if (!emp.status) { emp.status = "Active"; changed = true; }
    if (emp.dateHired === undefined) { emp.dateHired = ""; changed = true; }
    if (emp.contact === undefined) { emp.contact = ""; changed = true; }
  });

  payrollHistory.forEach(rec => {
    if (!rec.status) { rec.status = "Finalized"; changed = true; }
    if (!rec.periodStart) { rec.periodStart = ""; changed = true; }
    if (!rec.periodEnd) { rec.periodEnd = ""; changed = true; }
    if (!rec.payDate) { rec.payDate = ""; changed = true; }
    if (!rec.otherDeductions) { rec.otherDeductions = []; changed = true; }
    if (rec.otherDeductionsTotal === undefined) { rec.otherDeductionsTotal = 0; changed = true; }
    if (!rec.empCode) { rec.empCode = ""; changed = true; }
  });

  if (changed) saveData();
}

const employeeForm = document.getElementById("employeeForm");
const payrollForm = document.getElementById("payrollForm");

function saveData() {
  localStorage.setItem("employees", JSON.stringify(employees));
  localStorage.setItem("payrollHistory", JSON.stringify(payrollHistory));
  localStorage.setItem("companySettings", JSON.stringify(companySettings));
  localStorage.setItem("deductionDefaults", JSON.stringify(deductionDefaults));
  localStorage.setItem("empCodeCounter", String(empCodeCounter));
}

/* ---------- Navigation ---------- */

function showSection(sectionId) {
  document.querySelectorAll(".page").forEach(page => page.classList.remove("active-page"));
  document.getElementById(sectionId).classList.add("active-page");

  document.querySelectorAll(".nav").forEach(btn => btn.classList.remove("active"));
  const activeBtn = document.querySelector(`[data-section="${sectionId}"]`);
  activeBtn.classList.add("active");

  const titleEl = document.getElementById("pageTitle");
  const subtitleEl = document.getElementById("pageSubtitle");
  if (titleEl) titleEl.textContent = activeBtn.dataset.title || "";
  if (subtitleEl) subtitleEl.textContent = activeBtn.dataset.subtitle || "";

  if (sectionId === "reports") renderReports();
  if (sectionId === "settings") loadSettingsIntoForm();

  closeSidebar();
}

document.querySelectorAll(".nav").forEach(btn => {
  btn.addEventListener("click", () => showSection(btn.dataset.section));
});

/* ---------- Mobile sidebar ---------- */

const sidebarEl = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");
const menuToggle = document.getElementById("menuToggle");

function openSidebar() {
  sidebarEl.classList.add("open");
  sidebarOverlay.classList.add("open");
}

function closeSidebar() {
  sidebarEl.classList.remove("open");
  sidebarOverlay.classList.remove("open");
}

if (menuToggle) {
  menuToggle.addEventListener("click", () => {
    sidebarEl.classList.contains("open") ? closeSidebar() : openSidebar();
  });
}

if (sidebarOverlay) {
  sidebarOverlay.addEventListener("click", closeSidebar);
}

/* ---------- Employees ---------- */

function renderEmployees() {
  const table = document.getElementById("employeeTable");
  const search = document.getElementById("searchEmployee").value.toLowerCase();
  const deptFilter = document.getElementById("filterDepartment") ? document.getElementById("filterDepartment").value : "";
  const statusFilter = document.getElementById("filterStatus") ? document.getElementById("filterStatus").value : "";

  const filtered = employees.filter(emp => {
    const matchesSearch =
      emp.name.toLowerCase().includes(search) ||
      emp.position.toLowerCase().includes(search) ||
      emp.department.toLowerCase().includes(search) ||
      (emp.empCode || "").toLowerCase().includes(search);
    const matchesDept = !deptFilter || emp.department === deptFilter;
    const matchesStatus = !statusFilter || emp.status === statusFilter;
    return matchesSearch && matchesDept && matchesStatus;
  });

  if (filtered.length === 0) {
    table.innerHTML = `<tr><td colspan="7" class="empty-row">No employees match your search.</td></tr>`;
  } else {
    table.innerHTML = filtered.map(emp => `
      <tr>
        <td>${emp.empCode || "-"}</td>
        <td>${emp.name}</td>
        <td>${emp.position}</td>
        <td><span class="dept-badge" data-dept="${emp.department}">${emp.department}</span></td>
        <td>&#8369;${money(emp.rate)}</td>
        <td><span class="status-badge" data-status="${emp.status}">${emp.status}</span></td>
        <td>
          <button class="action-btn edit" onclick="editEmployee(${emp.id})">Edit</button>
          <button class="action-btn delete" onclick="deleteEmployee(${emp.id})">Delete</button>
        </td>
      </tr>
    `).join("");
  }

  renderPayrollEmployeeOptions();
  updateDashboard();
}

function renderPayrollEmployeeOptions() {
  const select = document.getElementById("payEmployee");
  const hint = document.getElementById("noActiveEmpHint");
  const current = select.value;
  const activeEmployees = employees.filter(emp => emp.status === "Active");

  select.innerHTML = `<option value="">Select employee</option>` + activeEmployees.map(emp =>
    `<option value="${emp.id}">${emp.empCode || ""} - ${emp.name} (${emp.position})</option>`
  ).join("");

  if (current && activeEmployees.some(e => String(e.id) === current)) select.value = current;

  if (hint) hint.style.display = activeEmployees.length === 0 ? "block" : "none";
}

employeeForm.addEventListener("submit", function(e) {
  e.preventDefault();

  const rate = Number(document.getElementById("dailyRate").value);
  if (rate <= 0) {
    alert("Daily Rate must be greater than zero.");
    return;
  }

  const id = document.getElementById("employeeId").value;
  let empCode;
  if (id) {
    const existing = employees.find(emp => emp.id === Number(id));
    empCode = existing ? existing.empCode : null;
  }
  if (!empCode) {
    empCodeCounter += 1;
    empCode = "EMP-" + String(empCodeCounter).padStart(4, "0");
  }

  const employee = {
    id: id ? Number(id) : Date.now(),
    empCode: empCode,
    name: document.getElementById("empName").value.trim(),
    position: document.getElementById("empPosition").value.trim(),
    department: document.getElementById("empDepartment").value,
    rate: rate,
    status: document.getElementById("empStatus").value,
    dateHired: document.getElementById("empDateHired").value,
    contact: document.getElementById("empContact").value.trim()
  };

  if (id) {
    employees = employees.map(emp => emp.id === Number(id) ? employee : emp);
  } else {
    employees.push(employee);
  }

  saveData();
  resetEmployeeForm();
  renderEmployees();
});

function editEmployee(id) {
  const emp = employees.find(employee => employee.id === id);
  document.getElementById("employeeId").value = emp.id;
  document.getElementById("empName").value = emp.name;
  document.getElementById("empPosition").value = emp.position;
  document.getElementById("empDepartment").value = emp.department;
  document.getElementById("dailyRate").value = emp.rate;
  document.getElementById("empStatus").value = emp.status || "Active";
  document.getElementById("empDateHired").value = emp.dateHired || "";
  document.getElementById("empContact").value = emp.contact || "";
  document.getElementById("empCodePreview").textContent = "Employee ID: " + (emp.empCode || "-");
  const titleEl = document.getElementById("employeeFormTitle");
  if (titleEl) titleEl.textContent = "Update Employee";
  showSection("employees");
}

function deleteEmployee(id) {
  if (!confirm("Delete this employee?")) return;
  employees = employees.filter(emp => emp.id !== id);
  saveData();
  renderEmployees();
}

function resetEmployeeForm() {
  employeeForm.reset();
  document.getElementById("employeeId").value = "";
  document.getElementById("empStatus").value = "Active";
  document.getElementById("empCodePreview").textContent = "Employee ID will be auto-generated";
  const titleEl = document.getElementById("employeeFormTitle");
  if (titleEl) titleEl.textContent = "Add Employee";
}

/* ---------- Other deductions (dynamic rows) ---------- */

function addOtherDeductionRow(label, amount) {
  otherDeductionRowCount += 1;
  const rowId = "odRow" + otherDeductionRowCount;
  const list = document.getElementById("otherDeductionsList");
  const row = document.createElement("div");
  row.className = "other-ded-row";
  row.id = rowId;
  row.innerHTML = `
    <input type="text" placeholder="Description (e.g. Cash Advance)" class="od-label" value="${label ? label.replace(/"/g, "&quot;") : ""}" />
    <input type="number" min="0" step="0.01" placeholder="0.00" class="od-amount" value="${amount || ""}" />
    <button type="button" class="remove-row-btn" onclick="document.getElementById('${rowId}').remove(); updateLivePreview();">&times;</button>
  `;
  list.appendChild(row);
  row.querySelectorAll("input").forEach(inp => inp.addEventListener("input", updateLivePreview));
}

function readOtherDeductions() {
  const rows = document.querySelectorAll("#otherDeductionsList .other-ded-row");
  const items = [];
  rows.forEach(row => {
    const label = row.querySelector(".od-label").value.trim();
    const amount = Number(row.querySelector(".od-amount").value) || 0;
    if (label || amount) {
      items.push({ label: label || "Other Deduction", amount: amount });
    }
  });
  return items;
}

/* ---------- Payroll calculation (shared by live preview + submit) ---------- */

function calculatePayroll(emp, inputs) {
  const basicPay = emp.rate * inputs.daysWorked;
  const hourlyRate = emp.rate / 8;
  const overtimePay = inputs.overtimeHours * hourlyRate * 1.25;
  const grossPay = basicPay + overtimePay + inputs.bonus;
  const otherTotal = inputs.otherDeductions.reduce((sum, item) => sum + item.amount, 0);
  const deductions = inputs.sss + inputs.philhealth + inputs.pagibig + otherTotal;
  const netPay = grossPay - deductions;

  return { basicPay, overtimePay, grossPay, deductions, otherTotal, netPay };
}

function readPayrollInputs() {
  return {
    daysWorked: Number(document.getElementById("daysWorked").value) || 0,
    overtimeHours: Number(document.getElementById("overtimeHours").value) || 0,
    bonus: Number(document.getElementById("bonus").value) || 0,
    sss: Number(document.getElementById("sss").value) || 0,
    philhealth: Number(document.getElementById("philhealth").value) || 0,
    pagibig: Number(document.getElementById("pagibig").value) || 0,
    otherDeductions: readOtherDeductions()
  };
}

function updateLivePreview() {
  const empId = Number(document.getElementById("payEmployee").value);
  const emp = employees.find(employee => employee.id === empId);

  const lpGross = document.getElementById("lpGross");
  const lpDeductions = document.getElementById("lpDeductions");
  const lpNet = document.getElementById("lpNet");
  const netWarning = document.getElementById("netWarning");
  if (!lpGross || !lpDeductions || !lpNet) return;

  if (!emp) {
    lpGross.textContent = "\u20b10.00";
    lpDeductions.textContent = "\u20b10.00";
    lpNet.textContent = "\u20b10.00";
    if (netWarning) netWarning.style.display = "none";
    return;
  }

  const inputs = readPayrollInputs();
  const result = calculatePayroll(emp, inputs);

  lpGross.textContent = "\u20b1" + money(result.grossPay);
  lpDeductions.textContent = "\u20b1" + money(result.deductions);
  lpNet.textContent = "\u20b1" + money(result.netPay);

  if (netWarning) netWarning.style.display = result.netPay < 0 ? "block" : "none";
}

["payEmployee", "daysWorked", "overtimeHours", "bonus", "sss", "philhealth", "pagibig"].forEach(id => {
  const el = document.getElementById(id);
  if (el) el.addEventListener("input", updateLivePreview);
});

payrollForm.addEventListener("submit", function(e) {
  e.preventDefault();

  const empId = Number(document.getElementById("payEmployee").value);
  const emp = employees.find(employee => employee.id === empId);

  if (!emp) {
    alert("Please select an employee.");
    return;
  }

  const periodStart = document.getElementById("periodStart").value;
  const periodEnd = document.getElementById("periodEnd").value;
  const payDate = document.getElementById("payDate").value;

  if (!periodStart || !periodEnd || !payDate) {
    alert("Please complete the payroll period (start date, end date, pay date).");
    return;
  }

  if (new Date(periodEnd) < new Date(periodStart)) {
    alert("Period End Date cannot be earlier than the Start Date.");
    return;
  }

  const inputs = readPayrollInputs();

  if (inputs.daysWorked < 0 || inputs.daysWorked > 31) {
    alert("Days Worked must be between 0 and 31.");
    return;
  }
  if (inputs.overtimeHours < 0) {
    alert("Overtime Hours cannot be negative.");
    return;
  }
  if (inputs.bonus < 0 || inputs.sss < 0 || inputs.philhealth < 0 || inputs.pagibig < 0) {
    alert("Amounts cannot be negative.");
    return;
  }

  const result = calculatePayroll(emp, inputs);

  if (result.netPay < 0) {
    const proceed = confirm("Net pay for this payroll run is negative (\u20b1" + money(result.netPay) + "). Do you want to proceed anyway?");
    if (!proceed) return;
  }

  const record = {
    id: Date.now(),
    date: new Date().toLocaleString(),
    periodStart,
    periodEnd,
    payDate,
    employee: emp.name,
    empCode: emp.empCode || "",
    position: emp.position,
    department: emp.department,
    rate: emp.rate,
    daysWorked: inputs.daysWorked,
    overtimeHours: inputs.overtimeHours,
    basicPay: result.basicPay,
    overtimePay: result.overtimePay,
    bonus: inputs.bonus,
    grossPay: result.grossPay,
    sss: inputs.sss,
    philhealth: inputs.philhealth,
    pagibig: inputs.pagibig,
    otherDeductions: inputs.otherDeductions,
    otherDeductionsTotal: result.otherTotal,
    deductions: result.deductions,
    netPay: result.netPay,
    status: "Finalized"
  };

  payrollHistory.unshift(record);
  saveData();
  renderPayslip(record);
  renderHistory();
  updateDashboard();
});

function money(value) {
  return Number(value).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDate(value) {
  if (!value) return "-";
  const d = new Date(value + "T00:00:00");
  if (isNaN(d)) return value;
  return d.toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });
}

function renderPayslip(data) {
  const otherLines = (data.otherDeductions || []).map(item => `
    <div class="payslip-line deduction"><span>${item.label}</span><strong>-&#8369;${money(item.amount)}</strong></div>
  `).join("");

  document.getElementById("payslipOutput").innerHTML = `
    <div class="payslip-doc">
      <div class="payslip-doc-header">
        <div class="company">
          <div class="logo">PW</div>
          <div>
            <h3>${companySettings.name || "PayWise Payroll"}</h3>
            <p>${companySettings.address || "Official Employee Payslip"}</p>
          </div>
        </div>
        <div class="period">
          <div>Pay Period</div>
          <strong>${formatDate(data.periodStart)} - ${formatDate(data.periodEnd)}</strong>
          <div style="margin-top:4px;">Pay Date: ${formatDate(data.payDate)}</div>
        </div>
      </div>

      <div class="payslip-meta">
        <div><span>Employee ID</span>${data.empCode || "-"}</div>
        <div><span>Employee</span>${data.employee}</div>
        <div><span>Position</span>${data.position}</div>
        <div><span>Department</span>${data.department}</div>
        <div><span>Daily Rate</span>&#8369;${money(data.rate)}</div>
        <div><span>Status</span><span class="status-badge" data-status="${data.status}">${data.status}</span></div>
      </div>

      <p class="payslip-section-label">Earnings</p>
      <div class="payslip-line"><span>Days Worked</span><strong>${data.daysWorked}</strong></div>
      <div class="payslip-line"><span>Basic Pay</span><strong>&#8369;${money(data.basicPay)}</strong></div>
      <div class="payslip-line"><span>Overtime Pay</span><strong>&#8369;${money(data.overtimePay)}</strong></div>
      <div class="payslip-line"><span>Bonus / Allowance</span><strong>&#8369;${money(data.bonus)}</strong></div>
      <div class="payslip-line total"><span>Gross Pay</span><strong>&#8369;${money(data.grossPay)}</strong></div>

      <p class="payslip-section-label">Deductions</p>
      <div class="payslip-line deduction"><span>SSS</span><strong>-&#8369;${money(data.sss)}</strong></div>
      <div class="payslip-line deduction"><span>PhilHealth</span><strong>-&#8369;${money(data.philhealth)}</strong></div>
      <div class="payslip-line deduction"><span>Pag-IBIG</span><strong>-&#8369;${money(data.pagibig)}</strong></div>
      ${otherLines}
      <div class="payslip-line total deduction"><span>Total Deductions</span><strong>-&#8369;${money(data.deductions)}</strong></div>

      <div class="net-pay"><span>NET PAY</span><span>&#8369;${money(data.netPay)}</span></div>
    </div>
  `;
}

/* ---------- History ---------- */

function setPayrollStatus(id, status) {
  const rec = payrollHistory.find(r => r.id === id);
  if (!rec) return;
  if (status === "Cancelled" && !confirm("Void this payroll record? It will be kept for audit purposes but marked as cancelled.")) return;
  rec.status = status;
  saveData();
  renderHistory();
  updateDashboard();
}

function deletePayrollRecord(id) {
  if (!confirm("Permanently delete this cancelled payroll record?")) return;
  payrollHistory = payrollHistory.filter(r => r.id !== id);
  saveData();
  renderHistory();
  updateDashboard();
}

function renderHistory() {
  const table = document.getElementById("historyTable");
  const searchEl = document.getElementById("searchHistory");
  const search = searchEl ? searchEl.value.toLowerCase() : "";
  const dateFrom = document.getElementById("historyDateFrom") ? document.getElementById("historyDateFrom").value : "";
  const dateTo = document.getElementById("historyDateTo") ? document.getElementById("historyDateTo").value : "";
  const deptFilter = document.getElementById("historyDeptFilter") ? document.getElementById("historyDeptFilter").value : "";
  const statusFilter = document.getElementById("historyStatusFilter") ? document.getElementById("historyStatusFilter").value : "";

  const filtered = payrollHistory.filter(item => {
    const matchesSearch = item.employee.toLowerCase().includes(search) || (item.empCode || "").toLowerCase().includes(search);
    const matchesFrom = !dateFrom || (item.payDate && item.payDate >= dateFrom);
    const matchesTo = !dateTo || (item.payDate && item.payDate <= dateTo);
    const matchesDept = !deptFilter || item.department === deptFilter;
    const matchesStatus = !statusFilter || item.status === statusFilter;
    return matchesSearch && matchesFrom && matchesTo && matchesDept && matchesStatus;
  });

  if (payrollHistory.length === 0) {
    table.innerHTML = `<tr><td colspan="9" class="empty-row">No payroll records yet. Run payroll to see history here.</td></tr>`;
    return;
  }

  if (filtered.length === 0) {
    table.innerHTML = `<tr><td colspan="9" class="empty-row">No records match your filters.</td></tr>`;
    return;
  }

  table.innerHTML = filtered.map(item => {
    let actions = `<button class="action-btn view" onclick="viewPayslip(${item.id})">View</button>`;
    if (item.status === "Finalized") {
      actions += `<button class="action-btn pay-btn" onclick="setPayrollStatus(${item.id}, 'Paid')">Mark Paid</button>`;
      actions += `<button class="action-btn void-btn" onclick="setPayrollStatus(${item.id}, 'Cancelled')">Void</button>`;
    } else if (item.status === "Paid") {
      actions += `<button class="action-btn void-btn" onclick="setPayrollStatus(${item.id}, 'Cancelled')">Void</button>`;
    } else if (item.status === "Cancelled") {
      actions += `<button class="action-btn delete" onclick="deletePayrollRecord(${item.id})">Delete</button>`;
    }

    return `
    <tr>
      <td>${formatDate(item.periodStart)} - ${formatDate(item.periodEnd)}</td>
      <td>${formatDate(item.payDate)}</td>
      <td>${item.employee}</td>
      <td><span class="dept-badge" data-dept="${item.department}">${item.department}</span></td>
      <td>&#8369;${money(item.grossPay)}</td>
      <td>&#8369;${money(item.deductions)}</td>
      <td><strong>&#8369;${money(item.netPay)}</strong></td>
      <td><span class="status-badge" data-status="${item.status}">${item.status}</span></td>
      <td>${actions}</td>
    </tr>
  `;
  }).join("");
}

function viewPayslip(id) {
  const item = payrollHistory.find(record => record.id === id);
  if (item) {
    renderPayslip(item);
    showSection("payroll");
  }
}

function clearHistory() {
  if (!confirm("Clear all payroll history?")) return;
  payrollHistory = [];
  saveData();
  renderHistory();
  updateDashboard();
  document.getElementById("payslipOutput").innerHTML = `
    <div class="empty-state">
      <svg viewBox="0 0 24 24"><rect x="4" y="2.5" width="16" height="19" rx="2.5"/><path d="M8 7h8M8 11h8M8 15h5"/></svg>
      <p class="muted">No payslip generated yet.</p>
      <span class="muted small">Fill in the form and click Generate Payslip.</span>
    </div>
  `;
}

function printPayslip() {
  window.print();
}

/* ---------- Dashboard ---------- */

function renderRecentTransactions() {
  const el = document.getElementById("recentTransactions");
  if (!el) return;

  if (payrollHistory.length === 0) {
    el.innerHTML = `<tr><td colspan="4" class="empty-row">No payroll runs yet.</td></tr>`;
    return;
  }

  el.innerHTML = payrollHistory.slice(0, 5).map(item => `
    <tr>
      <td>${item.employee}</td>
      <td>${formatDate(item.periodStart)} - ${formatDate(item.periodEnd)}</td>
      <td><strong>&#8369;${money(item.netPay)}</strong></td>
      <td><span class="status-badge" data-status="${item.status}">${item.status}</span></td>
    </tr>
  `).join("");
}

function updateDashboard() {
  const activeRecords = payrollHistory.filter(item => item.status !== "Cancelled");
  const totalGross = activeRecords.reduce((sum, item) => sum + item.grossPay, 0);
  const totalDeductions = activeRecords.reduce((sum, item) => sum + item.deductions, 0);
  const totalNet = activeRecords.reduce((sum, item) => sum + item.netPay, 0);

  document.getElementById("totalEmployees").textContent = employees.filter(emp => emp.status === "Active").length;
  document.getElementById("totalGross").textContent = money(totalGross);
  document.getElementById("totalDeductions").textContent = money(totalDeductions);
  document.getElementById("totalNet").textContent = money(totalNet);

  renderRecentTransactions();
}

function updateToday() {
  document.getElementById("today").textContent = new Date().toLocaleString();
}

/* ---------- Reports ---------- */

function renderReports() {
  const dateFrom = document.getElementById("reportDateFrom") ? document.getElementById("reportDateFrom").value : "";
  const dateTo = document.getElementById("reportDateTo") ? document.getElementById("reportDateTo").value : "";

  const filtered = payrollHistory.filter(item => {
    if (item.status === "Cancelled") return false;
    const matchesFrom = !dateFrom || (item.payDate && item.payDate >= dateFrom);
    const matchesTo = !dateTo || (item.payDate && item.payDate <= dateTo);
    return matchesFrom && matchesTo;
  });

  const totalGross = filtered.reduce((sum, item) => sum + item.grossPay, 0);
  const totalDeductions = filtered.reduce((sum, item) => sum + item.deductions, 0);
  const totalNet = filtered.reduce((sum, item) => sum + item.netPay, 0);

  const cards = document.getElementById("reportSummaryCards");
  if (cards) {
    cards.innerHTML = `
      <div class="stat-card" data-accent="gold">
        <span>Total Gross Pay</span>
        <h2>&#8369;${money(totalGross)}</h2>
      </div>
      <div class="stat-card" data-accent="danger">
        <span>Total Deductions</span>
        <h2>&#8369;${money(totalDeductions)}</h2>
      </div>
      <div class="stat-card highlight">
        <span>Total Net Pay</span>
        <h2>&#8369;${money(totalNet)}</h2>
      </div>
    `;
  }

  const deptMap = {};
  filtered.forEach(item => {
    const dept = item.department || "Unassigned";
    if (!deptMap[dept]) deptMap[dept] = { runs: 0, gross: 0, deductions: 0, net: 0 };
    deptMap[dept].runs += 1;
    deptMap[dept].gross += item.grossPay;
    deptMap[dept].deductions += item.deductions;
    deptMap[dept].net += item.netPay;
  });

  const deptTable = document.getElementById("deptReportTable");
  const depts = Object.keys(deptMap);
  if (depts.length === 0) {
    deptTable.innerHTML = `<tr><td colspan="5" class="empty-row">No payroll data for this period.</td></tr>`;
  } else {
    deptTable.innerHTML = depts.map(dept => `
      <tr>
        <td><span class="dept-badge" data-dept="${dept}">${dept}</span></td>
        <td>${deptMap[dept].runs}</td>
        <td>&#8369;${money(deptMap[dept].gross)}</td>
        <td>&#8369;${money(deptMap[dept].deductions)}</td>
        <td><strong>&#8369;${money(deptMap[dept].net)}</strong></td>
      </tr>
    `).join("");
  }
}

/* ---------- Settings ---------- */

function loadSettingsIntoForm() {
  document.getElementById("setCompanyName").value = companySettings.name || "";
  document.getElementById("setCompanyAddress").value = companySettings.address || "";
  document.getElementById("setCompanyContact").value = companySettings.contact || "";
  document.getElementById("setCompanyEmail").value = companySettings.email || "";
  document.getElementById("setCompanyTin").value = companySettings.tin || "";

  document.getElementById("setSss").value = deductionDefaults.sss;
  document.getElementById("setPhilhealth").value = deductionDefaults.philhealth;
  document.getElementById("setPagibig").value = deductionDefaults.pagibig;
}

document.getElementById("companySettingsForm").addEventListener("submit", function(e) {
  e.preventDefault();
  companySettings = {
    name: document.getElementById("setCompanyName").value.trim() || "PayWise Payroll",
    address: document.getElementById("setCompanyAddress").value.trim(),
    contact: document.getElementById("setCompanyContact").value.trim(),
    email: document.getElementById("setCompanyEmail").value.trim(),
    tin: document.getElementById("setCompanyTin").value.trim()
  };
  saveData();
  alert("Company information saved.");
});

document.getElementById("deductionSettingsForm").addEventListener("submit", function(e) {
  e.preventDefault();
  const sss = Number(document.getElementById("setSss").value);
  const philhealth = Number(document.getElementById("setPhilhealth").value);
  const pagibig = Number(document.getElementById("setPagibig").value);

  if (sss < 0 || philhealth < 0 || pagibig < 0) {
    alert("Deduction defaults cannot be negative.");
    return;
  }

  deductionDefaults = { sss, philhealth, pagibig };
  saveData();
  applyDeductionDefaultsToForm();
  alert("Deduction defaults saved. New payroll runs will use these amounts.");
});

function applyDeductionDefaultsToForm() {
  const sssEl = document.getElementById("sss");
  const phEl = document.getElementById("philhealth");
  const pagibigEl = document.getElementById("pagibig");
  if (sssEl && !sssEl.value) sssEl.value = deductionDefaults.sss;
  if (phEl && !phEl.value) phEl.value = deductionDefaults.philhealth;
  if (pagibigEl && !pagibigEl.value) pagibigEl.value = deductionDefaults.pagibig;
}

/* ---------- Backup & restore ---------- */

function downloadBackup() {
  const backup = {
    employees,
    payrollHistory,
    companySettings,
    deductionDefaults,
    empCodeCounter,
    exportedAt: new Date().toISOString()
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `paywise-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function restoreBackup(event) {
  const file = event.target.files[0];
  if (!file) return;

  if (!confirm("Restoring will replace all current employees, payroll history, and settings. Continue?")) {
    event.target.value = "";
    return;
  }

  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const data = JSON.parse(e.target.result);
      if (!Array.isArray(data.employees) || !Array.isArray(data.payrollHistory)) {
        alert("This file doesn't look like a valid PayWise backup.");
        return;
      }
      employees = data.employees;
      payrollHistory = data.payrollHistory;
      companySettings = data.companySettings || companySettings;
      deductionDefaults = data.deductionDefaults || deductionDefaults;
      empCodeCounter = data.empCodeCounter || empCodeCounter;
      migrateData();
      saveData();
      renderEmployees();
      renderHistory();
      updateDashboard();
      loadSettingsIntoForm();
      alert("Backup restored successfully.");
    } catch (err) {
      alert("Could not read this backup file. Make sure it's a valid PayWise JSON export.");
    }
    event.target.value = "";
  };
  reader.readAsText(file);
}

/* ---------- Init ---------- */

migrateData();

const today = new Date().toISOString().slice(0, 10);
const periodStartEl = document.getElementById("periodStart");
const periodEndEl = document.getElementById("periodEnd");
const payDateEl = document.getElementById("payDate");
if (payDateEl) payDateEl.value = today;

addOtherDeductionRow();

setInterval(updateToday, 1000);
updateToday();
renderEmployees();
renderHistory();
updateDashboard();
applyDeductionDefaultsToForm();
updateLivePreview();
saveData();
