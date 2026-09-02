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
  tin: "",
  departments: ["Admin", "Sales", "Operations", "IT", "Finance"],
  lockedPeriods: [],
  dataVersion: 3,
  bankExports: [],
  holidays: [],
  payrollRules: {
    overtimeMultiplier: 1.25,
    restDayMultiplier: 1.30,
    nightDiffMultiplier: 0.10,
    regularHolidayMultiplier: 2.0,
    specialHolidayMultiplier: 1.30,
    standardHoursPerDay: 8
  },
  makerChecker: false,
  gov: {}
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

let loans = JSON.parse(localStorage.getItem("loans")) || [];
let loanTransactions = JSON.parse(localStorage.getItem("loanTransactions")) || [];
let payrollPeriods = JSON.parse(localStorage.getItem("payrollPeriods")) || [];
let recurringDeductions = JSON.parse(localStorage.getItem("recurringDeductions")) || [];

let users = JSON.parse(localStorage.getItem("users")) || [];

let currentUser = null;
let currentDetailEmployeeId = null;
let inactivityTimer = null;
const INACTIVITY_LIMIT_MS = 15 * 60 * 1000; // 15 minutes

const ROLE_PERMISSIONS = {
  "Admin": ["dashboard", "employees", "attendance", "payroll", "loans", "history", "reports", "settings"],
  "Payroll Officer": ["dashboard", "employees", "attendance", "payroll", "loans", "history", "reports"],
  "Employee": ["myPayslips"]
};

/* ---------- Security helper: HTML escaping ---------- */
/* Applied wherever user-supplied text is inserted via innerHTML, to prevent
   stored XSS from names, remarks, reasons, labels, company info, etc. */
function escapeHtml(value) {
  if (value === undefined || value === null) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* ---------- Migration: fill in new fields on old data ---------- */

function migrateData() {
  let changed = false;

  if (!Array.isArray(companySettings.departments) || companySettings.departments.length === 0) {
    companySettings.departments = ["Admin", "Sales", "Operations", "IT", "Finance"];
    changed = true;
  }
  if (!Array.isArray(companySettings.lockedPeriods)) {
    companySettings.lockedPeriods = [];
    changed = true;
  }

  employees.forEach(emp => {
    if (!emp.empCode) {
      empCodeCounter += 1;
      emp.empCode = "EMP-" + String(empCodeCounter).padStart(4, "0");
      changed = true;
    }
    if (!emp.status) { emp.status = "Active"; changed = true; }
    if (emp.dateHired === undefined) { emp.dateHired = ""; changed = true; }
    if (emp.contact === undefined) { emp.contact = ""; changed = true; }
    if (emp.employmentType === undefined) { emp.employmentType = "Regular"; changed = true; }
    if (emp.payFrequency === undefined) { emp.payFrequency = "Monthly"; changed = true; }
    if (emp.payType === undefined) { emp.payType = "Daily"; changed = true; }
    if (emp.rateEffectiveDate === undefined) { emp.rateEffectiveDate = ""; changed = true; }
    if (emp.birthdate === undefined) { emp.birthdate = ""; changed = true; }
    if (emp.email === undefined) { emp.email = ""; changed = true; }
    if (emp.address === undefined) { emp.address = ""; changed = true; }
    if (emp.emergencyName === undefined) { emp.emergencyName = ""; changed = true; }
    if (emp.emergencyPhone === undefined) { emp.emergencyPhone = ""; changed = true; }
    if (emp.sssNo === undefined) { emp.sssNo = ""; changed = true; }
    if (emp.philhealthNo === undefined) { emp.philhealthNo = ""; changed = true; }
    if (emp.pagibigNo === undefined) { emp.pagibigNo = ""; changed = true; }
    if (emp.tin === undefined) { emp.tin = ""; changed = true; }
    if (emp.bankName === undefined) { emp.bankName = ""; changed = true; }
    if (emp.bankAccount === undefined) { emp.bankAccount = ""; changed = true; }
    if (emp.vlBalance === undefined) { emp.vlBalance = 5; changed = true; }
    if (emp.slBalance === undefined) { emp.slBalance = 5; changed = true; }
    if (!Array.isArray(emp.salaryHistory)) { emp.salaryHistory = []; changed = true; }
    if (!Array.isArray(emp.employmentHistory)) { emp.employmentHistory = []; changed = true; }
    if (!companySettings.departments.includes(emp.department) && emp.department) {
      companySettings.departments.push(emp.department);
      changed = true;
    }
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
    if (rec.holidayPay === undefined) { rec.holidayPay = 0; changed = true; }
    if (rec.restDayPay === undefined) { rec.restDayPay = 0; changed = true; }
    if (rec.nightDiffPay === undefined) { rec.nightDiffPay = 0; changed = true; }
    if (rec.employerSss === undefined) { rec.employerSss = 0; changed = true; }
    if (rec.employerPhilhealth === undefined) { rec.employerPhilhealth = 0; changed = true; }
    if (rec.employerPagibig === undefined) { rec.employerPagibig = 0; changed = true; }
    if (!Array.isArray(rec.loanDeductions)) { rec.loanDeductions = []; changed = true; }
    if (rec.loanDeductionsTotal === undefined) { rec.loanDeductionsTotal = 0; changed = true; }
    if (rec.payFrequency === undefined) { rec.payFrequency = "Monthly"; changed = true; }
  });

  if (!Array.isArray(loans)) { loans = []; changed = true; }
  if (!Array.isArray(recurringDeductions)) { recurringDeductions = []; changed = true; }

  /* Attendance: split paid / unpaid leave (legacy records treat all leave as paid for continuity Ã¢â‚¬â€ adjust explicitly if needed) */
  attendanceRecords.forEach(rec => {
    if (rec.paidLeaveDays === undefined) { rec.paidLeaveDays = Number(rec.leaveDays) || 0; changed = true; }
    if (rec.unpaidLeaveDays === undefined) { rec.unpaidLeaveDays = 0; changed = true; }
  });

  /* Government configuration defaults (effective-dated, table-driven) */
  if (!companySettings.gov || typeof companySettings.gov !== "object") { companySettings.gov = {}; changed = true; }
  if (!companySettings.payrollRules) { companySettings.payrollRules = { overtimeMultiplier: 1.25, restDayMultiplier: 1.30, nightDiffMultiplier: 0.10, regularHolidayMultiplier: 2.0, specialHolidayMultiplier: 1.30, standardHoursPerDay: 8 }; changed = true; }
  if (!Array.isArray(companySettings.holidays)) { companySettings.holidays = []; changed = true; }
  if (!Array.isArray(companySettings.bankExports)) { companySettings.bankExports = []; changed = true; }
  ensureGovDefaults();

  /* Payroll period registry: group historical records into periods (non-destructively) */
  if (!Array.isArray(payrollPeriods)) { payrollPeriods = []; changed = true; }
  [...payrollHistory].reverse().forEach(rec => {
    if (!rec.periodId) {
      const key = [rec.periodStart || "", rec.periodEnd || "", rec.payDate || ""].join("|");
      let period = payrollPeriods.find(p => p.periodKey === key);
      if (!period) {
        period = {
          id: Date.now() + Math.random() * 1000,
          periodKey: key,
          start: rec.periodStart || "",
          end: rec.periodEnd || "",
          payDate: rec.payDate || "",
          frequency: rec.payFrequency || "Monthly",
          status: rec.status === "Paid" ? "PAID" : (rec.status === "Finalized" ? "APPROVED" : rec.status === "Pending Approval" ? "PENDING_APPROVAL" : rec.status === "Cancelled" ? "CANCELLED" : "OPEN"),
          createdBy: rec.createdBy || (rec.status === "Finalized" || rec.status === "Pending Approval" ? "system (legacy)" : "system"),
          approvedBy: rec.approvedBy || null,
          createdAt: rec.createdAt || (rec.date || new Date().toLocaleString()),
          approvedAt: rec.approvedAt || null
        };
        payrollPeriods.push(period);
      }
      rec.periodId = period.id;
      rec.createdBy = rec.createdBy || period.createdBy;
      rec.approvedBy = rec.approvedBy || period.approvedBy || null;
      rec.approvedAt = rec.approvedAt || period.approvedAt || null;
      if (rec.status === "Paid" && !rec.paidBy) rec.paidBy = "system (legacy)";
      changed = true;
    }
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

function addAuditLog(action, details, opts) {
  const actor = currentUser ? currentUser.username : "system";
  const optsSafe = opts || {};
  const fullDetails = optsSafe.reason
    ? `${details ? details + " " : ""}(reason: ${optsSafe.reason}) (by ${actor})"`
    : `${details ? details + " " : ""}(by ${actor})`;
  auditLog.unshift({
    id: Date.now() + Math.random(),
    timestamp: new Date().toLocaleString(),
    user: actor,
    action: action,
    details: fullDetails,
    entity: optsSafe.entity || null,
    entityId: optsSafe.entityId !== undefined ? optsSafe.entityId : null,
    oldValue: optsSafe.oldValue !== undefined ? optsSafe.oldValue : null,
    newValue: optsSafe.newValue !== undefined ? optsSafe.newValue : null
  });
  if (auditLog.length > 1000) auditLog = auditLog.slice(0, 1000);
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
  localStorage.setItem("loans", JSON.stringify(loans));
  localStorage.setItem("loanTransactions", JSON.stringify(loanTransactions));
  localStorage.setItem("payrollPeriods", JSON.stringify(payrollPeriods));
  localStorage.setItem("recurringDeductions", JSON.stringify(recurringDeductions));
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

  if (sectionId === "reports") { renderReports(); renderAuditTrail(); populateThirteenthEmployeeDropdown(); renderTaxSummary(); renderEmployerContributions(); }
  if (sectionId === "settings") { loadSettingsIntoForm(); renderUsersTable(); renderDepartmentList(); renderLockedPeriods(); }
  if (sectionId === "attendance") { renderAttendanceTable(); renderLeaveRequests(); }
  if (sectionId === "loans") { renderLoansTable(); renderRecurringDeductionsTable(); refreshLoanRecurringDropdowns(); }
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

/* ---------- Departments (dynamic, replacing fixed dropdowns) ---------- */

function getDepartments() {
  return companySettings.departments && companySettings.departments.length
    ? companySettings.departments
    : ["Admin", "Sales", "Operations", "IT", "Finance"];
}

function populateDepartmentSelects() {
  const depts = getDepartments();
  const optionsHtml = depts.map(d => `<option>${escapeHtml(d)}</option>`).join("");

  const empDeptSelect = document.getElementById("empDepartment");
  if (empDeptSelect) {
    const current = empDeptSelect.value;
    empDeptSelect.innerHTML = `<option value="">Select department</option>` + optionsHtml;
    if (current && depts.includes(current)) empDeptSelect.value = current;
  }

  ["filterDepartment", "historyDeptFilter"].forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const current = sel.value;
    sel.innerHTML = `<option value="">All departments</option>` + optionsHtml;
    if (current && depts.includes(current)) sel.value = current;
  });
}

function renderDepartmentList() {
  const wrap = document.getElementById("departmentList");
  if (!wrap) return;
  const depts = getDepartments();
  wrap.innerHTML = depts.map(d => `
    <span class="dept-chip">${escapeHtml(d)}
      <button type="button" title="Remove" onclick="removeDepartment('${escapeHtml(d).replace(/'/g, "\\'")}')">&times;</button>
    </span>
  `).join("");
}

function removeDepartment(name) {
  if (employees.some(emp => emp.department === name)) {
    alert(`Cannot remove "${name}" Ã¢â‚¬â€ one or more employees are still assigned to it. Reassign them first.`);
    return;
  }
  if (!confirm(`Remove department "${name}"?`)) return;
  companySettings.departments = getDepartments().filter(d => d !== name);
  addAuditLog("Department removed", name);
  saveData();
  renderDepartmentList();
  populateDepartmentSelects();
}

const departmentForm = document.getElementById("departmentForm");
if (departmentForm) {
  departmentForm.addEventListener("submit", function(e) {
    e.preventDefault();
    const input = document.getElementById("newDepartmentName");
    const name = input.value.trim();
    if (!name) return;
    const depts = getDepartments();
    if (depts.some(d => d.toLowerCase() === name.toLowerCase())) {
      alert("That department already exists.");
      return;
    }
    companySettings.departments.push(name);
    addAuditLog("Department added", name);
    saveData();
    input.value = "";
    renderDepartmentList();
    populateDepartmentSelects();
  });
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
    table.innerHTML = `<tr><td colspan="8" class="empty-row">No employees match your search.</td></tr>`;
  } else {
    table.innerHTML = filtered.map(emp => `
      <tr>
        <td>${escapeHtml(emp.empCode || "-")}</td>
        <td>${escapeHtml(emp.name)}</td>
        <td>${escapeHtml(emp.position)}</td>
        <td><span class="dept-badge" data-dept="${escapeHtml(emp.department)}">${escapeHtml(emp.department)}</span></td>
        <td>&#8369;${money(emp.rate)}</td>
        <td>${money(emp.vlBalance || 0)} / ${money(emp.slBalance || 0)}</td>
        <td><span class="status-badge" data-status="${escapeHtml(emp.status)}">${escapeHtml(emp.status)}</span></td>
        <td>
          <button class="action-btn edit" onclick="editEmployee(${emp.id})">Edit</button>
          <button class="action-btn view" onclick="viewEmployeeDetail(${emp.id})">History</button>
          <button class="action-btn delete" onclick="deleteEmployee(${emp.id})">Delete</button>
        </td>
      </tr>
    `).join("");
  }

  renderPayrollEmployeeOptions();
  refreshAttendanceLeaveDropdowns();
  refreshLoanRecurringDropdowns();
  refreshUserEmployeeDropdown();
  updateDashboard();
}

function renderPayrollEmployeeOptions() {
  const select = document.getElementById("payEmployee");
  const hint = document.getElementById("noActiveEmpHint");
  const current = select.value;
  const activeEmployees = employees.filter(emp => emp.status === "Active");

  select.innerHTML = `<option value="">Select employee</option>` + activeEmployees.map(emp =>
    `<option value="${emp.id}">${escapeHtml(emp.empCode || "")} - ${escapeHtml(emp.name)} (${escapeHtml(emp.position)})</option>`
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

  const emailVal = document.getElementById("empEmail").value.trim();
  if (emailVal && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
    alert("Please enter a valid email address for the employee, or leave it blank.");
    return;
  }

  const id = document.getElementById("employeeId").value;
  let empCode;
  let existing = null;
  if (id) {
    existing = employees.find(emp => emp.id === Number(id));
    empCode = existing ? existing.empCode : null;
  }
  if (!empCode) {
    empCodeCounter += 1;
    empCode = "EMP-" + String(empCodeCounter).padStart(4, "0");
  }

  const salaryHistory = existing ? existing.salaryHistory || [] : [];
  const employmentHistory = existing ? existing.employmentHistory || [] : [];
  const rateEffectiveDate = document.getElementById("empRateEffectiveDate").value || new Date().toISOString().slice(0, 10);

  if (existing && Number(existing.rate) !== rate) {
    salaryHistory.unshift({
      date: new Date().toLocaleString(),
      effectiveDate: rateEffectiveDate,
      oldRate: existing.rate,
      newRate: rate,
      reason: "Rate updated via employee form"
    });
  }

  const newStatus = document.getElementById("empStatus").value;
  const newDept = document.getElementById("empDepartment").value;
  const newPosition = document.getElementById("empPosition").value.trim();
  if (existing) {
    if (existing.status !== newStatus) {
      employmentHistory.unshift({ date: new Date().toLocaleString(), event: "Status changed", details: `${existing.status} \u2192 ${newStatus}` });
    }
    if (existing.department !== newDept) {
      employmentHistory.unshift({ date: new Date().toLocaleString(), event: "Department changed", details: `${existing.department} \u2192 ${newDept}` });
    }
    if (existing.position !== newPosition) {
      employmentHistory.unshift({ date: new Date().toLocaleString(), event: "Position changed", details: `${existing.position} \u2192 ${newPosition}` });
    }
  } else {
    employmentHistory.unshift({ date: new Date().toLocaleString(), event: "Hired", details: `${newPosition} - ${newDept}` });
  }

  if (newDept && !getDepartments().includes(newDept)) {
    companySettings.departments.push(newDept);
  }

  const employee = {
    id: id ? Number(id) : Date.now(),
    empCode: empCode,
    name: document.getElementById("empName").value.trim(),
    position: newPosition,
    department: newDept,
    rate: rate,
    payType: document.getElementById("empPayType").value || "Daily",
    rateEffectiveDate: rateEffectiveDate,
    status: newStatus,
    dateHired: document.getElementById("empDateHired").value,
    contact: document.getElementById("empContact").value.trim(),
    employmentType: document.getElementById("empEmploymentType").value,
    payFrequency: document.getElementById("empPayFrequency").value,
    birthdate: document.getElementById("empBirthdate").value,
    email: emailVal,
    address: document.getElementById("empAddress").value.trim(),
    emergencyName: document.getElementById("empEmergencyName").value.trim(),
    emergencyPhone: document.getElementById("empEmergencyPhone").value.trim(),
    sssNo: document.getElementById("empSssNo").value.trim(),
    philhealthNo: document.getElementById("empPhilhealthNo").value.trim(),
    pagibigNo: document.getElementById("empPagibigNo").value.trim(),
    tin: document.getElementById("empTin").value.trim(),
    bankName: document.getElementById("empBankName").value.trim(),
    bankAccount: document.getElementById("empBankAccount").value.trim(),
    vlBalance: Number(document.getElementById("empVlBalance").value) || 0,
    slBalance: Number(document.getElementById("empSlBalance").value) || 0,
    salaryHistory: salaryHistory,
    employmentHistory: employmentHistory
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
  populateDepartmentSelects();
  renderEmployees();
}); 

function editEmployee(id) {
  const emp = employees.find(employee => employee.id === id);
  document.getElementById("employeeId").value = emp.id;
  document.getElementById("empName").value = emp.name;
  document.getElementById("empPosition").value = emp.position;
  populateDepartmentSelects();
  document.getElementById("empDepartment").value = emp.department;
  document.getElementById("dailyRate").value = emp.rate;
  document.getElementById("empStatus").value = emp.status || "Active";
  document.getElementById("empDateHired").value = emp.dateHired || "";
  document.getElementById("empContact").value = emp.contact || "";
  document.getElementById("empEmploymentType").value = emp.employmentType || "Regular";
  document.getElementById("empPayFrequency").value = emp.payFrequency || "Monthly";
  document.getElementById("empPayType").value = emp.payType || "Daily";
  document.getElementById("empRateEffectiveDate").value = emp.rateEffectiveDate || "";
  togglePayTypeFields();
  document.getElementById("empBirthdate").value = emp.birthdate || "";
  document.getElementById("empEmail").value = emp.email || "";
  document.getElementById("empAddress").value = emp.address || "";
  document.getElementById("empEmergencyName").value = emp.emergencyName || "";
  document.getElementById("empEmergencyPhone").value = emp.emergencyPhone || "";
  document.getElementById("empSssNo").value = emp.sssNo || "";
  document.getElementById("empPhilhealthNo").value = emp.philhealthNo || "";
  document.getElementById("empPagibigNo").value = emp.pagibigNo || "";
  document.getElementById("empTin").value = emp.tin || "";
  document.getElementById("empBankName").value = emp.bankName || "";
  document.getElementById("empBankAccount").value = emp.bankAccount || "";
  document.getElementById("empVlBalance").value = emp.vlBalance !== undefined ? emp.vlBalance : 5;
  document.getElementById("empSlBalance").value = emp.slBalance !== undefined ? emp.slBalance : 5;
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
  if (currentDetailEmployeeId === id) closeEmployeeDetail();
  renderEmployees();
}

function resetEmployeeForm() {
  employeeForm.reset();
  document.getElementById("employeeId").value = "";
  document.getElementById("empStatus").value = "Active";
  document.getElementById("empEmploymentType").value = "Regular";
  document.getElementById("empPayFrequency").value = "Monthly";
  document.getElementById("empPayType").value = "Daily";
  document.getElementById("empRateEffectiveDate").value = "";
  togglePayTypeFields();
  document.getElementById("empVlBalance").value = 5;
  document.getElementById("empSlBalance").value = 5;
  document.getElementById("empCodePreview").textContent = "Employee ID will be auto-generated";
  const titleEl = document.getElementById("employeeFormTitle");
  if (titleEl) titleEl.textContent = "Add Employee";
}

function togglePayTypeFields() {
  const payType = document.getElementById("empPayType") ? document.getElementById("empPayType").value : "Daily";
  const label = document.getElementById("empRateLabel");
  if (label) label.textContent = payType === "Monthly" ? "Monthly Rate (â‚±)" : payType === "Hourly" ? "Hourly Rate (â‚±)" : "Daily Rate (â‚±)";
  const workHoursWrap = document.getElementById("workHoursWrap");
  if (workHoursWrap) workHoursWrap.style.display = payType === "Hourly" ? "block" : "none";
  const daysLabel = document.getElementById("daysWorkedLabel");
  if (daysLabel) daysLabel.textContent = payType === "Hourly" ? "Days Attended (info only)" : "Days Worked";
  const hint = document.getElementById("payTypeHint");
  if (hint) hint.textContent = payType === "Monthly" ? "Monthly salary is pro-rated: rate Ã— (days present Ã· scheduled working days of the period)." : payType === "Hourly" ? "Pay = hourly rate Ã— total hours worked." : "Pay = daily rate Ã— days worked.";
}

/* ---------- Employee detail: salary & employment history ---------- */

function viewEmployeeDetail(id) {
  const emp = employees.find(e => e.id === id);
  if (!emp) return;
  currentDetailEmployeeId = id;
  document.getElementById("employeeDetailPanel").style.display = "block";
  document.getElementById("employeeDetailTitle").textContent = `${emp.name} Ã¢â‚¬â€ Details`;

  const salaryTable = document.getElementById("salaryHistoryTable");
  const salaryHistory = emp.salaryHistory || [];
  salaryTable.innerHTML = salaryHistory.length === 0
    ? `<tr><td colspan="4" class="empty-row">No salary changes recorded.</td></tr>`
    : salaryHistory.map(h => `
      <tr>
        <td>${escapeHtml(h.date)}</td>
        <td>&#8369;${money(h.oldRate)}</td>
        <td>&#8369;${money(h.newRate)}</td>
        <td>${escapeHtml(h.reason || "-")}</td>
      </tr>
    `).join("");

  const empTable = document.getElementById("employmentHistoryTable");
  const employmentHistory = emp.employmentHistory || [];
  empTable.innerHTML = employmentHistory.length === 0
    ? `<tr><td colspan="3" class="empty-row">No employment history recorded.</td></tr>`
    : employmentHistory.map(h => `
      <tr>
        <td>${escapeHtml(h.date)}</td>
        <td>${escapeHtml(h.event)}</td>
        <td>${escapeHtml(h.details || "-")}</td>
      </tr>
    `).join("");

  document.getElementById("employeeDetailPanel").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function closeEmployeeDetail() {
  currentDetailEmployeeId = null;
  document.getElementById("employeeDetailPanel").style.display = "none";
}

function switchDetailTab(tab) {
  const panel = document.getElementById("employeeDetailPanel");
  panel.querySelectorAll(".tab-btn").forEach(btn => btn.classList.toggle("active", btn.dataset.tab === tab));
  panel.querySelectorAll(".tab-panel").forEach(p => p.classList.toggle("active-tab", p.id === tab));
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
    <input type="text" placeholder="Description (e.g. Cash Advance)" class="od-label" value="${label ? escapeHtml(label) : ""}" />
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

function loadRecurringDeductions() {
  const empId = Number(document.getElementById("payEmployee").value);
  if (!empId) {
    alert("Select an employee first.");
    return;
  }
  const items = recurringDeductions.filter(r => r.employeeId === empId);
  if (items.length === 0) {
    alert("No recurring deductions set up for this employee. Add some in Loans & Deductions.");
    return;
  }
  items.forEach(item => addOtherDeductionRow(item.label, item.amount));
  updateLivePreview();
}

/* ---------- Loan deductions (dynamic, read-only display + editable amount) ---------- */

function readLoanDeductions() {
  const rows = document.querySelectorAll("#loanDeductionsList .loan-ded-row");
  const items = [];
  rows.forEach(row => {
    const loanId = Number(row.dataset.loanId);
    const amount = Number(row.querySelector(".loan-ded-amount").value) || 0;
    if (amount > 0) items.push({ loanId, label: row.dataset.label, amount });
  });
  return items;
}

function loadActiveLoans() {
  const empId = Number(document.getElementById("payEmployee").value);
  const list = document.getElementById("loanDeductionsList");
  if (!empId) {
    alert("Select an employee first.");
    return;
  }
  const activeLoans = loans.filter(l => l.employeeId === empId && l.balance > 0);
  if (activeLoans.length === 0) {
    alert("No active loans for this employee.");
    return;
  }
  list.innerHTML = activeLoans.map(l => {
    const installment = Math.min(l.installment, l.balance);
    return `
      <div class="loan-ded-row" data-loan-id="${l.id}" data-label="${escapeHtml(l.label)}">
        <span>${escapeHtml(l.label)} (balance: &#8369;${money(l.balance)})</span>
        <span style="display:flex; align-items:center; gap:8px;">
          <input type="number" class="loan-ded-amount" min="0" max="${l.balance}" step="0.01" value="${installment}" style="width:110px; margin:0;" />
        </span>
      </div>
    `;
  }).join("");
  list.querySelectorAll(".loan-ded-amount").forEach(inp => inp.addEventListener("input", updateLivePreview));
  updateLivePreview();
}

/* ---------- Loans & recurring deductions management (Loans tab) ---------- */

function refreshLoanRecurringDropdowns() {
  const activeEmployees = employees.filter(emp => emp.status === "Active");
  const optionsHtml = `<option value="">Select employee</option>` + activeEmployees.map(emp =>
    `<option value="${emp.id}">${escapeHtml(emp.empCode || "")} - ${escapeHtml(emp.name)}</option>`
  ).join("");
  ["loanEmployee", "recurringEmployee"].forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const current = sel.value;
    sel.innerHTML = optionsHtml;
    if (current) sel.value = current;
  });
}

const loanForm = document.getElementById("loanForm");
if (loanForm) {
  loanForm.addEventListener("submit", function(e) {
    e.preventDefault();
    const empId = Number(document.getElementById("loanEmployee").value);
    const emp = employees.find(employee => employee.id === empId);
    if (!emp) {
      alert("Please select an employee.");
      return;
    }
    const principal = Number(document.getElementById("loanPrincipal").value);
    const installment = Number(document.getElementById("loanInstallment").value);
    if (principal <= 0 || installment <= 0) {
      alert("Principal and installment must be greater than zero.");
      return;
    }
    const loan = {
      id: Date.now(),
      employeeId: emp.id,
      empCode: emp.empCode || "",
      employeeName: emp.name,
      label: document.getElementById("loanLabel").value.trim() || "Loan",
      principal: principal,
      balance: principal,
      installment: installment,
      dateGranted: document.getElementById("loanDateGranted").value
    };
    loans.unshift(loan);
    addAuditLog("Loan added", `${loan.empCode} - ${loan.employeeName}: ${loan.label}, \u20b1${money(principal)}`);
    saveData();
    loanForm.reset();
    renderLoansTable();
  });
}

function renderLoansTable() {
  const table = document.getElementById("loansTable");
  if (!table) return;
  if (loans.length === 0) {
    table.innerHTML = `<tr><td colspan="7" class="empty-row">No loans or advances recorded.</td></tr>`;
    return;
  }
  table.innerHTML = loans.map(l => {
    const status = l.balance <= 0 ? "Paid Off" : "Ongoing";
    return `
      <tr>
        <td>${escapeHtml(l.employeeName)}</td>
        <td>${escapeHtml(l.label)}</td>
        <td>&#8369;${money(l.principal)}</td>
        <td>&#8369;${money(l.balance)}</td>
        <td>&#8369;${money(l.installment)}</td>
        <td><span class="status-badge" data-status="${status}">${status}</span></td>
        <td><button class="action-btn delete" onclick="deleteLoan(${l.id})">Delete</button></td>
      </tr>
    `;
  }).join("");
}

function deleteLoan(id) {
  if (!confirm("Delete this loan record? This does not reverse any deductions already applied.")) return;
  const loan = loans.find(l => l.id === id);
  loans = loans.filter(l => l.id !== id);
  if (loan) addAuditLog("Loan deleted", `${loan.empCode} - ${loan.employeeName}: ${loan.label}`);
  saveData();
  renderLoansTable();
}

const recurringDeductionForm = document.getElementById("recurringDeductionForm");
if (recurringDeductionForm) {
  recurringDeductionForm.addEventListener("submit", function(e) {
    e.preventDefault();
    const empId = Number(document.getElementById("recurringEmployee").value);
    const emp = employees.find(employee => employee.id === empId);
    if (!emp) {
      alert("Please select an employee.");
      return;
    }
    const amount = Number(document.getElementById("recurringAmount").value);
    if (amount <= 0) {
      alert("Amount must be greater than zero.");
      return;
    }
    const item = {
      id: Date.now(),
      employeeId: emp.id,
      empCode: emp.empCode || "",
      employeeName: emp.name,
      label: document.getElementById("recurringLabel").value.trim() || "Recurring Deduction",
      amount: amount
    };
    recurringDeductions.unshift(item);
    addAuditLog("Recurring deduction added", `${item.empCode} - ${item.employeeName}: ${item.label}`);
    saveData();
    recurringDeductionForm.reset();
    renderRecurringDeductionsTable();
  });
}

function renderRecurringDeductionsTable() {
  const table = document.getElementById("recurringDeductionsTable");
  if (!table) return;
  if (recurringDeductions.length === 0) {
    table.innerHTML = `<tr><td colspan="4" class="empty-row">No recurring deductions set up.</td></tr>`;
    return;
  }
  table.innerHTML = recurringDeductions.map(r => `
    <tr>
      <td>${escapeHtml(r.employeeName)}</td>
      <td>${escapeHtml(r.label)}</td>
      <td>&#8369;${money(r.amount)}</td>
      <td><button class="action-btn delete" onclick="deleteRecurringDeduction(${r.id})">Delete</button></td>
    </tr>
  `).join("");
}

function deleteRecurringDeduction(id) {
  if (!confirm("Delete this recurring deduction?")) return;
  const item = recurringDeductions.find(r => r.id === id);
  recurringDeductions = recurringDeductions.filter(r => r.id !== id);
  if (item) addAuditLog("Recurring deduction deleted", `${item.empCode} - ${item.employeeName}: ${item.label}`);
  saveData();
  renderRecurringDeductionsTable();
}

/* ---------- Payroll calculation (shared by live preview + submit) ---------- */

/* ---------- Statutory government contribution formulas (effective-dated, table-driven) ---------- */
/*
 * The contribution/tax rules are read from companySettings.gov so they can be
 * updated without touching code. ensureGovDefaults() seeds them with the same
 * rates that were previously hard-coded, so existing payroll results are
 * NOT silently changed. Verify current rates against the latest official
 * SSS/PhilHealth/Pag-IBIG/BIR circulars before live payroll.
 */

function ensureGovDefaults() {
  if (!companySettings.gov || typeof companySettings.gov !== "object") companySettings.gov = {};
  const gov = companySettings.gov;

  // SSS — seeded from the published reference (EE 4% on MSC / ER 8% on MSC / EC tiered)
  // Current compute logic: MSC = clamp(round(comp/500)*500, 5000, 35000); EE=MSC*5%; ER=MSC*10%
  // Rates below mirror that exact behaviour so results stay identical.
  if (!gov.sss || typeof gov.sss !== "object") {
    gov.sss = {
      effective: "2025-01-01",
      note: "Reference: SSS contribution schedule (EE 5% / ER 10% of MSC)",
      eeRate: 0.05,
      erRate: 0.10,
      mscMin: 5000,
      mscMax: 35000,
      mscStep: 500,
      ecRate: 0.00,
      mpfRate: 0.00,
      rows: [
        { min: 0, max: 4999.99, msc: 5000, ee: 250, er: 500, ec: 0, mpf: 0 },
        { min: 5000, max: 5499.99, msc: 5000, ee: 250, er: 500, ec: 0, mpf: 0 }
      ]
    };
    saveData();
  }

  // PhilHealth — EE 2.5% / ER 2.5% on a base clamped to 10k-100k
  if (!gov.philhealth || typeof gov.philhealth !== "object") {
    gov.philhealth = {
      effective: "2024-01-01",
      note: "Premium 5% (EE 2.5% / ER 2.5%)",
      rate: 0.05,
      eeShare: 0.50,
      erShare: 0.50,
      floor: 10000,
      ceiling: 100000
    };
    saveData();
  }

  // Pag-IBIG — EE 2% / ER 2% on compensation capped at 10k
  if (!gov.pagibig || typeof gov.pagibig !== "object") {
    gov.pagibig = {
      effective: "2025-01-01",
      note: "HDMF contribution (EE 2% / ER 2% on basis capped at 10k)",
      eeRate: 0.02,
      erRate: 0.02,
      cap: 10000
    };
    saveData();
  }

  // BIR withholding tax (monthly) — same brackets previously hard-coded
  if (!gov.tax || typeof gov.tax !== "object") {
    gov.tax = {
      effective: "2025-01-01",
      note: "BIR RC 2-2019 (as amended) monthly withholding tax table",
      exempt: 20833,
      brackets: [
        { max: 33333, base: 0, rate: 0.15, over: 20833 },
        { max: 66667, base: 1875, rate: 0.20, over: 33333 },
        { max: 166667, base: 8541.8, rate: 0.25, over: 66667 },
        { max: 666667, base: 33541.8, rate: 0.30, over: 166667 },
        { max: Infinity, base: 183541.8, rate: 0.35, over: 666667 }
      ]
    };
    saveData();
  }
}

function sssMsc(monthlyCompensation) {
  const cfg = (companySettings.gov && companySettings.gov.sss) || {};
  const min = cfg.mscMin || 5000;
  const max = cfg.mscMax || 35000;
  const step = cfg.mscStep || 500;
  if (!step || !monthlyCompensation) return min;
  const msc = Math.round(monthlyCompensation / step) * step;
  return Math.min(Math.max(msc, min), max);
}

function computeSSS(monthlyCompensation) {
  const cfg = (companySettings.gov && companySettings.gov.sss) || {};
  const eeRate = cfg.eeRate || 0.05;
  const msc = sssMsc(monthlyCompensation);
  return Math.round(msc * eeRate);
}

function computeEmployerSSS(monthlyCompensation) {
  const cfg = (companySettings.gov && companySettings.gov.sss) || {};
  const erRate = cfg.erRate || 0.10;
  const msc = sssMsc(monthlyCompensation);
  return Math.round(msc * erRate);
}

function computePhilHealth(basicSalary) {
  const cfg = (companySettings.gov && companySettings.gov.philhealth) || {};
  const floor = cfg.floor || 10000;
  const ceiling = cfg.ceiling || 100000;
  const eeShare = cfg.eeShare || 0.50;
  const rate = cfg.rate || 0.05;
  const base = Math.min(Math.max(basicSalary, floor), ceiling);
  return Math.round(base * rate * eeShare);
}

function computeEmployerPhilHealth(basicSalary) {
  const cfg = (companySettings.gov && companySettings.gov.philhealth) || {};
  const floor = cfg.floor || 10000;
  const ceiling = cfg.ceiling || 100000;
  const erShare = cfg.erShare || 0.50;
  const rate = cfg.rate || 0.05;
  const base = Math.min(Math.max(basicSalary, floor), ceiling);
  return Math.round(base * rate * erShare);
}

function computePagibig(monthlyCompensation) {
  const cfg = (companySettings.gov && companySettings.gov.pagibig) || {};
  const cap = cfg.cap || 10000;
  const eeRate = cfg.eeRate || 0.02;
  const base = Math.min(monthlyCompensation, cap);
  return Math.round(base * eeRate);
}

function computeEmployerPagibig(monthlyCompensation) {
  const cfg = (companySettings.gov && companySettings.gov.pagibig) || {};
  const cap = cfg.cap || 10000;
  const erRate = cfg.erRate || 0.02;
  const base = Math.min(monthlyCompensation, cap);
  return Math.round(base * erRate);
}

function computeWithholdingTax(taxableIncome) {
  const cfg = (companySettings.gov && companySettings.gov.tax) || {};
  const exempt = cfg.exempt || 20833;
  if (taxableIncome <= exempt) return 0;
  const brackets = (cfg.brackets && cfg.brackets.length)
    ? cfg.brackets
    : [
      { max: 33333, base: 0, rate: 0.15, over: 20833 },
      { max: 66667, base: 1875, rate: 0.20, over: 33333 },
      { max: 166667, base: 8541.8, rate: 0.25, over: 66667 },
      { max: 666667, base: 33541.8, rate: 0.30, over: 166667 },
      { max: Infinity, base: 183541.8, rate: 0.35, over: 666667 }
    ];
  const b = brackets.find(row => taxableIncome <= row.max);
  return Math.round(b.base + (taxableIncome - b.over) * b.rate);
}

/* Converts a gross for the current pay period into a monthly-equivalent
   figure so government contribution/tax brackets (which are monthly)
   apply correctly regardless of payroll frequency, then the frequency
   factor is used again to prorate results back down. */
function frequencyFactor(payFrequency) {
  if (payFrequency === "Weekly") return 52 / 12;
  if (payFrequency === "Semi-monthly") return 2;
  return 1; // Monthly
}

function computeEarnings(emp, inputs) {
  const basicPay = emp.rate * inputs.daysWorked;
  const hourlyRate = emp.rate / 8;
  const overtimePay = inputs.overtimeHours * hourlyRate * 1.25;
  const restDayPay = (inputs.restDayHours || 0) * hourlyRate * 1.30;
  const nightDiffPay = (inputs.nightDiffHours || 0) * hourlyRate * 0.10;

  let holidayPay = 0;
  if (inputs.holidayType === "Regular") {
    holidayPay = (inputs.holidayDays || 0) * emp.rate * 2.0; // 200% of daily rate
  } else if (inputs.holidayType === "Special") {
    holidayPay = (inputs.holidayDays || 0) * emp.rate * 1.30; // 130% of daily rate
  }

  const grossPay = basicPay + overtimePay + restDayPay + nightDiffPay + holidayPay + inputs.bonus;
  return { basicPay, overtimePay, restDayPay, nightDiffPay, holidayPay, grossPay };
}

function toggleAutoCompute() {
  const auto = document.getElementById("autoCompute").checked;
  ["sss", "philhealth", "pagibig", "tax"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.readOnly = auto;
  });
  if (auto) autoComputeGovContributions();
}

function readPremiumInputs() {
  return {
    daysWorked: Number(document.getElementById("daysWorked").value) || 0,
    overtimeHours: Number(document.getElementById("overtimeHours").value) || 0,
    restDayHours: Number(document.getElementById("restDayHours").value) || 0,
    nightDiffHours: Number(document.getElementById("nightDiffHours").value) || 0,
    holidayDays: Number(document.getElementById("holidayDays").value) || 0,
    holidayType: document.getElementById("holidayType").value,
    bonus: Number(document.getElementById("bonus").value) || 0
  };
}

function autoComputeGovContributions() {
  const autoEl = document.getElementById("autoCompute");
  if (!autoEl || !autoEl.checked) return;

  const empId = Number(document.getElementById("payEmployee").value);
  const emp = employees.find(employee => employee.id === empId);
  if (!emp) return;

  const inputs = readPremiumInputs();
  const earnings = computeEarnings(emp, inputs);

  const factor = frequencyFactor(emp.payFrequency);
  const monthlyEquivGross = earnings.grossPay * factor;
  const monthlyEquivBasic = earnings.basicPay * factor;

  const monthlySss = computeSSS(monthlyEquivGross);
  const monthlyPhilhealth = computePhilHealth(monthlyEquivBasic);
  const monthlyPagibig = computePagibig(monthlyEquivGross);
  const monthlyTaxable = monthlyEquivGross - monthlySss - monthlyPhilhealth - monthlyPagibig;
  const monthlyTax = computeWithholdingTax(monthlyTaxable);

  const sss = Math.round(monthlySss / factor);
  const philhealth = Math.round(monthlyPhilhealth / factor);
  const pagibig = Math.round(monthlyPagibig / factor);
  const tax = Math.round(monthlyTax / factor);

  document.getElementById("sss").value = sss;
  document.getElementById("philhealth").value = philhealth;
  document.getElementById("pagibig").value = pagibig;
  document.getElementById("tax").value = tax;
}

function calculatePayroll(emp, inputs) {
  const earnings = computeEarnings(emp, inputs);
  const otherTotal = inputs.otherDeductions.reduce((sum, item) => sum + item.amount, 0);
  const loanTotal = inputs.loanDeductions.reduce((sum, item) => sum + item.amount, 0);
  const deductions = inputs.sss + inputs.philhealth + inputs.pagibig + inputs.tax + otherTotal + loanTotal;
  const netPay = earnings.grossPay - deductions;

  const factor = frequencyFactor(emp.payFrequency);
  const employerSss = Math.round(computeEmployerSSS(earnings.grossPay * factor) / factor);
  const employerPhilhealth = inputs.philhealth; // employer matches employee share 2.5%/2.5%
  const employerPagibig = inputs.pagibig; // employer matches, capped at 200 each

  return { ...earnings, deductions, otherTotal, loanTotal, netPay, employerSss, employerPhilhealth, employerPagibig };
}

function readPayrollInputs() {
  return {
    ...readPremiumInputs(),
    sss: Number(document.getElementById("sss").value) || 0,
    philhealth: Number(document.getElementById("philhealth").value) || 0,
    pagibig: Number(document.getElementById("pagibig").value) || 0,
    tax: Number(document.getElementById("tax").value) || 0,
    otherDeductions: readOtherDeductions(),
    loanDeductions: readLoanDeductions()
  };
}

function checkPeriodLocked(employeeId, periodStart, periodEnd) {
  if (!periodStart || !periodEnd) return false;
  return (companySettings.lockedPeriods || []).some(lock =>
    periodStart <= lock.to && periodEnd >= lock.from
  );
}

function updateLivePreview() {
  autoComputeGovContributions();

  const empId = Number(document.getElementById("payEmployee").value);
  const emp = employees.find(employee => employee.id === empId);

  const lpGross = document.getElementById("lpGross");
  const lpDeductions = document.getElementById("lpDeductions");
  const lpTax = document.getElementById("lpTax");
  const lpEmployer = document.getElementById("lpEmployer");
  const lpNet = document.getElementById("lpNet");
  const netWarning = document.getElementById("netWarning");
  const lockedHint = document.getElementById("lockedPeriodHint");
  if (!lpGross || !lpDeductions || !lpNet) return;

  const periodStart = document.getElementById("periodStart").value;
  const periodEnd = document.getElementById("periodEnd").value;
  if (lockedHint) {
    lockedHint.style.display = (empId && checkPeriodLocked(empId, periodStart, periodEnd)) ? "block" : "none";
  }

  if (!emp) {
    lpGross.textContent = "\u20b10.00";
    lpDeductions.textContent = "\u20b10.00";
    if (lpTax) lpTax.textContent = "\u20b10.00";
    if (lpEmployer) lpEmployer.textContent = "\u20b10.00";
    lpNet.textContent = "\u20b10.00";
    if (netWarning) netWarning.style.display = "none";
    return;
  }

  const inputs = readPayrollInputs();
  const result = calculatePayroll(emp, inputs);

  lpGross.textContent = "\u20b1" + money(result.grossPay);
  lpDeductions.textContent = "\u20b1" + money(result.deductions);
  if (lpTax) lpTax.textContent = "\u20b1" + money(inputs.tax);
  if (lpEmployer) lpEmployer.textContent = "\u20b1" + money(result.employerSss + result.employerPhilhealth + result.employerPagibig);
  lpNet.textContent = "\u20b1" + money(result.netPay);

  if (netWarning) netWarning.style.display = result.netPay < 0 ? "block" : "none";
}

["payEmployee", "daysWorked", "overtimeHours", "restDayHours", "nightDiffHours", "holidayDays", "holidayType", "bonus", "sss", "philhealth", "pagibig", "tax", "periodStart", "periodEnd"].forEach(id => {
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

  if (checkPeriodLocked(empId, periodStart, periodEnd)) {
    alert("This payroll period is locked. Ask an Admin to unlock it in Settings before running payroll for this employee again.");
    return;
  }

  const inputs = readPayrollInputs();

  if (inputs.daysWorked < 0 || inputs.daysWorked > 31) {
    alert("Days Worked must be between 0 and 31.");
    return;
  }
  if (inputs.overtimeHours < 0 || inputs.restDayHours < 0 || inputs.nightDiffHours < 0 || inputs.holidayDays < 0) {
    alert("Hours and days cannot be negative.");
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

  // Deduct loan balances for whatever was applied
  inputs.loanDeductions.forEach(item => {
    const loan = loans.find(l => l.id === item.loanId);
    if (loan) {
      loan.balance = Math.max(0, Number((loan.balance - item.amount).toFixed(2)));
    }
  });

  // Approval workflow: Payroll Officer submissions start as Pending Approval;
  // Admin-run payroll is auto-finalized.
  const initialStatus = (currentUser && currentUser.role === "Payroll Officer") ? "Pending Approval" : "Finalized";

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
    payFrequency: emp.payFrequency || "Monthly",
    daysWorked: inputs.daysWorked,
    overtimeHours: inputs.overtimeHours,
    restDayHours: inputs.restDayHours,
    nightDiffHours: inputs.nightDiffHours,
    holidayDays: inputs.holidayDays,
    holidayType: inputs.holidayType,
    basicPay: result.basicPay,
    overtimePay: result.overtimePay,
    restDayPay: result.restDayPay,
    nightDiffPay: result.nightDiffPay,
    holidayPay: result.holidayPay,
    bonus: inputs.bonus,
    grossPay: result.grossPay,
    sss: inputs.sss,
    philhealth: inputs.philhealth,
    pagibig: inputs.pagibig,
    tax: inputs.tax,
    otherDeductions: inputs.otherDeductions,
    otherDeductionsTotal: result.otherTotal,
    loanDeductions: inputs.loanDeductions,
    loanDeductionsTotal: result.loanTotal,
    employerSss: result.employerSss,
    employerPhilhealth: result.employerPhilhealth,
    employerPagibig: result.employerPagibig,
    deductions: result.deductions,
    netPay: result.netPay,
    status: initialStatus
  };

  payrollHistory.unshift(record);
  addAuditLog("Payroll generated", `${record.payslipNo} - ${record.employee} (${initialStatus}, Net: \u20b1${money(record.netPay)})`);
  saveData();
  renderPayslip(record);
  renderHistory();
  renderLoansTable();
  updateDashboard();
  updateLivePreview();
});

function money(value) {
  return Number(value || 0).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
    <div class="payslip-line deduction"><span>${escapeHtml(item.label)}</span><strong>-&#8369;${money(item.amount)}</strong></div>
  `).join("");
  const loanLines = (data.loanDeductions || []).map(item => `
    <div class="payslip-line deduction"><span>${escapeHtml(item.label)} (loan)</span><strong>-&#8369;${money(item.amount)}</strong></div>
  `).join("");
  const premiumLines = `
    ${data.restDayPay ? `<div class="payslip-line"><span>Rest Day Pay</span><strong>&#8369;${money(data.restDayPay)}</strong></div>` : ""}
    ${data.nightDiffPay ? `<div class="payslip-line"><span>Night Differential</span><strong>&#8369;${money(data.nightDiffPay)}</strong></div>` : ""}
    ${data.holidayPay ? `<div class="payslip-line"><span>Holiday Pay (${escapeHtml(data.holidayType || "")})</span><strong>&#8369;${money(data.holidayPay)}</strong></div>` : ""}
  `;

  document.getElementById(targetId).innerHTML = `
    <div class="payslip-doc">
      <div class="payslip-doc-header">
        <div class="company">
          <div class="logo">PW</div>
          <div>
            <h3>${escapeHtml(companySettings.name || "PayWise Payroll")}</h3>
            <p>${escapeHtml(companySettings.address || "Official Employee Payslip")}</p>
          </div>
        </div>
        <div class="period">
          <div>Pay Period</div>
          <strong>${formatDate(data.periodStart)} - ${formatDate(data.periodEnd)}</strong>
          <div style="margin-top:4px;">Pay Date: ${formatDate(data.payDate)}</div>
          <div class="payslip-no" style="margin-top:4px;">${escapeHtml(data.payslipNo || "")}</div>
        </div>
      </div>

      <div class="payslip-meta">
        <div><span>Employee ID</span>${escapeHtml(data.empCode || "-")}</div>
        <div><span>Employee</span>${escapeHtml(data.employee)}</div>
        <div><span>Position</span>${escapeHtml(data.position)}</div>
        <div><span>Department</span>${escapeHtml(data.department)}</div>
        <div><span>Daily Rate</span>&#8369;${money(data.rate)}</div>
        <div><span>Pay Frequency</span>${escapeHtml(data.payFrequency || "Monthly")}</div>
        <div><span>Status</span><span class="status-badge" data-status="${escapeHtml(data.status)}">${escapeHtml(data.status)}</span></div>
      </div>

      <p class="payslip-section-label">Earnings</p>
      <div class="payslip-line"><span>Days Worked</span><strong>${data.daysWorked}</strong></div>
      <div class="payslip-line"><span>Basic Pay</span><strong>&#8369;${money(data.basicPay)}</strong></div>
      <div class="payslip-line"><span>Overtime Pay</span><strong>&#8369;${money(data.overtimePay)}</strong></div>
      ${premiumLines}
      <div class="payslip-line"><span>Bonus / Allowance</span><strong>&#8369;${money(data.bonus)}</strong></div>
      <div class="payslip-line total"><span>Gross Pay</span><strong>&#8369;${money(data.grossPay)}</strong></div>

      <p class="payslip-section-label">Deductions</p>
      <div class="payslip-line deduction"><span>SSS</span><strong>-&#8369;${money(data.sss)}</strong></div>
      <div class="payslip-line deduction"><span>PhilHealth</span><strong>-&#8369;${money(data.philhealth)}</strong></div>
      <div class="payslip-line deduction"><span>Pag-IBIG</span><strong>-&#8369;${money(data.pagibig)}</strong></div>
      <div class="payslip-line deduction"><span>Withholding Tax</span><strong>-&#8369;${money(data.tax || 0)}</strong></div>
      ${loanLines}
      ${otherLines}
      <div class="payslip-line total deduction"><span>Total Deductions</span><strong>-&#8369;${money(data.deductions)}</strong></div>

      <div class="net-pay"><span>NET PAY</span><span>&#8369;${money(data.netPay)}</span></div>
    </div>
  `;

  const emailBtn = document.getElementById("emailPayslipBtn");
  if (emailBtn) {
    emailBtn.style.display = "inline-flex";
    emailBtn.dataset.recordId = data.id;
  }
}

/* ---------- Email payslip (opens default mail client with a prefilled summary) ---------- */

function emailPayslip() {
  const btn = document.getElementById("emailPayslipBtn");
  const recordId = btn ? Number(btn.dataset.recordId) : null;
  const rec = payrollHistory.find(r => r.id === recordId);
  if (!rec) {
    alert("Generate a payslip first.");
    return;
  }
  const emp = employees.find(e => e.empCode === rec.empCode);
  const to = emp && emp.email ? emp.email : "";
  if (!to) {
    if (!confirm("This employee has no email on file. Compose the email anyway (you can fill in the address)?")) return;
  }
  const subject = `Payslip ${rec.payslipNo} - ${formatDate(rec.periodStart)} to ${formatDate(rec.periodEnd)}`;
  const body = [
    `Payslip: ${rec.payslipNo}`,
    `Employee: ${rec.employee} (${rec.empCode})`,
    `Period: ${formatDate(rec.periodStart)} - ${formatDate(rec.periodEnd)}`,
    `Pay Date: ${formatDate(rec.payDate)}`,
    ``,
    `Gross Pay: PHP ${money(rec.grossPay)}`,
    `Total Deductions: PHP ${money(rec.deductions)}`,
    `NET PAY: PHP ${money(rec.netPay)}`,
    ``,
    `This is an automated summary from PayWise Payroll. For the full itemized payslip, please refer to the printed copy.`
  ].join("\n");
  const mailto = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  window.location.href = mailto;
  addAuditLog("Payslip emailed", `${rec.payslipNo} - ${rec.employee}`);
}

/* ---------- History ---------- */

function setPayrollStatus(id, status) {
  const rec = payrollHistory.find(r => r.id === id);
  if (!rec) return;

  if (status === "Finalized" && currentUser && currentUser.role !== "Admin") {
    alert("Only an Admin can approve a payroll run.");
    return;
  }
  if (status === "Paid" && rec.status !== "Finalized") {
    alert("This payroll run must be Approved (Finalized) before it can be marked Paid.");
    return;
  }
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

  const isAdmin = currentUser && currentUser.role === "Admin";

  table.innerHTML = filtered.map(item => {
    let actions = `<button class="action-btn view" onclick="viewPayslip(${item.id})">View</button>`;
    if (item.status === "Pending Approval") {
      if (isAdmin) {
        actions += `<button class="action-btn approve-btn" onclick="setPayrollStatus(${item.id}, 'Finalized')">Approve</button>`;
      }
      actions += `<button class="action-btn void-btn" onclick="setPayrollStatus(${item.id}, 'Cancelled')">Void</button>`;
    } else if (item.status === "Finalized") {
      actions += `<button class="action-btn pay-btn" onclick="setPayrollStatus(${item.id}, 'Paid')">Mark Paid</button>`;
      actions += `<button class="action-btn void-btn" onclick="setPayrollStatus(${item.id}, 'Cancelled')">Void</button>`;
    } else if (item.status === "Paid") {
      actions += `<button class="action-btn void-btn" onclick="setPayrollStatus(${item.id}, 'Cancelled')">Void</button>`;
    } else if (item.status === "Cancelled") {
      actions += `<button class="action-btn delete" onclick="deletePayrollRecord(${item.id})">Delete</button>`;
    }

    return `
    <tr>
      <td class="payslip-no">${escapeHtml(item.payslipNo || "-")}</td>
      <td>${formatDate(item.periodStart)} - ${formatDate(item.periodEnd)}</td>
      <td>${formatDate(item.payDate)}</td>
      <td>${escapeHtml(item.employee)}</td>
      <td><span class="dept-badge" data-dept="${escapeHtml(item.department)}">${escapeHtml(item.department)}</span></td>
      <td>&#8369;${money(item.grossPay)}</td>
      <td>&#8369;${money(item.deductions)}</td>
      <td><strong>&#8369;${money(item.netPay)}</strong></td>
      <td><span class="status-badge" data-status="${escapeHtml(item.status)}">${escapeHtml(item.status)}</span></td>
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
  const emailBtn = document.getElementById("emailPayslipBtn");
  if (emailBtn) emailBtn.style.display = "none";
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
      <td>${escapeHtml(item.employee)}</td>
      <td>${formatDate(item.periodStart)} - ${formatDate(item.periodEnd)}</td>
      <td><strong>&#8369;${money(item.netPay)}</strong></td>
      <td><span class="status-badge" data-status="${escapeHtml(item.status)}">${escapeHtml(item.status)}</span></td>
    </tr>
  `).join("");
}

function updateDashboard() {
  const activeRecords = payrollHistory.filter(item => item.status !== "Cancelled" && item.status !== "Pending Approval");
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

function getReportFiltered() {
  const dateFrom = document.getElementById("reportDateFrom") ? document.getElementById("reportDateFrom").value : "";
  const dateTo = document.getElementById("reportDateTo") ? document.getElementById("reportDateTo").value : "";

  return payrollHistory.filter(item => {
    if (item.status === "Cancelled" || item.status === "Pending Approval") return false;
    const matchesFrom = !dateFrom || (item.payDate && item.payDate >= dateFrom);
    const matchesTo = !dateTo || (item.payDate && item.payDate <= dateTo);
    return matchesFrom && matchesTo;
  });
}

function renderReports() {
  const filtered = getReportFiltered();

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
        <td><span class="dept-badge" data-dept="${escapeHtml(dept)}">${escapeHtml(dept)}</span></td>
        <td>${deptMap[dept].runs}</td>
        <td>&#8369;${money(deptMap[dept].gross)}</td>
        <td>&#8369;${money(deptMap[dept].deductions)}</td>
        <td><strong>&#8369;${money(deptMap[dept].net)}</strong></td>
      </tr>
    `).join("");
  }
}

function renderEmployerContributions() {
  const cards = document.getElementById("employerContribCards");
  if (!cards) return;
  const filtered = getReportFiltered();
  const employerSss = filtered.reduce((sum, item) => sum + (item.employerSss || 0), 0);
  const employerPhilhealth = filtered.reduce((sum, item) => sum + (item.employerPhilhealth || 0), 0);
  const employerPagibig = filtered.reduce((sum, item) => sum + (item.employerPagibig || 0), 0);

  cards.innerHTML = `
    <div class="stat-card" data-accent="info">
      <span>Employer SSS Share</span>
      <h2>&#8369;${money(employerSss)}</h2>
    </div>
    <div class="stat-card" data-accent="gold">
      <span>Employer PhilHealth Share</span>
      <h2>&#8369;${money(employerPhilhealth)}</h2>
    </div>
    <div class="stat-card" data-accent="danger">
      <span>Employer Pag-IBIG Share</span>
      <h2>&#8369;${money(employerPagibig)}</h2>
    </div>
  `;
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
  const emailVal = document.getElementById("setCompanyEmail").value.trim();
  if (emailVal && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
    alert("Please enter a valid company email, or leave it blank.");
    return;
  }
  companySettings.name = document.getElementById("setCompanyName").value.trim() || "PayWise Payroll";
  companySettings.address = document.getElementById("setCompanyAddress").value.trim();
  companySettings.contact = document.getElementById("setCompanyContact").value.trim();
  companySettings.email = emailVal;
  companySettings.tin = document.getElementById("setCompanyTin").value.trim();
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

/* ---------- Payroll period locking ---------- */

function renderLockedPeriods() {
  const table = document.getElementById("lockedPeriodsTable");
  if (!table) return;
  const locks = companySettings.lockedPeriods || [];
  if (locks.length === 0) {
    table.innerHTML = `<tr><td colspan="3" class="empty-row">No locked periods.</td></tr>`;
    return;
  }
  table.innerHTML = locks.map((lock, idx) => `
    <tr>
      <td>${formatDate(lock.from)}</td>
      <td>${formatDate(lock.to)}</td>
      <td><button class="action-btn delete" onclick="unlockPeriod(${idx})">Unlock</button></td>
    </tr>
  `).join("");
}

function unlockPeriod(index) {
  if (currentUser && currentUser.role !== "Admin") {
    alert("Only an Admin can unlock a payroll period.");
    return;
  }
  if (!confirm("Unlock this payroll period?")) return;
  const lock = companySettings.lockedPeriods[index];
  companySettings.lockedPeriods.splice(index, 1);
  addAuditLog("Payroll period unlocked", lock ? `${lock.from} to ${lock.to}` : "");
  saveData();
  renderLockedPeriods();
}

const lockPeriodForm = document.getElementById("lockPeriodForm");
if (lockPeriodForm) {
  lockPeriodForm.addEventListener("submit", function(e) {
    e.preventDefault();
    if (currentUser && currentUser.role !== "Admin") {
      alert("Only an Admin can lock a payroll period.");
      return;
    }
    const from = document.getElementById("lockPeriodStart").value;
    const to = document.getElementById("lockPeriodEnd").value;
    if (!from || !to) return;
    if (new Date(to) < new Date(from)) {
      alert("End date cannot be earlier than start date.");
      return;
    }
    companySettings.lockedPeriods.push({ from, to });
    addAuditLog("Payroll period locked", `${from} to ${to}`);
    saveData();
    lockPeriodForm.reset();
    renderLockedPeriods();
  });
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
    loans,
    recurringDeductions,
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
      loans = Array.isArray(data.loans) ? data.loans : [];
      recurringDeductions = Array.isArray(data.recurringDeductions) ? data.recurringDeductions : [];
      migrateData();
      saveData();
      populateDepartmentSelects();
      renderEmployees();
      renderHistory();
      renderAttendanceTable();
      renderLeaveRequests();
      renderAuditTrail();
      renderLoansTable();
      renderRecurringDeductionsTable();
      renderDepartmentList();
      renderLockedPeriods();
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
    `<option value="${emp.id}" ${String(emp.id) === String(selectedId) ? "selected" : ""}>${escapeHtml(emp.empCode || "")} - ${escapeHtml(emp.name)}</option>`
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
    const restDayHours = Number(document.getElementById("attRestDayHours").value) || 0;
    const nightDiffHours = Number(document.getElementById("attNightDiffHours").value) || 0;
    const holidayDays = Number(document.getElementById("attHolidayDays").value) || 0;
    const holidayType = document.getElementById("attHolidayType").value;
    const leavePaidDays = Number(document.getElementById("attPaidLeaveDays").value) ||  0;
    const leaveUnpaidDays = Number(document.getElementById("attUnpaidLeaveDays").value) || 0;

    if (daysPresent < 0 || daysAbsent < 0 || daysPresent + daysAbsent + leavePaidDays + leaveUnpaidDays > Math.max(1, workingDaysInPeriod(periodStart, periodEnd))) {
      alert("Days Present and Days Absent must be non-negative and add up to 31 or fewer.");
      return;
    }
    if (lateHours < 0 || undertimeHours < 0 || overtimeHours < 0 || restDayHours < 0 || nightDiffHours < 0 || holidayDays < 0) {
      alert("Hours and days cannot be negative.");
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
      restDayHours,
      nightDiffHours,
      holidayDays,
      holidayType,
      paidLeaveDays: leavePaidDays,
      unpaidLeaveDays: leaveUnpaidDays,
      leaveDays: leavePaidDays + leaveUnpaidDays,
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
  document.getElementById("attRestDayHours").value = 0;
  document.getElementById("attNightDiffHours").value = 0;
  document.getElementById("attHolidayDays").value = 0;
  document.getElementById("attHolidayType").value = "None";
  document.getElementById("attPaidLeaveDays").value =  0;document.getElementById("attUnpaidLeaveDays").value =  0;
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
    table.innerHTML = `<tr><td colspan="7" class="empty-row">No attendance records yet.</td></tr>`;
    return;
  }

  table.innerHTML = attendanceRecords.map(rec => `
    <tr>
      <td>${escapeHtml(rec.employeeName)}</td>
      <td>${formatDate(rec.periodStart)} - ${formatDate(rec.periodEnd)}</td>
      <td>${rec.daysPresent}</td>
      <td>${rec.daysAbsent}</td>
      <td>${rec.lateHours} / ${rec.undertimeHours} / ${rec.overtimeHours}</td>
      <td>${rec.restDayHours || 0} / ${rec.nightDiffHours || 0} / ${rec.holidayDays || 0}</td>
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
    const leaveType = document.getElementById("leaveType").value;

    if (leaveType === "Vacation Leave" && days > (emp.vlBalance || 0)) {
      if (!confirm(`This request (${days} day(s)) exceeds the employee's Vacation Leave balance of ${money(emp.vlBalance || 0)}. Submit anyway?`)) return;
    }
    if (leaveType === "Sick Leave" && days > (emp.slBalance || 0)) {
      if (!confirm(`This request (${days} day(s)) exceeds the employee's Sick Leave balance of ${money(emp.slBalance || 0)}. Submit anyway?`)) return;
    }

    const request = {
      id: Date.now(),
      employeeId: emp.id,
      empCode: emp.empCode || "",
      employeeName: emp.name,
      leaveType: leaveType,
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

  if (status === "Approved") {
    const emp = employees.find(e => e.id === req.employeeId);
    if (emp) {
      if (req.leaveType === "Vacation Leave") {
        emp.vlBalance = Math.max(0, Number((emp.vlBalance - req.days).toFixed(2)));
      } else if (req.leaveType === "Sick Leave") {
        emp.slBalance = Math.max(0, Number((emp.slBalance - req.days).toFixed(2)));
      }
    }
  }

  addAuditLog("Leave " + status.toLowerCase(), `${req.empCode} - ${req.employeeName}: ${req.leaveType}`);
  saveData();
  renderLeaveRequests();
  renderEmployees();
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
        <td>${escapeHtml(req.employeeName)}</td>
        <td>${escapeHtml(req.leaveType)}</td>
        <td>${formatDate(req.startDate)} - ${formatDate(req.endDate)}</td>
        <td>${req.days}</td>
        <td><span class="status-badge" data-status="${escapeHtml(req.status)}">${escapeHtml(req.status)}</span></td>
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
  document.getElementById("restDayHours").value = match.restDayHours || 0;
  document.getElementById("nightDiffHours").value = match.nightDiffHours || 0;
  document.getElementById("holidayDays").value = match.holidayDays || 0;
  document.getElementById("holidayType").value = match.holidayType || "None";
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
      <td>${escapeHtml(entry.timestamp)}</td>
      <td>${escapeHtml(entry.action)}</td>
      <td>${escapeHtml(entry.details || "-")}</td>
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
  resetInactivityTimer();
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

/* ---------- Session inactivity auto-logout (security improvement) ---------- */

function resetInactivityTimer() {
  if (!currentUser) return;
  if (inactivityTimer) clearTimeout(inactivityTimer);
  inactivityTimer = setTimeout(() => {
    if (!currentUser) return;
    addAuditLog("Session timed out", currentUser.username);
    localStorage.removeItem("currentUserId");
    alert("You've been signed out due to inactivity.");
    location.reload();
  }, INACTIVITY_LIMIT_MS);
}

["click", "keydown", "mousemove", "touchstart"].forEach(evt => {
  document.addEventListener(evt, () => { if (currentUser) resetInactivityTimer(); }, { passive: true });
});

/* ---------- Users management ---------- */

function toggleUserEmployeeLink() {
  const role = document.getElementById("newUserRole").value;
  const wrap = document.getElementById("userEmployeeLinkWrap");
  if (wrap) wrap.style.display = role === "Employee" ? "block" : "none";
}

function refreshUserEmployeeDropdown() {
  const select = document.getElementById("newUserEmployee");
  if (!select) return;
  select.innerHTML = employees.map(emp => `<option value="${emp.id}">${escapeHtml(emp.empCode || "")} - ${escapeHtml(emp.name)}</option>`).join("");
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
    if (password.length < 8) {
      alert("Password must be at least 8 characters.");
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
        <td>${escapeHtml(u.username)}</td>
        <td><span class="status-badge" data-status="${u.role === 'Admin' ? 'Active' : (u.role === 'Payroll Officer' ? 'Finalized' : 'Pending')}">${escapeHtml(u.role)}</span></td>
        <td>${linkedEmp ? escapeHtml(linkedEmp.name) : "-"}</td>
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
        <div><span>Employee ID</span><strong>${escapeHtml(emp.empCode || "-")}</strong></div>
        <div><span>Name</span><strong>${escapeHtml(emp.name)}</strong></div>
        <div><span>Position</span><strong>${escapeHtml(emp.position)}</strong></div>
        <div><span>Department</span><strong>${escapeHtml(emp.department)}</strong></div>
        <div><span>Status</span><span class="status-badge" data-status="${escapeHtml(emp.status)}">${escapeHtml(emp.status)}</span></div>
        <div><span>Date Hired</span><strong>${formatDate(emp.dateHired)}</strong></div>
        <div><span>Employment Type</span><strong>${escapeHtml(emp.employmentType || "-")}</strong></div>
        <div><span>Pay Frequency</span><strong>${escapeHtml(emp.payFrequency || "-")}</strong></div>
        <div><span>Vacation Leave Balance</span><strong>${money(emp.vlBalance || 0)}</strong></div>
        <div><span>Sick Leave Balance</span><strong>${money(emp.slBalance || 0)}</strong></div>
      </div>
    `;
  }

  const myRecords = payrollHistory.filter(rec => rec.empCode && rec.empCode === emp.empCode && rec.status !== "Pending Approval");

  if (table) {
    if (myRecords.length === 0) {
      table.innerHTML = `<tr><td colspan="6" class="empty-row">No payslips yet.</td></tr>`;
    } else {
      table.innerHTML = myRecords.map(rec => `
        <tr>
          <td class="payslip-no">${escapeHtml(rec.payslipNo || "-")}</td>
          <td>${formatDate(rec.periodStart)} - ${formatDate(rec.periodEnd)}</td>
          <td>${formatDate(rec.payDate)}</td>
          <td><strong>&#8369;${money(rec.netPay)}</strong></td>
          <td><span class="status-badge" data-status="${escapeHtml(rec.status)}">${escapeHtml(rec.status)}</span></td>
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

function exportBankFileCSV() {
  const filtered = getFilteredHistory().filter(item => item.status === "Finalized" || item.status === "Paid");
  const rows = filtered.map(item => {
    const emp = employees.find(e => e.empCode === item.empCode);
    return [
      item.empCode,
      item.employee,
      emp ? (emp.bankName || "") : "",
      emp ? (emp.bankAccount || "") : "",
      item.netPay.toFixed(2)
    ];
  });
  const headers = ["Employee ID", "Employee Name", "Bank Name", "Account Number", "Net Pay"];
  downloadCSV("bank-payroll-file.csv", headers, rows);
  addAuditLog("Exported bank payroll file", `${rows.length} record(s)`);
}

function getFilteredDeptReport() {
  const dateFrom = document.getElementById("reportDateFrom") ? document.getElementById("reportDateFrom").value : "";
  const dateTo = document.getElementById("reportDateTo") ? document.getElementById("reportDateTo").value : "";

  const filtered = payrollHistory.filter(item => {
    if (item.status === "Cancelled" || item.status === "Pending Approval") return false;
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
  document.body.classList.remove("print-bir-mode");
});

/* ---------- 13th Month Pay & Withholding Tax Summary ---------- */

function populateThirteenthEmployeeDropdown() {
  const select = document.getElementById("thirteenthEmployee");
  if (!select) return;
  const current = select.value;
  select.innerHTML = employees.map(emp => `<option value="${emp.empCode}">${escapeHtml(emp.empCode || "")} - ${escapeHtml(emp.name)}</option>`).join("");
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
    rec.status !== "Cancelled" && rec.status !== "Pending Approval" &&
    rec.payDate && new Date(rec.payDate).getFullYear() === year
  );

  const totalBasic = records.reduce((sum, rec) => sum + rec.basicPay, 0);
  const thirteenth = totalBasic / 12;
  const emp = employees.find(e => e.empCode === empCode);

  resultEl.innerHTML = `
    <p class="muted">Total basic pay for ${year} (${records.length} payroll run${records.length === 1 ? "" : "s"}): <strong>&#8369;${money(totalBasic)}</strong></p>
    <p style="margin-top:6px;">${escapeHtml(emp ? emp.name : empCode)} &mdash; 13th Month Pay: <span class="th-amount">&#8369;${money(thirteenth)}</span></p>
    <p class="muted small" style="margin-top:6px;">13th month pay up to &#8369;90,000/year is non-taxable. Any excess should be added to taxable compensation.</p>
  `;
}

function getTaxSummaryData(year) {
  const filtered = payrollHistory.filter(rec =>
    rec.status !== "Cancelled" && rec.status !== "Pending Approval" &&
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
    table.innerHTML = `<tr><td colspan="8" class="empty-row">No payroll data for ${year}.</td></tr>`;
    return;
  }

  table.innerHTML = keys.map(key => {
    const row = map[key];
    return `
      <tr>
        <td>${escapeHtml(row.empCode || "-")}</td>
        <td>${escapeHtml(row.employee)}</td>
        <td>&#8369;${money(row.gross)}</td>
        <td>&#8369;${money(row.sss)}</td>
        <td>&#8369;${money(row.philhealth)}</td>
        <td>&#8369;${money(row.pagibig)}</td>
        <td><strong>&#8369;${money(row.tax)}</strong></td>
        <td><button class="action-btn view" onclick="showBir2316('${escapeHtml(key).replace(/'/g, "\\'")}', ${year})">View 2316</button></td>
      </tr>
    `;
  }).join("");
}

function showBir2316(empKey, year) {
  const map = getTaxSummaryData(year);
  const row = map[empKey];
  if (!row) return;
  const emp = employees.find(e => e.empCode === row.empCode) || {};
  const panel = document.getElementById("bir2316Panel");
  const content = document.getElementById("bir2316Content");
  panel.style.display = "block";
  content.innerHTML = `
    <div class="bir-doc">
      <h3>${escapeHtml(companySettings.name || "PayWise Payroll")}</h3>
      <p class="bir-sub">${escapeHtml(companySettings.address || "")} ${companySettings.tin ? "&middot; TIN: " + escapeHtml(companySettings.tin) : ""}</p>
      <p class="bir-sub"><strong>Simplified Certificate of Compensation Payment / Tax Withheld (BIR Form 2316 reference) &mdash; Year ${year}</strong></p>
      <div class="payslip-meta">
        <div><span>Employee Name</span>${escapeHtml(row.employee)}</div>
        <div><span>Employee ID</span>${escapeHtml(row.empCode || "-")}</div>
        <div><span>TIN</span>${escapeHtml(emp.tin || "-")}</div>
        <div><span>Position</span>${escapeHtml(emp.position || "-")}</div>
      </div>
      <p class="payslip-section-label">Compensation Summary</p>
      <div class="payslip-line"><span>Total Gross Compensation</span><strong>&#8369;${money(row.gross)}</strong></div>
      <div class="payslip-line deduction"><span>Total SSS Contributions</span><strong>-&#8369;${money(row.sss)}</strong></div>
      <div class="payslip-line deduction"><span>Total PhilHealth Contributions</span><strong>-&#8369;${money(row.philhealth)}</strong></div>
      <div class="payslip-line deduction"><span>Total Pag-IBIG Contributions</span><strong>-&#8369;${money(row.pagibig)}</strong></div>
      <div class="payslip-line total"><span>Total Tax Withheld for the Year</span><strong>&#8369;${money(row.tax)}</strong></div>
      <p class="muted small" style="margin-top:14px;">This is a simplified, system-generated reference and not an official BIR-accountable form. Use your accredited payroll/accounting system or BIR's official 2316 template for actual filing.</p>
    </div>
  `;
  panel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function printBir2316() {
  document.body.classList.add("print-bir-mode");
  window.print();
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
populateDepartmentSelects();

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
renderLoansTable();
renderRecurringDeductionsTable();
updateDashboard();
applyDeductionDefaultsToForm();
updateLivePreview();
saveData();

tryAutoLogin();
