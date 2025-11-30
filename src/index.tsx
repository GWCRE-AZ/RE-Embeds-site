import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from 'hono/cloudflare-workers'

type Bindings = {
  DB: D1Database;
  RATE_LIMIT: KVNamespace;  // Fix Bug #27: Add KV namespace for rate limiting
}

const app = new Hono<{ Bindings: Bindings }>()

// Enable CORS with secure configuration (Fix Bug #34)
app.use('/api/*', cors({
  origin: (origin) => {
    // Allow requests with no origin (like mobile apps, curl, Postman)
    if (!origin) return origin;
    
    // Allow same-origin requests
    // In production, this will be your Cloudflare Pages domain
    const allowedOrigins = [
      /^https?:\/\/localhost(:[0-9]+)?$/,  // Local development
      /^https?:\/\/127\.0\.0\.1(:[0-9]+)?$/,  // Local development
      /^https:\/\/.*\.pages\.dev$/,  // Cloudflare Pages preview/production
      /^https:\/\/.*\.sandbox\.novita\.ai$/  // Sandbox environment
    ];
    
    // Check if origin matches allowed patterns
    const isAllowed = allowedOrigins.some(pattern => pattern.test(origin));
    return isAllowed ? origin : null;
  },
  credentials: true,  // Allow cookies to be sent
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600  // Cache preflight requests for 10 minutes
}))

// Serve static files
app.use('/static/*', serveStatic({ root: './public' }))

// ==========================================
// Helper Functions
// ==========================================

// HTML sanitization helper to prevent XSS
function escapeHtml(unsafe: string): string {
  if (!unsafe) return '';
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Validate URL format
function isValidUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const urlObj = new URL(url);
    return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
  } catch {
    return false;
  }
}

// Safe parseInt that never returns NaN
function safeParseInt(value: any, defaultValue: number = 0): number {
  if (value === null || value === undefined) return defaultValue;
  const parsed = parseInt(value, 10);
  return (isNaN(parsed) || !isFinite(parsed)) ? defaultValue : parsed;
}

// Validate password strength
function isValidPassword(password: string): { valid: boolean; message: string } {
  if (!password || typeof password !== 'string') {
    return { valid: false, message: 'Password is required' };
  }
  if (password.length < 6) {
    return { valid: false, message: 'Password must be at least 6 characters long' };
  }
  if (password.length > 100) {
    return { valid: false, message: 'Password must be less than 100 characters' };
  }
  return { valid: true, message: '' };
}

// Parse JSON safely with error handling (Fix Bug #38)
async function safeParseJSON(c: any): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    // Get content-type from headers
    const contentType = c.req.raw.headers.get('content-type') || '';
    
    // Fix Bug #38: Warn but don't reject if Content-Type is missing
    // Some HTTP clients (curl, older browsers) may not set proper Content-Type
    // Let JSON.parse() handle validation instead of header check
    if (!contentType.includes('application/json')) {
      console.warn('Request missing Content-Type: application/json header, attempting parse anyway');
    }
    
    const data = await c.req.json();
    return { success: true, data };
  } catch (error) {
    console.error('JSON parse error:', error);
    return { success: false, error: 'Invalid JSON in request body' };
  }
}

// Verify database binding exists
function checkDatabase(DB: any): { valid: boolean; error?: string } {
  if (!DB) {
    return { valid: false, error: 'Database connection not available' };
  }
  return { valid: true };
}

// Generate secure session token
function generateSessionToken(): string {
  // Generate random UUID-like token
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

// Parse cookies safely (Fix Bug #30)
function parseCookies(cookieHeader: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') {
    return cookies;
  }
  
  cookieHeader.split(';').forEach(cookie => {
    const trimmed = cookie.trim();
    const equalsIndex = trimmed.indexOf('=');
    
    if (equalsIndex > 0) {
      const key = trimmed.substring(0, equalsIndex).trim();
      const value = trimmed.substring(equalsIndex + 1).trim();
      
      // Only store first occurrence (prevent overwrites)
      if (key && !cookies[key]) {
        try {
          // URL decode the value
          cookies[key] = decodeURIComponent(value);
        } catch (error) {
          // If decode fails, use raw value
          cookies[key] = value;
        }
      }
    }
  });
  
  return cookies;
}

// Validate IP address format (Fix Bug #32, #33)
function isValidIPAddress(ip: string): boolean {
  if (!ip || typeof ip !== 'string') return false;
  
  // IPv4 regex
  const ipv4Regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
  
  // IPv6 regex (comprehensive) - Fix Bug #33, #35
  // Matches all valid IPv6 formats including compressed notation and zone IDs
  // Zone ID pattern allows: letters, numbers, underscore, dot, hyphen (e.g., %eth0-1, %vlan_10, %en0.100)
  const ipv6Regex = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[\p{L}\p{N}_.-]+|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))(%[\p{L}\p{N}_.-]+)?$/u;
  
  return ipv4Regex.test(ip) || ipv6Regex.test(ip);
}

// Get client IP address safely (Fix Bug #32)
function getClientIP(c: any): string {
  // Cloudflare-specific header (most reliable)
  const cfIP = c.req.header('CF-Connecting-IP');
  if (cfIP && isValidIPAddress(cfIP)) {
    return cfIP;
  }
  
  // Fallback to X-Real-IP
  const realIP = c.req.header('X-Real-IP');
  if (realIP && isValidIPAddress(realIP)) {
    return realIP;
  }
  
  // Fallback to X-Forwarded-For (take first IP)
  const forwardedFor = c.req.header('X-Forwarded-For');
  if (forwardedFor) {
    const firstIP = forwardedFor.split(',')[0].trim();
    if (isValidIPAddress(firstIP)) {
      return firstIP;
    }
  }
  
  // Last resort: generate a unique identifier based on headers
  // This prevents all users from sharing the same 'unknown' bucket
  const userAgent = c.req.header('User-Agent') || '';
  const acceptLang = c.req.header('Accept-Language') || '';
  const fallbackId = `fallback_${userAgent.substring(0, 20)}_${acceptLang.substring(0, 10)}`;
  
  return fallbackId.replace(/[^a-zA-Z0-9_-]/g, '_');
}

// Constant-time string comparison to prevent timing attacks (Fix Bug #26)
function constantTimeCompare(a: string, b: string): boolean {
  if (!a || !b || typeof a !== 'string' || typeof b !== 'string') {
    return false;
  }
  
  // If lengths differ, still compare to prevent length-based timing leaks
  const maxLength = Math.max(a.length, b.length);
  const aBytes = new TextEncoder().encode(a.padEnd(maxLength, '\0'));
  const bBytes = new TextEncoder().encode(b.padEnd(maxLength, '\0'));
  
  let result = 0;
  for (let i = 0; i < aBytes.length; i++) {
    result |= aBytes[i] ^ bBytes[i];
  }
  
  // Also check length equality in constant time
  result |= (a.length ^ b.length);
  
  return result === 0;
}

// Validate integer is within safe bounds (Fix Bug #19)
function isValidInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0 && value <= 2147483647;
}

// Fix Bug #41: Implement secure password hashing using PBKDF2
async function hashPassword(password: string): Promise<string> {
  // Generate a random salt
  const salt = crypto.getRandomValues(new Uint8Array(16));

  // Convert password to ArrayBuffer
  const encoder = new TextEncoder();
  const passwordBuffer = encoder.encode(password);

  // Import password as a CryptoKey
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    passwordBuffer,
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  // Derive hash using PBKDF2 with 100,000 iterations
  const hashBuffer = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations: 100000,
      hash: 'SHA-256'
    },
    keyMaterial,
    256 // 256 bits = 32 bytes
  );

  // Combine salt and hash into a single string
  const hashArray = new Uint8Array(hashBuffer);
  const combined = new Uint8Array(salt.length + hashArray.length);
  combined.set(salt);
  combined.set(hashArray, salt.length);

  // Convert to base64 for storage
  return btoa(String.fromCharCode(...combined));
}

// Fix Bug #41: Verify password against stored hash (with backwards compatibility)
async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  // Check if this is a legacy plaintext password (backwards compatibility)
  // Hashed passwords are base64 encoded and much longer than typical passwords
  if (storedHash.length < 40 || !/^[A-Za-z0-9+/]+=*$/.test(storedHash)) {
    // Legacy plaintext password - use constant-time comparison
    console.warn('Legacy plaintext password detected - please change password to enable hashing');
    return constantTimeCompare(storedHash, password);
  }

  try {
    // Decode the stored hash
    const combined = Uint8Array.from(atob(storedHash), c => c.charCodeAt(0));

    // Validate decoded length (16 byte salt + 32 byte hash = 48 bytes)
    if (combined.length !== 48) {
      console.error('Invalid hash format - length mismatch');
      return false;
    }

    // Extract salt (first 16 bytes) and hash (remaining bytes)
    const salt = combined.slice(0, 16);
    const storedHashArray = combined.slice(16);

    // Convert password to ArrayBuffer
    const encoder = new TextEncoder();
    const passwordBuffer = encoder.encode(password);

    // Import password as a CryptoKey
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      passwordBuffer,
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );

    // Derive hash using same parameters
    const hashBuffer = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: salt,
        iterations: 100000,
        hash: 'SHA-256'
      },
      keyMaterial,
      256
    );

    const hashArray = new Uint8Array(hashBuffer);

    // Compare hashes in constant time
    if (hashArray.length !== storedHashArray.length) {
      return false;
    }

    let result = 0;
    for (let i = 0; i < hashArray.length; i++) {
      result |= hashArray[i] ^ storedHashArray[i];
    }

    return result === 0;
  } catch (error) {
    console.error('Password verification error:', error);
    return false;
  }
}

// Clean expired sessions (Fix Bug #29: Enhanced cleanup)
async function cleanExpiredSessions(DB: D1Database): Promise<void> {
  try {
    const result = await DB.prepare(`
      DELETE FROM admin_sessions WHERE expires_at < datetime('now')
    `).run();
    if (result.meta.changes > 0) {
      console.log(`Cleaned ${result.meta.changes} expired sessions`);
    }
  } catch (error) {
    console.error('Failed to clean expired sessions:', error);
  }
}

// Authentication middleware (Fix Bug #21, #28, #29)
async function requireAuth(c: any, next: any) {
  const { DB } = c.env;
  
  // Check database connection
  const dbCheck = checkDatabase(DB);
  if (!dbCheck.valid) {
    return c.json({ success: false, error: dbCheck.error }, 500);
  }
  
  // Fix Bug #29: Clean expired sessions on every authenticated request
  await cleanExpiredSessions(DB);
  
  // Fix Bug #28, #30: Get token from HttpOnly cookie first, fallback to Authorization header
  let token = null;
  const cookieHeader = c.req.header('Cookie');
  if (cookieHeader) {
    const cookies = parseCookies(cookieHeader);
    token = cookies['admin_session'];
  }
  
  // Fallback to Authorization header for backwards compatibility
  if (!token) {
    const authHeader = c.req.header('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    }
  }
  
  if (!token || typeof token !== 'string') {
    return c.json({ success: false, error: 'Unauthorized - No token provided' }, 401);
  }
  
  try {
    // Verify token exists and is not expired
    const session = await DB.prepare(`
      SELECT * FROM admin_sessions 
      WHERE token = ? AND expires_at > datetime('now')
    `).bind(token).first();
    
    if (!session) {
      return c.json({ success: false, error: 'Unauthorized - Invalid or expired session' }, 401);
    }
    
    // Update last activity
    await DB.prepare(`
      UPDATE admin_sessions 
      SET last_activity = datetime('now') 
      WHERE token = ?
    `).bind(token).run();
    
    // Store session info in context for use in route handlers
    c.set('session', session);
    
    await next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    return c.json({ success: false, error: 'Authentication failed' }, 500);
  }
}

// ==========================================
// API Routes
// ==========================================

// Get all tabs (public endpoint)
app.get('/api/tabs', async (c) => {
  const { DB } = c.env
  
  // Check database connection
  const dbCheck = checkDatabase(DB);
  if (!dbCheck.valid) {
    return c.json({ success: false, error: dbCheck.error }, 500);
  }
  
  try {
    const result = await DB.prepare(`
      SELECT id, title, iframe_url, description, sort_order 
      FROM tabs 
      ORDER BY sort_order ASC, id ASC
    `).all()
    
    // Fix Bug #16: Add type guard on database result
    const tabs = (result && Array.isArray(result.results)) ? result.results : [];
    return c.json({ success: true, tabs })
  } catch (error) {
    console.error('Error fetching tabs:', error)
    return c.json({ success: false, error: 'Failed to fetch tabs' }, 500)
  }
})

// Admin login endpoint (Fix Bug #24, #26, #27)
app.post('/api/admin/login', async (c) => {
  const { DB, RATE_LIMIT } = c.env
  
  // Check database connection
  const dbCheck = checkDatabase(DB);
  if (!dbCheck.valid) {
    return c.json({ success: false, error: dbCheck.error }, 500);
  }
  
  // Fix Bug #27, #32: Implement rate limiting with proper IP validation
  const clientIP = getClientIP(c);
  const rateLimitKey = `login_attempts:${clientIP}`;
  
  try {
    if (RATE_LIMIT) {
      const attempts = await RATE_LIMIT.get(rateLimitKey);
      // Fix Bug #43: Always specify radix parameter for parseInt
      const attemptCount = attempts ? parseInt(attempts, 10) : 0;
      
      // Allow 5 attempts per 15 minutes
      if (attemptCount >= 5) {
        return c.json({ 
          success: false, 
          message: 'Too many login attempts. Please try again in 15 minutes.' 
        }, 429);
      }
    }
  } catch (error) {
    console.error('Rate limit check error:', error);
    // Continue without rate limiting if KV is unavailable
  }
  
  // Parse JSON safely
  const parseResult = await safeParseJSON(c);
  if (!parseResult.success) {
    return c.json({ success: false, message: parseResult.error }, 400);
  }
  
  const body = parseResult.data;
  const password = body?.password;
  
  // Validate password field
  if (!password || typeof password !== 'string') {
    return c.json({ success: false, message: 'Password is required' }, 400);
  }
  
  try {
    // Clean expired sessions first
    await cleanExpiredSessions(DB);
    
    const result = await DB.prepare(`
      SELECT password_hash FROM admin_credentials WHERE id = 1
    `).first()
    
    if (!result) {
      return c.json({ success: false, message: 'Admin credentials not found' }, 500);
    }

    // Fix Bug #41: Use secure password verification with hashing
    const passwordMatch = await verifyPassword(password, result.password_hash as string);
    
    if (passwordMatch) {
      // Fix Bug #24: Delete ALL existing sessions before creating new one
      await DB.prepare(`DELETE FROM admin_sessions WHERE 1=1`).run();
      
      // Generate new session token
      const sessionToken = generateSessionToken();
      const expiresAt = new Date(Date.now() + 3600000); // 1 hour from now
      
      // Store session in database
      await DB.prepare(`
        INSERT INTO admin_sessions (token, expires_at) 
        VALUES (?, datetime(?, 'unixepoch', 'subsec'))
      `).bind(sessionToken, Math.floor(expiresAt.getTime() / 1000)).run();
      
      // Fix Bug #27: Clear rate limit on successful login
      if (RATE_LIMIT) {
        try {
          await RATE_LIMIT.delete(rateLimitKey);
        } catch (error) {
          console.error('Failed to clear rate limit:', error);
        }
      }
      
      // Fix Bug #28: Set HttpOnly cookie instead of returning token in JSON
      const response = c.json({ 
        success: true, 
        message: 'Login successful',
        expiresAt: expiresAt.toISOString()
      });
      
      // Set secure HttpOnly cookie (Fix Bug #36: Use SameSite=Lax for better UX)
      // SameSite=Lax allows GET navigation from external sources (email links, OAuth)
      // while still protecting against CSRF on state-changing operations (POST/PUT/DELETE)
      response.headers.set('Set-Cookie', `admin_session=${sessionToken}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=3600`);
      
      return response;
    } else {
      // Fix Bug #27: Increment rate limit counter on failed login
      if (RATE_LIMIT) {
        try {
          const attempts = await RATE_LIMIT.get(rateLimitKey);
          // Fix Bug #43: Always specify radix parameter for parseInt
          const attemptCount = attempts ? parseInt(attempts, 10) : 0;
          await RATE_LIMIT.put(rateLimitKey, String(attemptCount + 1), { expirationTtl: 900 }); // 15 minutes
        } catch (error) {
          console.error('Failed to update rate limit:', error);
        }
      }
      
      return c.json({ success: false, message: 'Invalid password' }, 401)
    }
  } catch (error) {
    console.error('Error during login:', error)
    return c.json({ success: false, error: 'Login failed' }, 500)
  }
})

// Session check endpoint (Fix Bug #31)
app.get('/api/admin/session/check', requireAuth, async (c) => {
  const session = c.get('session');
  
  if (!session) {
    return c.json({ success: false, authenticated: false }, 401);
  }
  
  return c.json({ 
    success: true, 
    authenticated: true,
    expiresAt: session.expires_at 
  });
});

// Logout endpoint (Fix Bug #21, #28)
app.post('/api/admin/logout', requireAuth, async (c) => {
  const { DB } = c.env;
  const session = c.get('session');
  
  if (!session || !session.token) {
    return c.json({ success: false, error: 'No active session' }, 400);
  }
  
  try {
    // Delete session from database
    await DB.prepare(`
      DELETE FROM admin_sessions WHERE token = ?
    `).bind(session.token).run();
    
    // Fix Bug #28, #36: Clear HttpOnly cookie with SameSite=Lax
    const response = c.json({ success: true, message: 'Logged out successfully' });
    response.headers.set('Set-Cookie', 'admin_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0');
    
    return response;
  } catch (error) {
    console.error('Logout error:', error);
    return c.json({ success: false, error: 'Logout failed' }, 500);
  }
});

// Update admin password (Fix Bug #21, #25, #26)
app.post('/api/admin/change-password', requireAuth, async (c) => {
  const { DB } = c.env
  const currentSession = c.get('session');
  
  // Check database connection
  const dbCheck = checkDatabase(DB);
  if (!dbCheck.valid) {
    return c.json({ success: false, error: dbCheck.error }, 500);
  }
  
  // Parse JSON safely
  const parseResult = await safeParseJSON(c);
  if (!parseResult.success) {
    return c.json({ success: false, message: parseResult.error }, 400);
  }
  
  const body = parseResult.data;
  const currentPassword = body?.currentPassword;
  const newPassword = body?.newPassword;
  
  // Validate fields are strings
  if (!currentPassword || typeof currentPassword !== 'string') {
    return c.json({ success: false, message: 'Current password is required' }, 400);
  }
  if (!newPassword || typeof newPassword !== 'string') {
    return c.json({ success: false, message: 'New password is required' }, 400);
  }
  
  // Validate new password strength
  const validation = isValidPassword(newPassword)
  if (!validation.valid) {
    return c.json({ success: false, message: validation.message }, 400)
  }
  
  try {
    // Verify current password
    const result = await DB.prepare(`
      SELECT password_hash FROM admin_credentials WHERE id = 1
    `).first()
    
    if (!result) {
      return c.json({ success: false, message: 'Admin credentials not found' }, 500);
    }

    // Fix Bug #41: Verify current password with secure hashing
    const currentPasswordMatch = await verifyPassword(currentPassword, result.password_hash as string);
    if (!currentPasswordMatch) {
      return c.json({ success: false, message: 'Current password is incorrect' }, 401)
    }

    // Fix Bug #41: Hash new password before storing
    const newPasswordHash = await hashPassword(newPassword);
    await DB.prepare(`
      UPDATE admin_credentials
      SET password_hash = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = 1
    `).bind(newPasswordHash).run()
    
    // Fix Bug #25: Invalidate ALL sessions except current one after password change
    await DB.prepare(`
      DELETE FROM admin_sessions WHERE token != ?
    `).bind(currentSession.token).run();
    
    return c.json({ success: true, message: 'Password updated successfully. All other sessions have been logged out.' })
  } catch (error) {
    console.error('Error updating password:', error)
    return c.json({ success: false, error: 'Failed to update password' }, 500)
  }
})

// Create new tab (admin endpoint) (Fix Bug #21: Add authentication)
app.post('/api/admin/tabs', requireAuth, async (c) => {
  const { DB } = c.env
  
  // Check database connection
  const dbCheck = checkDatabase(DB);
  if (!dbCheck.valid) {
    return c.json({ success: false, error: dbCheck.error }, 500);
  }
  
  // Parse JSON safely
  const parseResult = await safeParseJSON(c);
  if (!parseResult.success) {
    return c.json({ success: false, error: parseResult.error }, 400);
  }
  
  const body = parseResult.data;
  
  // Validate and sanitize inputs
  if (!body || typeof body !== 'object') {
    return c.json({ success: false, error: 'Invalid request body' }, 400);
  }
  
  const title = (body?.title && typeof body.title === 'string') ? body.title.trim() : '';
  const iframe_url = (body?.iframe_url && typeof body.iframe_url === 'string') ? body.iframe_url.trim() : '';
  const description = (body?.description && typeof body.description === 'string') ? body.description.trim() : '';
  const sort_order = safeParseInt(body?.sort_order, 0);
  
  // Validate required fields
  if (!title) {
    return c.json({ success: false, error: 'Title is required' }, 400)
  }
  if (title.length > 200) {
    return c.json({ success: false, error: 'Title must be less than 200 characters' }, 400)
  }
  
  if (!iframe_url) {
    return c.json({ success: false, error: 'Iframe URL is required' }, 400)
  }
  if (!isValidUrl(iframe_url)) {
    return c.json({ success: false, error: 'Invalid URL format' }, 400)
  }
  
  if (description.length > 1000) {
    return c.json({ success: false, error: 'Description must be less than 1000 characters' }, 400)
  }
  
  if (sort_order < 0 || sort_order > 999999) {
    return c.json({ success: false, error: 'Sort order must be between 0 and 999999' }, 400)
  }
  
  try {
    const result = await DB.prepare(`
      INSERT INTO tabs (title, iframe_url, description, sort_order) 
      VALUES (?, ?, ?, ?)
    `).bind(title, iframe_url, description, sort_order).run()
    
    return c.json({ 
      success: true, 
      message: 'Tab created successfully',
      id: result.meta.last_row_id 
    })
  } catch (error) {
    console.error('Error creating tab:', error)
    return c.json({ success: false, error: 'Failed to create tab' }, 500)
  }
})

// Update existing tab (admin endpoint) (Fix Bug #21: Add authentication)
app.put('/api/admin/tabs/:id', requireAuth, async (c) => {
  const { DB } = c.env
  const id = c.req.param('id')
  
  // Check database connection
  const dbCheck = checkDatabase(DB);
  if (!dbCheck.valid) {
    return c.json({ success: false, error: dbCheck.error }, 500);
  }
  
  // Validate ID (Fix Bug #19: Add bounds checking)
  const tabId = safeParseInt(id, -1);
  if (!isValidInteger(tabId)) {
    return c.json({ success: false, error: 'Invalid tab ID - must be positive integer within safe bounds' }, 400)
  }
  
  // Parse JSON safely
  const parseResult = await safeParseJSON(c);
  if (!parseResult.success) {
    return c.json({ success: false, error: parseResult.error }, 400);
  }
  
  const body = parseResult.data;
  
  // Validate and sanitize inputs
  if (!body || typeof body !== 'object') {
    return c.json({ success: false, error: 'Invalid request body' }, 400);
  }
  
  const title = (body?.title && typeof body.title === 'string') ? body.title.trim() : '';
  const iframe_url = (body?.iframe_url && typeof body.iframe_url === 'string') ? body.iframe_url.trim() : '';
  const description = (body?.description && typeof body.description === 'string') ? body.description.trim() : '';
  const sort_order = safeParseInt(body?.sort_order, 0);
  
  // Validate required fields
  if (!title) {
    return c.json({ success: false, error: 'Title is required' }, 400)
  }
  if (title.length > 200) {
    return c.json({ success: false, error: 'Title must be less than 200 characters' }, 400)
  }
  
  if (!iframe_url) {
    return c.json({ success: false, error: 'Iframe URL is required' }, 400)
  }
  if (!isValidUrl(iframe_url)) {
    return c.json({ success: false, error: 'Invalid URL format' }, 400)
  }
  
  if (description.length > 1000) {
    return c.json({ success: false, error: 'Description must be less than 1000 characters' }, 400)
  }
  
  if (sort_order < 0 || sort_order > 999999) {
    return c.json({ success: false, error: 'Sort order must be between 0 and 999999' }, 400)
  }
  
  try {
    const result = await DB.prepare(`
      UPDATE tabs 
      SET title = ?, iframe_url = ?, description = ?, sort_order = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).bind(title, iframe_url, description, sort_order, tabId).run()
    
    if (result.meta.changes === 0) {
      return c.json({ success: false, error: 'Tab not found' }, 404)
    }
    
    return c.json({ success: true, message: 'Tab updated successfully' })
  } catch (error) {
    console.error('Error updating tab:', error)
    return c.json({ success: false, error: 'Failed to update tab' }, 500)
  }
})

// Get single tab (admin endpoint) (Fix Bug #37: Add missing GET endpoint)
app.get('/api/admin/tabs/:id', requireAuth, async (c) => {
  const { DB } = c.env
  const id = c.req.param('id')
  
  // Check database connection
  const dbCheck = checkDatabase(DB);
  if (!dbCheck.valid) {
    return c.json({ success: false, error: dbCheck.error }, 500);
  }
  
  // Validate ID
  const tabId = safeParseInt(id, -1);
  if (!isValidInteger(tabId)) {
    return c.json({ success: false, error: 'Invalid tab ID - must be positive integer within safe bounds' }, 400)
  }
  
  try {
    const tab = await DB.prepare(`
      SELECT id, title, iframe_url, description, sort_order, created_at, updated_at
      FROM tabs 
      WHERE id = ?
    `).bind(tabId).first()
    
    if (!tab) {
      return c.json({ success: false, error: 'Tab not found' }, 404)
    }
    
    return c.json({ success: true, tab })
  } catch (error) {
    console.error('Error fetching tab:', error)
    return c.json({ success: false, error: 'Failed to fetch tab' }, 500)
  }
})

// Delete tab (admin endpoint) (Fix Bug #21: Add authentication)
app.delete('/api/admin/tabs/:id', requireAuth, async (c) => {
  const { DB } = c.env
  const id = c.req.param('id')
  
  // Check database connection
  const dbCheck = checkDatabase(DB);
  if (!dbCheck.valid) {
    return c.json({ success: false, error: dbCheck.error }, 500);
  }
  
  // Validate ID (Fix Bug #19: Add bounds checking)
  const tabId = safeParseInt(id, -1);
  if (!isValidInteger(tabId)) {
    return c.json({ success: false, error: 'Invalid tab ID - must be positive integer within safe bounds' }, 400)
  }
  
  try {
    const result = await DB.prepare(`DELETE FROM tabs WHERE id = ?`).bind(tabId).run()
    
    if (result.meta.changes === 0) {
      return c.json({ success: false, error: 'Tab not found' }, 404)
    }
    
    return c.json({ success: true, message: 'Tab deleted successfully' })
  } catch (error) {
    console.error('Error deleting tab:', error)
    return c.json({ success: false, error: 'Failed to delete tab' }, 500)
  }
})

// ==========================================
// HTML Pages
// ==========================================

// Main public page - Multi-tab interface
app.get('/', (c) => {
  return c.html(`
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Real Estate Infographics</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
    <style>
        .tab-button {
            transition: all 0.3s ease;
        }
        .tab-button:hover {
            background-color: #f3f4f6;
        }
        .tab-button.active {
            background-color: #3b82f6;
            color: white;
        }
        .tab-button:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
        .iframe-container {
            position: relative;
            width: 100%;
            height: 600px;
            overflow: hidden;
        }
        .iframe-container iframe {
            width: 100%;
            height: 100%;
            border: none;
        }
        .loading {
            display: flex;
            justify-content: center;
            align-items: center;
            height: 600px;
        }
        .tab-content {
            display: none;
        }
        .tab-content.active {
            display: block;
        }
    </style>
</head>
<body class="bg-gray-50">
    <div class="min-h-screen p-4 md:p-8">
        <div class="max-w-7xl mx-auto">
            <!-- Header -->
            <div class="bg-white rounded-lg shadow-sm p-6 mb-6">
                <h1 class="text-3xl font-bold text-gray-800">
                    <i class="fas fa-chart-line mr-2 text-blue-600"></i>
                    Real Estate Infographics
                </h1>
                <p class="text-gray-600 mt-2">Select a tab to view different infographic tools and analysis</p>
            </div>

            <!-- Tabs Navigation -->
            <div id="tabs-navigation" class="bg-white rounded-t-lg shadow-sm p-2 flex flex-wrap gap-2">
                <div class="loading w-full">
                    <i class="fas fa-spinner fa-spin text-3xl text-blue-600"></i>
                </div>
            </div>

            <!-- Tab Content -->
            <div id="tab-content" class="bg-white rounded-b-lg shadow-sm p-6">
                <div class="loading">
                    <i class="fas fa-spinner fa-spin text-3xl text-blue-600"></i>
                </div>
            </div>
        </div>
    </div>

    <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
    <script>
        let tabs = [];
        let activeTabId = null;
        let currentTabId = null;  // Fix Bug #18: Track current tab for race condition prevention
        let isLoadingTab = false;  // Prevent race conditions
        let retryTimeoutId = null;  // Fix Bug #17: Track retry timeout

        // HTML escape function to prevent XSS
        function escapeHtml(unsafe) {
            if (!unsafe) return '';
            const div = document.createElement('div');
            div.textContent = unsafe;
            return div.innerHTML;
        }

        // Fetch tabs from API with retry logic (Fix Bug #17: Prevent infinite recursion)
        async function loadTabs(retryCount = 0) {
            // Clear any existing retry timeout
            if (retryTimeoutId) {
                clearTimeout(retryTimeoutId);
                retryTimeoutId = null;
            }
            try {
                const response = await axios.get('/api/tabs', {
                    timeout: 10000,  // 10 second timeout
                    headers: {
                        'Accept': 'application/json'
                    }
                });
                
                if (!response.data || typeof response.data !== 'object') {
                    throw new Error('Invalid response format');
                }
                
                if (response.data.success) {
                    // Fix Bug #20: Validate API response structure
                    const rawTabs = response.data.tabs;
                    if (Array.isArray(rawTabs)) {
                        tabs = rawTabs.filter(tab => {
                            return tab 
                                && typeof tab.id === 'number' 
                                && typeof tab.title === 'string'
                                && typeof tab.iframe_url === 'string';
                        });
                    } else {
                        tabs = [];
                    }
                    
                    if (tabs.length === 0) {
                        // Show "no tabs" message
                        document.getElementById('tabs-navigation').innerHTML = \`
                            <div class="text-center p-4 w-full">
                                <p class="text-gray-500">
                                    <i class="fas fa-inbox text-3xl mb-2"></i>
                                    <br>No infographics available yet.
                                </p>
                            </div>
                        \`;
                        document.getElementById('tab-content').innerHTML = '';
                    } else {
                        renderTabs();
                        if (tabs[0] && typeof tabs[0].id === 'number') {
                            showTab(tabs[0].id);
                        }
                    }
                } else {
                    throw new Error(response.data.error || 'Failed to load tabs');
                }
            } catch (error) {
                console.error('Error loading tabs:', error);
                
                // Fix Bug #17: Retry logic with exponential backoff and timeout tracking
                if (retryCount < 2) {
                    const delay = 2000 * Math.pow(2, retryCount); // Exponential backoff: 2s, 4s
                    retryTimeoutId = setTimeout(() => loadTabs(retryCount + 1), delay);
                    return;
                }
                
                document.getElementById('tabs-navigation').innerHTML = \`
                    <div class="text-center p-4 w-full">
                        <p class="text-red-600">
                            <i class="fas fa-exclamation-circle mr-2"></i>
                            Error loading tabs. <a href="javascript:location.reload()" class="underline">Refresh page</a> to try again.
                        </p>
                    </div>
                \`;
            }
        }

        // Render tabs navigation
        function renderTabs() {
            const nav = document.getElementById('tabs-navigation');
            if (!nav || !Array.isArray(tabs)) return;
            
            nav.innerHTML = tabs.map(tab => {
                // Validate tab data
                if (!tab || !tab.id || !tab.title) return '';
                
                return \`
                    <button 
                        class="tab-button px-6 py-3 rounded-lg font-medium text-gray-700"
                        onclick="showTab(\${tab.id})"
                        data-tab-id="\${tab.id}"
                        id="tab-btn-\${tab.id}"
                    >
                        \${escapeHtml(tab.title)}
                    </button>
                \`;
            }).filter(Boolean).join('');
        }

        // Show specific tab content with race condition protection (Fix Bug #18)
        function showTab(tabId) {
            // Prevent race conditions
            if (isLoadingTab) {
                console.log('Tab switch in progress, ignoring...');
                return;
            }
            
            isLoadingTab = true;
            activeTabId = tabId;
            currentTabId = tabId;  // Fix Bug #18: Track current tab ID
            
            const tab = tabs.find(t => t && t.id === tabId);
            if (!tab) {
                isLoadingTab = false;
                return;
            }

            try {
                // Update active state on buttons
                document.querySelectorAll('.tab-button').forEach(btn => {
                    btn.disabled = true;  // Disable during transition
                    // Fix Bug #42: Use strict equality with type conversion
                    if (Number(btn.dataset.tabId) === tabId) {
                        btn.classList.add('active');
                    } else {
                        btn.classList.remove('active');
                    }
                });

                // Check if content already exists
                const contentDiv = document.getElementById('tab-content');
                if (!contentDiv) {
                    isLoadingTab = false;
                    return;
                }
                
                let existingContent = document.getElementById(\`tab-content-\${tabId}\`);
                
                if (!existingContent) {
                    // Create new tab content
                    const tabContent = document.createElement('div');
                    tabContent.id = \`tab-content-\${tabId}\`;
                    tabContent.className = 'tab-content';
                    
                    // Validate URL before creating iframe
                    const iframeUrl = escapeHtml(tab.iframe_url || '');
                    if (!iframeUrl.startsWith('http://') && !iframeUrl.startsWith('https://')) {
                        console.error('Invalid iframe URL:', tab.iframe_url);
                        isLoadingTab = false;
                        return;
                    }
                    
                    tabContent.innerHTML = \`
                        <div class="mb-4">
                            <h2 class="text-2xl font-bold text-gray-800 mb-2">\${escapeHtml(tab.title || '')}</h2>
                            <p class="text-gray-600">\${escapeHtml(tab.description || '')}</p>
                        </div>
                        <div class="iframe-container">
                            <iframe 
                                src="\${iframeUrl}" 
                                id="iframe-\${tabId}"
                                title="\${escapeHtml(tab.title || '')}"
                                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                                loading="lazy"
                                onload="handleIframeLoad(\${tabId})"
                                onerror="handleIframeError(\${tabId})"
                            ></iframe>
                        </div>
                    \`;
                    contentDiv.appendChild(tabContent);
                }

                // Show only the active tab content
                document.querySelectorAll('.tab-content').forEach(content => {
                    if (content.id === \`tab-content-\${tabId}\`) {
                        content.classList.add('active');
                    } else {
                        content.classList.remove('active');
                    }
                });
                
                // Clear loading spinner if still present
                const loadingDiv = contentDiv.querySelector('.loading');
                if (loadingDiv) {
                    loadingDiv.remove();
                }
            } finally {
                // Re-enable buttons after transition
                setTimeout(() => {
                    // Fix Bug #18: Only release lock if still on this tab
                    if (currentTabId === tabId) {
                        document.querySelectorAll('.tab-button').forEach(btn => {
                            btn.disabled = false;
                        });
                    }
                    isLoadingTab = false;
                }, 300);
            }
        }

        // Fix Bug #18: Ignore stale iframe events
        function handleIframeLoad(tabId) {
            if (currentTabId !== tabId) {
                console.log(\`Ignoring stale iframe load for tab \${tabId}\`);
                return;
            }
            console.log(\`Iframe \${tabId} loaded successfully\`);
        }

        function handleIframeError(tabId) {
            if (currentTabId !== tabId) {
                console.log(\`Ignoring stale iframe error for tab \${tabId}\`);
                return;
            }
            console.error(\`Iframe \${tabId} failed to load\`);
            const iframe = document.getElementById(\`iframe-\${tabId}\`);
            if (iframe) {
                iframe.outerHTML = \`
                    <div class="text-center p-8 text-red-600">
                        <i class="fas fa-exclamation-triangle text-3xl mb-2"></i>
                        <p>Failed to load infographic. Please try again later.</p>
                    </div>
                \`;
            }
        }

        // Initialize with error handling
        try {
            loadTabs();
        } catch (error) {
            console.error('Initialization error:', error);
        }
    </script>
</body>
</html>
  `)
})

// Admin page
app.get('/admin', (c) => {
  return c.html(`
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Admin - Infographics Manager</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
    <style>
        .modal {
            display: none;
            position: fixed;
            z-index: 50;
            left: 0;
            top: 0;
            width: 100%;
            height: 100%;
            overflow: auto;
            background-color: rgba(0,0,0,0.4);
        }
        .modal.active {
            display: flex;
            justify-content: center;
            align-items: center;
        }
    </style>
</head>
<body class="bg-gray-100">
    <!-- Login Screen -->
    <div id="login-screen" class="min-h-screen flex items-center justify-center p-4">
        <div class="bg-white rounded-lg shadow-lg p-8 w-full max-w-md">
            <h1 class="text-3xl font-bold text-gray-800 mb-6 text-center">
                <i class="fas fa-lock mr-2 text-blue-600"></i>
                Admin Login
            </h1>
            <form id="login-form" onsubmit="handleLogin(event)">
                <div class="mb-4">
                    <label class="block text-gray-700 text-sm font-bold mb-2">Password</label>
                    <input 
                        type="password" 
                        id="password-input"
                        class="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
                        required
                        minlength="1"
                        autocomplete="current-password"
                    >
                </div>
                <div id="login-error" class="text-red-600 text-sm mb-4 hidden"></div>
                <button 
                    type="submit" 
                    id="login-button"
                    class="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    Login
                </button>
                <p class="text-xs text-gray-500 mt-4 text-center">
                    Default password: <code class="bg-gray-100 px-2 py-1 rounded">admin123</code>
                    <br>Please change this after first login!
                </p>
            </form>
        </div>
    </div>

    <!-- Admin Dashboard -->
    <div id="admin-dashboard" class="hidden min-h-screen p-4 md:p-8">
        <div class="max-w-7xl mx-auto">
            <!-- Header -->
            <div class="bg-white rounded-lg shadow-sm p-6 mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 class="text-3xl font-bold text-gray-800">
                        <i class="fas fa-cog mr-2 text-blue-600"></i>
                        Infographics Manager
                    </h1>
                    <p class="text-gray-600 mt-2">Manage your real estate infographic tabs</p>
                </div>
                <div class="flex gap-2 flex-wrap">
                    <button 
                        onclick="showChangePasswordModal()"
                        class="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded text-sm"
                    >
                        <i class="fas fa-key mr-2"></i>Change Password
                    </button>
                    <button 
                        onclick="logout()"
                        class="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded text-sm"
                    >
                        <i class="fas fa-sign-out-alt mr-2"></i>Logout
                    </button>
                </div>
            </div>

            <!-- Add New Tab Button -->
            <div class="mb-6">
                <button 
                    onclick="showAddTabModal()"
                    class="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded-lg"
                >
                    <i class="fas fa-plus mr-2"></i>Add New Tab
                </button>
            </div>

            <!-- Tabs List -->
            <div id="tabs-list" class="bg-white rounded-lg shadow-sm p-6">
                <div class="flex justify-center items-center py-8">
                    <i class="fas fa-spinner fa-spin text-3xl text-blue-600"></i>
                </div>
            </div>
        </div>
    </div>

    <!-- Add/Edit Tab Modal -->
    <div id="tab-modal" class="modal">
        <div class="bg-white rounded-lg p-8 max-w-2xl w-full m-4 max-h-screen overflow-y-auto">
            <h2 id="modal-title" class="text-2xl font-bold text-gray-800 mb-6">Add New Tab</h2>
            <form id="tab-form" onsubmit="handleTabSubmit(event)">
                <input type="hidden" id="edit-tab-id">
                
                <div class="mb-4">
                    <label class="block text-gray-700 text-sm font-bold mb-2">Tab Title *</label>
                    <input 
                        type="text" 
                        id="tab-title"
                        class="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700"
                        required
                        maxlength="200"
                    >
                    <p class="text-xs text-gray-500 mt-1">Max 200 characters</p>
                </div>

                <div class="mb-4">
                    <label class="block text-gray-700 text-sm font-bold mb-2">Iframe URL *</label>
                    <input 
                        type="url" 
                        id="tab-url"
                        class="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700"
                        placeholder="https://example.com/infographic"
                        required
                        pattern="https?://.+"
                    >
                    <p class="text-xs text-gray-500 mt-1">Must be a valid https:// or http:// URL</p>
                </div>

                <div class="mb-4">
                    <label class="block text-gray-700 text-sm font-bold mb-2">Description</label>
                    <textarea 
                        id="tab-description"
                        class="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700"
                        rows="3"
                        maxlength="1000"
                        placeholder="Brief description or instructions for using this infographic"
                    ></textarea>
                    <p class="text-xs text-gray-500 mt-1">Max 1000 characters</p>
                </div>

                <div class="mb-6">
                    <label class="block text-gray-700 text-sm font-bold mb-2">Sort Order</label>
                    <input 
                        type="number" 
                        id="tab-sort"
                        class="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700"
                        value="0"
                        min="0"
                        max="999999"
                    >
                    <p class="text-xs text-gray-500 mt-1">Lower numbers appear first (0-999999)</p>
                </div>

                <div id="tab-form-error" class="text-red-600 text-sm mb-4 hidden"></div>

                <div class="flex justify-end gap-2">
                    <button 
                        type="button"
                        onclick="closeTabModal()"
                        class="bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold py-2 px-6 rounded"
                    >
                        Cancel
                    </button>
                    <button 
                        type="submit"
                        id="tab-submit-btn"
                        class="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-6 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        Save
                    </button>
                </div>
            </form>
        </div>
    </div>

    <!-- Change Password Modal -->
    <div id="password-modal" class="modal">
        <div class="bg-white rounded-lg p-8 max-w-md w-full m-4">
            <h2 class="text-2xl font-bold text-gray-800 mb-6">Change Password</h2>
            <form id="password-form" onsubmit="handlePasswordChange(event)">
                <div class="mb-4">
                    <label class="block text-gray-700 text-sm font-bold mb-2">Current Password</label>
                    <input 
                        type="password" 
                        id="current-password"
                        class="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700"
                        required
                        autocomplete="current-password"
                    >
                </div>

                <div class="mb-4">
                    <label class="block text-gray-700 text-sm font-bold mb-2">New Password</label>
                    <input 
                        type="password" 
                        id="new-password"
                        class="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700"
                        required
                        minlength="6"
                        maxlength="100"
                        autocomplete="new-password"
                    >
                    <p class="text-xs text-gray-500 mt-1">Minimum 6 characters</p>
                </div>

                <div class="mb-6">
                    <label class="block text-gray-700 text-sm font-bold mb-2">Confirm New Password</label>
                    <input 
                        type="password" 
                        id="confirm-password"
                        class="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700"
                        required
                        minlength="6"
                        maxlength="100"
                        autocomplete="new-password"
                    >
                </div>

                <div id="password-error" class="text-red-600 text-sm mb-4 hidden"></div>

                <div class="flex justify-end gap-2">
                    <button 
                        type="button"
                        onclick="closePasswordModal()"
                        class="bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold py-2 px-6 rounded"
                    >
                        Cancel
                    </button>
                    <button 
                        type="submit"
                        id="password-submit-btn"
                        class="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-6 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        Update Password
                    </button>
                </div>
            </form>
        </div>
    </div>

    <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
    <script>
        // Fix Bug #28: Remove sessionToken - now using HttpOnly cookies
        let isAuthenticated = false;
        let tabs = [];
        let isLoggingOut = false;  // Fix Bug #40: Prevent logout loop

        // Configure axios defaults
        axios.defaults.headers.common['Content-Type'] = 'application/json';
        axios.defaults.timeout = 30000;  // 30 second timeout
        axios.defaults.withCredentials = true;  // Fix Bug #28, #34: Send cookies with requests (CORS credentials)

        // Fix Bug #28: Remove token interceptor - cookies sent automatically

        // Fix Bug #21, #40: Handle 401 responses globally with logout guard
        axios.interceptors.response.use(
            response => response,
            error => {
                if (error.response && error.response.status === 401) {
                    // Session expired or invalid
                    // Fix Bug #40: Only trigger logout if not already logging out
                    if (!isLoggingOut) {
                        console.warn('Session expired, logging out...');
                        logout();
                    }
                }
                return Promise.reject(error);
            }
        );

        // HTML escape function to prevent XSS
        function escapeHtml(unsafe) {
            if (!unsafe) return '';
            const div = document.createElement('div');
            div.textContent = unsafe;
            return div.innerHTML;
        }

        // Disable button helper
        function disableButton(buttonId, disabled = true) {
            const btn = document.getElementById(buttonId);
            if (btn) {
                btn.disabled = disabled;
            }
        }

        // Login handling
        async function handleLogin(event) {
            event.preventDefault();
            const password = document.getElementById('password-input').value;
            const errorDiv = document.getElementById('login-error');
            
            disableButton('login-button', true);

            try {
                const response = await axios.post('/api/admin/login', 
                    { password },
                    {
                        headers: { 'Content-Type': 'application/json' }
                    }
                );
                
                if (response.data && response.data.success) {
                    // Fix Bug #28: Token now in HttpOnly cookie - no need to store
                    isAuthenticated = true;
                    
                    document.getElementById('login-screen').classList.add('hidden');
                    document.getElementById('admin-dashboard').classList.remove('hidden');
                    loadTabs();
                } else {
                    const message = response.data?.message || 'Invalid password';
                    errorDiv.textContent = message;
                    errorDiv.classList.remove('hidden');
                }
            } catch (error) {
                console.error('Login error:', error);
                const message = error.response?.data?.message || error.response?.data?.error || 'Login failed. Please try again.';
                errorDiv.textContent = message;
                errorDiv.classList.remove('hidden');
            } finally {
                disableButton('login-button', false);
            }
        }

        // Fix Bug #21, #28, #40: Logout with session cleanup and loop prevention
        async function logout() {
            // Fix Bug #40: Prevent concurrent logout calls
            if (isLoggingOut) {
                console.log('Logout already in progress, skipping...');
                return;
            }

            isLoggingOut = true;

            try {
                // Call logout endpoint (cookie sent automatically)
                try {
                    await axios.post('/api/admin/logout');
                } catch (error) {
                    console.error('Logout error:', error);
                    // Continue with logout even if API call fails
                }

                // Clear session
                isAuthenticated = false;

                document.getElementById('login-screen').classList.remove('hidden');
                document.getElementById('admin-dashboard').classList.add('hidden');
                document.getElementById('password-input').value = '';
                const errorDiv = document.getElementById('login-error');
                errorDiv.classList.add('hidden');
            } finally {
                // Reset flag after logout completes
                isLoggingOut = false;
            }
        }

        // Load all tabs
        async function loadTabs() {
            try {
                const response = await axios.get('/api/tabs');
                if (response.data && response.data.success) {
                    tabs = Array.isArray(response.data.tabs) ? response.data.tabs : [];
                    renderTabsList();
                } else {
                    throw new Error(response.data?.error || 'Failed to load tabs');
                }
            } catch (error) {
                console.error('Error loading tabs:', error);
                document.getElementById('tabs-list').innerHTML = \`
                    <div class="text-center py-8 text-red-600">
                        <i class="fas fa-exclamation-circle text-3xl mb-2"></i>
                        <p>Error loading tabs. <a href="javascript:loadTabs()" class="underline">Click to retry</a></p>
                    </div>
                \`;
            }
        }

        // Render tabs list
        function renderTabsList() {
            const listDiv = document.getElementById('tabs-list');
            
            if (!Array.isArray(tabs) || tabs.length === 0) {
                listDiv.innerHTML = \`
                    <div class="text-center py-8 text-gray-500">
                        <i class="fas fa-inbox text-5xl mb-4"></i>
                        <p>No tabs yet. Click "Add New Tab" to get started.</p>
                    </div>
                \`;
                return;
            }

            listDiv.innerHTML = \`
                <div class="space-y-4">
                    \${tabs.map(tab => {
                        // Validate tab data
                        if (!tab || !tab.id) return '';
                        
                        return \`
                            <div class="border rounded-lg p-4 hover:shadow-md transition">
                                <div class="flex flex-col md:flex-row justify-between items-start gap-4">
                                    <div class="flex-1 min-w-0">
                                        <h3 class="text-xl font-bold text-gray-800 break-words">\${escapeHtml(tab.title || 'Untitled')}</h3>
                                        <p class="text-sm text-gray-600 mt-1 break-words">\${escapeHtml(tab.description) || 'No description'}</p>
                                        <p class="text-xs text-blue-600 mt-2 break-all">
                                            <i class="fas fa-link mr-1"></i>\${escapeHtml(tab.iframe_url || '')}</p>
                                        <p class="text-xs text-gray-500 mt-1">Sort Order: \${tab.sort_order || 0}</p>
                                    </div>
                                    <div class="flex gap-2 flex-shrink-0">
                                        <button 
                                            onclick="editTab(\${tab.id})"
                                            class="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-sm"
                                            title="Edit tab"
                                        >
                                            <i class="fas fa-edit"></i>
                                        </button>
                                        <button 
                                            onclick="deleteTab(\${tab.id})"
                                            class="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-sm"
                                            title="Delete tab"
                                        >
                                            <i class="fas fa-trash"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        \`;
                    }).filter(Boolean).join('')}
                </div>
            \`;
        }

        // Modal functions
        function showAddTabModal() {
            document.getElementById('modal-title').textContent = 'Add New Tab';
            document.getElementById('edit-tab-id').value = '';
            document.getElementById('tab-form').reset();
            document.getElementById('tab-form-error').classList.add('hidden');
            document.getElementById('tab-modal').classList.add('active');
        }

        // Fix Bug #37: Fetch fresh tab data from server instead of using stale cache
        async function editTab(tabId) {
            try {
                // Fetch fresh tab data from server
                const response = await axios.get('/api/admin/tabs/' + tabId);
                
                if (!response.data || !response.data.success || !response.data.tab) {
                    throw new Error(response.data?.error || 'Tab not found');
                }
                
                const tab = response.data.tab;
                
                document.getElementById('modal-title').textContent = 'Edit Tab';
                document.getElementById('edit-tab-id').value = tab.id;
                document.getElementById('tab-title').value = tab.title || '';
                document.getElementById('tab-url').value = tab.iframe_url || '';
                document.getElementById('tab-description').value = tab.description || '';
                document.getElementById('tab-sort').value = tab.sort_order || 0;
                document.getElementById('tab-form-error').classList.add('hidden');
                document.getElementById('tab-modal').classList.add('active');
            } catch (error) {
                console.error('Error fetching tab for edit:', error);
                const message = error.response?.data?.error || error.message || 'Failed to load tab data';
                alert('Error: ' + message);
            }
        }

        function closeTabModal() {
            document.getElementById('tab-modal').classList.remove('active');
        }

        async function handleTabSubmit(event) {
            event.preventDefault();
            
            const tabId = document.getElementById('edit-tab-id').value;
            const tabData = {
                title: document.getElementById('tab-title').value.trim(),
                iframe_url: document.getElementById('tab-url').value.trim(),
                description: document.getElementById('tab-description').value.trim(),
                // Fix Bug #43: Always specify radix parameter for parseInt
                sort_order: parseInt(document.getElementById('tab-sort').value, 10) || 0
            };

            const errorDiv = document.getElementById('tab-form-error');
            disableButton('tab-submit-btn', true);

            try {
                let response;
                if (tabId) {
                    // Update existing tab (Fix Bug #39: Use concatenation instead of template literal)
                    response = await axios.put('/api/admin/tabs/' + tabId, tabData);
                } else {
                    // Create new tab
                    response = await axios.post('/api/admin/tabs', tabData);
                }
                
                if (response.data && response.data.success) {
                    closeTabModal();
                    loadTabs();
                } else {
                    throw new Error(response.data?.error || 'Failed to save tab');
                }
            } catch (error) {
                console.error('Error saving tab:', error);
                const message = error.response?.data?.error || error.message || 'Failed to save tab. Please try again.';
                errorDiv.textContent = message;
                errorDiv.classList.remove('hidden');
            } finally {
                disableButton('tab-submit-btn', false);
            }
        }

        async function deleteTab(tabId) {
            if (!confirm('Are you sure you want to delete this tab? This action cannot be undone.')) {
                return;
            }

            try {
                // Fix Bug #39: Use concatenation instead of template literal
                const response = await axios.delete('/api/admin/tabs/' + tabId);
                if (response.data && response.data.success) {
                    loadTabs();
                } else {
                    throw new Error(response.data?.error || 'Failed to delete tab');
                }
            } catch (error) {
                console.error('Error deleting tab:', error);
                const message = error.response?.data?.error || error.message || 'Failed to delete tab. Please try again.';
                alert(message);
            }
        }

        // Password change functions
        function showChangePasswordModal() {
            document.getElementById('password-form').reset();
            document.getElementById('password-error').classList.add('hidden');
            document.getElementById('password-modal').classList.add('active');
        }

        function closePasswordModal() {
            document.getElementById('password-modal').classList.remove('active');
        }

        async function handlePasswordChange(event) {
            event.preventDefault();
            
            const currentPassword = document.getElementById('current-password').value;
            const newPassword = document.getElementById('new-password').value;
            const confirmPassword = document.getElementById('confirm-password').value;
            const errorDiv = document.getElementById('password-error');

            // Client-side validation
            if (newPassword !== confirmPassword) {
                errorDiv.textContent = 'New passwords do not match';
                errorDiv.classList.remove('hidden');
                return;
            }

            if (newPassword.length < 6) {
                errorDiv.textContent = 'Password must be at least 6 characters long';
                errorDiv.classList.remove('hidden');
                return;
            }

            disableButton('password-submit-btn', true);

            try {
                const response = await axios.post('/api/admin/change-password', {
                    currentPassword,
                    newPassword
                });

                if (response.data && response.data.success) {
                    alert('Password changed successfully!');
                    closePasswordModal();
                } else {
                    throw new Error(response.data?.message || response.data?.error || 'Failed to change password');
                }
            } catch (error) {
                console.error('Password change error:', error);
                const message = error.response?.data?.message || error.response?.data?.error || error.message || 'Failed to change password. Please try again.';
                errorDiv.textContent = message;
                errorDiv.classList.remove('hidden');
            } finally {
                disableButton('password-submit-btn', false);
            }
        }

        // Fix Bug #22: Use event delegation instead of static listeners
        document.addEventListener('click', (e) => {
            const modalContent = e.target.closest('.modal > div');
            if (modalContent) {
                e.stopPropagation();
            }
        });

        // Close modals on background click
        document.getElementById('tab-modal').addEventListener('click', closeTabModal);
        document.getElementById('password-modal').addEventListener('click', closePasswordModal);
        
        // Fix Bug #21, #28, #31: Check for existing session on page load
        // Cookie-based authentication - call authenticated endpoint to verify session
        (async function checkExistingSession() {
            try {
                // Make a test request to AUTHENTICATED endpoint to verify session
                const response = await axios.get('/api/admin/session/check');
                if (response.data && response.data.success && response.data.authenticated) {
                    // We have a valid session cookie
                    isAuthenticated = true;
                    document.getElementById('login-screen').classList.add('hidden');
                    document.getElementById('admin-dashboard').classList.remove('hidden');
                    loadTabs();
                }
            } catch (error) {
                // No valid session, show login screen
                console.log('No existing session found');
            }
        })();
        
        // Handle page visibility changes
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && isAuthenticated) {
                // Refresh tabs when page becomes visible again
                loadTabs();
            }
        });
    </script>
</body>
</html>
  `)
})

export default app
