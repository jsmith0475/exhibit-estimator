/**
 * Core calculation utilities for the Exhibit Estimator.
 * Mirrors the Excel spreadsheet formulas.
 */

export function formatCurrency(val) {
  if (val === null || val === undefined || isNaN(val)) return '$0.00';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
}

export function formatPercent(val) {
  if (val === null || val === undefined || isNaN(val)) return '0%';
  return (val * 100).toFixed(1) + '%';
}

export function formatNumber(val, decimals = 2) {
  if (val === null || val === undefined || isNaN(val)) return '0';
  return Number(val).toFixed(decimals);
}

// Budget calculator
export function calcBudgetLineItem(cost, qty, markup) {
  const unitCost = (cost || 0) * (qty || 0);
  const total = unitCost * (markup || 1);
  return { unitCost, total };
}

export function calcBudgetPerSqFt(totalBudget, sqft) {
  if (!sqft || sqft === 0) return 0;
  return totalBudget / sqft;
}

// Graphics calculator
export function calcGraphicSqFt(widthInches, heightInches) {
  return (widthInches * heightInches) / 144; // convert sq inches to sq feet
}

export function calcGraphicCost(sqft, costPerSF) {
  return sqft * costPerSF;
}

export function calcGraphicSell(sqft, sellPerSF) {
  return sqft * sellPerSF;
}

// Rush pricing lookup
export function getRushMultiplier(daysOut, rushTiers) {
  if (!rushTiers) return 1;
  if (daysOut > 45) return rushTiers.over45days / rushTiers.baseCost;
  if (daysOut >= 30) return rushTiers.days45to30 / rushTiers.baseCost;
  if (daysOut >= 15) return rushTiers.days29to15 / rushTiers.baseCost;
  if (daysOut >= 8) return rushTiers.days15to8 / rushTiers.baseCost;
  if (daysOut >= 4) return rushTiers.days7to4 / rushTiers.baseCost;
  return rushTiers.days3 / rushTiers.baseCost;
}

// Parts estimating
export function calcPartCost(part, qty, laborRate, materialMarkup) {
  const q = qty || 0;
  const substrateCost = (part.substrateCostTotal || 0) * q;
  const fabLabor = (part.fabHours || 0) * laborRate * q;
  const materialCost = substrateCost * (materialMarkup || 1.59);
  const totalCost = materialCost + fabLabor;
  const handlingLabor = (part.totalHandlLabor || 0) * laborRate * q;
  return {
    substrateCost,
    fabLabor,
    materialCost,
    handlingLabor,
    totalCost: totalCost + handlingLabor,
    sellPrice: (part.eachPrice || 0) * q,
    rentalCost: (part.rentalEach || 0) * q,
    weight: (part.weight || 0) * q,
    footage: (part.footage || 0) * q,
  };
}

// Crate cost calculation
export function calcCrateCost(template, qty, laborRate, materialMarkup) {
  const q = qty || 0;
  const matCost = (template.materialCost || 0) * q;
  const markedUpMat = matCost * (materialMarkup || 1.59);
  const laborCost = (template.carpenterHours || 0) * laborRate * q;
  return {
    materialCost: matCost,
    markedUpMaterial: markedUpMat,
    laborCost,
    totalCost: markedUpMat + laborCost,
    weight: (template.weight || 0) * q,
    hours: (template.carpenterHours || 0) * q,
  };
}

// Freight calculation
export function calcFreightCost(oneWayRate, trailerReq) {
  // Rate * trailer requirement factor
  return (oneWayRate || 0) * (trailerReq || 1);
}

// Calculate totals for a single worksheet
export function calcWorksheetTotals(worksheet, settings) {
  const { laborCost, materialMarkup } = settings || {};
  const laborRate = laborCost || 69.54;
  const markup = materialMarkup || 1.59;

  let totalSell = 0, totalCost = 0, totalHours = 0, totalWeight = 0, totalFootage = 0;
  let gemHours = 0;

  const parts = worksheet?.parts || [];
  parts.forEach(part => {
    const calc = calcPartCost(part, part.qty, laborRate, markup);
    totalSell += calc.sellPrice;
    totalCost += calc.totalCost;
    totalHours += (part.fabHours || 0) * (part.qty || 0);
    totalWeight += calc.weight;
    totalFootage += calc.footage;
    gemHours += (part.totalHandlLabor || 0) * (part.qty || 0);
  });

  return {
    totalSell,
    totalCost,
    totalHours,
    totalWeight,
    totalFootage,
    gemHours,
    margin: totalSell > 0 ? (totalSell - totalCost) / totalSell : 0
  };
}

// Production summary aggregation
export function calcProductionSummary(modules, settings) {
  const { laborRate, laborCost, materialMarkup, buyOutsMarkup, productionDays } = settings;
  
  let totalHours = 0;
  let totalMaterialCost = 0;
  let totalGraphicsCost = 0;
  let totalLaborCost = 0;
  let totalSellPrice = 0;
  let totalWeight = 0;
  let departmentHours = {};
  
  modules.forEach(mod => {
    totalHours += mod.hours || 0;
    totalMaterialCost += mod.materialCost || 0;
    totalGraphicsCost += mod.graphicsCost || 0;
    totalLaborCost += mod.laborCost || 0;
    totalSellPrice += mod.sellPrice || 0;
    totalWeight += mod.weight || 0;
    
    if (mod.departmentHours) {
      Object.entries(mod.departmentHours).forEach(([dept, hrs]) => {
        departmentHours[dept] = (departmentHours[dept] || 0) + hrs;
      });
    }
  });
  
  const totalProductionCost = totalMaterialCost + totalGraphicsCost + totalLaborCost;
  const margin = totalSellPrice > 0 ? (totalSellPrice - totalProductionCost) / totalSellPrice : 0;
  
  // Overtime calculations
  const otFactors = [
    { label: '29 Days', factor: productionDays > 29 ? 0 : 0.25 },
    { label: '21 Days', factor: productionDays > 21 ? 0 : 0.5 },
    { label: '14 Days', factor: productionDays > 14 ? 0 : 1.0 },
  ];
  
  const stRate = laborCost;
  const otRate = stRate * 1.5;
  const dtRate = stRate * 2.0;
  
  return {
    totalHours,
    totalMaterialCost,
    totalGraphicsCost,
    totalLaborCost,
    totalProductionCost,
    totalSellPrice,
    totalWeight,
    margin,
    departmentHours,
    overtime: otFactors.map(ot => ({
      ...ot,
      otHours: totalHours * ot.factor,
      otCost: totalHours * ot.factor * otRate,
    })),
    rates: { stRate, otRate, dtRate },
  };
}

// Generate unique ID
export function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}
