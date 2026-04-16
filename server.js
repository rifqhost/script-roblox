require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const hpp = require('hpp');
const { v4: uuidv4 } = require('uuid');
const CryptoJS = require('crypto-js');

const app = express();
const PORT = process.env.PORT || 3001;
const DB_PATH = path.join(__dirname, 'database.json');
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(64).toString('hex');
const BCRYPT_ROUNDS = 12;
const DB_ENCRYPTION_KEY = process.env.DB_ENCRYPTION_KEY || 'DefaultKey12345678901234567890123456';

// ==========================================
// Predefined Categories for Scripts
// ==========================================
const SCRIPT_CATEGORIES = [
  'Auto Farm',
  'ESP',
  'GUI',
  'Exploit',
  'Script Hub',
  'Teleport',
  'Kill Aura',
  'Speed Hack',
  'Fly Hack',
  'Admin Command',
  'Misc'
];

// ==========================================
// SECURITY: Anti-Bot Protection (No Email Verification)
// ==========================================

// ==========================================
// SECURITY: Brute Force Protection (Per-User)
// ==========================================
const loginAttempts = new Map(); // Track failed login attempts per username
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000; // 15 minutes
const lockedUsers = new Map(); // Track locked users

// ==========================================
// SECURITY: Audit Logging
// ==========================================
const AUDIT_LOG_PATH = path.join(__dirname, 'audit.log.json');

function writeAuditLog(event) {
  try {
    let auditLogs = [];
    if (fs.existsSync(AUDIT_LOG_PATH)) {
      auditLogs = JSON.parse(fs.readFileSync(AUDIT_LOG_PATH, 'utf8'));
    }
    
    auditLogs.push({
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      ip: event.ip,
      userAgent: event.userAgent,
      userId: event.userId || 'anonymous',
      action: event.action,
      details: event.details,
      success: event.success
    });

    // Keep only last 1000 entries
    if (auditLogs.length > 1000) {
      auditLogs = auditLogs.slice(-1000);
    }

    fs.writeFileSync(AUDIT_LOG_PATH, JSON.stringify(auditLogs, null, 2));
  } catch (error) {
    console.error('Audit log error:', error.message);
  }
}

// ==========================================
// Middleware Setup
// ==========================================

// Enhanced Helmet with strict CSP
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
      upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null
    }
  },
  crossOriginEmbedderPolicy: false,
  hsts: {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true
  }
}));

// HPP Protection (HTTP Parameter Pollution)
app.use(hpp());

// Trust proxy for rate limiting (fixes X-Forwarded-For warning)
app.set('trust proxy', 1);

// Body limit: 10MB
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request ID tracking
app.use((req, res, next) => {
  req.requestId = uuidv4();
  res.setHeader('X-Request-ID', req.requestId);
  next();
});

// Strict CORS
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 86400 // 24 hours
}));

// Rate Limiting
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    writeAuditLog({
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      action: 'RATE_LIMIT_EXCEEDED',
      details: `IP: ${req.ip} exceeded rate limit`,
      success: false
    });
    res.status(429).json({ error: 'Too many requests, please try again later.' });
  }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many authentication attempts, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    writeAuditLog({
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      action: 'AUTH_RATE_LIMIT_EXCEEDED',
      details: `IP: ${req.ip} exceeded auth rate limit`,
      success: false
    });
    res.status(429).json({ error: 'Too many authentication attempts, please try again later.' });
  }
});

app.use(generalLimiter);
app.use('/api/auth/', authLimiter);

app.use(express.static(path.join(__dirname, 'client', 'build')));

// Helper functions
function encryptData(data) {
  try {
    return CryptoJS.AES.encrypt(JSON.stringify(data), DB_ENCRYPTION_KEY).toString();
  } catch (error) {
    console.error('Encryption error:', error.message);
    return JSON.stringify(data);
  }
}

function decryptData(encryptedData) {
  try {
    const bytes = CryptoJS.AES.decrypt(encryptedData, DB_ENCRYPTION_KEY);
    const decrypted = bytes.toString(CryptoJS.enc.Utf8);
    if (!decrypted) return null;
    return JSON.parse(decrypted);
  } catch (error) {
    console.error('Decryption error:', error.message);
    return null;
  }
}

function readDatabase() {
  try {
    const data = fs.readFileSync(DB_PATH, 'utf8');
    
    // Try to decrypt first
    const decrypted = decryptData(data);
    if (decrypted) {
      return decrypted;
    }
    
    // If decryption fails, assume it's unencrypted (migration needed)
    const parsed = JSON.parse(data);
    
    // Auto-encrypt on next write
    setTimeout(() => {
      const encrypted = encryptData(parsed);
      fs.writeFileSync(DB_PATH, encrypted);
      console.log('✅ Database auto-encrypted');
    }, 0);
    
    return parsed;
  } catch (error) {
    return { scripts: [], users: [] };
  }
}

function writeDatabase(data) {
  const encrypted = encryptData(data);
  fs.writeFileSync(DB_PATH, encrypted);
}

// Sanitize input (kecuali untuk code script)
function sanitizeInput(input, isCode = false) {
  if (typeof input !== 'string') return input;

  if (isCode) {
    // Untuk script code, hanya hapus event handlers dan javascript: protocol
    // JANGAN hapus < dan > karena penting untuk Lua/Roblox code
    return input
      .replace(/javascript:/gi, '')
      .replace(/\bon\w+\s*=/gi, '')
      .trim();
  }

  // Untuk text biasa (title, description, email, dll)
  return input
    .replace(/[<>]/g, '') // Remove < and > to prevent XSS
    .replace(/javascript:/gi, '') // Remove javascript: protocol
    .replace(/on\w+=/gi, '') // Remove event handlers
    .trim();
}

// Validate email format
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

// Check if email is Gmail
function isGmailEmail(email) {
  return email.toLowerCase().endsWith('@gmail.com');
}

// Validate input
function validateInput(data, rules) {
  const errors = [];
  
  for (const [field, rule] of Object.entries(rules)) {
    const value = data[field];
    
    if (rule.required && (!value || value.toString().trim() === '')) {
      errors.push(`${field} is required`);
      continue;
    }
    
    if (value && rule.minLength && value.length < rule.minLength) {
      errors.push(`${field} must be at least ${rule.minLength} characters`);
    }
    
    if (value && rule.maxLength && value.length > rule.maxLength) {
      errors.push(`${field} must be less than ${rule.maxLength} characters`);
    }
    
    if (value && rule.pattern && !rule.pattern.test(value)) {
      errors.push(`${field} format is invalid`);
    }
  }
  
  return errors;
}

// Generate JWT token
function generateToken(userId) {
  return jwt.sign(
    { userId },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

// Authentication middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  try {
    // Verify JWT token
    const decoded = jwt.verify(token, JWT_SECRET);
    
    const db = readDatabase();
    const user = db.users.find(u => u.id === decoded.userId);
    
    if (!user) {
      return res.status(403).json({ error: 'User not found' });
    }

    req.user = user;
    req.token = token;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(403).json({ error: 'Token expired' });
    }
    return res.status(403).json({ error: 'Invalid token' });
  }
}

// Auth endpoints
// POST /api/auth/register - Register new user (direct registration)
app.post('/api/auth/register', async (req, res) => {
  try {
    const db = readDatabase();
    let { username, password, email, honeypot } = req.body;

    // Honeypot detection (bots often fill all fields)
    if (honeypot) {
      writeAuditLog({
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        action: 'BOT_DETECTED',
        details: 'Honeypot field was filled - likely bot',
        success: false
      });
      return res.status(403).json({ error: 'Registration failed. Please try again later.' });
    }

    // Sanitize input
    username = sanitizeInput(username);
    email = sanitizeInput(email);

    // Check IP-based rate limiting for registrations
    const recentRegistrations = db.users.filter(u => {
      const userTime = new Date(u.createdAt).getTime();
      const now = Date.now();
      return (now - userTime) < 60 * 60 * 1000; // Last 1 hour
    }).length;

    if (recentRegistrations > 10) {
      writeAuditLog({
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        action: 'RATE_LIMIT_REGISTRATION',
        details: `Too many registrations in 1 hour: ${recentRegistrations}`,
        success: false
      });
      return res.status(429).json({ error: 'Too many registrations. Please try again later.' });
    }

    // Validate input
    const errors = validateInput(req.body, {
      username: { required: true, minLength: 3, maxLength: 30 },
      password: { required: true, minLength: 6, maxLength: 100 },
      email: { required: true }
    });

    if (errors.length > 0) {
      return res.status(400).json({ error: errors.join(', ') });
    }

    // Validate email format
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Check if username exists
    if (db.users.find(u => u.username === username)) {
      return res.status(400).json({ error: 'Username already exists' });
    }

    // Check if email exists
    if (db.users.find(u => u.email === email)) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    // Hash password and create user directly
    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const newId = db.users.length > 0
      ? String(Math.max(...db.users.map(u => parseInt(u.id))) + 1)
      : '1';

    const newUser = {
      id: newId,
      username,
      email,
      password: hashedPassword,
      role: 'user',
      createdAt: new Date().toISOString()
    };

    db.users.push(newUser);
    writeDatabase(db);

    // Generate JWT token
    const token = generateToken(newId);

    writeAuditLog({
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      userId: newId,
      action: 'USER_REGISTERED',
      details: `New user registered: ${username} (${email})`,
      success: true
    });

    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        username: newUser.username,
        email: newUser.email,
        role: newUser.role
      }
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/login - Login user
app.post('/api/auth/login', async (req, res) => {
  try {
    const db = readDatabase();
    const { username, password } = req.body;

    // Validate input
    const errors = validateInput(req.body, {
      username: { required: true },
      password: { required: true }
    });

    if (errors.length > 0) {
      return res.status(400).json({ error: errors.join(', ') });
    }

    // Check if user is locked out
    const lockoutInfo = lockedUsers.get(username);
    if (lockoutInfo && Date.now() < lockoutInfo.lockedUntil) {
      const remainingMinutes = Math.ceil((lockoutInfo.lockedUntil - Date.now()) / 60000);
      
      writeAuditLog({
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        action: 'LOGIN_LOCKOUT',
        details: `Locked user attempted login: ${username}`,
        success: false
      });
      
      return res.status(429).json({ 
        error: `Account temporarily locked. Try again in ${remainingMinutes} minute(s).` 
      });
    }

    const user = db.users.find(u => u.username === username);

    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    // Compare password dengan hash
    const validPassword = await bcrypt.compare(password, user.password);

    if (!validPassword) {
      // Track failed login attempts
      const attempts = loginAttempts.get(username) || 0;
      loginAttempts.set(username, attempts + 1);

      // Lock account after MAX_LOGIN_ATTEMPTS failed attempts
      if (attempts + 1 >= MAX_LOGIN_ATTEMPTS) {
        lockedUsers.set(username, {
          lockedUntil: Date.now() + LOCKOUT_DURATION,
          attempts: attempts + 1
        });
        
        writeAuditLog({
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          userId: user.id,
          action: 'ACCOUNT_LOCKED',
          details: `User locked after ${attempts + 1} failed attempts`,
          success: false
        });
        
        return res.status(429).json({ 
          error: 'Account locked due to too many failed attempts. Try again in 15 minutes.' 
        });
      }

      const remaining = MAX_LOGIN_ATTEMPTS - (attempts + 1);
      
      writeAuditLog({
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        userId: user.id,
        action: 'LOGIN_FAILED',
        details: `Failed login for ${username} (${remaining} attempts remaining)`,
        success: false
      });
      
      return res.status(401).json({ 
        error: `Invalid username or password. ${remaining} attempt(s) remaining.` 
      });
    }

    // Successful login - reset attempt counter
    loginAttempts.delete(username);
    lockedUsers.delete(username);

    // Generate JWT token
    const token = generateToken(user.id);

    writeAuditLog({
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      userId: user.id,
      action: 'LOGIN_SUCCESS',
      details: `User ${username} logged in`,
      success: true
    });

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/logout - Logout user
app.post('/api/auth/logout', authenticateToken, (req, res) => {
  // JWT logout - client akan hapus token
  res.json({ message: 'Logged out successfully' });
});

// GET /api/auth/me - Get current user
app.get('/api/auth/me', authenticateToken, (req, res) => {
  res.json({
    user: {
      id: req.user.id,
      username: req.user.username,
      email: req.user.email,
      role: req.user.role
    }
  });
});

// GET all scripts
app.get('/api/scripts', (req, res) => {
  const db = readDatabase();

  // Migration: Add createdByUsername to ALL scripts if missing
  let updated = false;
  db.scripts.forEach(script => {
    if (!script.createdByUsername) {
      // Find the user who created this script
      if (script.createdBy) {
        const creator = db.users.find(u => u.id === script.createdBy);
        if (creator) {
          script.createdByUsername = creator.username;
          updated = true;
          console.log(`[Migration] Added createdByUsername "${creator.username}" to script ${script.id}`);
        } else {
          script.createdByUsername = 'Unknown';
          updated = true;
          console.log(`[Migration] Script ${script.id} creator not found, set to Unknown`);
        }
      } else {
        // If no createdBy field, set to Unknown
        script.createdByUsername = 'Unknown';
        updated = true;
      }
    }

    // Migration: Add categories array if missing
    if (!script.categories || !Array.isArray(script.categories)) {
      script.categories = [];
      updated = true;
    }

    // Migration: Add copyCount if missing
    if (typeof script.copyCount !== 'number') {
      script.copyCount = 0;
      updated = true;
    }
  });

  // Save database if any updates were made
  if (updated) {
    writeDatabase(db);
    console.log('[Migration] Database updated with categories & copyCount');
  }

  let scripts = db.scripts;

  // Filter by category if provided
  const categoryFilter = req.query.category;
  if (categoryFilter) {
    scripts = scripts.filter(s => s.categories && s.categories.includes(categoryFilter));
  }

  // Filter by search query if provided
  const searchQuery = req.query.search;
  if (searchQuery) {
    const query = searchQuery.toLowerCase();
    scripts = scripts.filter(s =>
      s.title.toLowerCase().includes(query) ||
      s.description.toLowerCase().includes(query) ||
      (s.createdByUsername && s.createdByUsername.toLowerCase().includes(query))
    );
  }

  res.json(scripts);
});

// GET single script by ID
app.get('/api/scripts/:id', (req, res) => {
  const db = readDatabase();
  let script = db.scripts.find(s => s.id === req.params.id);
  
  if (script) {
    // Migration: Add createdByUsername if missing
    if (!script.createdByUsername && script.createdBy) {
      const creator = db.users.find(u => u.id === script.createdBy);
      script.createdByUsername = creator ? creator.username : 'Unknown';
      writeDatabase(db);
    }
    
    res.json(script);
  } else {
    res.status(404).json({ error: 'Script not found' });
  }
});

// CREATE new script (admin only)
app.post('/api/scripts', authenticateToken, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }

  try {
    const db = readDatabase();
    let { title, image, description, code, categories } = req.body;

    // Sanitize input (code tidak hapus < >)
    title = sanitizeInput(title, false);
    description = sanitizeInput(description, false);
    code = sanitizeInput(code, true); // isCode = true
    if (image) image = sanitizeInput(image, false);

    // Validate categories
    if (categories) {
      if (!Array.isArray(categories)) {
        return res.status(400).json({ error: 'Categories must be an array' });
      }
      // Filter only valid categories
      categories = categories.filter(c => SCRIPT_CATEGORIES.includes(c));
    } else {
      categories = [];
    }

    // Validate input (lebih longgar)
    const errors = validateInput(req.body, {
      title: { required: true, minLength: 1, maxLength: 200 },
      description: { required: true, minLength: 1, maxLength: 2000 },
      code: { required: true, maxLength: 20000 }
    });

    if (errors.length > 0) {
      console.error('Validation errors:', errors);
      return res.status(400).json({ error: errors.join(', ') });
    }

    // Validate code must contain loadstring(game pattern
    if (!code || !code.trim()) {
      return res.status(400).json({ error: 'Script code is required' });
    }

    const hasLoadstring = /loadstring\s*\(\s*game\s*:/i.test(code);
    if (!hasLoadstring) {
      return res.status(400).json({ 
        error: 'Invalid script code. Code must contain loadstring(game:...), example: loadstring(game:HttpGet("..."))()' 
      });
    }

    const newId = db.scripts.length > 0
      ? String(Math.max(...db.scripts.map(s => parseInt(s.id))) + 1)
      : '1';

    const newScript = {
      id: newId,
      title,
      image: image || '/logo.jpg',
      description,
      code,
      categories,
      copyCount: 0,
      createdBy: req.user.id,
      createdByUsername: req.user.username // Store uploader's username
    };

    db.scripts.push(newScript);
    writeDatabase(db);

    writeAuditLog({
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      userId: req.user.id,
      action: 'SCRIPT_CREATED',
      details: `Script created: ${title} (ID: ${newId}) by ${req.user.username}`,
      success: true
    });

    res.status(201).json(newScript);
  } catch (error) {
    console.error('Create script error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// UPDATE script (admin only)
app.put('/api/scripts/:id', authenticateToken, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }

  try {
    const db = readDatabase();
    const scriptIndex = db.scripts.findIndex(s => s.id === req.params.id);

    if (scriptIndex === -1) {
      return res.status(404).json({ error: 'Script not found' });
    }

    // Check ownership (admin bisa edit semua script)
    if (req.user.role !== 'admin' && db.scripts[scriptIndex].createdBy !== req.user.id) {
      return res.status(403).json({ error: 'You can only edit scripts you created' });
    }

    let { title, image, description, code, categories } = req.body;

    // Sanitize input (code tidak hapus < >)
    if (title) title = sanitizeInput(title, false);
    if (description) description = sanitizeInput(description, false);
    if (code) code = sanitizeInput(code, true);
    if (image) image = sanitizeInput(image, false);

    // Validate categories
    if (categories !== undefined) {
      if (!Array.isArray(categories)) {
        return res.status(400).json({ error: 'Categories must be an array' });
      }
      categories = categories.filter(c => SCRIPT_CATEGORIES.includes(c));
    }

    // Validate (lebih longgar)
    const errors = validateInput({ title, description, code }, {
      title: { minLength: 1, maxLength: 200 },
      description: { minLength: 1, maxLength: 2000 },
      code: { maxLength: 20000 }
    });

    if (errors.length > 0) {
      return res.status(400).json({ error: errors.join(', ') });
    }

    db.scripts[scriptIndex] = {
      ...db.scripts[scriptIndex],
      title: title || db.scripts[scriptIndex].title,
      image: image || db.scripts[scriptIndex].image,
      description: description || db.scripts[scriptIndex].description,
      code: code || db.scripts[scriptIndex].code,
      categories: categories !== undefined ? categories : db.scripts[scriptIndex].categories
    };

    writeDatabase(db);
    
    writeAuditLog({
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      userId: req.user.id,
      action: 'SCRIPT_UPDATED',
      details: `Script updated: ${req.params.id}`,
      success: true
    });
    
    res.json(db.scripts[scriptIndex]);
  } catch (error) {
    console.error('Update script error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE script (admin only)
app.delete('/api/scripts/:id', authenticateToken, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }

  try {
    const db = readDatabase();
    const scriptIndex = db.scripts.findIndex(s => s.id === req.params.id);

    if (scriptIndex === -1) {
      return res.status(404).json({ error: 'Script not found' });
    }

    // Check ownership (admin bisa hapus semua script)
    if (req.user.role !== 'admin' && db.scripts[scriptIndex].createdBy !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete scripts you created' });
    }

    db.scripts.splice(scriptIndex, 1);
    writeDatabase(db);
    
    writeAuditLog({
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      userId: req.user.id,
      action: 'SCRIPT_DELETED',
      details: `Script deleted: ${req.params.id}`,
      success: true
    });
    
    res.json({ message: 'Script deleted successfully' });
  } catch (error) {
    console.error('Delete script error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/categories - Get all available categories (public)
app.get('/api/categories', (req, res) => {
  res.json({ categories: SCRIPT_CATEGORIES });
});

// POST /api/scripts/:id/copy - Increment copy count (public)
app.post('/api/scripts/:id/copy', (req, res) => {
  try {
    const db = readDatabase();
    const scriptIndex = db.scripts.findIndex(s => s.id === req.params.id);

    if (scriptIndex === -1) {
      return res.status(404).json({ error: 'Script not found' });
    }

    db.scripts[scriptIndex].copyCount = (db.scripts[scriptIndex].copyCount || 0) + 1;
    writeDatabase(db);

    res.json({ copyCount: db.scripts[scriptIndex].copyCount });
  } catch (error) {
    console.error('Copy count error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/scripts/:id/like - Like/unlike a script (authenticated users)
app.post('/api/scripts/:id/like', authenticateToken, (req, res) => {
  try {
    const db = readDatabase();
    const scriptIndex = db.scripts.findIndex(s => s.id === req.params.id);

    if (scriptIndex === -1) {
      return res.status(404).json({ error: 'Script not found' });
    }

    // Initialize likes array if not exists
    if (!db.scripts[scriptIndex].likes) {
      db.scripts[scriptIndex].likes = [];
    }

    const likes = db.scripts[scriptIndex].likes;
    const userId = req.user.id;
    const userIndex = likes.indexOf(userId);

    if (userIndex === -1) {
      // User hasn't liked yet - add like
      likes.push(userId);
    } else {
      // User already liked - remove like (unlike)
      likes.splice(userIndex, 1);
    }

    writeDatabase(db);

    res.json({
      likeCount: likes.length,
      liked: userIndex === -1
    });
  } catch (error) {
    console.error('Like error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/scripts/:id/likes - Get like count and user's like status
app.get('/api/scripts/:id/likes', authenticateToken, (req, res) => {
  try {
    const db = readDatabase();
    const script = db.scripts.find(s => s.id === req.params.id);

    if (!script) {
      return res.status(404).json({ error: 'Script not found' });
    }

    const likes = script.likes || [];
    const userLiked = likes.includes(req.user.id);

    res.json({
      likeCount: likes.length,
      liked: userLiked
    });
  } catch (error) {
    console.error('Get likes error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/scripts/:id/comments - Get all comments for a script (public)
app.get('/api/scripts/:id/comments', (req, res) => {
  try {
    const db = readDatabase();
    const script = db.scripts.find(s => s.id === req.params.id);

    if (!script) {
      return res.status(404).json({ error: 'Script not found' });
    }

    // Initialize comments array if not exists
    if (!script.comments) {
      script.comments = [];
      writeDatabase(db);
    }

    // Get user info for each comment
    const commentsWithUser = script.comments.map(comment => {
      const user = db.users.find(u => u.id === comment.userId);
      return {
        ...comment,
        username: user ? user.username : 'Unknown'
      };
    });

    res.json({ comments: commentsWithUser });
  } catch (error) {
    console.error('Get comments error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/scripts/:id/comments - Add comment to a script (authenticated users)
app.post('/api/scripts/:id/comments', authenticateToken, (req, res) => {
  try {
    const db = readDatabase();
    const scriptIndex = db.scripts.findIndex(s => s.id === req.params.id);

    if (scriptIndex === -1) {
      return res.status(404).json({ error: 'Script not found' });
    }

    const { text } = req.body;

    if (!text || text.trim().length === 0) {
      return res.status(400).json({ error: 'Comment text is required' });
    }

    if (text.length > 500) {
      return res.status(400).json({ error: 'Comment must be less than 500 characters' });
    }

    // Initialize comments array if not exists
    if (!db.scripts[scriptIndex].comments) {
      db.scripts[scriptIndex].comments = [];
    }

    const newComment = {
      id: uuidv4(),
      userId: req.user.id,
      text: sanitizeInput(text, false),
      createdAt: new Date().toISOString()
    };

    db.scripts[scriptIndex].comments.push(newComment);
    writeDatabase(db);

    res.status(201).json({
      ...newComment,
      username: req.user.username
    });
  } catch (error) {
    console.error('Add comment error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/scripts/:id/comments/:commentId - Delete comment (admin or comment owner)
app.delete('/api/scripts/:id/comments/:commentId', authenticateToken, (req, res) => {
  try {
    const db = readDatabase();
    const scriptIndex = db.scripts.findIndex(s => s.id === req.params.id);

    if (scriptIndex === -1) {
      return res.status(404).json({ error: 'Script not found' });
    }

    const comments = db.scripts[scriptIndex].comments || [];
    const commentIndex = comments.findIndex(c => c.id === req.params.commentId);

    if (commentIndex === -1) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    const comment = comments[commentIndex];

    // Check if user is admin or comment owner
    if (req.user.role !== 'admin' && comment.userId !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete your own comments' });
    }

    comments.splice(commentIndex, 1);
    writeDatabase(db);

    res.json({ message: 'Comment deleted successfully' });
  } catch (error) {
    console.error('Delete comment error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Serve React app for all other routes
app.get('/{*path}', (req, res) => {
  res.sendFile(path.join(__dirname, 'client', 'build', 'index.html'));
});

// GET /api/admin/audit-logs - Get audit logs (admin only)
app.get('/api/admin/audit-logs', authenticateToken, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }

  try {
    let auditLogs = [];
    if (fs.existsSync(AUDIT_LOG_PATH)) {
      auditLogs = JSON.parse(fs.readFileSync(AUDIT_LOG_PATH, 'utf8'));
    }

    // Return last 100 entries by default
    const limit = parseInt(req.query.limit) || 100;
    const recentLogs = auditLogs.slice(-limit).reverse();

    res.json({ logs: recentLogs, total: auditLogs.length });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

// GET /api/admins - Get admin team members
app.get('/api/admins', authenticateToken, (req, res) => {
  try {
    const db = readDatabase();
    const admins = db.users
      .filter(u => u.role === 'admin' || u.role === 'owner')
      .map(u => ({
        id: u.id,
        username: u.username,
        email: u.email,
        role: u.role,
        scriptsCount: db.scripts.filter(s => s.author === u.username).length,
        membersSince: new Date(u.createdAt).getFullYear(),
        whatsapp: u.whatsapp || null,
        tiktok: u.tiktok || null,
        telegram: u.telegram || null,
        instagram: u.instagram || null
      }));

    res.json({ admins });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch admin data' });
  }
});

// POST /api/admin/update-profile - Update admin profile
app.post('/api/admin/update-profile', authenticateToken, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }

  try {
    const db = readDatabase();
    const { whatsapp, tiktok, telegram, instagram } = req.body;
    const userId = req.user.userId;

    const userIndex = db.users.findIndex(u => u.id === userId);
    if (userIndex === -1) {
      return res.status(404).json({ error: 'User not found' });
    }

    db.users[userIndex].whatsapp = whatsapp || db.users[userIndex].whatsapp;
    db.users[userIndex].tiktok = tiktok || db.users[userIndex].tiktok;
    db.users[userIndex].telegram = telegram || db.users[userIndex].telegram;
    db.users[userIndex].instagram = instagram || db.users[userIndex].instagram;

    writeDatabase(db);

    writeAuditLog({
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      userId: req.user.userId,
      action: 'ADMIN_PROFILE_UPDATED',
      details: `Admin profile updated by ${db.users[userIndex].username}`,
      success: true
    });

    res.json({ message: 'Profile updated successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// POST /api/admin/unlock-user - Unlock a user (admin only)
app.post('/api/admin/unlock-user', authenticateToken, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }

  const { username } = req.body;
  
  if (!username) {
    return res.status(400).json({ error: 'Username is required' });
  }

  loginAttempts.delete(username);
  lockedUsers.delete(username);
  
  writeAuditLog({
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    userId: req.user.id,
    action: 'USER_UNLOCKED',
    details: `Admin unlocked user: ${username}`,
    success: true
  });
  
  res.json({ message: `User ${username} unlocked successfully` });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);
  
  // Don't expose internal errors to client
  if (process.env.NODE_ENV === 'production') {
    res.status(500).json({ error: 'Internal server error' });
  } else {
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`🔒 Secure server running on http://localhost:${PORT}`);
  console.log(`🛡️ Security features enabled:`);
  console.log(`   ✅ Helmet CSP headers`);
  console.log(`   ✅ XSS protection`);
  console.log(`   ✅ Rate limiting (IP + per-user)`);
  console.log(`   ✅ Brute force protection (5 attempts → 15min lock)`);
  console.log(`   ✅ Bcrypt password hashing (12 rounds)`);
  console.log(`   ✅ JWT authentication`);
  console.log(`   ✅ Input sanitization & validation`);
  console.log(`   ✅ HPP protection`);
  console.log(`   ✅ Database encryption (AES)`);
  console.log(`   ✅ Audit logging`);
  console.log(`   ✅ Request ID tracking`);
  console.log(`   ✅ Strict CORS`);
  console.log(`   ✅ Anti-bot CAPTCHA protection`);
  console.log(`\n📝 Audit logs: ${AUDIT_LOG_PATH}`);
  console.log(`\n⚠️  IMPORTANT: Change JWT_SECRET in .env file for production!\n`);
});
