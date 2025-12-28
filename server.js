// server.js | WealthBase - Final Complete Version
// Author: Soumil Bansal

"use strict";

// ---------------------------------------------------------
// [1] Imports & Setup
// ---------------------------------------------------------
const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const expressWs = require("express-ws");
const session = require("express-session");
const bcrypt = require("bcrypt");
const mongoose = require("mongoose");

// Import Config & Models
// Ensure credentials.js is in the root folder (same as server.js)
const { MONGODB } = require("./credentials"); 
// Ensure these are in the 'models' folder
const Stock = require("./models/Stock"); 
const User = require("./models/User");

const app = express();
const PORT = process.env.PORT || 3000;

// ---------------------------------------------------------
// [2] Database Connection
// ---------------------------------------------------------
mongoose.connect(MONGODB)
  .then(() => console.log("✅ MongoDB Connected"))
  .catch(err => console.error("❌ DB Connection Error:", err));

// ---------------------------------------------------------
// [3] Configuration (View Engine & Middleware)
// ---------------------------------------------------------
// Set up Pug
app.set("view engine", "pug");
app.set("views", path.join(__dirname, "views"));

// Standard Parsers
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Static Files
app.use("/public", express.static(path.join(__dirname, "public")));

// Session Middleware (Milestone: Cookie-based Sessions)
app.use(session({
  secret: "wealthbase_secret_key_123", // In production, use environment variable
  resave: false,
  saveUninitialized: false,
  cookie: { 
    secure: false, // Set to true if using HTTPS
    maxAge: 1000 * 60 * 60 * 24 // 1 day
  }
}));

// Middleware: Make user session available to all Pug templates
app.use((req, res, next) => {
  res.locals.user = req.session.userId; 
  res.locals.username = req.session.username;
  next();
});

// Upload Config
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const upload = multer({ dest: uploadDir });

// ---------------------------------------------------------
// [4] WebSocket (Chat)
// ---------------------------------------------------------
const wsInstance = expressWs(app);
app.ws("/ws/chat", (ws, req) => {
  console.log("Chat WebSocket opened");
  ws.on("message", (msg) => {
    try {
      // Broadcast to all clients
      wsInstance.getWss().clients.forEach(client => {
        if (client && client.readyState === 1) client.send(msg);
      });
    } catch (err) {
      console.error("WS broadcast error:", err);
    }
  });
});

// ---------------------------------------------------------
// [5] Helper Data & Functions
// ---------------------------------------------------------
const simulatedCrypto = [
  { name: "BTC", price: 64200, change: "+2.34%" },
  { name: "ETH", price: 3120, change: "+1.78%" },
  { name: "DOGE", price: 0.122, change: "-0.34%" }
];

function jitterNumber(orig, scale = 1.0) {
  const delta = (Math.random() - 0.5) * scale;
  const val = +(orig + delta).toFixed(2);
  return val < 0 ? 0 : val;
}

// ---------------------------------------------------------
// [6] Routes
// ---------------------------------------------------------

// --- Home ---
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// --- Authentication Routes (Milestone: Auth & Hashing) ---
app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, "public", "login.html"));
});

app.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username });
    
    if (!user) return res.status(400).send("Invalid credentials");

    const isMatch = await user.comparePassword(password);
    if (!isMatch) return res.status(400).send("Invalid credentials");

    // Set Session
    req.session.userId = user._id;
    req.session.username = user.username;
    
    res.redirect('/'); 
  } catch (err) {
    console.error(err);
    res.status(500).send("Server error");
  }
});

app.post('/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    // Password hashing handled by User model pre-save hook
    await User.create({ username, password });
    res.send("User created! <a href='/login'>Login now</a>");
  } catch (err) {
    res.status(400).send("Error creating user: " + err.message);
  }
});

app.get('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

// --- Stocks Page (GET) - Milestone: Read Operation ---
app.get("/stocks", async (req, res) => {
  try {
    const stocks = await Stock.find({});
    // Render Pug with data (reverse to show newest first)
    res.render("stocks", { stocks: stocks.reverse() }); 
  } catch (err) {
    console.error("Stock fetch error:", err);
    res.status(500).send("Error retrieving stocks");
  }
});

// --- Stocks Page (POST) - Milestone: Write Operation ---
app.post("/stocks", async (req, res) => {
  try {
    const { symbol, price, change } = req.body;
    await Stock.create({ 
      symbol: symbol.toUpperCase(), 
      price, 
      change 
    });
    res.redirect("/stocks");
  } catch (err) {
    res.status(400).send("Error adding stock: " + err.message);
  }
});

// --- Other Static Pages ---
app.get("/crypto", (req, res) => {
  const p = path.join(__dirname, "public", "crypto.html");
  if (fs.existsSync(p)) return res.sendFile(p);
  res.status(404).send("Crypto page not found.");
});

app.get("/chatroom", (req, res) => {
  const p = path.join(__dirname, "public", "chatroom.html");
  if (fs.existsSync(p)) return res.sendFile(p);
  res.status(404).send("Chatroom page not found.");
});

// --- APIs (Milestone: AJAX) ---
app.get("/api/stocks", async (req, res) => {
  // Return DB data as JSON for dashboard AJAX calls
  try {
    const stocks = await Stock.find({});
    res.json(stocks);
  } catch (err) {
    res.status(500).json([]);
  }
});

app.get("/api/crypto", (req, res) => {
  simulatedCrypto.forEach(c => {
    const scale = Math.max(0.01, c.price * 0.002);
    c.price = jitterNumber(c.price, scale);
  });
  res.json(simulatedCrypto);
});

// --- File Handling (Milestone: Upload/Download) ---
app.post("/upload", upload.single("fileUpload"), (req, res) => {
  if (!req.file) return res.status(400).send("No file uploaded!");
  
  console.log("File uploaded:", req.file.originalname);
  res.send(`
    <div style="text-align:center; padding:40px; font-family:sans-serif;">
      <h2 style="color:#00bfa6;">Upload Successful!</h2>
      <p>Saved as: ${req.file.filename}</p>
      <a href="/public/upload.html">Back</a>
    </div>
  `);
});

app.get("/download/report", (req, res) => {
  const filePath = path.join(__dirname, "public", "sample-report.txt");
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, "WealthBase Report\nGenerated: " + new Date().toISOString());
  }
  res.download(filePath, "WealthBase_Report.txt");
});

// ---------------------------------------------------------
// [7] Error Handlers
// ---------------------------------------------------------
app.use((req, res) => {
  const p404 = path.join(__dirname, "public", "404.html");
  if (fs.existsSync(p404)) return res.status(404).sendFile(p404);
  res.status(404).send("404 - Not Found");
});

app.use((err, req, res, next) => {
  console.error("Server error:", err.stack || err);
  const p500 = path.join(__dirname, "public", "500.html");
  if (fs.existsSync(p500)) return res.status(500).sendFile(p500);
  res.status(500).send("500 - Server Error");
});

// ---------------------------------------------------------
// [8] Start Server
// ---------------------------------------------------------
app.listen(PORT, () => {
  console.log(`WealthBase running at http://localhost:${PORT}`);
  console.log("WebSocket chat available at ws://localhost:" + PORT + "/ws/chat");
});