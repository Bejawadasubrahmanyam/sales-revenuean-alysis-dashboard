# Sales Intelligence Dashboard

An interactive sales & revenue analysis dashboard built with React + Recharts.

## Features
- KPI cards: Revenue, Profit, Orders, Customers, Units Sold, Avg Order Value
- Revenue & Profit trend (area chart)
- Category, Segment, Region breakdowns
- Year-over-year comparison
- Top products table
- Filters: Year, Region, Category, Segment
- CSV / Excel file upload

---

## Deploy on Nim (or any host)

### 1. Install dependencies
```bash
npm install
```

### 2. Run locally
```bash
npm run dev
```

### 3. Build for production
```bash
npm run build
```
This produces a `dist/` folder — upload that to Nim (or Netlify / Vercel / Render).

### 4. Deploy to Nim
- Go to [nim.so](https://nim.so) and create a new project
- Upload the entire project folder, or connect your GitHub repo
- Set build command: `npm run build`
- Set output directory: `dist`
- Hit Deploy ✅

---

## Load your data
Click **⬆ Upload CSV / Excel** in the top-right corner and select your Superstore CSV (or any CSV with columns: Order Date, Sales, Profit, Quantity, Category, Sub-Category, Region, Segment, Customer ID, Order ID, Product Name).
