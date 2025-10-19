require('dotenv').config();
const express = require("express");
const mysql = require("mysql2");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;
const SECRET_KEY = process.env.JWT_SECRET;

// MySQL connection
const db = mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME
});

db.connect(err => {
  if (err) throw err;
  console.log("✅ MySQL Connected");
});

// ----------------- AUTH ROUTES ------------------

// Signup
app.post("/api/signup", async (req, res) => {
  const { name, email, password } = req.body;
  const hashed = await bcrypt.hash(password, 10);
  db.query(
    "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
    [name, email, hashed],
    (err) => {
      if (err) return res.status(500).json({ message: err.message });
      res.json({ message: "User registered successfully!" });
    }
  );
});

// Login
app.post("/api/login", (req, res) => {
  const { email, password } = req.body;
  db.query("SELECT * FROM users WHERE email = ?", [email], async (err, results) => {
    if (err || results.length === 0) return res.status(401).json({ message: "Invalid credentials" });
    const user = results[0];
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ message: "Invalid credentials" });

    const token = jwt.sign({ id: user.id }, SECRET_KEY, { expiresIn: "1d" });
    res.json({ token, userId: user.id });
  });
});

// JWT Middleware
function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(403).json({ message: "No token provided" });
  try {
    const decoded = jwt.verify(authHeader.split(" ")[1], SECRET_KEY);
    req.userId = decoded.id;
    next();
  } catch {
    res.status(403).json({ message: "Invalid token" });
  }
}

// ----------------- CATEGORY ROUTES ------------------

// Add category
app.post("/api/categories", verifyToken, (req, res) => {
  const { category_name } = req.body;
  db.query(
    "INSERT INTO categories (user_id, category_name) VALUES (?, ?)",
    [req.userId, category_name],
    (err) => {
      if (err) return res.status(500).json({ message: err.message });
      res.json({ message: "Category added!" });
    }
  );
});

// Get categories
app.get("/api/categories", verifyToken, (req, res) => {
  db.query(
    "SELECT * FROM categories WHERE user_id = ?",
    [req.userId],
    (err, results) => {
      if (err) return res.status(500).json({ message: err.message });
      res.json(results);
    }
  );
});

// ----------------- EXPENSE ROUTES ------------------

// Add expense
app.post("/api/expenses", verifyToken, (req, res) => {
  const { category_id, amount, note, date } = req.body;
  db.query(
    "INSERT INTO expenses (user_id, category_id, amount, note, date) VALUES (?, ?, ?, ?, ?)",
    [req.userId, category_id, amount, note, date],
    (err) => {
      if (err) return res.status(500).json({ message: err.message });
      res.json({ message: "Expense added!" });
    }
  );
});

// Get expenses
app.get("/api/expenses", verifyToken, (req, res) => {
  db.query(
    `SELECT e.expid, c.category_name, e.amount, e.note, e.date
     FROM expenses e
     JOIN categories c ON e.category_id = c.cid
     WHERE e.user_id = ?
     ORDER BY e.date DESC`,
    [req.userId],
    (err, results) => {
      if (err) return res.status(500).json({ message: err.message });
      res.json(results);
    }
  );
});

// Delete expense
app.delete("/api/expenses/:id", verifyToken, (req, res) => {
  db.query(
    "DELETE FROM expenses WHERE expid = ? AND user_id = ?",
    [req.params.id, req.userId],
    (err) => {
      if (err) return res.status(500).json({ message: err.message });
      res.json({ message: "Expense deleted!" });
    }
  );
});

// ----------------- SUMMARY ROUTE ------------------

// Daily & monthly totals
app.get("/api/summary", verifyToken, (req, res) => {
  const today = new Date().toISOString().split("T")[0];
  const firstDay = today.slice(0, 8) + "01";

  db.query(
    `SELECT 
      SUM(CASE WHEN date = ? THEN amount ELSE 0 END) AS daily_total,
      SUM(CASE WHEN date BETWEEN ? AND ? THEN amount ELSE 0 END) AS monthly_total
     FROM expenses
     WHERE user_id = ?`,
    [today, firstDay, today, req.userId],
    (err, results) => {
      if (err) return res.status(500).json({ message: err.message });
      res.json(results[0]);
    }
  );
});

// ----------------- START SERVER ------------------
app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});
