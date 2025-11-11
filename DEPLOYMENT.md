# Deployment Guide - Real Estate Infographics Manager

## Prerequisites

Before deploying to Cloudflare Pages, you'll need:

1. **Cloudflare Account** (free tier works)
2. **Cloudflare API Token** with permissions:
   - Account.Cloudflare Pages: Edit
   - Account.D1: Edit
3. **GitHub Account** (optional, for continuous deployment)

## Step 1: Set Up Cloudflare API Token

### Option A: Through GenSpark Interface (Easiest)
1. Go to the **Deploy** tab in GenSpark
2. Follow instructions to set up your Cloudflare API token
3. The system will configure authentication automatically

### Option B: Manual Setup
1. Visit: https://dash.cloudflare.com/profile/api-tokens
2. Click "Create Token"
3. Use "Edit Cloudflare Workers" template
4. Add these permissions:
   - Account.Cloudflare Pages: Edit
   - Account.D1: Edit
5. Copy the generated token
6. Save it securely (you'll only see it once!)

## Step 2: Create Production D1 Database

```bash
# Create the production database
npx wrangler d1 create infographics-tabs

# Output will look like:
# [[d1_databases]]
# binding = "DB"
# database_name = "infographics-tabs"
# database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"

# Copy the database_id from the output
```

## Step 3: Update Configuration

Edit `wrangler.jsonc` and replace the database_id:

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "infographics-tabs",
  "compatibility_date": "2025-11-11",
  "pages_build_output_dir": "./dist",
  "compatibility_flags": ["nodejs_compat"],
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "infographics-tabs",
      "database_id": "YOUR-PRODUCTION-DATABASE-ID-HERE"  // ← Replace this
    }
  ]
}
```

## Step 4: Apply Database Migrations to Production

```bash
# Apply migrations to production database
npm run db:migrate:prod

# Verify it worked
npx wrangler d1 execute infographics-tabs --command="SELECT * FROM admin_credentials"
```

## Step 5: Build the Project

```bash
# Build the production bundle
npm run build

# This creates the dist/ folder with:
# - _worker.js (your Hono app)
# - _routes.json (routing config)
```

## Step 6: Create Cloudflare Pages Project

```bash
# Create the Pages project (only needed first time)
npx wrangler pages project create infographics-tabs \
  --production-branch main \
  --compatibility-date 2025-11-11
```

## Step 7: Deploy to Cloudflare Pages

```bash
# Deploy the application
npm run deploy:prod

# Or manually:
npx wrangler pages deploy dist --project-name infographics-tabs
```

After deployment, you'll receive URLs like:
- **Production**: `https://infographics-tabs.pages.dev`
- **Branch**: `https://main.infographics-tabs.pages.dev`

## Step 8: Bind D1 Database to Pages (Important!)

The deployment might not automatically bind your D1 database. To bind it:

### Via Cloudflare Dashboard:
1. Go to https://dash.cloudflare.com
2. Navigate to **Workers & Pages**
3. Click on your **infographics-tabs** project
4. Go to **Settings** → **Functions**
5. Under **D1 database bindings**, click **Add binding**
6. Variable name: `DB`
7. Select your `infographics-tabs` database
8. Click **Save**

### Via CLI:
```bash
# This is done automatically if wrangler.jsonc is configured correctly
# But you can verify with:
npx wrangler pages deployment list --project-name infographics-tabs
```

## Step 9: Test Production Deployment

```bash
# Test the public page
curl https://infographics-tabs.pages.dev

# Test the API
curl https://infographics-tabs.pages.dev/api/tabs

# Test admin page (in browser)
# Visit: https://infographics-tabs.pages.dev/admin
```

## Step 10: Change Default Password

**CRITICAL SECURITY STEP:**

1. Visit: `https://infographics-tabs.pages.dev/admin`
2. Login with: `admin123`
3. Click "Change Password"
4. Set a strong, unique password
5. **Do NOT share this password**

## Step 11: Add Your Infographics

1. Login to admin panel
2. Delete the sample tabs
3. Add your actual infographic URLs:
   - Title: Clear, descriptive name
   - URL: Full HTTPS URL of your infographic
   - Description: Help text for users
   - Sort Order: Display order (1 = first)

## Step 12: Embed in Your Main Website

Add this iframe code to your website:

```html
<!-- Basic embed -->
<iframe 
  src="https://infographics-tabs.pages.dev" 
  width="100%" 
  height="800px" 
  frameborder="0"
  style="border: none;"
></iframe>

<!-- Responsive embed (recommended) -->
<div style="position: relative; padding-bottom: 75%; height: 0; overflow: hidden; max-width: 100%;">
  <iframe 
    src="https://infographics-tabs.pages.dev"
    style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: none;"
    allow="fullscreen"
  ></iframe>
</div>
```

## Optional: Custom Domain

If you want to use your own domain (e.g., `infographics.yourdomain.com`):

```bash
# Add custom domain
npx wrangler pages domain add infographics.yourdomain.com \
  --project-name infographics-tabs

# Follow the instructions to:
# 1. Add CNAME record in your DNS
# 2. Wait for SSL certificate provisioning (automatic)
```

Then update your DNS:
- **Type**: CNAME
- **Name**: infographics (or your subdomain)
- **Target**: infographics-tabs.pages.dev

## Continuous Deployment with GitHub (Optional)

### 1. Push to GitHub:

```bash
# Setup GitHub authentication (if not done)
# Follow prompts in GenSpark #github tab

# Add remote
git remote add origin https://github.com/YOUR-USERNAME/infographics-tabs.git

# Push code
git push -f origin main
```

### 2. Connect to Cloudflare Pages:

1. Go to **Cloudflare Dashboard** → **Workers & Pages**
2. Click **Create application** → **Pages** → **Connect to Git**
3. Select your GitHub repository
4. Configure build settings:
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - **Root directory**: `/`
5. Add environment bindings:
   - **D1 database**: Bind `DB` to `infographics-tabs`
6. Click **Save and Deploy**

Now every push to GitHub automatically deploys!

## Updating Production

### For Code Changes:
```bash
# Make changes
# Test locally
npm run build
pm2 restart infographics-tabs

# Deploy to production
npm run deploy:prod
```

### For Database Changes:
```bash
# Create new migration file
# migrations/0002_new_feature.sql

# Apply to local first (test)
npm run db:migrate:local

# Apply to production
npm run db:migrate:prod

# Deploy code that uses new schema
npm run deploy:prod
```

## Monitoring

### Check Deployment Status:
```bash
npx wrangler pages deployment list --project-name infographics-tabs
```

### View Logs:
1. Go to Cloudflare Dashboard
2. **Workers & Pages** → **infographics-tabs**
3. Click on **Logs** tab (real-time)

### Database Queries:
```bash
# Run queries on production database
npx wrangler d1 execute infographics-tabs \
  --command="SELECT COUNT(*) as total_tabs FROM tabs"
```

## Rollback (if needed)

```bash
# List previous deployments
npx wrangler pages deployment list --project-name infographics-tabs

# Rollback to specific deployment
npx wrangler pages deployment rollback <DEPLOYMENT_ID> \
  --project-name infographics-tabs
```

## Troubleshooting

### Issue: "Database not found"
- Verify D1 binding in Cloudflare Dashboard
- Check wrangler.jsonc has correct database_id
- Ensure migrations were applied to production

### Issue: "Cannot read property 'DB' of undefined"
- D1 database not bound to Pages project
- Go to Settings → Functions → Add D1 binding

### Issue: "Login not working"
- Clear browser cache
- Check admin_credentials table exists:
  ```bash
  npx wrangler d1 execute infographics-tabs \
    --command="SELECT * FROM admin_credentials"
  ```

### Issue: "Iframe not loading"
- Check iframe URL is HTTPS
- Verify the external site allows iframe embedding
- Check for X-Frame-Options or CSP headers

### Issue: "Changes not appearing"
- Clear Cloudflare cache (Dashboard → Caching → Purge Everything)
- Wait 2-3 minutes for edge propagation
- Hard refresh browser (Ctrl+Shift+R)

## Cost Estimate

**Cloudflare Free Tier (sufficient for most use cases):**
- Workers: 100,000 requests/day FREE
- D1: 5GB storage, 5M reads/day FREE
- Pages: Unlimited requests FREE
- Custom domains: FREE

**Paid Plan (if needed):**
- Workers Paid: $5/month (10M requests)
- D1 paid: $0.75/GB storage

**Typical Usage for Your Use Case:**
- Estimated: FREE (within free tier limits)
- Pages visits: ~10,000/month → FREE
- D1 queries: ~50,000/month → FREE

## Security Checklist

✅ **Before Going Live:**

- [ ] Changed default admin password
- [ ] Using HTTPS only (automatic with Cloudflare)
- [ ] Tested all iframe URLs are secure
- [ ] Verified admin page requires password
- [ ] Checked no sensitive data in client code
- [ ] Enabled Cloudflare security features (Dashboard → Security)
- [ ] Set up Cloudflare Web Application Firewall (WAF) rules if needed

## Support

If you encounter issues:
1. Check the README.md for basic troubleshooting
2. Review Cloudflare Pages logs in dashboard
3. Test API endpoints with curl/Postman
4. Verify D1 database bindings are correct

## Next Steps After Deployment

1. ✅ Test all functionality in production
2. ✅ Update admin password
3. ✅ Add real infographic URLs
4. ✅ Embed in your main website
5. ✅ Share with your team/clients
6. 📊 Monitor usage and performance
7. 🎨 Customize branding if needed (future enhancement)

---

**Deployment Date**: _To be completed_  
**Production URL**: _To be completed_  
**Admin URL**: _To be completed_
