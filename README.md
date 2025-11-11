# Real Estate Infographics Manager

## Project Overview

A dynamic, multi-tab web application designed to manage and display real estate infographics with a password-protected admin interface. Built with Hono framework and Cloudflare D1 database for optimal edge performance.

**Key Features:**
- Multi-tab interface with lazy-loaded iframes
- Password-protected admin dashboard for tab management
- Full CRUD operations (Create, Read, Update, Delete) for tabs
- Dynamic tab ordering and descriptions
- Embeddable as a single iframe in parent websites
- Secure data persistence with Cloudflare D1 SQLite database

## URLs

- **Development (Sandbox)**: https://3000-iiqrsm53fwmbmoxuy9w0p-ad490db5.sandbox.novita.ai
- **Public Page**: `/` - Multi-tab interface for viewing infographics
- **Admin Portal**: `/admin` - Password-protected management interface
- **API Endpoint**: `/api/tabs` - Public API for fetching tabs

## Currently Completed Features

✅ **Public Interface:**
- Multi-tab navigation with clean, professional design
- Lazy-loading iframes (only loads when tab is clicked)
- Each tab displays infographic with title and description
- Responsive design for mobile and desktop
- Smooth tab transitions and hover effects

✅ **Admin Interface:**
- Password-protected login (default: `admin123`)
- Dashboard for managing all tabs
- Add new tabs with title, URL, description, and sort order
- Edit existing tabs
- Delete tabs with confirmation
- Change admin password functionality
- Real-time updates to public interface

✅ **API Endpoints:**
- `GET /api/tabs` - Fetch all tabs (public)
- `POST /api/admin/login` - Admin authentication
- `POST /api/admin/tabs` - Create new tab
- `PUT /api/admin/tabs/:id` - Update tab
- `DELETE /api/admin/tabs/:id` - Delete tab
- `POST /api/admin/change-password` - Update admin password

✅ **Data Persistence:**
- Cloudflare D1 SQLite database
- Local development with `--local` flag
- Database migrations for schema management
- Sample seed data for testing

## Data Architecture

**Database: Cloudflare D1 (SQLite)**

**Tables:**

1. **tabs** - Stores infographic configurations
   - `id` (INTEGER, PRIMARY KEY) - Unique identifier
   - `title` (TEXT) - Tab display name
   - `iframe_url` (TEXT) - URL of the infographic
   - `description` (TEXT) - Instructions/description
   - `sort_order` (INTEGER) - Display order (lower = first)
   - `created_at` (DATETIME) - Creation timestamp
   - `updated_at` (DATETIME) - Last update timestamp

2. **admin_credentials** - Stores admin password
   - `id` (INTEGER, PRIMARY KEY) - Always 1 (single admin)
   - `password_hash` (TEXT) - Admin password
   - `updated_at` (DATETIME) - Password change timestamp

**Data Flow:**
1. User visits `/` → Frontend loads
2. JavaScript calls `/api/tabs` → Fetches all tabs
3. Tabs rendered as navigation buttons
4. Click tab → Iframe loads dynamically (lazy loading)
5. Admin logs in at `/admin` → Access management interface
6. Admin creates/edits/deletes tabs → Updates D1 database
7. Changes immediately reflected on public page

## User Guide

### For End Users (Viewing Infographics):

1. **Access the Application**: Visit the main URL
2. **Navigate Tabs**: Click on any tab to view its infographic
3. **View Content**: Each tab displays:
   - Infographic iframe (loaded on-demand for performance)
   - Title and description below the content
4. **Embed**: Copy the main URL to embed as an iframe in your website

### For Administrators (Managing Tabs):

1. **Login**:
   - Navigate to `/admin`
   - Enter password (default: `admin123`)
   - **IMPORTANT**: Change default password immediately!

2. **Add New Tab**:
   - Click "Add New Tab" button
   - Enter:
     - **Tab Title**: Display name (e.g., "Market Analysis")
     - **Iframe URL**: Full URL to infographic (must be https://)
     - **Description**: Instructions or explanation
     - **Sort Order**: Number (lower appears first)
   - Click "Save"

3. **Edit Tab**:
   - Click blue edit icon on any tab card
   - Modify fields as needed
   - Click "Save"

4. **Delete Tab**:
   - Click red trash icon on tab card
   - Confirm deletion

5. **Change Password**:
   - Click "Change Password" button
   - Enter current password
   - Enter new password twice
   - Click "Update Password"

### Embedding in Your Website:

```html
<!-- Simple iframe embed -->
<iframe 
  src="https://your-deployment-url.pages.dev" 
  width="100%" 
  height="800px" 
  frameborder="0"
  style="border: none;"
></iframe>

<!-- Responsive embed -->
<div style="position: relative; padding-bottom: 56.25%; height: 0; overflow: hidden;">
  <iframe 
    src="https://your-deployment-url.pages.dev"
    style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: none;"
  ></iframe>
</div>
```

## Deployment

**Platform**: Cloudflare Pages with Workers  
**Status**: ✅ Active (Development)  
**Tech Stack**: 
- **Backend**: Hono (v4.10.4) - Lightweight web framework
- **Database**: Cloudflare D1 - Distributed SQLite
- **Frontend**: Vanilla JavaScript + TailwindCSS
- **Icons**: Font Awesome
- **HTTP Client**: Axios

**Last Updated**: 2025-11-11

## Development Commands

```bash
# Local development
npm run dev                  # Start Vite dev server
npm run dev:sandbox          # Start with Wrangler (includes D1)
npm run build                # Build for production

# Database operations
npm run db:migrate:local     # Apply migrations locally
npm run db:migrate:prod      # Apply migrations to production
npm run db:seed              # Seed database with sample data
npm run db:reset             # Reset local database

# Deployment
npm run deploy               # Build and deploy to Cloudflare
npm run deploy:prod          # Deploy to specific project

# Utilities
npm run clean-port           # Kill process on port 3000
npm run test                 # Test local server
```

## Security Notes

⚠️ **IMPORTANT SECURITY STEPS:**

1. **Change Default Password**: The default admin password is `admin123` - change this immediately after first login!

2. **Use Strong Passwords**: Choose a password with:
   - At least 12 characters
   - Mix of uppercase, lowercase, numbers, symbols
   - Not related to your business or personal info

3. **HTTPS Only**: Ensure your deployment uses HTTPS (Cloudflare Pages provides this automatically)

4. **Iframe Security**: When embedding infographics, ensure the source URLs are trusted and use HTTPS

5. **Production Deployment**: For production, consider implementing:
   - JWT-based authentication
   - Proper password hashing (bcrypt/argon2)
   - Rate limiting on login attempts
   - CSRF protection

## Features Not Yet Implemented

⏳ **Future Enhancements:**

1. **Drag-and-Drop Ordering**: Visual reordering of tabs
2. **Tab Categories**: Group tabs by category
3. **Preview Mode**: Preview tabs before publishing
4. **Analytics**: Track tab views and engagement
5. **Multi-User Admin**: Multiple admin accounts with roles
6. **Tab Templates**: Save and reuse common tab configurations
7. **Import/Export**: Bulk import/export tab configurations
8. **Custom Themes**: Color scheme customization
9. **Tab Icons**: Add custom icons to tabs
10. **Scheduled Publishing**: Schedule tab visibility

## Recommended Next Steps

1. ✅ **Test the Application**:
   - Visit the public page and verify all sample tabs work
   - Login to admin interface with default password
   - Test creating, editing, and deleting tabs
   - Verify changes appear immediately on public page

2. 🔐 **Security Setup**:
   - Change admin password from default
   - Test password change functionality
   - Verify admin endpoints require authentication

3. 🎨 **Customize Sample Data**:
   - Replace example URLs with your actual infographic URLs
   - Update descriptions to match your content
   - Adjust sort order as needed

4. 🚀 **Deploy to Production**:
   ```bash
   # Set up Cloudflare API token
   # Create production D1 database
   npx wrangler d1 create infographics-tabs
   
   # Update wrangler.jsonc with production database_id
   # Apply migrations to production
   npm run db:migrate:prod
   
   # Deploy to Cloudflare Pages
   npm run deploy:prod
   ```

5. 🌐 **Embed in Main Website**:
   - Get your Cloudflare Pages URL
   - Add iframe embed code to your website
   - Test responsiveness on different screen sizes

6. 📊 **Add Real Infographics**:
   - Login to admin panel
   - Delete sample tabs
   - Add your actual real estate infographic URLs
   - Include helpful descriptions for each tool

## Project Structure

```
webapp/
├── src/
│   └── index.tsx              # Main Hono application
├── migrations/
│   └── 0001_initial_schema.sql # Database schema
├── public/                     # Static assets (if needed)
├── dist/                       # Build output (generated)
├── .wrangler/                  # Local D1 database (gitignored)
├── seed.sql                    # Sample data
├── ecosystem.config.cjs        # PM2 configuration
├── wrangler.jsonc             # Cloudflare configuration
├── package.json               # Dependencies and scripts
└── README.md                  # This file
```

## Support

For questions or issues:
1. Check the logs: `pm2 logs infographics-tabs --nostream`
2. Verify database: `npx wrangler d1 execute infographics-tabs --local --command="SELECT * FROM tabs"`
3. Test API: `curl http://localhost:3000/api/tabs`

## License

Private project for commercial real estate use.
