# Deployment Guide - Real Estate Infographics Manager

## Quick Testing (Current Sandbox)

Your application is **LIVE** and ready to test:

### 🌐 Live URLs
- **Public Interface**: https://3000-iiqrsm53fwmbmoxuy9w0p-ad490db5.sandbox.novita.ai
- **Admin Panel**: https://3000-iiqrsm53fwmbmoxuy9w0p-ad490db5.sandbox.novita.ai/admin

### 🔑 Admin Credentials
- **Password**: `admin123`
- **⚠️ IMPORTANT**: Change this immediately after first login!

---

## Testing Your Application

### 1. Test Public Interface
1. Open: https://3000-iiqrsm53fwmbmoxuy9w0p-ad490db5.sandbox.novita.ai
2. You'll see 3 sample tabs:
   - Market Analysis
   - Investment Calculator
   - Property Comparisons
3. Click each tab to test the iframe loading
4. Verify descriptions display correctly

### 2. Test Admin Panel
1. Open: https://3000-iiqrsm53fwmbmoxuy9w0p-ad490db5.sandbox.novita.ai/admin
2. Login with password: `admin123`
3. **First Action**: Click "Change Password" and set a new password
4. Test adding a new tab:
   - Click "Add New Tab"
   - Fill in the form with your actual infographic URLs
   - Save and verify it appears on the public interface
5. Test editing a tab (click the blue edit button)
6. Test deleting a tab (click the red delete button)

### 3. Test Embedding in Your Website
Add this iframe code to your website:
```html
<iframe 
  src="https://3000-iiqrsm53fwmbmoxuy9w0p-ad490db5.sandbox.novita.ai" 
  width="100%" 
  height="800px" 
  style="border: none; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);"
  title="Real Estate Infographics"
></iframe>
```

---

## Deploying to Production (Cloudflare Pages)

### Prerequisites
1. Cloudflare account (free tier works)
2. Cloudflare API Token
3. Your actual infographic URLs ready

### Step 1: Setup Cloudflare API Key
```bash
# In the sandbox, run this command first
# This will guide you through setting up authentication
```

You'll need to:
1. Go to Cloudflare Dashboard
2. Navigate to My Profile → API Tokens
3. Create a token with these permissions:
   - Account - Cloudflare Pages - Edit
   - Account - D1 - Edit

### Step 2: Create Production Database
```bash
cd /home/user/webapp

# Create production D1 database
npx wrangler d1 create infographics-tabs

# Copy the database_id from the output
# Update wrangler.jsonc with the production database_id
```

Update `wrangler.jsonc`:
```jsonc
{
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "infographics-tabs",
      "database_id": "YOUR_PRODUCTION_DATABASE_ID_HERE"
    }
  ]
}
```

### Step 3: Apply Migrations to Production
```bash
# Apply database schema to production
npm run db:migrate:prod

# Verify it worked
npx wrangler d1 execute infographics-tabs --command="SELECT * FROM tabs"
```

### Step 4: Deploy to Cloudflare Pages
```bash
# Build and deploy
npm run deploy:prod

# You'll receive URLs like:
# Production: https://infographics-tabs.pages.dev
# Branch: https://main.infographics-tabs.pages.dev
```

### Step 5: Update Admin Password
1. Go to your production URL: `https://infographics-tabs.pages.dev/admin`
2. Login with default password: `admin123`
3. **Immediately** change the password!

### Step 6: Add Your Real Infographic URLs
1. In the admin panel, delete the sample tabs
2. Add your actual real estate infographic tabs
3. Test each one to ensure iframes load correctly

---

## Managing Multiple Environments

### Local Development
```bash
# Uses local SQLite database
npm run build
pm2 start ecosystem.config.cjs
```

### Production Updates
```bash
# After making changes
git add .
git commit -m "Update infographics"
npm run deploy:prod
```

---

## Custom Domain (Optional)

### Add Your Own Domain
1. In Cloudflare Dashboard:
   - Go to Workers & Pages
   - Select your project: `infographics-tabs`
   - Go to "Custom domains" tab
   - Click "Set up a custom domain"
   - Enter your domain (e.g., `infographics.yourdomain.com`)

2. Update DNS:
   - Cloudflare will provide DNS settings
   - Add the CNAME record to your domain

3. Wait for SSL certificate (automatic, ~5 minutes)

4. Your app will be available at your custom domain!

---

## Embedding in Your Main Website

### Option 1: Full Page Embed
```html
<iframe 
  src="https://infographics-tabs.pages.dev" 
  width="100%" 
  height="800px" 
  frameborder="0"
  loading="lazy"
></iframe>
```

### Option 2: Responsive Embed
```html
<div style="position: relative; padding-bottom: 75%; height: 0; overflow: hidden;">
  <iframe 
    src="https://infographics-tabs.pages.dev" 
    style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: none;"
    loading="lazy"
  ></iframe>
</div>
```

### Option 3: With Loading State
```html
<div id="infographics-container">
  <div id="loading" style="text-align: center; padding: 50px;">
    Loading infographics...
  </div>
  <iframe 
    id="infographics-iframe"
    src="https://infographics-tabs.pages.dev" 
    width="100%" 
    height="800px" 
    frameborder="0"
    style="display: none;"
    onload="document.getElementById('loading').style.display='none'; this.style.display='block';"
  ></iframe>
</div>
```

---

## Database Management

### View All Tabs (Production)
```bash
npx wrangler d1 execute infographics-tabs --command="SELECT * FROM tabs ORDER BY sort_order"
```

### Backup Database (Export to SQL)
```bash
npx wrangler d1 export infographics-tabs --output backup.sql
```

### Restore Database (Import from SQL)
```bash
npx wrangler d1 execute infographics-tabs --file=backup.sql
```

### Reset Admin Password (Emergency)
```bash
# If you forget your admin password, reset it:
npx wrangler d1 execute infographics-tabs --command="UPDATE admin_credentials SET password_hash='admin123' WHERE id=1"
```

---

## Monitoring & Maintenance

### Check Application Status
```bash
# View deployment status
npx wrangler pages deployment list --project-name infographics-tabs

# View recent logs
npx wrangler pages deployment tail --project-name infographics-tabs
```

### Update Application
```bash
# Pull latest changes
git pull

# Install any new dependencies
npm install

# Build and deploy
npm run deploy:prod
```

---

## Troubleshooting

### Issue: Tabs not showing on public interface
**Solution**: Check admin panel to ensure tabs exist in database

### Issue: Iframe not loading
**Solution**: 
- Verify the iframe URL is correct
- Check if the external site allows embedding (X-Frame-Options)
- Try the URL directly in a browser first

### Issue: Admin login not working
**Solution**: 
- Verify you're using the correct password
- Check browser console for errors
- Try resetting password via database command

### Issue: Changes not reflecting after deployment
**Solution**: 
- Clear browser cache
- Check deployment status with `npx wrangler pages deployment list`
- Verify database was migrated: `npm run db:migrate:prod`

---

## Performance Tips

### Optimize Iframe Loading
- Only embed necessary iframes
- Use lazy loading attributes
- Set appropriate iframe dimensions

### Database Performance
- Keep sort_order values simple (0, 1, 2, 3...)
- Limit description text to ~200 characters
- Delete unused tabs regularly

### Cloudflare Features
- Automatic global CDN (included)
- Automatic HTTPS (included)
- DDoS protection (included)
- Analytics available in dashboard

---

## Security Checklist

- [ ] Changed default admin password
- [ ] Tested all iframe URLs work correctly
- [ ] Verified embedding works in your main website
- [ ] Set up custom domain (optional)
- [ ] Tested admin panel from different devices
- [ ] Backed up production database
- [ ] Documented iframe URLs externally

---

## Cost Estimate (Cloudflare Pages Free Tier)

✅ **FREE for most use cases:**
- 500 builds/month
- Unlimited requests
- Unlimited bandwidth
- 100,000 D1 database reads/day
- 1,000 D1 database writes/day

This should cover typical real estate website traffic easily.

---

## Support Resources

- **Cloudflare Pages Docs**: https://developers.cloudflare.com/pages/
- **Cloudflare D1 Docs**: https://developers.cloudflare.com/d1/
- **Hono Framework**: https://hono.dev/

---

**Need Help?**
- Check the README.md for detailed features
- Review PM2 logs: `pm2 logs infographics-tabs --nostream`
- Test API directly: `curl https://your-url.pages.dev/api/tabs`

---

Last Updated: November 11, 2025
