const API_URL = "http://localhost:5000/api"; // backend base URL

// 🧍‍♀️ Signup
async function signup() {
  const name = document.getElementById("name").value;
  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;

  const res = await fetch(`${API_URL}/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password })
  });

  const data = await res.json();
  alert(data.message);

  if (res.ok) window.location.href = "login.html";
}

// 🔐 Login
async function login() {
  const email = document.getElementById("loginEmail").value;
  const password = document.getElementById("loginPassword").value;

  const res = await fetch(`${API_URL}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });

  const data = await res.json();

  if (res.ok) {
    localStorage.setItem("token", data.token);
    window.location.href = "dashboard.html";
  } else {
    alert(data.message);
  }
}

// 💰 Fetch categories & expenses
async function loadDashboard() {
  const token = localStorage.getItem("token");
  if (!token) return (window.location.href = "login.html");

  const [catRes, expRes] = await Promise.all([
    fetch(`${API_URL}/categories`, { headers: { Authorization: `Bearer ${token}` } }),
    fetch(`${API_URL}/expenses`, { headers: { Authorization: `Bearer ${token}` } })
  ]);

  const categories = await catRes.json();
  const expenses = await expRes.json();

  const catSelect = document.getElementById("categorySelect");
  const expenseList = document.getElementById("expenseList");

  catSelect.innerHTML = "";
  categories.forEach(cat => {
    const opt = document.createElement("option");
    opt.value = cat.cid;
    opt.textContent = cat.category_name;
    catSelect.appendChild(opt);
  });

  expenseList.innerHTML = "";
  let todayTotal = 0, monthTotal = 0;
  const today = new Date().toISOString().split("T")[0];
  const currentMonth = new Date().getMonth();

  expenses.forEach(exp => {
    const div = document.createElement("div");
    div.className = "expense-item";
    div.innerHTML = `
      <span>${exp.category_name}: ₹${exp.amount} (${exp.note})</span>
      <button onclick="deleteExpense(${exp.expid})">X</button>
    `;
    expenseList.appendChild(div);

    const expDate = new Date(exp.date);
    if (exp.date === today) todayTotal += parseFloat(exp.amount);
    if (expDate.getMonth() === currentMonth) monthTotal += parseFloat(exp.amount);
  });

  document.getElementById("todayTotal").textContent = todayTotal.toFixed(2);
  document.getElementById("monthTotal").textContent = monthTotal.toFixed(2);
}

// ➕ Add category
async function addCategory() {
  const name = document.getElementById("categoryName").value;
  const token = localStorage.getItem("token");

  await fetch(`${API_URL}/categories`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ category_name: name })
  });

  loadDashboard();
}

// ➕ Add expense
async function addExpense() {
  const token = localStorage.getItem("token");
  const category_id = document.getElementById("categorySelect").value;
  const amount = document.getElementById("amount").value;
  const note = document.getElementById("note").value;
  const date = document.getElementById("date").value;

  await fetch(`${API_URL}/expenses`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ category_id, amount, note, date })
  });

  loadDashboard();
}

// ❌ Delete expense
async function deleteExpense(id) {
  const token = localStorage.getItem("token");
  await fetch(`${API_URL}/expenses/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` }
  });
  loadDashboard();
}

// 🚪 Logout
function logout() {
  localStorage.removeItem("token");
  window.location.href = "login.html";
}

// Auto-load dashboard if on that page
if (window.location.pathname.endsWith("dashboard.html")) {
  loadDashboard();
}
