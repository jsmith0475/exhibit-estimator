import { calcCrateCost, calcWorksheetTotals } from './calculations';
import controlPanel from '../data/control-panel.json';
import prodSummaryData from '../data/prod-summary.json';

const boothSizes = controlPanel.boothSizes;

// Calculate overhead cost
const calcOverheadCost = ({ construction, fieldServices, graphics, freight }) => {
  const totalProdCost = construction + fieldServices + graphics;
  const totalHours = totalProdCost / 69.54; // Approximate hours based on Chicago rate

  const designHrs = totalHours * 0.03;
  const pmHrs = totalHours * 0.01;
  const detailHrs = totalHours * 0.01;
  const estimatorHrs = totalHours * 0.01;

  const designCost = designHrs * (prodSummaryData.departmentRates?.Design || 81.7);
  const pmCost = pmHrs * (prodSummaryData.departmentRates?.PM || 72.25);
  const detailCost = detailHrs * (prodSummaryData.departmentRates?.Detail || 46.77);
  const estimatorCost = estimatorHrs * (prodSummaryData.departmentRates?.Estimator || 67.5);

  return designCost + pmCost + detailCost + estimatorCost;
};

// Transform estimate into client-safe object with sell prices only
export const toClientView = (estimate, settings) => {
  if (!estimate) return null;

  // Use settings from estimate.settings if not passed separately
  const estSettings = settings || estimate.settings || {};
  const { markup = 0.5 } = estSettings;
  const markupMultiplier = 1 + markup;
  const laborRateData = controlPanel.laborRates.find(r => r.city === (estSettings.productionCity || 'Chicago'));
  const laborCost = laborRateData?.totalCost || 69.54;
  const materialMarkup = estSettings.materialMarkup || 1.59;

  // Transform worksheets (parts)
  const clientWorksheets = [];
  let totalPartsConstruction = 0;

  const worksheets = estimate.worksheets || [];
  worksheets.forEach((ws, index) => {
    if (!ws.parts || ws.parts.length === 0) return;

    const totals = calcWorksheetTotals(ws, { laborCost, materialMarkup });
    const worksheetItems = ws.parts.map(part => ({
      description: part.description,
      qty: part.qty || 0,
      sellPrice: part.eachPrice || 0,
      totalSellPrice: (part.eachPrice || 0) * (part.qty || 0)
    }));

    clientWorksheets.push({
      name: ws.name || `Worksheet ${index + 1}`,
      description: ws.description,
      items: worksheetItems,
      total: totals.totalSell
    });

    totalPartsConstruction += totals.totalSell;
  });

  // Transform budget items (construction)
  const clientBudgetItems = estimate.budgetItems?.map(item => ({
    description: item.description,
    qty: item.qty,
    sellPrice: item.cost * markupMultiplier,
    totalSellPrice: item.cost * item.qty * markupMultiplier
  })) || [];

  // Transform field items (field services)
  const clientFieldItems = estimate.fieldItems?.map(item => ({
    description: item.description,
    qty: item.qty,
    sellPrice: item.cost * markupMultiplier,
    totalSellPrice: item.cost * item.qty * markupMultiplier
  })) || [];

  // Transform graphics
  const clientGraphics = estimate.graphics?.map(item => ({
    description: item.description,
    qty: item.qty,
    sellPrice: item.cost * markupMultiplier,
    totalSellPrice: item.cost * item.qty * markupMultiplier
  })) || [];

  // Transform crates
  const clientCrates = estimate.crates?.map(crate => {
    const crateCostObj = calcCrateCost(crate);
    return {
      description: `${crate.name} (${crate.sizeSlug})`,
      qty: crate.quantity,
      sellPrice: crateCostObj.costPerCrate * markupMultiplier,
      totalSellPrice: crateCostObj.totalCost * markupMultiplier
    };
  }) || [];

  // Calculate overhead
  const constructionTotal = clientBudgetItems.reduce((sum, item) => sum + item.totalSellPrice, 0);
  const fieldServicesTotal = clientFieldItems.reduce((sum, item) => sum + item.totalSellPrice, 0);
  const graphicsTotal = clientGraphics.reduce((sum, item) => sum + item.totalSellPrice, 0);
  const cratesTotal = clientCrates.reduce((sum, item) => sum + item.totalSellPrice, 0);

  const overheadCost = calcOverheadCost({
    construction: constructionTotal / markupMultiplier,
    fieldServices: fieldServicesTotal / markupMultiplier,
    graphics: graphicsTotal / markupMultiplier,
    freight: estimate.freight || 0
  });
  const overheadSellPrice = overheadCost * markupMultiplier;

  // Freight
  const freightSellPrice = (estimate.freight || 0) * markupMultiplier;

  return {
    clientName: estimate.clientName || estimate.client || '',
    showName: estimate.showName || estimate.show || '',
    boothSize: estimate.boothSize,
    city: estSettings.productionCity || estimate.city || '',
    estimator: estSettings.estimator,
    ae: estSettings.ae,
    date: new Date(),
    worksheets: clientWorksheets,
    budgetItems: clientBudgetItems,
    fieldItems: clientFieldItems,
    graphics: clientGraphics,
    crates: clientCrates,
    overhead: overheadSellPrice,
    freight: freightSellPrice,
    partsConstructionTotal: totalPartsConstruction,
    constructionTotal: constructionTotal + totalPartsConstruction,
    fieldServicesTotal,
    graphicsTotal,
    cratesTotal,
    overheadTotal: overheadSellPrice,
    freightTotal: freightSellPrice,
    grandTotal: constructionTotal + totalPartsConstruction + fieldServicesTotal + graphicsTotal + cratesTotal + overheadSellPrice + freightSellPrice
  };
};

// Format date as 'February 27, 2026'
export const formatProposalDate = (date) => {
  const options = { year: 'numeric', month: 'long', day: 'numeric' };
  return new Date(date).toLocaleDateString('en-US', options);
};

// Generate filename for proposal PDF
export const generateProposalFilename = (estimate) => {
  const client = estimate.clientName || estimate.client || 'Client';
  const show = estimate.showName || estimate.show || 'Show';
  const date = new Date().toISOString().slice(0, 10);

  // Clean filename by removing special characters
  const cleanClient = client.replace(/[^a-z0-9]/gi, '_');
  const cleanShow = show.replace(/[^a-z0-9]/gi, '_');

  return `Proposal_${cleanClient}_${cleanShow}_${date}.pdf`;
};

// Calculate section totals
export const calcSectionTotals = (estimate) => {
  const { markup = 0.5 } = estimate.settings || {};
  const markupMultiplier = 1 + markup;

  const construction = estimate.budgetItems?.reduce((sum, item) =>
    sum + (item.cost * item.qty * markupMultiplier), 0) || 0;

  const fieldServices = estimate.fieldItems?.reduce((sum, item) =>
    sum + (item.cost * item.qty * markupMultiplier), 0) || 0;

  const graphics = estimate.graphics?.reduce((sum, item) =>
    sum + (item.cost * item.qty * markupMultiplier), 0) || 0;

  const crates = estimate.crates?.reduce((sum, crate) => {
    const crateCostObj = calcCrateCost(crate);
    return sum + (crateCostObj.totalCost * markupMultiplier);
  }, 0) || 0;

  const freight = (estimate.freight || 0) * markupMultiplier;

  const overhead = calcOverheadCost({
    construction: construction / markupMultiplier,
    fieldServices: fieldServices / markupMultiplier,
    graphics: graphics / markupMultiplier,
    freight: estimate.freight || 0
  }) * markupMultiplier;

  return {
    construction,
    fieldServices,
    graphics,
    crates,
    freight,
    overhead,
    total: construction + fieldServices + graphics + crates + freight + overhead
  };
};

// Get booth dimensions
export const getBoothDimensions = (boothSize) => {
  const booth = boothSizes.find(b => b.name === boothSize);
  return booth ? `${booth.width}' × ${booth.depth}'` : boothSize;
};

// Format currency
export const formatCurrency = (amount) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount);
};