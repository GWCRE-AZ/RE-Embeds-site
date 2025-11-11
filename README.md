# Real Estate Infographics Manager

A dynamic, embeddable multi-tab web application for managing and displaying real estate infographics with a secure admin interface.

## Project Overview

**Name**: Real Estate Infographics Manager  
**Goal**: Provide a single-page, embeddable interface to display multiple real estate infographics with dynamic tab management  
**Main Features**:
- Multi-tab interface with lazy-loaded iframes
- Password-protected admin panel for tab management
- Dynamic tab creation, editing, and deletion
- Optimized for embedding as iframe in main website
- Cloudflare D1 database for persistent storage

## 🌐 Live URLs

### Development (Sandbox)
- **Public Interface**: https://3000-iiqrsm53fwmbmoxuy9w0p-ad490db5.sandbox.novita.ai
- **Admin Panel**: https://3000-iiqrsm53fwmbmoxuy9w0p-ad490db5.sandbox.novita.ai/admin
- **API Endpoint**: https://3000-iiqrsm53fwmbmoxuy9w0p-ad490db5.sandbox.novita.ai/api/tabs

### Production (After Deployment)
- Will be available at: `https://infographics-tabs.pages.dev`

## ✨ Completed Features

### Public Interface (`/`)
✅ **Multi-Tab Navigation**
- Dynamic tab generation from database
- Clean, professional UI with Tailwind CSS
- FontAwesome icons for visual appeal
- Responsive design for all screen sizes

✅ **Lazy-Loaded Iframes**
- Iframes load only when their tab is clicked
- Optimizes initial page load time
- Smooth tab switching
- Each tab displays title, description, and iframe content

### Admin Interface (`/admin`)
✅ **Password Protection**
- Secure login system (default password: `admin123`)
- Password change functionality
- Simple authentication without complex setup

✅ **Tab Management**
- **Create**: Add new tabs with title, URL, description, and sort order
- **Edit**: Modify existing tab configurations
- **Delete**: Remove tabs with confirmation
- **Reorder**: Set sort order for tab display sequence

✅ **User-Friendly Dashboard**
- List view of all tabs with details
- Modal forms for creating/editing
- Real-time updates after changes
- Clean, intuitive interface

### API Endpoints
✅ **Public Endpoints**
- `GET /api/tabs` - Fetch all tabs (sorted by sort_order)

✅ **Admin Endpoints**
- `POST /api/admin/login` - Admin authentication
- `POST /api/admin/change-password` - Update admin password
- `POST /api/admin/tabs` - Create new tab
- `PUT /api/admin/tabs/:id` - Update existing tab
- `DELETE /api/admin/tabs/:id` - Delete tab

## 📊 Data Architecture

### Database: Cloudflare D1 (SQLite)
The application uses Cloudflare D1, a globally distributed SQLite database.

#### Tables

**1. `tabs` - Stores infographic configurations**
```sql
- id (INTEGER PRIMARY KEY)
- title (TEXT) - Display name of the tab
- iframe_url (TEXT) - URL of the infographic to embed
- description (TEXT) - Instructions or description
- sort_order (INTEGER) - Display order (lower = first)
- created_at (DATETIME)
- updated_at (DATETIME)
```

**2. `admin_credentials` - Admin authentication**
```sql
- id (INTEGER PRIMARY KEY) - Always 1
- password_hash (TEXT) - Admin password (plain text for simplicity)
- updated_at (DATETIME)
```

### Sample Data
The application comes with 3 sample tabs:
1. **Market Analysis** - Commercial real estate market trends
2. **Investment Calculator** - ROI and cash flow calculations
3. **Property Comparisons** - Side-by-side property comparisons

### Data Flow
```
User Request → Hono API → D1 Database → JSON Response → Frontend Display
```

## 🚀 User Guide

### For End Users (Public Interface)

1. **Access the Application**
   - Navigate to the public URL
   - You'll see a multi-tab interface with available infographics

2. **View Infographics**
   - Click any tab to view that infographic
   - Read the description below the title for usage instructions
   - The iframe loads automatically when you select the tab

3. **Embed in Your Website**
   ```html
   <iframe 
     src="https://your-deployment-url.pages.dev" 
     width="100%" 
     height="800px" 
     frameborder="0"
   ></iframe>
   ```

### For Administrators

1. **Login to Admin Panel**
   - Navigate to `/admin`
   - Enter password (default: `admin123`)
   - **IMPORTANT**: Change the default password immediately!

2. **Change Password**
   - Click "Change Password" button
   - Enter current password and new password
   - Confirm the change

3. **Add New Tab**
   - Click "Add New Tab" button
   - Fill in:
     - **Tab Title**: Display name (e.g., "ROI Calculator")
     - **Iframe URL**: Full URL of the infographic (e.g., "https://example.com/tool")
     - **Description**: Brief instructions or description
     - **Sort Order**: Number for display order (lower = appears first)
   - Click "Save"

4. **Edit Existing Tab**
   - Click the blue edit button on any tab
   - Modify any fields
   - Click "Save"

5. **Delete Tab**
   - Click the red delete button on any tab
   - Confirm deletion

6. **Reorder Tabs**
   - Edit the tab and change the "Sort Order" number
   - Lower numbers appear first (0, 1, 2, 3...)

## 💻 Technical Stack

- **Backend**: Hono (lightweight edge framework)
- **Database**: Cloudflare D1 (SQLite)
- **Frontend**: Vanilla JavaScript + Tailwind CSS
- **Deployment**: Cloudflare Pages/Workers
- **Version Control**: Git

## 🛠️ Development

### Local Development
```bash
# Install dependencies
npm install

# Apply database migrations
npm run db:migrate:local

# Seed sample data
npm run db:seed

# Build the project
npm run build

# Start development server with PM2
pm2 start ecosystem.config.cjs

# Test the application
curl http://localhost:3000
```

### Database Management
```bash
# Reset database (delete all data and reapply migrations)
npm run db:reset

# Execute SQL query locally
npm run db:console:local

# Execute SQL query in production
npm run db:console:prod
```

### Deployment Status
- ✅ **Local Development**: Active and running
- ⏳ **Production Deployment**: Pending (requires Cloudflare API key)

To deploy to production:
1. Set up Cloudflare API key
2. Create production D1 database
3. Run `npm run deploy:prod`

## 🔒 Security Notes

### Default Password
**⚠️ CRITICAL**: The default admin password is `admin123`
- This is stored in plain text in the database (for simplicity)
- **CHANGE THIS IMMEDIATELY** after first login
- Access admin panel at `/admin` and use "Change Password" feature

### For Production Use
Consider implementing:
- JWT tokens for admin sessions
- Password hashing (bcrypt, argon2)
- Rate limiting on login endpoint
- HTTPS enforcement (automatic with Cloudflare Pages)

## 📁 Project Structure

```
webapp/
├── src/
│   └── index.tsx              # Main Hono application with API and HTML
├── migrations/
│   └── 0001_initial_schema.sql # Database schema
├── public/                     # Static assets (if needed)
├── dist/                       # Build output
├── .wrangler/                  # Local D1 database (development)
├── ecosystem.config.cjs        # PM2 configuration
├── wrangler.jsonc              # Cloudflare configuration
├── package.json                # Dependencies and scripts
├── seed.sql                    # Sample data
└── README.md                   # This file
```

## 🔄 Features Not Yet Implemented

- [ ] Bulk tab import/export
- [ ] Tab categories/grouping
- [ ] User analytics tracking
- [ ] Tab preview before saving
- [ ] Drag-and-drop tab reordering
- [ ] Multiple admin users
- [ ] Tab access control (public/private)
- [ ] Custom branding/theming options

## 📋 Recommended Next Steps

1. **Immediate Actions**:
   - [ ] Change default admin password
   - [ ] Replace sample tabs with real infographic URLs
   - [ ] Test embedding in your main website

2. **Before Production Deployment**:
   - [ ] Set up Cloudflare account
   - [ ] Create production D1 database
   - [ ] Configure custom domain (optional)
   - [ ] Test all functionality

3. **Enhancement Opportunities**:
   - [ ] Add tab categories for better organization
   - [ ] Implement password hashing for better security
   - [ ] Add user analytics to track tab usage
   - [ ] Create mobile-optimized view
   - [ ] Add export/import functionality for backup

## 🆘 Troubleshooting

### Tabs Not Loading
- Check browser console for errors
- Ensure iframe URLs are valid and accessible
- Verify CORS settings if loading external content

### Admin Login Not Working
- Verify password is correct (default: `admin123`)
- Check browser console for API errors
- Ensure database has been migrated

### Database Issues
- Run `npm run db:reset` to reset local database
- Check `.wrangler/state/v3/d1` directory exists
- Verify migrations have been applied

## 📧 Support

For issues or questions about this application:
1. Check the troubleshooting section above
2. Review PM2 logs: `pm2 logs infographics-tabs --nostream`
3. Test API endpoints directly with curl or Postman

## 📝 License

This project is created for commercial real estate use by Grant Withers.

---

**Last Updated**: November 11, 2025  
**Status**: ✅ Development Complete - Ready for Testing  
**Version**: 1.0.0
