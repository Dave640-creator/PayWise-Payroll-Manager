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
let payslipCounter = Number(localStorage.getItem("payslipCounter")) || 0;
let otherDeductionRowCount = 0;

let attendanceRecords = JSON.parse(localStorage.getItem("attendanceRecords")) || [];
let leaveRequests = JSON.parse(localStorage.getItem("leaveRequests")) || [];
let auditLog = JSON.parse(localStorage.getItem("auditLog")) || [];

let users = JSON.parse(localStorage.getItem("users")) || [
  { id: 1, username: "admin", password: "admin123", role: "Admin", employeeId: null },
  { id: 2, username: "officer", password: "officer123", role: "Payroll Officer", employeeId: null },
  { id: 3, username: "employee", password: "employee123", role: "Employee", employeeId: 1 }
];

let currentUser = null;

const ROLE_PERMISSIONS = {
  "Admin": ["dashboard", "employees", "attendance", "payroll", "history", "reports", "settings"],
  "Payroll Officer": ["dashboard", "employees", "attendance", "payroll", "history", "reports"],
  "Employee": ["myPayslips"]
};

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
    if (rec.tax === undefined) { rec.tax = 0; changed = true; }
    if (rec.otherDeductionsTotal === undefined) { rec.otherDeductionsTotal = 0; changed = true; }
    if (!rec.empCode) { rec.empCode = ""; changed = true; }
  });

  // Assign payslip numbers to old records that don't have one, oldest first
  const needsPayslipNo = payrollHistory.filter(rec => !rec.payslipNo);
  if (needsPayslipNo.length > 0) {
    [...needsPayslipNo].reverse().forEach(rec => {
      rec.payslipNo = generatePayslipNumber(rec.payDate || rec.date);
    });
    changed = true;
  }

  if (changed) saveData();
}

function addAuditLog(action, details) {
  const actor = currentUser ? currentUser.username : "system";
  const fullDetails = (details ? details + " " : "") + "(by " + actor + ")";
  auditLog.unshift({
    id: Date.now() + Math.random(),
    timestamp: new Date().toLocaleString(),
    action: action,
    details: fullDetails
  });
  if (auditLog.length > 300) auditLog = auditLog.slice(0, 300);
  localStorage.setItem("auditLog", JSON.stringify(auditLog));
  renderAuditTrail();
}

function generatePayslipNumber(dateStr) {
  payslipCounter += 1;
  const year = dateStr ? new Date(dateStr).getFullYear() : new Date().getFullYear();
  const yearPart = isNaN(year) ? new Date().getFullYear() : year;
  localStorage.setItem("payslipCounter", String(payslipCounter));
  return "PS-" + yearPart + "-" + String(payslipCounter).padStart(5, "0");
}

const employeeForm = document.getElementById("employeeForm");
const payrollForm = document.getElementById("payrollForm");

function saveData() {
  localStorage.setItem("employees", JSON.stringify(employees));
  localStorage.setItem("payrollHistory", JSON.stringify(payrollHistory));
  localStorage.setItem("companySettings", JSON.stringify(companySettings));
  localStorage.setItem("deductionDefaults", JSON.stringify(deductionDefaults));
  localStorage.setItem("empCodeCounter", String(empCodeCounter));
  localStorage.setItem("payslipCounter", String(payslipCounter));
  localStorage.setItem("attendanceRecords", JSON.stringify(attendanceRecords));
  localStorage.setItem("leaveRequests", JSON.stringify(leaveRequests));
  localStorage.setItem("auditLog", JSON.stringify(auditLog));
  localStorage.setItem("users", JSON.stringify(users));
}

/* ---------- Navigation ---------- */

function showSection(sectionId) {
  if (currentUser) {
    const allowed = ROLE_PERMISSIONS[currentUser.role] || [];
    if (!allowed.includes(sectionId)) {
      sectionId = allowed[0] || "dashboard";
    }
  }

  document.querySelectorAll(".page").forEach(page => page.classList.remove("active-page"));
  document.getElementById(sectionId).classList.add("active-page");

  document.querySelectorAll(".nav").forEach(btn => btn.classList.remove("active"));
  const activeBtn = document.querySelector(`[data-section="${sectionId}"]`);
  activeBtn.classList.add("active");

  const titleEl = document.getElementById("pageTitle");
  const subtitleEl = document.getElementById("pageSubtitle");
  if (titleEl) titleEl.textContent = activeBtn.dataset.title || "";
  if (subtitleEl) subtitleEl.textContent = activeBtn.dataset.subtitle || "";

  if (sectionId === "reports") { renderReports(); renderAuditTrail(); populateThirteenthEmployeeDropdown(); renderTaxSummary(); }
  if (sectionId === "settings") { loadSettingsIntoForm(); renderUsersTable(); }
  if (sectionId === "attendance") { renderAttendanceTable(); renderLeaveRequests(); }
  if (sectionId === "myPayslips") renderMyPayslips();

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
  refreshAttendanceLeaveDropdowns();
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
    addAuditLog("Employee updated", `${employee.empCode} - ${employee.name}`);
  } else {
    employees.push(employee);
    addAuditLog("Employee added", `${employee.empCode} - ${employee.name}`);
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
  const emp = employees.find(e => e.id === id);
  employees = employees.filter(emp => emp.id !== id);
  if (emp) addAuditLog("Employee deleted", `${emp.empCode} - ${emp.name}`);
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

/* ---------- Statutory government contribution formulas (2026 reference rates) ---------- */

function computeSSS(monthlyCompensation) {
  const msc = Math.min(Math.max(Math.round(monthlyCompensation / 500) * 500, 5000), 35000);
  return Math.round(msc * 0.05);
}

function computePhilHealth(basicSalary) {
  const base = Math.min(Math.max(basicSalary, 10000), 100000);
  return Math.round((base * 0.05) / 2);
}

function computePagibig(monthlyCompensation) {
  const base = Math.min(monthlyCompensation, 10000);
  return Math.round(base * 0.02);
}

function computeWithholdingTax(taxableIncome) {
  if (taxableIncome <= 20833) return 0;
  const brackets = [
    { max: 33333, base: 0, rate: 0.15, over: 20833 },
    { max: 66667, base: 1875, rate: 0.20, over: 33333 },
    { max: 166667, base: 8541.8, rate: 0.25, over: 66667 },
    { max: 666667, base: 33541.8, rate: 0.30, over: 166667 },
    { max: Infinity, base: 183541.8, rate: 0.35, over: 666667 }
  ];
  const b = brackets.find(row => taxableIncome <= row.max);
  return Math.round(b.base + (taxableIncome - b.over) * b.rate);
}

function computeEarnings(emp, inputs) {
  const basicPay = emp.rate * inputs.daysWorked;
  const hourlyRate = emp.rate / 8;
  const overtimePay = inputs.overtimeHours * hourlyRate * 1.25;
  const grossPay = basicPay + overtimePay + inputs.bonus;
  return { basicPay, overtimePay, grossPay };
}

function toggleAutoCompute() {
  const autoEl = document.getElementById("autoCompute");
  if (!autoEl) return;
  const auto = autoEl.checked;
  ["sss", "philhealth", "pagibig", "tax"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.readOnly = auto;
  });
  if (auto) autoComputeGovContributions();
}

function autoComputeGovContributions() {
  const autoEl = document.getElementById("autoCompute");
  if (!autoEl || !autoEl.checked) return;

  const empId = Number(document.getElementById("payEmployee").value);
  const emp = employees.find(employee => employee.id === empId);
  if (!emp) return;

  const daysWorked = Number(document.getElementById("daysWorked").value) || 0;
  const overtimeHours = Number(document.getElementById("overtimeHours").value) || 0;
  const bonus = Number(document.getElementById("bonus").value) || 0;

  const earnings = computeEarnings(emp, { daysWorked, overtimeHours, bonus });
  const sss = computeSSS(earnings.grossPay);
  const philhealth = computePhilHealth(earnings.basicPay);
  const pagibig = computePagibig(earnings.grossPay);
  const taxableIncome = earnings.grossPay - sss - philhealth - pagibig;
  const tax = computeWithholdingTax(taxableIncome);

  document.getElementById("sss").value = sss;
  document.getElementById("philhealth").value = philhealth;
  document.getElementById("pagibig").value = pagibig;
  document.getElementById("tax").value = tax;
}

function calculatePayroll(emp, inputs) {
  const earnings = computeEarnings(emp, inputs);
  const otherTotal = inputs.otherDeductions.reduce((sum, item) => sum + item.amount, 0);
  const deductions = inputs.sss + inputs.philhealth + inputs.pagibig + inputs.tax + otherTotal;
  const netPay = earnings.grossPay - deductions;

  return { ...earnings, deductions, otherTotal, netPay };
}

function readPayrollInputs() {
  return {
    daysWorked: Number(document.getElementById("daysWorked").value) || 0,
    overtimeHours: Number(document.getElementById("overtimeHours").value) || 0,
    bonus: Number(document.getElementById("bonus").value) || 0,
    sss: Number(document.getElementById("sss").value) || 0,
    philhealth: Number(document.getElementById("philhealth").value) || 0,
    pagibig: Number(document.getElementById("pagibig").value) || 0,
    tax: Number(document.getElementById("tax").value) || 0,
    otherDeductions: readOtherDeductions()
  };
}

function updateLivePreview() {
  autoComputeGovContributions();

  const empId = Number(document.getElementById("payEmployee").value);
  const emp = employees.find(employee => employee.id === empId);

  const lpGross = document.getElementById("lpGross");
  const lpDeductions = document.getElementById("lpDeductions");
  const lpTax = document.getElementById("lpTax");
  const lpNet = document.getElementById("lpNet");
  const netWarning = document.getElementById("netWarning");
  if (!lpGross || !lpDeductions || !lpNet) return;

  if (!emp) {
    lpGross.textContent = "\u20b10.00";
    lpDeductions.textContent = "\u20b10.00";
    if (lpTax) lpTax.textContent = "\u20b10.00";
    lpNet.textContent = "\u20b10.00";
    if (netWarning) netWarning.style.display = "none";
    return;
  }

  const inputs = readPayrollInputs();
  const result = calculatePayroll(emp, inputs);

  lpGross.textContent = "\u20b1" + money(result.grossPay);
  lpDeductions.textContent = "\u20b1" + money(result.deductions);
  if (lpTax) lpTax.textContent = "\u20b1" + money(inputs.tax);
  lpNet.textContent = "\u20b1" + money(result.netPay);

  if (netWarning) netWarning.style.display = result.netPay < 0 ? "block" : "none";
}

["payEmployee", "daysWorked", "overtimeHours", "bonus", "sss", "philhealth", "pagibig", "tax"].forEach(id => {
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
    payslipNo: generatePayslipNumber(payDate),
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
    tax: inputs.tax,
    otherDeductions: inputs.otherDeductions,
    otherDeductionsTotal: result.otherTotal,
    deductions: result.deductions,
    netPay: result.netPay,
    status: "Finalized"
  };

  payrollHistory.unshift(record);
  addAuditLog("Payroll generated", `${record.payslipNo} - ${record.employee} (Net: \u20b1${money(record.netPay)})`);
  saveData();
  renderPayslip(record);
  renderHistory();
  updateDashboard();
  updateLivePreview();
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

function renderPayslip(data, targetId) {
  targetId = targetId || "payslipOutput";
  const otherLines = (data.otherDeductions || []).map(item => `
    <div class="payslip-line deduction"><span>${item.label}</span><strong>-&#8369;${money(item.amount)}</strong></div>
  `).join("");

  document.getElementById(targetId).innerHTML = `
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
          <div class="payslip-no" style="margin-top:4px;">${data.payslipNo || ""}</div>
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
      <div class="payslip-line deduction"><span>Withholding Tax</span><strong>-&#8369;${money(data.tax || 0)}</strong></div>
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
  const prevStatus = rec.status;
  rec.status = status;
  addAuditLog("Payroll status changed", `${rec.payslipNo || rec.id} - ${rec.employee}: ${prevStatus} \u2192 ${status}`);
  saveData();
  renderHistory();
  updateDashboard();
}

function deletePayrollRecord(id) {
  if (!confirm("Permanently delete this cancelled payroll record?")) return;
  const rec = payrollHistory.find(r => r.id === id);
  payrollHistory = payrollHistory.filter(r => r.id !== id);
  if (rec) addAuditLog("Payroll record deleted", `${rec.payslipNo || rec.id} - ${rec.employee}`);
  saveData();
  renderHistory();
  updateDashboard();
}

function renderHistory() {
  const table = document.getElementById("historyTable");
  const filtered = getFilteredHistory();

  if (payrollHistory.length === 0) {
    table.innerHTML = `<tr><td colspan="10" class="empty-row">No payroll records yet. Run payroll to see history here.</td></tr>`;
    return;
  }

  if (filtered.length === 0) {
    table.innerHTML = `<tr><td colspan="10" class="empty-row">No records match your filters.</td></tr>`;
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
      <td class="payslip-no">${item.payslipNo || "-"}</td>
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
  addAuditLog("Company settings updated", companySettings.name);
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
  addAuditLog("Deduction defaults updated", `SSS: \u20b1${money(sss)}, PhilHealth: \u20b1${money(philhealth)}, Pag-IBIG: \u20b1${money(pagibig)}`);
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
    payslipCounter,
    attendanceRecords,
    leaveRequests,
    auditLog,
    exportedAt: new Date().toISOString()
  };
  addAuditLog("Backup downloaded", "");
  saveData();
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
      payslipCounter = data.payslipCounter || payslipCounter;
      attendanceRecords = Array.isArray(data.attendanceRecords) ? data.attendanceRecords : [];
      leaveRequests = Array.isArray(data.leaveRequests) ? data.leaveRequests : [];
      auditLog = Array.isArray(data.auditLog) ? data.auditLog : [];
      migrateData();
      saveData();
      renderEmployees();
      renderHistory();
      renderAttendanceTable();
      renderLeaveRequests();
      renderAuditTrail();
      updateDashboard();
      loadSettingsIntoForm();
      addAuditLog("Backup restored", file.name);
      alert("Backup restored successfully.");
    } catch (err) {
      alert("Could not read this backup file. Make sure it's a valid PayWise JSON export.");
    }
    event.target.value = "";
  };
  reader.readAsText(file);
}

/* ---------- Attendance & Leave ---------- */

function switchAttendanceTab(tab) {
  document.querySelectorAll(".tab-btn").forEach(btn => btn.classList.toggle("active", btn.dataset.tab === tab));
  document.querySelectorAll(".tab-panel").forEach(panel => panel.classList.toggle("active-tab", panel.id === tab));
}

function activeEmployeeOptionsHtml(selectedId) {
  const activeEmployees = employees.filter(emp => emp.status === "Active");
  return `<option value="">Select employee</option>` + activeEmployees.map(emp =>
    `<option value="${emp.id}" ${String(emp.id) === String(selectedId) ? "selected" : ""}>${emp.empCode || ""} - ${emp.name}</option>`
  ).join("");
}

function refreshAttendanceLeaveDropdowns() {
  const attSelect = document.getElementById("attEmployee");
  const leaveSelect = document.getElementById("leaveEmployee");
  if (attSelect) { const cur = attSelect.value; attSelect.innerHTML = activeEmployeeOptionsHtml(cur); }
  if (leaveSelect) { const cur = leaveSelect.value; leaveSelect.innerHTML = activeEmployeeOptionsHtml(cur); }
}

const attendanceForm = document.getElementById("attendanceForm");
if (attendanceForm) {
  attendanceForm.addEventListener("submit", function(e) {
    e.preventDefault();

    const empId = Number(document.getElementById("attEmployee").value);
    const emp = employees.find(employee => employee.id === empId);
    if (!emp) {
      alert("Please select an employee.");
      return;
    }

    const periodStart = document.getElementById("attPeriodStart").value;
    const periodEnd = document.getElementById("attPeriodEnd").value;
    if (!periodStart || !periodEnd) {
      alert("Please set the attendance period.");
      return;
    }
    if (new Date(periodEnd) < new Date(periodStart)) {
      alert("Period End Date cannot be earlier than the Start Date.");
      return;
    }

    const daysPresent = Number(document.getElementById("attDaysPresent").value) || 0;
    const daysAbsent = Number(document.getElementById("attDaysAbsent").value) || 0;
    const lateHours = Number(document.getElementById("attLateHours").value) || 0;
    const undertimeHours = Number(document.getElementById("attUndertimeHours").value) || 0;
    const overtimeHours = Number(document.getElementById("attOvertimeHours").value) || 0;
    const leaveDays = Number(document.getElementById("attLeaveDays").value) || 0;

    if (daysPresent < 0 || daysAbsent < 0 || daysPresent + daysAbsent > 31) {
      alert("Days Present and Days Absent must be non-negative and add up to 31 or fewer.");
      return;
    }
    if (lateHours < 0 || undertimeHours < 0 || overtimeHours < 0) {
      alert("Hours cannot be negative.");
      return;
    }

    const record = {
      id: Date.now(),
      employeeId: emp.id,
      empCode: emp.empCode || "",
      employeeName: emp.name,
      periodStart,
      periodEnd,
      daysPresent,
      daysAbsent,
      lateHours,
      undertimeHours,
      overtimeHours,
      leaveDays,
      remarks: document.getElementById("attRemarks").value.trim()
    };

    attendanceRecords.unshift(record);
    addAuditLog("Attendance recorded", `${emp.empCode} - ${emp.name}: Present ${daysPresent}, Absent ${daysAbsent}`);
    saveData();
    resetAttendanceForm();
    renderAttendanceTable();
  });
}

function resetAttendanceForm() {
  if (!attendanceForm) return;
  attendanceForm.reset();
  document.getElementById("attDaysAbsent").value = 0;
  document.getElementById("attLateHours").value = 0;
  document.getElementById("attUndertimeHours").value = 0;
  document.getElementById("attOvertimeHours").value = 0;
  document.getElementById("attLeaveDays").value = 0;
}

function deleteAttendanceRecord(id) {
  if (!confirm("Delete this attendance record?")) return;
  const rec = attendanceRecords.find(r => r.id === id);
  attendanceRecords = attendanceRecords.filter(r => r.id !== id);
  if (rec) addAuditLog("Attendance record deleted", `${rec.empCode} - ${rec.employeeName}`);
  saveData();
  renderAttendanceTable();
}

function renderAttendanceTable() {
  const table = document.getElementById("attendanceTable");
  if (!table) return;

  if (attendanceRecords.length === 0) {
    table.innerHTML = `<tr><td colspan="6" class="empty-row">No attendance records yet.</td></tr>`;
    return;
  }

  table.innerHTML = attendanceRecords.map(rec => `
    <tr>
      <td>${rec.employeeName}</td>
      <td>${formatDate(rec.periodStart)} - ${formatDate(rec.periodEnd)}</td>
      <td>${rec.daysPresent}</td>
      <td>${rec.daysAbsent}</td>
      <td>${rec.lateHours} / ${rec.undertimeHours} / ${rec.overtimeHours}</td>
      <td><button class="action-btn delete" onclick="deleteAttendanceRecord(${rec.id})">Delete</button></td>
    </tr>
  `).join("");
}

const leaveForm = document.getElementById("leaveForm");
if (leaveForm) {
  leaveForm.addEventListener("submit", function(e) {
    e.preventDefault();

    const empId = Number(document.getElementById("leaveEmployee").value);
    const emp = employees.find(employee => employee.id === empId);
    if (!emp) {
      alert("Please select an employee.");
      return;
    }

    const startDate = document.getElementById("leaveStart").value;
    const endDate = document.getElementById("leaveEnd").value;
    if (!startDate || !endDate) {
      alert("Please set the leave dates.");
      return;
    }
    if (new Date(endDate) < new Date(startDate)) {
      alert("End Date cannot be earlier than the Start Date.");
      return;
    }

    const days = Math.round((new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24)) + 1;

    const request = {
      id: Date.now(),
      employeeId: emp.id,
      empCode: emp.empCode || "",
      employeeName: emp.name,
      leaveType: document.getElementById("leaveType").value,
      startDate,
      endDate,
      days,
      reason: document.getElementById("leaveReason").value.trim(),
      status: "Pending",
      dateRequested: new Date().toLocaleString()
    };

    leaveRequests.unshift(request);
    addAuditLog("Leave requested", `${emp.empCode} - ${emp.name}: ${request.leaveType}, ${days} day(s)`);
    saveData();
    leaveForm.reset();
    renderLeaveRequests();
  });
}

function setLeaveStatus(id, status) {
  const req = leaveRequests.find(r => r.id === id);
  if (!req) return;
  req.status = status;
  addAuditLog("Leave " + status.toLowerCase(), `${req.empCode} - ${req.employeeName}: ${req.leaveType}`);
  saveData();
  renderLeaveRequests();
}

function renderLeaveRequests() {
  const table = document.getElementById("leaveTable");
  if (!table) return;
  const statusFilter = document.getElementById("leaveStatusFilter") ? document.getElementById("leaveStatusFilter").value : "";

  const filtered = leaveRequests.filter(req => !statusFilter || req.status === statusFilter);

  if (leaveRequests.length === 0) {
    table.innerHTML = `<tr><td colspan="6" class="empty-row">No leave requests yet.</td></tr>`;
    return;
  }
  if (filtered.length === 0) {
    table.innerHTML = `<tr><td colspan="6" class="empty-row">No requests match this filter.</td></tr>`;
    return;
  }

  table.innerHTML = filtered.map(req => {
    let actions = "";
    if (req.status === "Pending") {
      actions = `<button class="action-btn pay-btn" onclick="setLeaveStatus(${req.id}, 'Approved')">Approve</button>
                 <button class="action-btn void-btn" onclick="setLeaveStatus(${req.id}, 'Rejected')">Reject</button>`;
    }
    return `
      <tr>
        <td>${req.employeeName}</td>
        <td>${req.leaveType}</td>
        <td>${formatDate(req.startDate)} - ${formatDate(req.endDate)}</td>
        <td>${req.days}</td>
        <td><span class="status-badge" data-status="${req.status}">${req.status}</span></td>
        <td>${actions || "-"}</td>
      </tr>
    `;
  }).join("");
}

function loadApprovedLeaveDays() {
  const empId = Number(document.getElementById("attEmployee").value);
  const periodStart = document.getElementById("attPeriodStart").value;
  const periodEnd = document.getElementById("attPeriodEnd").value;

  if (!empId) {
    alert("Select an employee first.");
    return;
  }
  if (!periodStart || !periodEnd) {
    alert("Set the attendance period first.");
    return;
  }

  const approved = leaveRequests.filter(req =>
    req.employeeId === empId &&
    req.status === "Approved" &&
    req.startDate <= periodEnd &&
    req.endDate >= periodStart
  );

  const totalDays = approved.reduce((sum, req) => sum + req.days, 0);
  document.getElementById("attLeaveDays").value = totalDays;

  if (approved.length === 0) {
    alert("No approved leave requests found for this employee within the selected period.");
  }
}

function loadFromAttendance() {
  const empId = Number(document.getElementById("payEmployee").value);
  if (!empId) {
    alert("Select an employee first.");
    return;
  }

  const periodStart = document.getElementById("periodStart").value;
  const periodEnd = document.getElementById("periodEnd").value;

  let match;
  if (periodStart && periodEnd) {
    match = attendanceRecords.find(rec => rec.employeeId === empId && rec.periodStart === periodStart && rec.periodEnd === periodEnd);
  }
  if (!match) {
    match = attendanceRecords.find(rec => rec.employeeId === empId);
  }

  if (!match) {
    alert("No attendance record found for this employee. Log attendance first.");
    return;
  }

  document.getElementById("daysWorked").value = match.daysPresent;
  document.getElementById("overtimeHours").value = match.overtimeHours;
  if (!periodStart) document.getElementById("periodStart").value = match.periodStart;
  if (!periodEnd) document.getElementById("periodEnd").value = match.periodEnd;

  updateLivePreview();
}

/* ---------- Audit trail ---------- */

function renderAuditTrail() {
  const table = document.getElementById("auditTable");
  if (!table) return;

  if (auditLog.length === 0) {
    table.innerHTML = `<tr><td colspan="3" class="empty-row">No activity logged yet.</td></tr>`;
    return;
  }

  table.innerHTML = auditLog.map(entry => `
    <tr>
      <td>${entry.timestamp}</td>
      <td>${entry.action}</td>
      <td>${entry.details || "-"}</td>
    </tr>
  `).join("");
}

/* ---------- Authentication & RBAC ---------- */

function applyRolePermissions() {
  if (!currentUser) return;
  const allowed = ROLE_PERMISSIONS[currentUser.role] || [];
  document.querySelectorAll(".nav").forEach(btn => {
    const section = btn.dataset.section;
    btn.classList.toggle("role-hidden", !allowed.includes(section));
  });
}

function onLoginSuccess() {
  document.getElementById("loginScreen").classList.add("hidden");
  document.getElementById("appRoot").classList.remove("hidden");

  document.getElementById("currentUserName").textContent = currentUser.username;
  document.getElementById("currentUserRole").textContent = currentUser.role;
  document.getElementById("userAvatar").textContent = currentUser.username.charAt(0).toUpperCase();

  applyRolePermissions();

  const allowed = ROLE_PERMISSIONS[currentUser.role] || ["dashboard"];
  showSection(allowed[0]);

  renderUsersTable();
  refreshUserEmployeeDropdown();
}

const loginForm = document.getElementById("loginForm");
if (loginForm) {
  loginForm.addEventListener("submit", function(e) {
    e.preventDefault();
    const username = document.getElementById("loginUsername").value.trim();
    const password = document.getElementById("loginPassword").value;
    const errorEl = document.getElementById("loginError");

    const user = users.find(u => u.username.toLowerCase() === username.toLowerCase() && u.password === password);
    if (!user) {
      errorEl.textContent = "Invalid username or password.";
      errorEl.style.display = "block";
      return;
    }

    errorEl.style.display = "none";
    currentUser = user;
    localStorage.setItem("currentUserId", String(user.id));
    addAuditLog("User logged in", user.username);
    loginForm.reset();
    onLoginSuccess();
  });
}

function logout() {
  if (!confirm("Sign out?")) return;
  addAuditLog("User logged out", currentUser ? currentUser.username : "");
  localStorage.removeItem("currentUserId");
  location.reload();
}

function tryAutoLogin() {
  const savedId = localStorage.getItem("currentUserId");
  if (!savedId) return false;
  const user = users.find(u => u.id === Number(savedId));
  if (!user) return false;
  currentUser = user;
  onLoginSuccess();
  return true;
}

/* ---------- Users management ---------- */

function toggleUserEmployeeLink() {
  const role = document.getElementById("newUserRole").value;
  const wrap = document.getElementById("userEmployeeLinkWrap");
  if (wrap) wrap.style.display = role === "Employee" ? "block" : "none";
}

function refreshUserEmployeeDropdown() {
  const select = document.getElementById("newUserEmployee");
  if (!select) return;
  select.innerHTML = employees.map(emp => `<option value="${emp.id}">${emp.empCode || ""} - ${emp.name}</option>`).join("");
}

const userForm = document.getElementById("userForm");
if (userForm) {
  userForm.addEventListener("submit", function(e) {
    e.preventDefault();

    const username = document.getElementById("newUsername").value.trim();
    const password = document.getElementById("newPassword").value;
    const role = document.getElementById("newUserRole").value;
    const employeeId = role === "Employee" ? Number(document.getElementById("newUserEmployee").value) : null;

    if (!username || !password) {
      alert("Username and password are required.");
      return;
    }
    if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
      alert("That username is already taken.");
      return;
    }
    if (role === "Employee" && !employeeId) {
      alert("Please link this account to an employee.");
      return;
    }

    const newUser = { id: Date.now(), username, password, role, employeeId };
    users.push(newUser);
    addAuditLog("User account created", `${username} (${role})`);
    saveData();
    userForm.reset();
    toggleUserEmployeeLink();
    renderUsersTable();
  });
}

function deleteUser(id) {
  const target = users.find(u => u.id === id);
  if (!target) return;
  if (currentUser && target.id === currentUser.id) {
    alert("You can't delete the account you're currently signed in with.");
    return;
  }
  if (target.role === "Admin" && users.filter(u => u.role === "Admin").length <= 1) {
    alert("At least one Admin account must remain.");
    return;
  }
  if (!confirm(`Delete user "${target.username}"?`)) return;
  users = users.filter(u => u.id !== id);
  addAuditLog("User account deleted", target.username);
  saveData();
  renderUsersTable();
}

function renderUsersTable() {
  const table = document.getElementById("usersTable");
  if (!table) return;

  table.innerHTML = users.map(u => {
    const linkedEmp = u.employeeId ? employees.find(emp => emp.id === u.employeeId) : null;
    return `
      <tr>
        <td>${u.username}</td>
        <td><span class="status-badge" data-status="${u.role === 'Admin' ? 'Active' : (u.role === 'Payroll Officer' ? 'Finalized' : 'Pending')}">${u.role}</span></td>
        <td>${linkedEmp ? linkedEmp.name : "-"}</td>
        <td><button class="action-btn delete" onclick="deleteUser(${u.id})">Delete</button></td>
      </tr>
    `;
  }).join("");
}

/* ---------- My Payslips (Employee self-service) ---------- */

function renderMyPayslips() {
  if (!currentUser || !currentUser.employeeId) return;
  const emp = employees.find(e => e.id === currentUser.employeeId);
  const profilePanel = document.getElementById("myProfilePanel");
  const table = document.getElementById("myPayslipsTable");
  if (!emp) {
    if (profilePanel) profilePanel.innerHTML = `<p class="muted">No employee profile is linked to this account.</p>`;
    if (table) table.innerHTML = `<tr><td colspan="6" class="empty-row">No records.</td></tr>`;
    return;
  }

  if (profilePanel) {
    profilePanel.innerHTML = `
      <h2>My Profile</h2>
      <div class="profile-grid">
        <div><span>Employee ID</span><strong>${emp.empCode || "-"}</strong></div>
        <div><span>Name</span><strong>${emp.name}</strong></div>
        <div><span>Position</span><strong>${emp.position}</strong></div>
        <div><span>Department</span><strong>${emp.department}</strong></div>
        <div><span>Status</span><span class="status-badge" data-status="${emp.status}">${emp.status}</span></div>
        <div><span>Date Hired</span><strong>${formatDate(emp.dateHired)}</strong></div>
      </div>
    `;
  }

  const myRecords = payrollHistory.filter(rec => rec.empCode && rec.empCode === emp.empCode);

  if (table) {
    if (myRecords.length === 0) {
      table.innerHTML = `<tr><td colspan="6" class="empty-row">No payslips yet.</td></tr>`;
    } else {
      table.innerHTML = myRecords.map(rec => `
        <tr>
          <td class="payslip-no">${rec.payslipNo || "-"}</td>
          <td>${formatDate(rec.periodStart)} - ${formatDate(rec.periodEnd)}</td>
          <td>${formatDate(rec.payDate)}</td>
          <td><strong>&#8369;${money(rec.netPay)}</strong></td>
          <td><span class="status-badge" data-status="${rec.status}">${rec.status}</span></td>
          <td><button class="action-btn view" onclick="viewMyPayslip(${rec.id})">View</button></td>
        </tr>
      `).join("");
    }
  }
}

function viewMyPayslip(id) {
  const rec = payrollHistory.find(r => r.id === id);
  if (!rec || !currentUser) return;
  const emp = employees.find(e => e.id === currentUser.employeeId);
  if (!emp || rec.empCode !== emp.empCode) return;
  renderPayslip(rec, "myPayslipOutput");
}

/* ---------- Export CSV ---------- */

function escapeCSV(val) {
  const s = String(val === undefined || val === null ? "" : val);
  if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function downloadCSV(filename, headers, rows) {
  const lines = [headers, ...rows].map(row => row.map(escapeCSV).join(",")).join("\r\n");
  const blob = new Blob(["\ufeff" + lines], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function getFilteredHistory() {
  const searchEl = document.getElementById("searchHistory");
  const search = searchEl ? searchEl.value.toLowerCase() : "";
  const dateFrom = document.getElementById("historyDateFrom") ? document.getElementById("historyDateFrom").value : "";
  const dateTo = document.getElementById("historyDateTo") ? document.getElementById("historyDateTo").value : "";
  const deptFilter = document.getElementById("historyDeptFilter") ? document.getElementById("historyDeptFilter").value : "";
  const statusFilter = document.getElementById("historyStatusFilter") ? document.getElementById("historyStatusFilter").value : "";

  return payrollHistory.filter(item => {
    const matchesSearch = item.employee.toLowerCase().includes(search) || (item.empCode || "").toLowerCase().includes(search);
    const matchesFrom = !dateFrom || (item.payDate && item.payDate >= dateFrom);
    const matchesTo = !dateTo || (item.payDate && item.payDate <= dateTo);
    const matchesDept = !deptFilter || item.department === deptFilter;
    const matchesStatus = !statusFilter || item.status === statusFilter;
    return matchesSearch && matchesFrom && matchesTo && matchesDept && matchesStatus;
  });
}

function exportHistoryCSV() {
  const rows = getFilteredHistory().map(item => [
    item.payslipNo, item.periodStart, item.periodEnd, item.payDate,
    item.empCode, item.employee, item.department,
    item.grossPay.toFixed(2), item.deductions.toFixed(2), item.netPay.toFixed(2), item.status
  ]);
  const headers = ["Payslip No", "Period Start", "Period End", "Pay Date", "Employee ID", "Employee", "Department", "Gross Pay", "Deductions", "Net Pay", "Status"];
  downloadCSV("payroll-history.csv", headers, rows);
  addAuditLog("Exported payroll history CSV", `${rows.length} record(s)`);
}

function getFilteredDeptReport() {
  const dateFrom = document.getElementById("reportDateFrom") ? document.getElementById("reportDateFrom").value : "";
  const dateTo = document.getElementById("reportDateTo") ? document.getElementById("reportDateTo").value : "";

  const filtered = payrollHistory.filter(item => {
    if (item.status === "Cancelled") return false;
    const matchesFrom = !dateFrom || (item.payDate && item.payDate >= dateFrom);
    const matchesTo = !dateTo || (item.payDate && item.payDate <= dateTo);
    return matchesFrom && matchesTo;
  });

  const deptMap = {};
  filtered.forEach(item => {
    const dept = item.department || "Unassigned";
    if (!deptMap[dept]) deptMap[dept] = { runs: 0, gross: 0, deductions: 0, net: 0 };
    deptMap[dept].runs += 1;
    deptMap[dept].gross += item.grossPay;
    deptMap[dept].deductions += item.deductions;
    deptMap[dept].net += item.netPay;
  });

  return deptMap;
}

function exportDeptReportCSV() {
  const deptMap = getFilteredDeptReport();
  const rows = Object.keys(deptMap).map(dept => [
    dept, deptMap[dept].runs, deptMap[dept].gross.toFixed(2), deptMap[dept].deductions.toFixed(2), deptMap[dept].net.toFixed(2)
  ]);
  const headers = ["Department", "Payroll Runs", "Gross Pay", "Deductions", "Net Pay"];
  downloadCSV("department-payroll-report.csv", headers, rows);
  addAuditLog("Exported department report CSV", `${rows.length} department(s)`);
}

function printReports() {
  document.body.classList.add("print-reports-mode");
  window.print();
}

window.addEventListener("afterprint", () => {
  document.body.classList.remove("print-reports-mode");
});

/* ---------- 13th Month Pay & Withholding Tax Summary ---------- */

function populateThirteenthEmployeeDropdown() {
  const select = document.getElementById("thirteenthEmployee");
  if (!select) return;
  const current = select.value;
  select.innerHTML = employees.map(emp => `<option value="${emp.empCode}">${emp.empCode || ""} - ${emp.name}</option>`).join("");
  if (current) select.value = current;

  const yearEl = document.getElementById("thirteenthYear");
  if (yearEl && !yearEl.value) yearEl.value = new Date().getFullYear();
  const taxYearEl = document.getElementById("taxSummaryYear");
  if (taxYearEl && !taxYearEl.value) taxYearEl.value = new Date().getFullYear();
}

function calculateThirteenthMonth() {
  const empCode = document.getElementById("thirteenthEmployee").value;
  const year = Number(document.getElementById("thirteenthYear").value);
  const resultEl = document.getElementById("thirteenthResult");
  if (!empCode || !year) {
    resultEl.innerHTML = `<p class="muted">Select an employee and year.</p>`;
    return;
  }

  const records = payrollHistory.filter(rec =>
    rec.empCode === empCode &&
    rec.status !== "Cancelled" &&
    rec.payDate && new Date(rec.payDate).getFullYear() === year
  );

  const totalBasic = records.reduce((sum, rec) => sum + rec.basicPay, 0);
  const thirteenth = totalBasic / 12;
  const emp = employees.find(e => e.empCode === empCode);

  resultEl.innerHTML = `
    <p class="muted">Total basic pay for ${year} (${records.length} payroll run${records.length === 1 ? "" : "s"}): <strong>&#8369;${money(totalBasic)}</strong></p>
    <p style="margin-top:6px;">${emp ? emp.name : empCode} &mdash; 13th Month Pay: <span class="th-amount">&#8369;${money(thirteenth)}</span></p>
    <p class="muted small" style="margin-top:6px;">13th month pay up to &#8369;90,000/year is non-taxable. Any excess should be added to taxable compensation.</p>
  `;
}

function getTaxSummaryData(year) {
  const filtered = payrollHistory.filter(rec =>
    rec.status !== "Cancelled" &&
    rec.payDate && new Date(rec.payDate).getFullYear() === year
  );

  const map = {};
  filtered.forEach(rec => {
    const key = rec.empCode || rec.employee;
    if (!map[key]) {
      map[key] = { empCode: rec.empCode, employee: rec.employee, gross: 0, sss: 0, philhealth: 0, pagibig: 0, tax: 0 };
    }
    map[key].gross += rec.grossPay;
    map[key].sss += rec.sss;
    map[key].philhealth += rec.philhealth;
    map[key].pagibig += rec.pagibig;
    map[key].tax += rec.tax || 0;
  });

  return map;
}

function renderTaxSummary() {
  const table = document.getElementById("taxSummaryTable");
  if (!table) return;
  const year = Number(document.getElementById("taxSummaryYear").value) || new Date().getFullYear();
  const map = getTaxSummaryData(year);
  const keys = Object.keys(map);

  if (keys.length === 0) {
    table.innerHTML = `<tr><td colspan="7" class="empty-row">No payroll data for ${year}.</td></tr>`;
    return;
  }

  table.innerHTML = keys.map(key => {
    const row = map[key];
    return `
      <tr>
        <td>${row.empCode || "-"}</td>
        <td>${row.employee}</td>
        <td>&#8369;${money(row.gross)}</td>
        <td>&#8369;${money(row.sss)}</td>
        <td>&#8369;${money(row.philhealth)}</td>
        <td>&#8369;${money(row.pagibig)}</td>
        <td><strong>&#8369;${money(row.tax)}</strong></td>
      </tr>
    `;
  }).join("");
}

function exportTaxSummaryCSV() {
  const year = Number(document.getElementById("taxSummaryYear").value) || new Date().getFullYear();
  const map = getTaxSummaryData(year);
  const rows = Object.keys(map).map(key => {
    const row = map[key];
    return [row.empCode, row.employee, row.gross.toFixed(2), row.sss.toFixed(2), row.philhealth.toFixed(2), row.pagibig.toFixed(2), row.tax.toFixed(2)];
  });
  const headers = ["Employee ID", "Employee", "Total Gross", "Total SSS", "Total PhilHealth", "Total Pag-IBIG", "Total Withholding Tax"];
  downloadCSV(`withholding-tax-summary-${year}.csv`, headers, rows);
  addAuditLog("Exported withholding tax summary", `Year ${year}, ${rows.length} employee(s)`);
}

/* ---------- Init ---------- */

migrateData();

const today = new Date().toISOString().slice(0, 10);
const periodStartEl = document.getElementById("periodStart");
const periodEndEl = document.getElementById("periodEnd");
const payDateEl = document.getElementById("payDate");
if (payDateEl) payDateEl.value = today;

addOtherDeductionRow();
toggleAutoCompute();

setInterval(updateToday, 1000);
updateToday();
renderEmployees();
renderHistory();
renderAttendanceTable();
renderLeaveRequests();
renderAuditTrail();
updateDashboard();
applyDeductionDefaultsToForm();
updateLivePreview();
saveData();

tryAutoLogin();