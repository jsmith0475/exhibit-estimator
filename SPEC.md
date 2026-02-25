# Exhibit Estimator — Web Application Spec

## Overview
Build a modern web application that replaces two Excel-based trade show exhibit estimating spreadsheets. The app should be usable by a non-technical trade show exhibit estimator on any device with a browser.

## Tech Stack
- **Frontend:** React with Vite, TailwindCSS, shadcn/ui components
- **State:** Local state (no backend needed — all data lives in the browser, with export/import via JSON)
- **No database required** — this is a client-side tool

## Source Data
Two Excel files are in this directory:
- `data-budget-estimate.xlsx` — ballpark budget calculator
- `data-estimating-sheet.xlsx` — full production estimating system

Use `openpyxl` or similar to extract the data during development, then hardcode the reference data (parts catalog, rate tables, freight matrices) into JSON files the app loads.

## Core Modules

### 1. Quick Budget Calculator
From `data-budget-estimate.xlsx` Sheet1 and Sample tab:
- Input: client name, show name, booth size (W x D), budget amount
- Shows budget per square foot
- Line items: Design & Development, Hanging Signs, Canopies, Storage Rooms, Conference Rooms, Kiosks, Demo Areas, Towers, etc.
- Each line item has: description, cost, quantity, unit cost, markup multiplier, total, percentage of budget
- Auto-calculates totals and budget vs actual comparison

### 2. Detailed Estimating Engine
From `data-estimating-sheet.xlsx` Tabs 1-6:
- Full parts catalog with these part categories:
  - Cor-Lite panels (various sizes: 1/4M, 1/2M, 1M, etc. in 8ft and 40" heights, straight and curved)
  - Hard Wall panels
  - AGAM/VS-108 metal systems
  - Custom plywood/laminate items
  - Counters, shelves, furniture
- Each part has: substrate raw cost, substrate cost total, material markup, fab hours, fab labor cost, use rate, panel use cost, GEM use cost, GEM use rental, handling labor (sub + GEM), rental each, markup, footage, weight, purchase cost
- User selects parts, enters quantities
- System calculates full cost buildup automatically
- Support for both Rental and Purchase booth types

### 3. Graphics Calculator
From the Graphics sheet:
- Substrate types: White Foamcore (3/16"), Foamcore (1/2"), Foamacell/Sintra, Tuff Coat, Corlite/Hardboard, Acrylic, PETG, Styrene, Gatorboard, Bioboard, Banner Vinyl, Banner Mesh, Banner Fabric, PSV, Window Cling, Decal, etc.
- Input: quantity, description, width (inches), height (inches), substrate type
- Calculates: square footage, cost per SF, sell per SF, total cost, total sell
- Rush pricing tiers from the Control Panel: >45 days, 45-30 days, 29-15 days, 15-8 days, 7-4 days, 3 days

### 4. Crates & Shipping
From the Crates sheet:
- Crate types with materials cost and labor hours
- Packaging materials
- Auto-calculates carpenter hours and material markup

### 5. Production Summary (Auto-Generated)
From the Prod Summary sheet:
- Rolls up all modules into:
  - Hours by department: Design, PM, Detail, Foreman, Carpenter, GEM, CNC, Metal, Paint, Electrical, Graphics Manager, Graphics, Warehouse
  - Costs: shop materials, graphics, rush buy-outs, production labor, design, detail, PM, AM/Estimator, GEM, rush labor, buy-outs
  - Total production costs vs sell price
  - Margin calculations
  - Overtime labor calculations (29-day, 21-day, 14-day schedules)
  - Commission, credit card fee, T&E

### 6. Labor Summary (Auto-Generated)
- Hours by trade across all worksheets
- Foreman, Carpenter, GEM, CNC, Metal, Paint, Electrical, Warehouse

### 7. Freight Calculator
From the Freight sheets:
- Origin cities: Atlanta, Chicago, Dallas, Las Vegas, Los Angeles, Minneapolis, New Orleans, New York, Orlando, Phoenix, Reno, San Diego, San Francisco, Seattle, Washington DC
- Destination cities: ~45 major US convention cities
- Three rate types: Standard Shows, Advance Shows, Direct Shows
- One-way rates
- Trailer requirement calculation

### 8. Control Panel (Admin/Settings)
From the Control Panel sheet:
- Labor rates by production city (Atlanta, Chicago, Dallas, Las Vegas, LA, Minneapolis, New Orleans, New York, Orlando, Phoenix, Reno, San Diego, San Francisco, Seattle, Washington DC)
- Each city: warehouse rate, fringe %, overhead %, shop cost, markup, sell rate
- Material markup: 1.59x (configurable)
- Buy-outs markup: 3.14x (configurable)
- Graphic substrate pricing tiers (by rush timeline)
- Booth type options: Rental, Purchase, Custom Purchase
- Estimator and AE selection

## UI Requirements
- Clean, modern interface with a sidebar navigation
- Dashboard/home showing recent estimates
- Each module as a separate page/tab
- Responsive — works on tablet and desktop
- Print/export to PDF for client-facing quotes
- Save/load estimates as JSON files (download/upload)
- Dark mode support

## Data Extraction Priority
Extract ALL reference data from the Excel files:
1. Parts catalog (all panel types, sizes, costs from Tabs 1-6)
2. Graphics substrate pricing (from Graphics sheet + Control Panel)
3. Freight rate matrices (all three freight sheets)
4. Labor rates by city (Control Panel)
5. Line of business margin targets (Budget Estimate Sheet3)
6. Rush pricing tiers (Control Panel)

## Important Notes
- The markup on exhibit items is typically 1.7x (from Budget Estimate)
- Labor sell rate varies by city ($80.50 to $96/hour)
- Production days default to 30
- The app should calculate the same numbers the Excel sheets calculate — accuracy is critical
- Include helpful tooltips explaining what each field means (many fields have industry-specific names)
