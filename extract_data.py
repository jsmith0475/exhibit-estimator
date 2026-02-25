#!/usr/bin/env python3
"""Extract reference data from Excel files into JSON for the Exhibit Estimator app."""

import json
import openpyxl
from pathlib import Path

OUT = Path("src/data")
OUT.mkdir(parents=True, exist_ok=True)

def safe(v):
    """Make value JSON-serializable."""
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return round(v, 6) if isinstance(v, float) else v
    return str(v).strip()

# ─── Budget Estimate ───────────────────────────────────────────────
wb_budget = openpyxl.load_workbook("data-budget-estimate.xlsx", data_only=True)

# Budget line items (template from Sheet1)
ws = wb_budget["Sheet1"]
budget_construction_items = []
row = 13
while row <= 52:
    item_num = ws.cell(row=row, column=1).value
    desc = ws.cell(row=row, column=2).value
    cost = ws.cell(row=row, column=3).value
    qty = ws.cell(row=row, column=4).value
    unit_cost = ws.cell(row=row, column=5).value
    markup = ws.cell(row=row, column=6).value
    total = ws.cell(row=row, column=7).value
    if desc and str(desc).strip():
        detail_row = row + 1
        detail = ws.cell(row=detail_row, column=2).value
        budget_construction_items.append({
            "item": safe(item_num),
            "description": safe(desc),
            "detail": safe(detail) if detail and str(detail).strip() and not str(detail).startswith("Sub-total") else None,
            "defaultCost": safe(cost),
            "defaultQty": safe(qty),
            "defaultMarkup": safe(markup),
            "taxCategory": safe(ws.cell(row=row, column=10).value),
        })
    row += 2

budget_field_items = []
row = 62
while row <= 77:
    item_num = ws.cell(row=row, column=1).value
    desc = ws.cell(row=row, column=2).value
    cost = ws.cell(row=row, column=3).value
    qty = ws.cell(row=row, column=4).value
    markup = ws.cell(row=row, column=6).value
    if desc and str(desc).strip():
        detail = ws.cell(row=row+1, column=2).value
        budget_field_items.append({
            "item": safe(item_num),
            "description": safe(desc),
            "detail": safe(detail) if detail and str(detail).strip() else None,
            "defaultCost": safe(cost),
            "defaultQty": safe(qty),
            "defaultMarkup": safe(markup),
            "taxCategory": safe(ws.cell(row=row, column=10).value),
        })
    row += 2

# Sample thumbnail budget template
ws = wb_budget["Sample"]
sample_construction = []
row = 14
while row <= 42:
    desc = ws.cell(row=row, column=2).value
    if desc and str(desc).strip():
        sample_construction.append({
            "item": safe(ws.cell(row=row, column=1).value),
            "description": safe(desc),
            "defaultQty": safe(ws.cell(row=row, column=3).value),
            "defaultUnitCost": safe(ws.cell(row=row, column=4).value),
        })
    row += 2

sample_field = []
for row in range(51, 75, 2):
    desc = ws.cell(row=row, column=2).value
    if desc and str(desc).strip():
        sample_field.append({
            "item": safe(ws.cell(row=row, column=1).value),
            "description": safe(desc),
        })

# LOB Margin targets from Sheet3
ws = wb_budget["Sheet3"]
margin_targets = {
    "program": safe(ws.cell(2, 2).value),
    "priority": safe(ws.cell(3, 2).value),
    "lobType": safe(ws.cell(5, 2).value),
    "lob": {}
}
for row in range(6, 13):
    name = safe(ws.cell(row, 1).value)
    val = safe(ws.cell(row, 2).value)
    if name and val:
        margin_targets["lob"][name] = val

budget_data = {
    "constructionItems": budget_construction_items,
    "fieldItems": budget_field_items,
    "sampleConstruction": sample_construction,
    "sampleField": sample_field,
    "marginTargets": margin_targets,
}
with open(OUT / "budget.json", "w") as f:
    json.dump(budget_data, f, indent=2)
print(f"✓ budget.json ({len(budget_construction_items)} construction + {len(budget_field_items)} field items)")

# ─── Estimating Sheet ──────────────────────────────────────────────
wb_est = openpyxl.load_workbook("data-estimating-sheet.xlsx", data_only=True)

# Parts catalog from tabs 1-6 (they share the same structure)
# We extract from Tab 1 as the reference catalog
ws = wb_est["1"]

parts = []
current_category = ""
current_subcategory = ""

for row in range(18, 500):
    qty_cell = ws.cell(row=row, column=1).value
    desc = ws.cell(row=row, column=2).value
    sub_desc = ws.cell(row=row, column=3).value
    each_price = ws.cell(row=row, column=7).value
    sku = ws.cell(row=row, column=9).value
    substrate_raw = ws.cell(row=row, column=10).value
    substrate_total = ws.cell(row=row, column=11).value
    matl_markup = ws.cell(row=row, column=12).value
    fab_hrs = ws.cell(row=row, column=13).value
    fab_labor = ws.cell(row=row, column=14).value
    use_rate = ws.cell(row=row, column=15).value
    panel_use_cost = ws.cell(row=row, column=16).value
    gem_use_cost = ws.cell(row=row, column=17).value
    gem_use_rental = ws.cell(row=row, column=18).value
    gem_hndl = ws.cell(row=row, column=19).value
    sub_hndl = ws.cell(row=row, column=20).value
    total_hndl = ws.cell(row=row, column=21).value
    rental_each = ws.cell(row=row, column=22).value
    markup = ws.cell(row=row, column=23).value
    footage = ws.cell(row=row, column=27).value
    weight = ws.cell(row=row, column=30).value
    purchase_cost = ws.cell(row=row, column=33).value

    if desc and not each_price and not substrate_raw:
        # Category/section header
        d = str(desc).strip()
        if d and not d.startswith("•") and d != " ":
            if sub_desc:
                current_category = d
                current_subcategory = str(sub_desc).strip()
            else:
                current_category = d
                current_subcategory = ""
        continue

    if desc and (each_price is not None or substrate_raw is not None):
        parts.append({
            "description": safe(desc),
            "category": current_category,
            "subcategory": current_subcategory,
            "sku": safe(sku),
            "eachPrice": safe(each_price),
            "substrateRawCost": safe(substrate_raw),
            "substrateCostTotal": safe(substrate_total),
            "materialMarkup": safe(matl_markup),
            "fabHours": safe(fab_hrs),
            "fabLaborCost": safe(fab_labor),
            "useRate": safe(use_rate),
            "panelUseCost": safe(panel_use_cost),
            "gemUseCost": safe(gem_use_cost),
            "gemUseRental": safe(gem_use_rental),
            "gemHandlLabor": safe(gem_hndl),
            "subHandlLabor": safe(sub_hndl),
            "totalHandlLabor": safe(total_hndl),
            "rentalEach": safe(rental_each),
            "markup": safe(markup),
            "footage": safe(footage),
            "weight": safe(weight),
            "purchaseCost": safe(purchase_cost),
        })

with open(OUT / "parts-catalog.json", "w") as f:
    json.dump(parts, f, indent=2)
print(f"✓ parts-catalog.json ({len(parts)} parts)")

# ─── Graphics Substrates & Materials ─────────────────────────────
ws = wb_est["Graphics"]

graphics_substrates = []
for row in range(11, 32):
    substrate_type = ws.cell(row=row, column=5).value
    cost_per_sf = ws.cell(row=row, column=8).value
    sell_per_sf = ws.cell(row=row, column=9).value
    if substrate_type and cost_per_sf:
        graphics_substrates.append({
            "type": safe(substrate_type),
            "costPerSF": safe(cost_per_sf),
            "sellPerSF": safe(sell_per_sf),
        })

graphics_materials = []
for row in range(34, 120):
    desc = ws.cell(row=row, column=2).value
    cost = ws.cell(row=row, column=7).value
    if desc and cost and str(desc).strip():
        graphics_materials.append({
            "description": safe(desc),
            "costEach": safe(cost),
        })

with open(OUT / "graphics.json", "w") as f:
    json.dump({"substrates": graphics_substrates, "materials": graphics_materials}, f, indent=2)
print(f"✓ graphics.json ({len(graphics_substrates)} substrates, {len(graphics_materials)} materials)")

# ─── Crates ──────────────────────────────────────────────────────
ws = wb_est["Crates"]

crate_types = []
# Parse crate templates - each has a size, material cost, labor hours pattern
# Custom Skid
crate_templates = [
    {"name": "Custom Skid 48\" x 96\"", "materialCost": 50, "packagingCost": 50, "carpenterHours": 1, "weight": 50},
    {"name": "Open Crate / Stack Rack", "materialCost": 100, "packagingCost": 50, "carpenterHours": 1, "weight": 100},
    {"name": "Standard Stack Rack 38\" x 92\" x 4' Legs", "materialCost": 275, "packagingCost": 50, "carpenterHours": 1, "weight": 150},
    {"name": "Standard Stack Rack 45\" x 92\" x 4' Legs", "materialCost": 325, "packagingCost": 50, "carpenterHours": 1.5, "weight": 175},
    {"name": "Class A Crate 48\" x 48\" x 96\"", "materialCost": 450, "packagingCost": 75, "carpenterHours": 2, "weight": 200},
    {"name": "Class A Crate 48\" x 96\" x 96\"", "materialCost": 650, "packagingCost": 100, "carpenterHours": 3, "weight": 300},
    {"name": "Class A Crate 48\" x 48\" x 48\"", "materialCost": 350, "packagingCost": 50, "carpenterHours": 1.5, "weight": 150},
]

# Try to read actual crate data from the sheet
actual_crates = []
row = 24
while row < 120:
    size_item = ws.cell(row=row, column=2).value
    mat_cost = ws.cell(row=row, column=3).value
    if size_item and mat_cost and str(size_item).strip() not in ["Packaging Materials", "Total Weight", ""]:
        name = safe(size_item)
        cost = safe(mat_cost)
        # Look for carpenter hours
        hrs = ws.cell(row=row, column=7).value
        pkg_row = row + 1
        pkg_cost = ws.cell(row=pkg_row, column=3).value
        weight_row = row + 7  # approximate
        actual_crates.append({
            "name": name,
            "materialCost": safe(cost),
            "carpenterHours": safe(hrs) if hrs else 1,
        })
    row += 1

with open(OUT / "crates.json", "w") as f:
    json.dump({"templates": crate_templates, "rawData": actual_crates}, f, indent=2)
print(f"✓ crates.json ({len(crate_templates)} templates)")

# ─── Control Panel / Labor Rates ─────────────────────────────────
ws = wb_est["Control Panel"]

labor_rates = []
for row in range(4, 19):
    city = ws.cell(row=row, column=7).value
    if not city:
        continue
    labor_rates.append({
        "city": safe(city),
        "warehouse": safe(ws.cell(row=row, column=8).value),
        "fringePercent": safe(ws.cell(row=row, column=9).value),
        "fringeDollar": safe(ws.cell(row=row, column=10).value),
        "ohPercent": safe(ws.cell(row=row, column=11).value),
        "ohDollar": safe(ws.cell(row=row, column=12).value),
        "shopCost": safe(ws.cell(row=row, column=13).value),
        "costSeasonAdj": safe(ws.cell(row=row, column=14).value),
        "totalCost": safe(ws.cell(row=row, column=15).value),
        "markup": safe(ws.cell(row=row, column=16).value),
        "rate": safe(ws.cell(row=row, column=17).value),
        "seasonalAdjust": safe(ws.cell(row=row, column=18).value),
        "shopSellRate": safe(ws.cell(row=row, column=19).value),
    })

# Graphics rush pricing tiers
rush_pricing = []
for row in range(4, 28):
    gtype = ws.cell(row=row, column=21).value  # U col
    base = ws.cell(row=row, column=22).value  # V col
    if not gtype or not base:
        continue
    rush_pricing.append({
        "type": safe(gtype),
        "baseCost": safe(base),
        "over45days": safe(ws.cell(row=row, column=23).value),
        "days45to30": safe(ws.cell(row=row, column=24).value),
        "days29to15": safe(ws.cell(row=row, column=25).value),
        "days15to8": safe(ws.cell(row=row, column=26).value),
        "days7to4": safe(ws.cell(row=row, column=27).value),
        "days3": safe(ws.cell(row=row, column=28).value),
    })

# Booth types
booth_types = []
for row in range(28, 34):
    bt = ws.cell(row=row, column=3).value
    if bt and str(bt).strip():
        booth_types.append(safe(bt))

# Booth sizes
booth_sizes = []
for row in range(40, 118):
    size = ws.cell(row=row, column=3).value
    sqft = ws.cell(row=row, column=4).value
    trailer = ws.cell(row=row, column=5).value
    if size and sqft:
        booth_sizes.append({
            "size": safe(size),
            "sqft": safe(sqft),
            "trailerReq": safe(trailer),
        })

# Show locations (destinations)
show_locations = []
for row in range(40, 87):
    loc = ws.cell(row=row, column=7).value
    col = ws.cell(row=row, column=8).value
    if loc and str(loc).strip():
        show_locations.append({
            "location": safe(loc),
            "column": safe(col),
        })

# AE and Estimator lists
ae_list = []
for row in range(1, 20):
    v = ws.cell(row=row, column=1).value
    if v and str(v).strip() and v != "Select AE Here":
        ae_list.append(safe(v))

estimator_list = []
for row in range(1, 20):
    v = ws.cell(row=row, column=3).value
    if v and str(v).strip() and v != "Select Estimator Here":
        estimator_list.append(safe(v))

# Trailer requirements
trailer_options = []
for row in range(39, 70):
    v = ws.cell(row=row, column=11).value
    if v is not None and isinstance(v, (int, float)):
        trailer_options.append(safe(v))

control_panel = {
    "laborRates": labor_rates,
    "rushPricing": rush_pricing,
    "boothTypes": booth_types,
    "boothSizes": booth_sizes,
    "showLocations": show_locations,
    "aeList": ae_list,
    "estimatorList": estimator_list,
    "trailerOptions": sorted(list(set(trailer_options))),
    "defaults": {
        "materialMarkup": 1.59,
        "buyOutsMarkup": 3.14,
        "productionDays": 30,
        "defaultMarkup": 1.7,
        "fieldServicesMarkup": 1.3,
    }
}

with open(OUT / "control-panel.json", "w") as f:
    json.dump(control_panel, f, indent=2)
print(f"✓ control-panel.json ({len(labor_rates)} cities, {len(rush_pricing)} graphic types)")

# ─── Freight Matrices ────────────────────────────────────────────
def extract_freight(sheet_name, label):
    ws = wb_est[sheet_name]
    # Get destination cities from row 2
    destinations = []
    for cell in ws[2]:
        if cell.value and cell.column > 3:
            destinations.append({"col": cell.column, "city": safe(cell.value)})
    
    # Get origin rows
    origins = []
    for row in range(3, 18):
        origin_name = None
        origin_code = None
        for col in [1, 2, 3]:
            v = ws.cell(row=row, column=col).value
            if v and str(v).strip():
                if "Loc" in str(v):
                    origin_code = safe(v)
                elif str(v).strip() not in ["ORIGINATION (Manufacturing Location)"]:
                    origin_name = safe(v)
        
        if origin_code:
            rates = {}
            for dest in destinations:
                rate = ws.cell(row=row, column=dest["col"]).value
                if rate and isinstance(rate, (int, float)) and rate > 0:
                    rates[dest["city"]] = safe(rate)
            origins.append({
                "name": origin_name or origin_code,
                "code": origin_code,
                "rates": rates,
            })
    
    return {"type": label, "destinations": [d["city"] for d in destinations], "origins": origins}

freight_standard = extract_freight("Freight  Shows", "Standard Shows")
freight_advance = extract_freight("Freight Shows ADVANCE", "Advance Shows")
freight_direct = extract_freight("Freight Shows DIRECT", "Direct Shows")

with open(OUT / "freight.json", "w") as f:
    json.dump({
        "standard": freight_standard,
        "advance": freight_advance,
        "direct": freight_direct,
    }, f, indent=2)
print(f"✓ freight.json (3 matrices, {len(freight_standard['destinations'])} destinations, {len(freight_standard['origins'])} origins)")

# ─── Prod Summary template ─────────────────────────────────────
prod_summary = {
    "departments": ["Design", "PM", "Detail", "Foreman", "Carpenter", "GEM", "CNC", "Metal", "Paint", "Electrical", "Graphics Mgr", "Graphics", "Warehouse"],
    "costCategories": ["Shop Materials", "Graphics", "Rush Buy-Outs", "Production Labor", "Design", "Detail", "PM", "AM/Estimator", "GEM", "Rush Labor", "Buy-Outs"],
    "overtimeSchedules": [
        {"label": "29 Days", "factor": 0.25},
        {"label": "21 Days", "factor": 0.5},
        {"label": "14 Days", "factor": 1.0},
    ],
    "feeDefaults": {
        "materialCostPercent": 0.025,
        "creditCardFeePercent": 0.01,
        "commissionPercent": 0.10,
        "tAndE": 0,
    },
    "departmentRates": {
        "Design": 81.70,
        "Detail": 46.77,
        "PM": 72.25,
        "AM": 60.10,
        "Estimator": 67.50,
    }
}

with open(OUT / "prod-summary.json", "w") as f:
    json.dump(prod_summary, f, indent=2)
print("✓ prod-summary.json")

print("\n✅ All data extracted successfully!")
