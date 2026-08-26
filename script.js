let employees = JSON.parse(localStorage.getItem("employees")) || [
  { id: 1, name: "Maria Santos", position: "Cashier", department: "Sales", rate: 550 },
  { id: 2, name: "John Dela Cruz", position: "Inventory Staff", department: "Operations", rate: 600 },
  { id: 3, name: "Anna Reyes", position: "Admin Assistant", department: "Admin", rate: 650 }
];

let payrollHistory = JSON.parse(localStorage.getItem("payrollHistory")) || [];
let latestPayslip = null;

const employeeForm = document.getElementById("employeeForm");
const payrollForm = document.getElementById("payrollForm");

function saveData() {
  localStorage.setItem("employees", JSON.stringify(employees));
  localStorage.setItem("payrollHistory", JSON.stringify(payrollHistory));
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

  const filtered = employees.filter(emp => {
    const matchesSearch =
      emp.name.toLowerCase().includes(search) ||
      emp.position.toLowerCase().includes(search) ||
      emp.department.toLowerCase().includes(search);
    const matchesDept = !deptFilter || emp.department === deptFilter;
    return matchesSearch && matchesDept;
  });

  if (filtered.length === 0) {
    table.innerHTML = `<tr><td colspan="5" class="empty-row">No employees match your search.</td></tr>`;
  } else {
    table.innerHTML = filtered.map(emp => `
      <tr>
        <td>${emp.name}</td>
        <td>${emp.position}</td>
        <td><span class="dept-badge" data-dept="${emp.department}">${emp.department}</span></td>
        <td>&#8369;${money(emp.rate)}</td>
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
  const current = select.value;
  select.innerHTML = `<option value="">Select employee</option>` + employees.map(emp =>
    `<option value="${emp.id}">${emp.name} - ${emp.position}</option>`
  ).join("");
  if (current) select.value = current;
}

employeeForm.addEventListener("submit", function(e) {
  e.preventDefault();

  const id = document.getElementById("employeeId").value;
  const employee = {
    id: id ? Number(id) : Date.now(),
    name: document.getElementById("empName").value.trim(),
    position: document.getElementById("empPosition").value.trim(),
    department: document.getElementById("empDepartment").value,
    rate: Number(document.getElementById("dailyRate").value)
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
  const titleEl = document.getElementById("employeeFormTitle");
  if (titleEl) titleEl.textContent = "Add Employee";
}

/* ---------- Payroll calculation (shared by live preview + submit) ---------- */

function calculatePayroll(emp, inputs) {
  const basicPay = emp.rate * inputs.daysWorked;
  const hourlyRate = emp.rate / 8;
  const overtimePay = inputs.overtimeHours * hourlyRate * 1.25;
  const grossPay = basicPay + overtimePay + inputs.bonus;
  const deductions = inputs.sss + inputs.philhealth + inputs.pagibig;
  const netPay = grossPay - deductions;

  return { basicPay, overtimePay, grossPay, deductions, netPay };
}

function readPayrollInputs() {
  return {
    daysWorked: Number(document.getElementById("daysWorked").value) || 0,
    overtimeHours: Number(document.getElementById("overtimeHours").value) || 0,
    bonus: Number(document.getElementById("bonus").value) || 0,
    sss: Number(document.getElementById("sss").value) || 0,
    philhealth: Number(document.getElementById("philhealth").value) || 0,
    pagibig: Number(document.getElementById("pagibig").value) || 0
  };
}

function updateLivePreview() {
  const empId = Number(document.getElementById("payEmployee").value);
  const emp = employees.find(employee => employee.id === empId);

  const lpGross = document.getElementById("lpGross");
  const lpDeductions = document.getElementById("lpDeductions");
  const lpNet = document.getElementById("lpNet");
  if (!lpGross || !lpDeductions || !lpNet) return;

  if (!emp) {
    lpGross.textContent = "\u20b10.00";
    lpDeductions.textContent = "\u20b10.00";
    lpNet.textContent = "\u20b10.00";
    return;
  }

  const inputs = readPayrollInputs();
  const result = calculatePayroll(emp, inputs);

  lpGross.textContent = "\u20b1" + money(result.grossPay);
  lpDeductions.textContent = "\u20b1" + money(result.deductions);
  lpNet.textContent = "\u20b1" + money(result.netPay);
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

  const inputs = readPayrollInputs();
  const result = calculatePayroll(emp, inputs);

  latestPayslip = {
    id: Date.now(),
    date: new Date().toLocaleString(),
    employee: emp.name,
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
    deductions: result.deductions,
    netPay: result.netPay
  };

  payrollHistory.unshift(latestPayslip);
  saveData();
  renderPayslip(latestPayslip);
  renderHistory();
  updateDashboard();
});

function money(value) {
  return Number(value).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function renderPayslip(data) {
  document.getElementById("payslipOutput").innerHTML = `
    <div class="payslip-doc">
      <div class="payslip-doc-header">
        <div class="company">
          <div class="logo">PW</div>
          <div>
            <h3>PayWise Payroll</h3>
            <p>Official Employee Payslip</p>
          </div>
        </div>
        <div class="period">
          <div>Issued</div>
          <strong>${data.date}</strong>
        </div>
      </div>

      <div class="payslip-meta">
        <div><span>Employee</span>${data.employee}</div>
        <div><span>Position</span>${data.position}</div>
        <div><span>Department</span>${data.department}</div>
        <div><span>Daily Rate</span>&#8369;${money(data.rate)}</div>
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
      <div class="payslip-line total deduction"><span>Total Deductions</span><strong>-&#8369;${money(data.deductions)}</strong></div>

      <div class="net-pay"><span>NET PAY</span><span>&#8369;${money(data.netPay)}</span></div>
    </div>
  `;
}

/* ---------- History ---------- */

function renderHistory() {
  const table = document.getElementById("historyTable");
  const searchEl = document.getElementById("searchHistory");
  const search = searchEl ? searchEl.value.toLowerCase() : "";

  const filtered = payrollHistory.filter(item => item.employee.toLowerCase().includes(search));

  if (payrollHistory.length === 0) {
    table.innerHTML = `<tr><td colspan="7" class="empty-row">No payroll records yet. Run payroll to see history here.</td></tr>`;
    return;
  }

  if (filtered.length === 0) {
    table.innerHTML = `<tr><td colspan="7" class="empty-row">No records match your search.</td></tr>`;
    return;
  }

  table.innerHTML = filtered.map(item => `
    <tr>
      <td>${item.date}</td>
      <td>${item.employee}</td>
      <td>&#8369;${money(item.grossPay)}</td>
      <td>&#8369;${money(item.deductions)}</td>
      <td><strong>&#8369;${money(item.netPay)}</strong></td>
      <td><span class="status-badge">Paid</span></td>
      <td><button class="action-btn view" onclick="viewPayslip(${item.id})">View</button></td>
    </tr>
  `).join("");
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
  latestPayslip = null;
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
      <td>${item.date}</td>
      <td><strong>&#8369;${money(item.netPay)}</strong></td>
      <td><span class="status-badge">Paid</span></td>
    </tr>
  `).join("");
}

function updateDashboard() {
  const totalGross = payrollHistory.reduce((sum, item) => sum + item.grossPay, 0);
  const totalDeductions = payrollHistory.reduce((sum, item) => sum + item.deductions, 0);
  const totalNet = payrollHistory.reduce((sum, item) => sum + item.netPay, 0);

  document.getElementById("totalEmployees").textContent = employees.length;
  document.getElementById("totalGross").textContent = money(totalGross);
  document.getElementById("totalDeductions").textContent = money(totalDeductions);
  document.getElementById("totalNet").textContent = money(totalNet);

  renderRecentTransactions();
}

function updateToday() {
  document.getElementById("today").textContent = new Date().toLocaleString();
}

setInterval(updateToday, 1000);
updateToday();
renderEmployees();
renderHistory();
updateDashboard();
updateLivePreview();
saveData();
