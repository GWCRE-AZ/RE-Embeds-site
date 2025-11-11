import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from 'hono/cloudflare-workers'

type Bindings = {
  DB: D1Database;
}

const app = new Hono<{ Bindings: Bindings }>()

// Enable CORS
app.use('/api/*', cors())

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
  try {
    const urlObj = new URL(url);
    return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
  } catch {
    return false;
  }
}

// Validate password strength
function isValidPassword(password: string): { valid: boolean; message: string } {
  if (!password || password.length < 6) {
    return { valid: false, message: 'Password must be at least 6 characters long' };
  }
  if (password.length > 100) {
    return { valid: false, message: 'Password must be less than 100 characters' };
  }
  return { valid: true, message: '' };
}

// ==========================================
// API Routes
// ==========================================

// Get all tabs (public endpoint)
app.get('/api/tabs', async (c) => {
  const { DB } = c.env
  
  try {
    const result = await DB.prepare(`
      SELECT id, title, iframe_url, description, sort_order 
      FROM tabs 
      ORDER BY sort_order ASC, id ASC
    `).all()
    
    return c.json({ success: true, tabs: result.results || [] })
  } catch (error) {
    console.error('Error fetching tabs:', error)
    return c.json({ success: false, error: 'Failed to fetch tabs' }, 500)
  }
})

// Admin login endpoint
app.post('/api/admin/login', async (c) => {
  const { DB } = c.env
  
  try {
    const body = await c.req.json()
    const password = body?.password
    
    if (!password) {
      return c.json({ success: false, message: 'Password is required' }, 400)
    }
    
    const result = await DB.prepare(`
      SELECT password_hash FROM admin_credentials WHERE id = 1
    `).first()
    
    if (result && result.password_hash === password) {
      return c.json({ success: true, message: 'Login successful' })
    } else {
      return c.json({ success: false, message: 'Invalid password' }, 401)
    }
  } catch (error) {
    console.error('Error during login:', error)
    return c.json({ success: false, error: 'Login failed' }, 500)
  }
})

// Update admin password
app.post('/api/admin/change-password', async (c) => {
  const { DB } = c.env
  
  try {
    const body = await c.req.json()
    const currentPassword = body?.currentPassword
    const newPassword = body?.newPassword
    
    if (!currentPassword || !newPassword) {
      return c.json({ success: false, message: 'Current and new passwords are required' }, 400)
    }
    
    // Validate new password strength
    const validation = isValidPassword(newPassword)
    if (!validation.valid) {
      return c.json({ success: false, message: validation.message }, 400)
    }
    
    // Verify current password
    const result = await DB.prepare(`
      SELECT password_hash FROM admin_credentials WHERE id = 1
    `).first()
    
    if (!result || result.password_hash !== currentPassword) {
      return c.json({ success: false, message: 'Current password is incorrect' }, 401)
    }
    
    // Update to new password
    await DB.prepare(`
      UPDATE admin_credentials 
      SET password_hash = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = 1
    `).bind(newPassword).run()
    
    return c.json({ success: true, message: 'Password updated successfully' })
  } catch (error) {
    console.error('Error updating password:', error)
    return c.json({ success: false, error: 'Failed to update password' }, 500)
  }
})

// Create new tab (admin endpoint)
app.post('/api/admin/tabs', async (c) => {
  const { DB } = c.env
  
  try {
    const body = await c.req.json()
    const title = body?.title?.trim()
    const iframe_url = body?.iframe_url?.trim()
    const description = body?.description?.trim() || ''
    const sort_order = parseInt(body?.sort_order) || 0
    
    // Validate required fields
    if (!title) {
      return c.json({ success: false, error: 'Title is required' }, 400)
    }
    if (!iframe_url) {
      return c.json({ success: false, error: 'Iframe URL is required' }, 400)
    }
    if (!isValidUrl(iframe_url)) {
      return c.json({ success: false, error: 'Invalid URL format' }, 400)
    }
    if (title.length > 200) {
      return c.json({ success: false, error: 'Title must be less than 200 characters' }, 400)
    }
    if (description.length > 1000) {
      return c.json({ success: false, error: 'Description must be less than 1000 characters' }, 400)
    }
    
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

// Update existing tab (admin endpoint)
app.put('/api/admin/tabs/:id', async (c) => {
  const { DB } = c.env
  const id = c.req.param('id')
  
  try {
    const body = await c.req.json()
    const title = body?.title?.trim()
    const iframe_url = body?.iframe_url?.trim()
    const description = body?.description?.trim() || ''
    const sort_order = parseInt(body?.sort_order) || 0
    
    // Validate ID
    if (!id || isNaN(parseInt(id))) {
      return c.json({ success: false, error: 'Invalid tab ID' }, 400)
    }
    
    // Validate required fields
    if (!title) {
      return c.json({ success: false, error: 'Title is required' }, 400)
    }
    if (!iframe_url) {
      return c.json({ success: false, error: 'Iframe URL is required' }, 400)
    }
    if (!isValidUrl(iframe_url)) {
      return c.json({ success: false, error: 'Invalid URL format' }, 400)
    }
    if (title.length > 200) {
      return c.json({ success: false, error: 'Title must be less than 200 characters' }, 400)
    }
    if (description.length > 1000) {
      return c.json({ success: false, error: 'Description must be less than 1000 characters' }, 400)
    }
    
    const result = await DB.prepare(`
      UPDATE tabs 
      SET title = ?, iframe_url = ?, description = ?, sort_order = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).bind(title, iframe_url, description, sort_order, id).run()
    
    if (result.meta.changes === 0) {
      return c.json({ success: false, error: 'Tab not found' }, 404)
    }
    
    return c.json({ success: true, message: 'Tab updated successfully' })
  } catch (error) {
    console.error('Error updating tab:', error)
    return c.json({ success: false, error: 'Failed to update tab' }, 500)
  }
})

// Delete tab (admin endpoint)
app.delete('/api/admin/tabs/:id', async (c) => {
  const { DB } = c.env
  const id = c.req.param('id')
  
  try {
    // Validate ID
    if (!id || isNaN(parseInt(id))) {
      return c.json({ success: false, error: 'Invalid tab ID' }, 400)
    }
    
    const result = await DB.prepare(`DELETE FROM tabs WHERE id = ?`).bind(id).run()
    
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

        // HTML escape function to prevent XSS
        function escapeHtml(unsafe) {
            if (!unsafe) return '';
            const div = document.createElement('div');
            div.textContent = unsafe;
            return div.innerHTML;
        }

        // Fetch tabs from API
        async function loadTabs() {
            try {
                const response = await axios.get('/api/tabs');
                if (response.data.success) {
                    tabs = response.data.tabs;
                    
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
                        showTab(tabs[0].id);
                    }
                }
            } catch (error) {
                console.error('Error loading tabs:', error);
                document.getElementById('tabs-navigation').innerHTML = \`
                    <div class="text-center p-4 w-full">
                        <p class="text-red-600">
                            <i class="fas fa-exclamation-circle mr-2"></i>
                            Error loading tabs. Please refresh the page.
                        </p>
                    </div>
                \`;
            }
        }

        // Render tabs navigation
        function renderTabs() {
            const nav = document.getElementById('tabs-navigation');
            nav.innerHTML = tabs.map(tab => \`
                <button 
                    class="tab-button px-6 py-3 rounded-lg font-medium text-gray-700"
                    onclick="showTab(\${tab.id})"
                    data-tab-id="\${tab.id}"
                >
                    \${escapeHtml(tab.title)}
                </button>
            \`).join('');
        }

        // Show specific tab content
        function showTab(tabId) {
            activeTabId = tabId;
            const tab = tabs.find(t => t.id === tabId);
            if (!tab) return;

            // Update active state on buttons
            document.querySelectorAll('.tab-button').forEach(btn => {
                if (btn.dataset.tabId == tabId) {
                    btn.classList.add('active');
                } else {
                    btn.classList.remove('active');
                }
            });

            // Check if content already exists
            const contentDiv = document.getElementById('tab-content');
            let existingContent = document.getElementById(\`tab-content-\${tabId}\`);
            
            if (!existingContent) {
                // Create new tab content
                const tabContent = document.createElement('div');
                tabContent.id = \`tab-content-\${tabId}\`;
                tabContent.className = 'tab-content';
                tabContent.innerHTML = \`
                    <div class="mb-4">
                        <h2 class="text-2xl font-bold text-gray-800 mb-2">\${escapeHtml(tab.title)}</h2>
                        <p class="text-gray-600">\${escapeHtml(tab.description || '')}</p>
                    </div>
                    <div class="iframe-container">
                        <iframe 
                            src="\${escapeHtml(tab.iframe_url)}" 
                            id="iframe-\${tabId}"
                            title="\${escapeHtml(tab.title)}"
                            onload="handleIframeLoad(\${tabId})"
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
        }

        function handleIframeLoad(tabId) {
            console.log(\`Iframe \${tabId} loaded successfully\`);
        }

        // Initialize
        loadTabs();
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
                    >
                </div>
                <div id="login-error" class="text-red-600 text-sm mb-4 hidden"></div>
                <button 
                    type="submit" 
                    class="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline"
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
                    >
                    <p class="text-xs text-gray-500 mt-1">Lower numbers appear first</p>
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
                        class="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-6 rounded"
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
                        class="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-6 rounded"
                    >
                        Update Password
                    </button>
                </div>
            </form>
        </div>
    </div>

    <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
    <script>
        let isAuthenticated = false;
        let tabs = [];

        // HTML escape function to prevent XSS
        function escapeHtml(unsafe) {
            if (!unsafe) return '';
            const div = document.createElement('div');
            div.textContent = unsafe;
            return div.innerHTML;
        }

        // Login handling
        async function handleLogin(event) {
            event.preventDefault();
            const password = document.getElementById('password-input').value;
            const errorDiv = document.getElementById('login-error');

            try {
                const response = await axios.post('/api/admin/login', { password });
                if (response.data.success) {
                    isAuthenticated = true;
                    document.getElementById('login-screen').classList.add('hidden');
                    document.getElementById('admin-dashboard').classList.remove('hidden');
                    loadTabs();
                } else {
                    errorDiv.textContent = response.data.message || 'Invalid password';
                    errorDiv.classList.remove('hidden');
                }
            } catch (error) {
                const message = error.response?.data?.message || 'Login failed. Please try again.';
                errorDiv.textContent = message;
                errorDiv.classList.remove('hidden');
            }
        }

        function logout() {
            isAuthenticated = false;
            document.getElementById('login-screen').classList.remove('hidden');
            document.getElementById('admin-dashboard').classList.add('hidden');
            document.getElementById('password-input').value = '';
            const errorDiv = document.getElementById('login-error');
            errorDiv.classList.add('hidden');
        }

        // Load all tabs
        async function loadTabs() {
            try {
                const response = await axios.get('/api/tabs');
                if (response.data.success) {
                    tabs = response.data.tabs;
                    renderTabsList();
                }
            } catch (error) {
                console.error('Error loading tabs:', error);
                document.getElementById('tabs-list').innerHTML = \`
                    <div class="text-center py-8 text-red-600">
                        <i class="fas fa-exclamation-circle text-3xl mb-2"></i>
                        <p>Error loading tabs. Please refresh the page.</p>
                    </div>
                \`;
            }
        }

        // Render tabs list
        function renderTabsList() {
            const listDiv = document.getElementById('tabs-list');
            
            if (tabs.length === 0) {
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
                    \${tabs.map(tab => \`
                        <div class="border rounded-lg p-4 hover:shadow-md transition">
                            <div class="flex flex-col md:flex-row justify-between items-start gap-4">
                                <div class="flex-1 min-w-0">
                                    <h3 class="text-xl font-bold text-gray-800 break-words">\${escapeHtml(tab.title)}</h3>
                                    <p class="text-sm text-gray-600 mt-1 break-words">\${escapeHtml(tab.description) || 'No description'}</p>
                                    <p class="text-xs text-blue-600 mt-2 break-all">
                                        <i class="fas fa-link mr-1"></i>\${escapeHtml(tab.iframe_url)}
                                    </p>
                                    <p class="text-xs text-gray-500 mt-1">Sort Order: \${tab.sort_order}</p>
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
                    \`).join('')}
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

        function editTab(tabId) {
            const tab = tabs.find(t => t.id === tabId);
            if (!tab) return;

            document.getElementById('modal-title').textContent = 'Edit Tab';
            document.getElementById('edit-tab-id').value = tab.id;
            document.getElementById('tab-title').value = tab.title;
            document.getElementById('tab-url').value = tab.iframe_url;
            document.getElementById('tab-description').value = tab.description || '';
            document.getElementById('tab-sort').value = tab.sort_order;
            document.getElementById('tab-form-error').classList.add('hidden');
            document.getElementById('tab-modal').classList.add('active');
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
                sort_order: parseInt(document.getElementById('tab-sort').value) || 0
            };

            const errorDiv = document.getElementById('tab-form-error');

            try {
                if (tabId) {
                    // Update existing tab
                    await axios.put(\`/api/admin/tabs/\${tabId}\`, tabData);
                } else {
                    // Create new tab
                    await axios.post('/api/admin/tabs', tabData);
                }
                
                closeTabModal();
                loadTabs();
            } catch (error) {
                console.error('Error saving tab:', error);
                const message = error.response?.data?.error || 'Failed to save tab. Please try again.';
                errorDiv.textContent = message;
                errorDiv.classList.remove('hidden');
            }
        }

        async function deleteTab(tabId) {
            if (!confirm('Are you sure you want to delete this tab? This action cannot be undone.')) return;

            try {
                await axios.delete(\`/api/admin/tabs/\${tabId}\`);
                loadTabs();
            } catch (error) {
                console.error('Error deleting tab:', error);
                const message = error.response?.data?.error || 'Failed to delete tab. Please try again.';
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

            try {
                const response = await axios.post('/api/admin/change-password', {
                    currentPassword,
                    newPassword
                });

                if (response.data.success) {
                    alert('Password changed successfully!');
                    closePasswordModal();
                } else {
                    errorDiv.textContent = response.data.message || 'Failed to change password';
                    errorDiv.classList.remove('hidden');
                }
            } catch (error) {
                const message = error.response?.data?.message || error.response?.data?.error || 'Failed to change password. Please try again.';
                errorDiv.textContent = message;
                errorDiv.classList.remove('hidden');
            }
        }

        // Prevent modal close on click inside
        document.querySelectorAll('.modal > div').forEach(modalContent => {
            modalContent.addEventListener('click', (e) => {
                e.stopPropagation();
            });
        });

        // Close modals on background click
        document.getElementById('tab-modal').addEventListener('click', closeTabModal);
        document.getElementById('password-modal').addEventListener('click', closePasswordModal);
    </script>
</body>
</html>
  `)
})

export default app
