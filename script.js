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

function showSection(sectionId) {
  document.querySelectorAll(".page").forEach(page => page.classList.remove("active-page"));
  document.getElementById(sectionId).classList.add("active-page");

  document.querySelectorAll(".nav").forEach(btn => btn.classList.remove("active"));
  document.querySelector(`[data-section="${sectionId}"]`).classList.add("active");
}

document.querySelectorAll(".nav").forEach(btn => {
  btn.addEventListener("click", () => showSection(btn.dataset.section));
});

function renderEmployees() {
  const table = document.getElementById("employeeTable");
  const search = document.getElementById("searchEmployee").value.toLowerCase();

  const filtered = employees.filter(emp =>
    emp.name.toLowerCase().includes(search) ||
    emp.position.toLowerCase().includes(search) ||
    emp.department.toLowerCase().includes(search)
  );

  table.innerHTML = filtered.map(emp => `
    <tr>
      <td>${emp.name}</td>
      <td>${emp.position}</td>
      <td>${emp.department}</td>
      <td>₱${Number(emp.rate).toFixed(2)}</td>
      <td>
        <button class="action-btn edit" onclick="editEmployee(${emp.id})">Edit</button>
        <button class="action-btn delete" onclick="deleteEmployee(${emp.id})">Delete</button>
      </td>
    </tr>
  `).join("");

  renderPayrollEmployeeOptions();
  updateDashboard();
}

function renderPayrollEmployeeOptions() {
  const select = document.getElementById("payEmployee");
  select.innerHTML = `<option value="">Select employee</option>` + employees.map(emp =>
    `<option value="${emp.id}">${emp.name} - ${emp.position}</option>`
  ).join("");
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
}

payrollForm.addEventListener("submit", function(e) {
  e.preventDefault();

  const empId = Number(document.getElementById("payEmployee").value);
  const emp = employees.find(employee => employee.id === empId);

  if (!emp) {
    alert("Please select an employee.");
    return;
  }

  const daysWorked = Number(document.getElementById("daysWorked").value);
  const overtimeHours = Number(document.getElementById("overtimeHours").value);
  const bonus = Number(document.getElementById("bonus").value);
  const sss = Number(document.getElementById("sss").value);
  const philhealth = Number(document.getElementById("philhealth").value);
  const pagibig = Number(document.getElementById("pagibig").value);

  const basicPay = emp.rate * daysWorked;
  const hourlyRate = emp.rate / 8;
  const overtimePay = overtimeHours * hourlyRate * 1.25;
  const grossPay = basicPay + overtimePay + bonus;
  const deductions = sss + philhealth + pagibig;
  const netPay = grossPay - deductions;

  latestPayslip = {
    id: Date.now(),
    date: new Date().toLocaleString(),
    employee: emp.name,
    position: emp.position,
    department: emp.department,
    rate: emp.rate,
    daysWorked,
    overtimeHours,
    basicPay,
    overtimePay,
    bonus,
    grossPay,
    sss,
    philhealth,
    pagibig,
    deductions,
    netPay
  };

  payrollHistory.unshift(latestPayslip);
  saveData();
  renderPayslip(latestPayslip);
  renderHistory();
  updateDashboard();
});

function money(value) {
  return Number(value).toFixed(2);
}

function renderPayslip(data) {
  document.getElementById("payslipOutput").innerHTML = `
    <h3>PayWise Payroll Payslip</h3>
    <p><strong>Date:</strong> ${data.date}</p>
    <p><strong>Employee:</strong> ${data.employee}</p>
    <p><strong>Position:</strong> ${data.position}</p>
    <p><strong>Department:</strong> ${data.department}</p>
    <hr>
    <div class="payslip-line"><span>Daily Rate</span><strong>₱${money(data.rate)}</strong></div>
    <div class="payslip-line"><span>Days Worked</span><strong>${data.daysWorked}</strong></div>
    <div class="payslip-line"><span>Basic Pay</span><strong>₱${money(data.basicPay)}</strong></div>
    <div class="payslip-line"><span>Overtime Pay</span><strong>₱${money(data.overtimePay)}</strong></div>
    <div class="payslip-line"><span>Bonus / Allowance</span><strong>₱${money(data.bonus)}</strong></div>
    <div class="payslip-line"><span>Gross Pay</span><strong>₱${money(data.grossPay)}</strong></div>
    <div class="payslip-line"><span>SSS</span><strong>-₱${money(data.sss)}</strong></div>
    <div class="payslip-line"><span>PhilHealth</span><strong>-₱${money(data.philhealth)}</strong></div>
    <div class="payslip-line"><span>Pag-IBIG</span><strong>-₱${money(data.pagibig)}</strong></div>
    <div class="payslip-line"><span>Total Deductions</span><strong>-₱${money(data.deductions)}</strong></div>
    <div class="net-pay"><span>NET PAY</span><span>₱${money(data.netPay)}</span></div>
  `;
}

function renderHistory() {
  const table = document.getElementById("historyTable");

  if (payrollHistory.length === 0) {
    table.innerHTML = `<tr><td colspan="6">No payroll records yet.</td></tr>`;
    return;
  }

  table.innerHTML = payrollHistory.map(item => `
    <tr>
      <td>${item.date}</td>
      <td>${item.employee}</td>
      <td>₱${money(item.grossPay)}</td>
      <td>₱${money(item.deductions)}</td>
      <td><strong>₱${money(item.netPay)}</strong></td>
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
  document.getElementById("payslipOutput").innerHTML = `<p class="muted">No payslip generated yet.</p>`;
}

function printPayslip() {
  window.print();
}

function updateDashboard() {
  const totalGross = payrollHistory.reduce((sum, item) => sum + item.grossPay, 0);
  const totalDeductions = payrollHistory.reduce((sum, item) => sum + item.deductions, 0);
  const totalNet = payrollHistory.reduce((sum, item) => sum + item.netPay, 0);

  document.getElementById("totalEmployees").textContent = employees.length;
  document.getElementById("totalGross").textContent = money(totalGross);
  document.getElementById("totalDeductions").textContent = money(totalDeductions);
  document.getElementById("totalNet").textContent = money(totalNet);
}

function updateToday() {
  document.getElementById("today").textContent = new Date().toLocaleString();
}

setInterval(updateToday, 1000);
updateToday();
renderEmployees();
renderHistory();
updateDashboard();
saveData();
