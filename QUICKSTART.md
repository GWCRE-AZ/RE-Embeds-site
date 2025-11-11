# Quick Start Guide

## Immediate Access (Development Version)

Your application is **already running** and accessible:

### 🌐 Public URLs:

- **Main Page**: https://3000-iiqrsm53fwmbmoxuy9w0p-ad490db5.sandbox.novita.ai
- **Admin Panel**: https://3000-iiqrsm53fwmbmoxuy9w0p-ad490db5.sandbox.novita.ai/admin
- **API Endpoint**: https://3000-iiqrsm53fwmbmoxuy9w0p-ad490db5.sandbox.novita.ai/api/tabs

### 🔑 Login Credentials:

- **Password**: `admin123` (⚠️ Change this immediately!)

## What You Can Do Right Now

### 1. View the Public Interface
- Open: https://3000-iiqrsm53fwmbmoxuy9w0p-ad490db5.sandbox.novita.ai
- You'll see 3 sample tabs:
  - Market Analysis
  - Investment Calculator  
  - Property Comparisons
- Click each tab to see how iframes load dynamically

### 2. Access the Admin Panel
- Open: https://3000-iiqrsm53fwmbmoxuy9w0p-ad490db5.sandbox.novita.ai/admin
- Enter password: `admin123`
- You'll see the management dashboard

### 3. Test Tab Management

#### Add a New Tab:
1. Click **"Add New Tab"** button
2. Fill in:
   - **Title**: "Cap Rate Calculator"
   - **URL**: `https://www.calculator.net/cap-rate-calculator.html`
   - **Description**: "Calculate capitalization rate for investment properties"
   - **Sort Order**: 4
3. Click **"Save"**
4. Go back to main page → See your new tab!

#### Edit a Tab:
1. Click the blue **edit icon** on any tab card
2. Modify the fields
3. Click **"Save"**
4. Changes appear immediately on public page

#### Delete a Tab:
1. Click the red **trash icon** on any tab card
2. Confirm deletion
3. Tab removed from public view instantly

### 4. Change Admin Password
1. Click **"Change Password"** button in admin panel
2. Enter:
   - Current: `admin123`
   - New: Your secure password
   - Confirm: Same password
3. Click **"Update Password"**
4. From now on, use your new password to login

## Testing the Iframe Embed

### On Your Website:
Add this code to any HTML page:

```html
<!DOCTYPE html>
<html>
<head>
    <title>Test Infographics Embed</title>
</head>
<body>
    <h1>My Real Estate Tools</h1>
    
    <!-- Embedded Infographics Manager -->
    <iframe 
      src="https://3000-iiqrsm53fwmbmoxuy9w0p-ad490db5.sandbox.novita.ai" 
      width="100%" 
      height="800px" 
      frameborder="0"
      style="border: none;"
    ></iframe>
</body>
</html>
```

Save as `test.html` and open in your browser to see how it looks embedded.

## Sample Real Estate Infographic URLs

Here are some real calculators and tools you can add:

### Investment Calculators:
- **Cap Rate**: `https://www.calculator.net/cap-rate-calculator.html`
- **ROI Calculator**: `https://www.calculator.net/investment-calculator.html`
- **Mortgage Calculator**: `https://www.calculator.net/mortgage-calculator.html`
- **Cash Flow**: `https://www.calculator.net/rental-property-calculator.html`

### Market Data:
- **Zillow Home Values**: `https://www.zillow.com/home-values/`
- **Redfin Data Center**: `https://www.redfin.com/news/data-center/`

### Professional Tools:
- **LoopNet (Commercial)**: `https://www.loopnet.com/`
- **CoStar Analytics**: (requires subscription)
- **CCIM Tools**: (requires membership)

### Custom Embeds:
If you have custom dashboards or reports (Google Data Studio, Tableau, Power BI), you can embed those URLs directly.

## API Testing

### Get All Tabs (Public):
```bash
curl https://3000-iiqrsm53fwmbmoxuy9w0p-ad490db5.sandbox.novita.ai/api/tabs
```

### Login (Admin):
```bash
curl -X POST https://3000-iiqrsm53fwmbmoxuy9w0p-ad490db5.sandbox.novita.ai/api/admin/login \
  -H "Content-Type: application/json" \
  -d '{"password":"admin123"}'
```

### Create Tab (Admin):
```bash
curl -X POST https://3000-iiqrsm53fwmbmoxuy9w0p-ad490db5.sandbox.novita.ai/api/admin/tabs \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Test Tool",
    "iframe_url": "https://example.com/tool",
    "description": "Test description",
    "sort_order": 5
  }'
```

## Common Workflows

### Workflow 1: Replace Sample Data with Real Infographics
1. Login to admin panel
2. Delete all 3 sample tabs
3. Add your actual tools:
   - Tab 1: Market Analysis Dashboard
   - Tab 2: Investment Calculator  
   - Tab 3: Property Comp Tool
   - Tab 4: Cap Rate Calculator
4. Adjust sort order as needed
5. Test on public page

### Workflow 2: Organize by Client Type
1. Tab 1: "For Buyers" → Mortgage Calculator
2. Tab 2: "For Sellers" → Home Value Estimator
3. Tab 3: "For Investors" → ROI Calculator
4. Tab 4: "For Commercial" → Cap Rate Tool

### Workflow 3: Monthly Market Updates
1. Create tab: "Q4 2024 Market Report"
2. URL: Link to your latest market analysis
3. Description: "Latest trends in Tucson commercial real estate"
4. Each quarter, update the URL to point to new report

## Mobile Testing

The interface is fully responsive. Test on:
- Desktop browsers (Chrome, Firefox, Safari, Edge)
- Mobile browsers (iOS Safari, Android Chrome)
- Tablet devices (iPad, Android tablets)

## Browser Compatibility

✅ **Supported:**
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

✅ **Features:**
- Lazy-loading iframes (loads only when clicked)
- Smooth tab transitions
- Touch-friendly on mobile
- Print-friendly (hides navigation)

## Troubleshooting

### Iframe Not Loading?
**Problem**: Iframe shows blank or error  
**Solution**: Some websites block iframe embedding. Check if the URL allows embedding by visiting it directly. Look for "X-Frame-Options" errors in browser console.

### Admin Login Not Working?
**Problem**: Password rejected  
**Solution**: 
- Ensure you're using `admin123` (default)
- If changed, use your new password
- Clear browser cache and try again

### Changes Not Appearing?
**Problem**: Updated tab but public page shows old data  
**Solution**:
- Hard refresh browser (Ctrl+Shift+R or Cmd+Shift+R)
- Clear browser cache
- Wait 2-3 seconds for database to sync

### Port Already in Use?
**Problem**: Can't start server locally  
**Solution**:
```bash
npm run clean-port
pm2 restart infographics-tabs
```

## Next Steps

### For Testing (Now):
1. ✅ Access the development URLs above
2. ✅ Login to admin panel
3. ✅ Test adding/editing/deleting tabs
4. ✅ Try embedding in a test HTML page

### For Production (Later):
1. 📖 Read `DEPLOYMENT.md` for full deployment guide
2. 🔐 Set up Cloudflare account and API token
3. 🚀 Deploy to Cloudflare Pages
4. 🌐 Get your production URL
5. 🔗 Embed in your main website

## Development Server Management

### Check Status:
```bash
pm2 list
```

### View Logs:
```bash
pm2 logs infographics-tabs --nostream
```

### Restart Server:
```bash
pm2 restart infographics-tabs
```

### Stop Server:
```bash
pm2 stop infographics-tabs
```

### Start Server:
```bash
cd /home/user/webapp
pm2 start ecosystem.config.cjs
```

## Database Commands

### View All Tabs:
```bash
npx wrangler d1 execute infographics-tabs --local \
  --command="SELECT * FROM tabs ORDER BY sort_order"
```

### Reset Database:
```bash
npm run db:reset
```

### Add Sample Data:
```bash
npm run db:seed
```

## Support Resources

- **README.md**: Full documentation
- **DEPLOYMENT.md**: Production deployment guide
- **This file**: Quick testing guide

## Questions?

Common questions:

**Q: Can I use this in production now?**  
A: This is a development version. For production, follow DEPLOYMENT.md to deploy to Cloudflare Pages.

**Q: How many tabs can I add?**  
A: Unlimited! The system dynamically generates tabs based on database entries.

**Q: Can I customize the colors/design?**  
A: Yes! The app uses Tailwind CSS. You can modify styles in `src/index.tsx`.

**Q: Is my data secure?**  
A: Data is stored in Cloudflare D1 (SQLite). For production, implement proper password hashing. Current version uses simple password matching for ease of development.

**Q: Can multiple admins use this?**  
A: Currently single admin. Multi-user support is a future enhancement.

**Q: Do iframes work with all websites?**  
A: No. Some sites block iframe embedding with X-Frame-Options headers. Test each URL individually.

---

**Happy testing!** 🎉

If everything looks good, proceed to **DEPLOYMENT.md** for production deployment.
