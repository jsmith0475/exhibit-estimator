import { useMemo, useState } from 'react';
import { Card, PageHeader, Stat, Button, Input } from '../components/UI';
import { formatCurrency, formatNumber, formatPercent, calcWorksheetTotals, calcGraphicSqFt, calcCrateCost } from '../utils/calculations';
import { FileText, ChevronDown, ChevronUp } from 'lucide-react';
import { pdf } from '@react-pdf/renderer';
import ProposalPDF from '../components/ProposalPDF';
import { generateProposalFilename } from '../utils/pdfHelpers';
import { saveEstimate } from '../utils/storage';
import { useAuth } from '@clerk/clerk-react';
import controlPanel from '../data/control-panel.json';
import prodSummaryData from '../data/prod-summary.json';

export default function ProductionSummary({ estimate, setEstimate }) {
  const { getToken } = useAuth();
  const [multiYearExpanded, setMultiYearExpanded] = useState(false);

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

    // Process each worksheet
    const worksheets = estimate.worksheets || [];
    worksheets.forEach((ws, index) => {
      if (!ws.parts || ws.parts.length === 0) return;

      const totals = calcWorksheetTotals(ws, {
        laborCost: laborCost,
        materialMarkup: materialMarkup
      });

      if (totals.totalSell > 0) {
        modules.push({
          name: ws.name || `Worksheet ${index + 1}`,
          description: ws.description,
          hours: totals.totalHours,
          materialCost: totals.totalCost - (totals.totalHours * laborCost),
          laborCost: totals.totalHours * laborCost,
          sellPrice: totals.totalSell,
          weight: totals.totalWeight,
          gemHours: totals.gemHours,
          departmentHours: { GEM: totals.gemHours, Carpenter: 0, Foreman: 0 },
        });
      }
    });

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
    modules.forEach(mod => {
      totalHours += mod.hours || 0;
      totalMaterial += mod.materialCost || 0;
      totalGraphics += mod.graphicsCost || 0;
      totalLabor += mod.laborCost || 0;
      totalSell += mod.sellPrice || 0;
      totalWeight += mod.weight || 0;
      if (mod.departmentHours) {
        Object.entries(mod.departmentHours).forEach(([dept, hrs]) => {
          deptHours[dept] = (deptHours[dept] || 0) + hrs;
        });
      }
    });

    const totalCost = totalMaterial + totalGraphics + totalLabor;
    const margin = totalSell > 0 ? (totalSell - totalCost) / totalSell : 0;

    const addFreight = estimate.settings?.includeFreight && estimate.freight;
    const addCrates = crates.length > 0;
    if (addFreight) {
      const f = estimate.freight;
      const routeTotal = ((f.oneWayRate || 0) * (f.trailerReq || 1) * (f.numShipments || 1)) + ((f.returnRate || 0) * (f.returnTrailerReq || 1) * (f.numReturns || 1));
      totalSell += routeTotal;
    }

    const ot = productionDays > 29 ? 0 : productionDays > 21 ? 0.25 : productionDays > 14 ? 0.5 : 1.0;
    const otHours = totalHours * ot;
    const dtHours = productionDays > 14 ? 0 : totalHours * 0.2;
    const stCost = totalHours * laborCost;
    const otCost = otHours * laborCost * 1.5;
    const dtCost = dtHours * laborCost * 2.0;

    return { modules, totalHours, totalMaterial, totalGraphics, totalLabor, totalSell, totalWeight, margin, deptHours, otHours, dtHours, stCost, otCost, dtCost, totalCost };
  }, [estimate, laborCost, laborSellRate, materialMarkup, productionDays]);

  const hasData = summary.modules.length > 0;

  const handleDownloadPDF = async () => {
    const doc = <ProposalPDF estimate={estimate} />;
    const blob = await pdf(doc).toBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = generateProposalFilename(estimate);
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <PageHeader
        title="Production Summary"
        subtitle="Comprehensive roll-up of all estimate modules"
      />

      {/* Job Info */}
      <Card className="mb-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <p className="text-xs font-medium text-slate-400 mb-1">Job Number</p>
            <p className="text-sm text-slate-200">{estimate.settings?.jobNumber || '—'}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400 mb-1">Version</p>
            <p className="text-sm text-slate-200">Version {estimate.settings?.version || 1}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400 mb-1">Client</p>
            <p className="text-sm text-slate-200">{estimate.clientName || '—'}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400 mb-1">Show</p>
            <p className="text-sm text-slate-200">{estimate.showName || '—'}</p>
          </div>
        </div>
      </Card>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <Card>
          <Stat label="Total Sell" value={formatCurrency(summary.totalSell)} color="green" />
        </Card>
        <Card>
          <Stat label="Total Cost" value={formatCurrency(summary.totalCost)} color="yellow" />
        </Card>
        <Card>
          <Stat label="Margin" value={formatPercent(summary.margin)} color={summary.margin > 0.3 ? 'green' : 'red'} />
        </Card>
        <Card>
          <Stat label="Total Hours" value={formatNumber(summary.totalHours, 0)} color="blue" />
        </Card>
        <Card>
          <Stat label="Weight (lbs)" value={formatNumber(summary.totalWeight, 0)} color="white" />
        </Card>
      </div>

      {/* Modules Table */}
      <Card title="Module Breakdown" className="mb-6">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#334155] text-xs text-slate-500 uppercase">
                <th className="py-2 px-3 text-left">Module</th>
                <th className="py-2 px-3 text-right">Hours</th>
                <th className="py-2 px-3 text-right">Materials</th>
                <th className="py-2 px-3 text-right">Graphics</th>
                <th className="py-2 px-3 text-right">Labor</th>
                <th className="py-2 px-3 text-right">Sell Price</th>
                <th className="py-2 px-3 text-right">Weight</th>
                <th className="py-2 px-3 text-right">Margin</th>
              </tr>
            </thead>
            <tbody>
              {summary.modules.map((mod, i) => {
                const modCost = (mod.materialCost || 0) + (mod.graphicsCost || 0) + (mod.laborCost || 0);
                const modMargin = mod.sellPrice > 0 ? (mod.sellPrice - modCost) / mod.sellPrice : 0;
                return (
                  <tr key={i} className="border-b border-[#334155]/50 hover:bg-[#334155]/20">
                    <td className="py-2 px-3">
                      <p className="text-slate-200">{mod.name}</p>
                      {mod.description && <p className="text-xs text-slate-500">{mod.description}</p>}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-300">{formatNumber(mod.hours, 0)}</td>
                    <td className="py-2 px-3 text-right text-slate-300">{formatCurrency(mod.materialCost)}</td>
                    <td className="py-2 px-3 text-right text-slate-300">{formatCurrency(mod.graphicsCost || 0)}</td>
                    <td className="py-2 px-3 text-right text-slate-300">{formatCurrency(mod.laborCost)}</td>
                    <td className="py-2 px-3 text-right text-green-400 font-medium">{formatCurrency(mod.sellPrice)}</td>
                    <td className="py-2 px-3 text-right text-slate-300">{formatNumber(mod.weight, 0)}</td>
                    <td className="py-2 px-3 text-right">
                      <span className={modMargin > 0.3 ? 'text-green-400' : 'text-red-400'}>
                        {formatPercent(modMargin)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {hasData && (
              <tfoot>
                <tr className="border-t-2 border-[#475569] font-semibold">
                  <td className="py-2 px-3 text-slate-400">Grand Total</td>
                  <td className="py-2 px-3 text-right text-slate-200">{formatNumber(summary.totalHours, 0)}</td>
                  <td className="py-2 px-3 text-right text-slate-200">{formatCurrency(summary.totalMaterial)}</td>
                  <td className="py-2 px-3 text-right text-slate-200">{formatCurrency(summary.totalGraphics)}</td>
                  <td className="py-2 px-3 text-right text-slate-200">{formatCurrency(summary.totalLabor)}</td>
                  <td className="py-2 px-3 text-right text-green-400">{formatCurrency(summary.totalSell)}</td>
                  <td className="py-2 px-3 text-right text-slate-200">{formatNumber(summary.totalWeight, 0)}</td>
                  <td className="py-2 px-3 text-right">
                    <span className={summary.margin > 0.3 ? 'text-green-400' : 'text-red-400'}>
                      {formatPercent(summary.margin)}
                    </span>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
          {!hasData && (
            <div className="text-center py-12 text-slate-500">
              <p>No data to display</p>
              <p className="text-xs mt-1">Add parts, graphics, or crates to see the summary</p>
            </div>
          )}
        </div>
      </Card>

      {/* Department Hours */}
      {hasData && Object.keys(summary.deptHours).length > 0 && (
        <Card title="Department Hours" className="mb-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Object.entries(summary.deptHours).map(([dept, hrs]) => (
              <div key={dept} className="bg-[#334155] rounded-lg p-3">
                <p className="text-xs text-slate-500 uppercase mb-1">{dept}</p>
                <p className="text-xl font-semibold text-slate-200">{formatNumber(hrs, 0)} hrs</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Overtime Analysis */}
      {hasData && productionDays < 30 && (
        <Card title="Overtime Analysis" className="mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-[#334155] rounded-lg p-4">
              <p className="text-sm text-slate-400 mb-1">Straight Time</p>
              <p className="text-lg text-slate-200">{formatNumber(summary.totalHours, 0)} hrs @ {formatCurrency(laborCost)}/hr</p>
              <p className="text-xl font-semibold text-green-400">{formatCurrency(summary.stCost)}</p>
            </div>
            {summary.otHours > 0 && (
              <div className="bg-[#334155] rounded-lg p-4">
                <p className="text-sm text-slate-400 mb-1">Overtime (1.5x)</p>
                <p className="text-lg text-slate-200">{formatNumber(summary.otHours, 0)} hrs @ {formatCurrency(laborCost * 1.5)}/hr</p>
                <p className="text-xl font-semibold text-yellow-400">{formatCurrency(summary.otCost)}</p>
              </div>
            )}
            {summary.dtHours > 0 && (
              <div className="bg-[#334155] rounded-lg p-4">
                <p className="text-sm text-slate-400 mb-1">Double Time (2x)</p>
                <p className="text-lg text-slate-200">{formatNumber(summary.dtHours, 0)} hrs @ {formatCurrency(laborCost * 2)}/hr</p>
                <p className="text-xl font-semibold text-red-400">{formatCurrency(summary.dtCost)}</p>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Multi-Year Pricing */}
      {hasData && (
        <Card
          title={
            <div className="flex items-center justify-between">
              <span>Multi-Year Pricing</span>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={estimate.settings?.multiYear?.enabled || false}
                    onChange={async (e) => {
                      const updated = {
                        ...estimate,
                        settings: {
                          ...estimate.settings,
                          multiYear: {
                            ...estimate.settings?.multiYear,
                            enabled: e.target.checked
                          }
                        }
                      };
                      setEstimate(updated);
                      await saveEstimate(updated, getToken);
                    }}
                    className="w-4 h-4 bg-slate-700 border-slate-600 rounded text-blue-500 focus:ring-blue-500 focus:ring-offset-slate-800"
                  />
                  <span className="text-sm text-slate-300">Enable Multi-Year</span>
                </label>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setMultiYearExpanded(!multiYearExpanded)}
                >
                  {multiYearExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </Button>
              </div>
            </div>
          }
          className="mb-6"
        >
          {(estimate.settings?.multiYear?.enabled || multiYearExpanded) && (
            <>
              {estimate.settings?.multiYear?.enabled && (
                <div className="mb-4 grid grid-cols-3 gap-4">
                  {[0, 1, 2].map((yearIndex) => (
                    <div key={yearIndex} className="flex items-center gap-2">
                      <label className="text-sm text-slate-400 whitespace-nowrap">
                        Year {yearIndex + 1} Discount:
                      </label>
                      <Input
                        type="number"
                        value={estimate.settings?.multiYear?.discounts?.[yearIndex] || 0}
                        onChange={async (e) => {
                          const discounts = [...(estimate.settings?.multiYear?.discounts || [0, 5, 10])];
                          discounts[yearIndex] = parseFloat(e.target.value) || 0;
                          const updated = {
                            ...estimate,
                            settings: {
                              ...estimate.settings,
                              multiYear: {
                                ...estimate.settings?.multiYear,
                                discounts
                              }
                            }
                          };
                          setEstimate(updated);
                          await saveEstimate(updated, getToken);
                        }}
                        className="w-20"
                        min="0"
                        max="100"
                        step="1"
                      />
                      <span className="text-sm text-slate-500">%</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-[#475569]">
                      <th className="text-left py-2 px-3 text-xs font-medium text-slate-500 uppercase">Year</th>
                      <th className="text-right py-2 px-3 text-xs font-medium text-slate-500 uppercase">Base Price</th>
                      <th className="text-right py-2 px-3 text-xs font-medium text-slate-500 uppercase">Discount</th>
                      <th className="text-right py-2 px-3 text-xs font-medium text-slate-500 uppercase">Final Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[0, 1, 2].map((yearIndex) => {
                      const discount = estimate.settings?.multiYear?.discounts?.[yearIndex] || 0;
                      const basePrice = summary.totalSell;
                      const finalPrice = basePrice * (1 - discount / 100);
                      return (
                        <tr key={yearIndex} className="border-b border-[#334155]">
                          <td className="py-2 px-3 text-slate-300">Year {yearIndex + 1}</td>
                          <td className="py-2 px-3 text-right text-slate-300">{formatCurrency(basePrice)}</td>
                          <td className="py-2 px-3 text-right text-slate-400">{discount}%</td>
                          <td className="py-2 px-3 text-right text-green-400 font-medium">{formatCurrency(finalPrice)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-[#475569] font-semibold">
                      <td className="py-2 px-3 text-slate-400">3-Year Total</td>
                      <td className="py-2 px-3 text-right text-slate-300">{formatCurrency(summary.totalSell * 3)}</td>
                      <td className="py-2 px-3 text-right text-slate-400">
                        {formatCurrency(
                          [0, 1, 2].reduce((acc, i) => {
                            const discount = estimate.settings?.multiYear?.discounts?.[i] || 0;
                            return acc + (summary.totalSell * discount / 100);
                          }, 0)
                        )}
                      </td>
                      <td className="py-2 px-3 text-right text-green-400">
                        {formatCurrency(
                          [0, 1, 2].reduce((acc, i) => {
                            const discount = estimate.settings?.multiYear?.discounts?.[i] || 0;
                            return acc + (summary.totalSell * (1 - discount / 100));
                          }, 0)
                        )}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          )}
        </Card>
      )}

      {/* Actions */}
      {hasData && (
        <div className="flex justify-end gap-4">
          <Button onClick={handleDownloadPDF} icon={FileText}>
            Download Proposal PDF
          </Button>
        </div>
      )}
    </div>
  );
}