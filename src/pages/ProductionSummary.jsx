import { useMemo } from 'react';
import { Card, PageHeader, Stat, Button } from '../components/UI';
import { formatCurrency, formatNumber, formatPercent, calcPartCost, calcGraphicSqFt, calcCrateCost } from '../utils/calculations';
import { FileText } from 'lucide-react';
import { pdf } from '@react-pdf/renderer';
import ProposalPDF from '../components/ProposalPDF';
import { generateProposalFilename } from '../utils/pdfHelpers';
import controlPanel from '../data/control-panel.json';
import prodSummaryData from '../data/prod-summary.json';

export default function ProductionSummary({ estimate }) {
  if (!estimate) {
    return <div className="text-center py-20"><p className="text-slate-400">Please create or select an estimate from the Dashboard first.</p></div>;
  }

  const laborRateData = controlPanel.laborRates.find(r => r.city === (estimate.settings?.productionCity || 'Chicago'));
  const laborCost = laborRateData?.totalCost || 69.54;
  const laborSellRate = laborRateData?.rate || 93;
  const materialMarkup = estimate.settings?.materialMarkup || 1.59;
  const productionDays = estimate.settings?.productionDays || 30;

  const summary = useMemo(() => {
    const modules = [];

    // Parts (Tabs 1-6)
    const parts = estimate.parts || [];
    let partsHours = 0, partsMaterial = 0, partsSell = 0, partsWeight = 0, partsGemHours = 0;
    parts.forEach(p => {
      const calc = calcPartCost(p, p.qty, laborCost, materialMarkup);
      partsHours += (p.fabHours || 0) * (p.qty || 0);
      partsGemHours += (p.totalHandlLabor || 0) * (p.qty || 0);
      partsMaterial += calc.materialCost;
      partsSell += calc.sellPrice;
      partsWeight += calc.weight;
    });
    if (parts.length > 0) {
      modules.push({
        name: estimate.worksheetName || 'Worksheet 1',
        hours: partsHours,
        materialCost: partsMaterial,
        laborCost: partsHours * laborCost,
        sellPrice: partsSell,
        weight: partsWeight,
        gemHours: partsGemHours,
        departmentHours: { GEM: partsGemHours, Carpenter: 0, Foreman: 0 },
      });
    }

    // Graphics
    const graphics = estimate.graphics || [];
    let gfxCost = 0, gfxSell = 0;
    const rushTier = estimate.graphicsRushTier || 'over45days';
    graphics.forEach(g => {
      const sqft = calcGraphicSqFt(g.width, g.height) * (g.qty || 1);
      const pricing = controlPanel.rushPricing.find(r => r.type === g.substrateType);
      if (pricing) {
        const costPerSF = pricing[rushTier] || pricing.baseCost;
        gfxCost += sqft * costPerSF;
        gfxSell += sqft * costPerSF * 2;
      }
    });
    if (graphics.length > 0) {
      modules.push({
        name: 'Graphics',
        hours: 0,
        materialCost: 0,
        graphicsCost: gfxCost,
        laborCost: 0,
        sellPrice: gfxSell,
        weight: 0,
      });
    }

    // Crates
    const crates = estimate.crates || [];
    let cratesMaterial = 0, cratesLabor = 0, cratesSell = 0, cratesWeight = 0, cratesHours = 0;
    crates.forEach(c => {
      const calc = calcCrateCost(c, c.qty, laborSellRate, materialMarkup);
      const pkgTotal = (c.packagingCost || 0) * (c.qty || 0);
      cratesMaterial += calc.markedUpMaterial + pkgTotal * materialMarkup;
      cratesLabor += calc.laborCost;
      cratesSell += calc.totalCost + pkgTotal * materialMarkup;
      cratesWeight += calc.weight;
      cratesHours += calc.hours;
    });
    if (crates.length > 0) {
      modules.push({
        name: 'Crates',
        hours: cratesHours,
        materialCost: cratesMaterial,
        laborCost: cratesLabor,
        sellPrice: cratesSell,
        weight: cratesWeight,
        departmentHours: { Carpenter: cratesHours },
      });
    }

    // Aggregate
    let totalHours = 0, totalMaterial = 0, totalGraphics = 0, totalLabor = 0, totalSell = 0, totalWeight = 0;
    const deptHours = {};
    modules.forEach(m => {
      totalHours += m.hours || 0;
      totalMaterial += m.materialCost || 0;
      totalGraphics += m.graphicsCost || 0;
      totalLabor += m.laborCost || 0;
      totalSell += m.sellPrice || 0;
      totalWeight += m.weight || 0;
      if (m.departmentHours) {
        Object.entries(m.departmentHours).forEach(([d, h]) => {
          deptHours[d] = (deptHours[d] || 0) + h;
        });
      }
    });

    const totalProdCost = totalMaterial + totalGraphics + totalLabor;
    const margin = totalSell > 0 ? (totalSell - totalProdCost) / totalSell : 0;

    // Design/PM/Detail hours (percentage-based from Excel)
    const designHrs = totalHours * 0.03;
    const pmHrs = totalHours * 0.01;
    const detailHrs = totalHours * 0.01;
    const estimatorHrs = totalHours * 0.01;

    const designCost = designHrs * (prodSummaryData.departmentRates.Design || 81.7);
    const pmCost = pmHrs * (prodSummaryData.departmentRates.PM || 72.25);
    const detailCost = detailHrs * (prodSummaryData.departmentRates.Detail || 46.77);
    const estimatorCost = estimatorHrs * (prodSummaryData.departmentRates.Estimator || 67.5);

    const overhead = {
      design: designCost,
      pm: pmCost,
      detail: detailCost,
      estimator: estimatorCost,
      total: designCost + pmCost + detailCost + estimatorCost,
    };

    const grandTotalCost = totalProdCost + overhead.total;
    const grandTotalSell = totalSell + overhead.total * 1.5; // overhead markup
    const grandMargin = grandTotalSell > 0 ? (grandTotalSell - grandTotalCost) / grandTotalSell : 0;

    // Fees
    const matCostFee = totalMaterial * 0.025;
    const creditCardFee = grandTotalSell * 0.01;
    const commission = grandTotalSell * 0.10;

    // Overtime scenarios
    const stRate = laborCost;
    const otRate = stRate * 1.5;
    const overtime = [
      { label: '29 Days', factor: 0.25, hours: totalHours * 0.25, cost: totalHours * 0.25 * otRate },
      { label: '21 Days', factor: 0.5, hours: totalHours * 0.5, cost: totalHours * 0.5 * otRate },
      { label: '14 Days', factor: 1.0, hours: totalHours * 1.0, cost: totalHours * 1.0 * otRate },
    ];

    return {
      modules, totalHours, totalMaterial, totalGraphics, totalLabor, totalProdCost,
      totalSell, totalWeight, margin, deptHours, overhead, grandTotalCost, grandTotalSell,
      grandMargin, matCostFee, creditCardFee, commission, overtime,
    };
  }, [estimate, laborCost, laborSellRate, materialMarkup, productionDays]);

  async function handleGenerateProposal() {
    const blob = await pdf(
      <ProposalPDF estimate={estimate} settings={estimate.settings} />
    ).toBlob();

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = generateProposalFilename(estimate);
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <PageHeader
        title="Production Summary"
        subtitle={`Auto-generated from all modules • ${estimate.settings?.productionCity || 'Chicago'} • ${productionDays} production days`}
        actions={
          <Button onClick={handleGenerateProposal}>
            <FileText size={16} /> Generate Proposal
          </Button>
        }
      />

      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4 mb-6">
        <Card><Stat label="Total Sell" value={formatCurrency(summary.grandTotalSell)} color="green" /></Card>
        <Card><Stat label="Total Cost" value={formatCurrency(summary.grandTotalCost)} color="yellow" /></Card>
        <Card><Stat label="Margin" value={formatPercent(summary.grandMargin)} color={summary.grandMargin > 0.3 ? 'green' : 'red'} /></Card>
        <Card><Stat label="Total Hours" value={formatNumber(summary.totalHours, 1)} color="blue" /></Card>
        <Card><Stat label="Total Weight" value={formatNumber(summary.totalWeight, 0) + ' lbs'} color="white" /></Card>
        <Card><Stat label="Modules" value={summary.modules.length} color="blue" /></Card>
      </div>

      {/* Module Breakdown */}
      <Card title="Module Breakdown" className="mb-6">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#334155] text-xs text-slate-500 uppercase">
                <th className="py-2 px-3 text-left">Module</th>
                <th className="py-2 px-3 text-right">Hours</th>
                <th className="py-2 px-3 text-right">Shop Material</th>
                <th className="py-2 px-3 text-right">Graphics</th>
                <th className="py-2 px-3 text-right">Prod Labor</th>
                <th className="py-2 px-3 text-right">Prod Cost</th>
                <th className="py-2 px-3 text-right">Sell Price</th>
                <th className="py-2 px-3 text-right">Weight</th>
              </tr>
            </thead>
            <tbody>
              {summary.modules.map((m, i) => (
                <tr key={i} className="border-b border-[#334155]/50 hover:bg-[#334155]/20">
                  <td className="py-2 px-3 font-medium text-slate-200">{m.name}</td>
                  <td className="py-2 px-3 text-right text-slate-300">{formatNumber(m.hours, 1)}</td>
                  <td className="py-2 px-3 text-right text-slate-300">{formatCurrency(m.materialCost)}</td>
                  <td className="py-2 px-3 text-right text-slate-300">{formatCurrency(m.graphicsCost || 0)}</td>
                  <td className="py-2 px-3 text-right text-slate-300">{formatCurrency(m.laborCost)}</td>
                  <td className="py-2 px-3 text-right text-yellow-400">{formatCurrency((m.materialCost || 0) + (m.graphicsCost || 0) + (m.laborCost || 0))}</td>
                  <td className="py-2 px-3 text-right text-green-400 font-medium">{formatCurrency(m.sellPrice)}</td>
                  <td className="py-2 px-3 text-right text-slate-400">{formatNumber(m.weight, 0)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#475569] font-semibold">
                <td className="py-2 px-3 text-slate-400">Production Totals</td>
                <td className="py-2 px-3 text-right text-slate-200">{formatNumber(summary.totalHours, 1)}</td>
                <td className="py-2 px-3 text-right text-slate-200">{formatCurrency(summary.totalMaterial)}</td>
                <td className="py-2 px-3 text-right text-slate-200">{formatCurrency(summary.totalGraphics)}</td>
                <td className="py-2 px-3 text-right text-slate-200">{formatCurrency(summary.totalLabor)}</td>
                <td className="py-2 px-3 text-right text-yellow-400">{formatCurrency(summary.totalProdCost)}</td>
                <td className="py-2 px-3 text-right text-green-400">{formatCurrency(summary.totalSell)}</td>
                <td className="py-2 px-3 text-right text-slate-200">{formatNumber(summary.totalWeight, 0)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        {/* Overhead Costs */}
        <Card title="Overhead / Management Costs">
          <div className="space-y-3">
            {[
              { label: 'Design', cost: summary.overhead.design, rate: prodSummaryData.departmentRates.Design },
              { label: 'Project Management', cost: summary.overhead.pm, rate: prodSummaryData.departmentRates.PM },
              { label: 'Detail/CAD', cost: summary.overhead.detail, rate: prodSummaryData.departmentRates.Detail },
              { label: 'Estimator', cost: summary.overhead.estimator, rate: prodSummaryData.departmentRates.Estimator },
            ].map((item, i) => (
              <div key={i} className="flex justify-between items-center py-1 border-b border-[#334155]/50">
                <span className="text-sm text-slate-300">{item.label} <span className="text-xs text-slate-500">@ {formatCurrency(item.rate)}/hr</span></span>
                <span className="text-sm font-medium text-slate-200">{formatCurrency(item.cost)}</span>
              </div>
            ))}
            <div className="flex justify-between items-center pt-2 border-t border-[#475569] font-semibold">
              <span className="text-slate-200">Total Overhead</span>
              <span className="text-yellow-400">{formatCurrency(summary.overhead.total)}</span>
            </div>
          </div>
        </Card>

        {/* Fees & Adjustments */}
        <Card title="Fees & Adjustments">
          <div className="space-y-3">
            <div className="flex justify-between items-center py-1 border-b border-[#334155]/50">
              <span className="text-sm text-slate-300">2.5% Material Cost</span>
              <span className="text-sm text-slate-200">{formatCurrency(summary.matCostFee)}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-[#334155]/50">
              <span className="text-sm text-slate-300">1% Credit Card Fee</span>
              <span className="text-sm text-slate-200">{formatCurrency(summary.creditCardFee)}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-[#334155]/50">
              <span className="text-sm text-slate-300">10% Sales Commission</span>
              <span className="text-sm text-slate-200">{formatCurrency(summary.commission)}</span>
            </div>
            <div className="flex justify-between items-center pt-2 border-t border-[#475569] font-semibold">
              <span className="text-slate-200">Grand Total Cost</span>
              <span className="text-yellow-400">{formatCurrency(summary.grandTotalCost)}</span>
            </div>
            <div className="flex justify-between items-center font-semibold">
              <span className="text-slate-200">Grand Total Sell</span>
              <span className="text-green-400">{formatCurrency(summary.grandTotalSell)}</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Overtime Scenarios */}
      <Card title="Overtime Labor Scenarios">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#334155] text-xs text-slate-500 uppercase">
                <th className="py-2 px-3 text-left">Schedule</th>
                <th className="py-2 px-3 text-right">OT Factor</th>
                <th className="py-2 px-3 text-right">OT Hours</th>
                <th className="py-2 px-3 text-right">OT Cost</th>
                <th className="py-2 px-3 text-right">Total w/ OT</th>
              </tr>
            </thead>
            <tbody>
              {summary.overtime.map((ot, i) => (
                <tr key={i} className="border-b border-[#334155]/50">
                  <td className="py-2 px-3 text-slate-200">{ot.label} Production</td>
                  <td className="py-2 px-3 text-right text-slate-300">{(ot.factor * 100)}%</td>
                  <td className="py-2 px-3 text-right text-slate-300">{formatNumber(ot.hours, 1)}</td>
                  <td className="py-2 px-3 text-right text-yellow-400">{formatCurrency(ot.cost)}</td>
                  <td className="py-2 px-3 text-right text-red-400 font-medium">{formatCurrency(summary.grandTotalCost + ot.cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
