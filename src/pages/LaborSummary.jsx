import { useMemo } from 'react';
import { Card, PageHeader, Stat } from '../components/UI';
import { formatCurrency, formatNumber, calcWorksheetLabor } from '../utils/calculations';
import controlPanel from '../data/control-panel.json';
import prodSummary from '../data/prod-summary.json';

const TRADES = ['Foreman', 'Carpenter', 'GEM', 'CNC', 'Metal', 'Paint', 'Electrical', 'Warehouse'];

export default function LaborSummary({ estimate }) {
  if (!estimate) {
    return <div className="text-center py-20"><p className="text-slate-400">Please create or select an estimate from the Dashboard first.</p></div>;
  }

  const laborRateData = controlPanel.laborRates.find(r => r.city === (estimate.settings?.productionCity || 'Chicago'));
  const laborCost = laborRateData?.totalCost || 69.54;
  const laborSellRate = laborRateData?.rate || 93;
  const productionDays = estimate.settings?.productionDays || 30;

  const laborData = useMemo(() => {
    const modules = [];

    // Process each worksheet with new labor allocation
    const worksheets = estimate.worksheets || [];
    worksheets.forEach((ws, index) => {
      // Skip empty worksheets
      if ((!ws.parts || ws.parts.length === 0) && !ws.laborAllocation) return;

      // Calculate labor allocation for this worksheet
      const laborCalc = calcWorksheetLabor(ws, { laborCost });

      const partsDept = {};
      TRADES.forEach(t => partsDept[t] = 0);

      // Map calculated hours to department columns
      partsDept.Foreman = ws.laborAllocation?.foreman || 0;
      partsDept.Carpenter = (ws.laborAllocation?.carpenter || 0) + (ws.laborAllocation?.carpenterCnc || 0);
      partsDept.GEM = laborCalc.departments.gemTotal || 0;
      partsDept.CNC = ws.laborAllocation?.carpenterCnc || 0;
      partsDept.Metal = ws.laborAllocation?.metalShop || 0;
      partsDept.Paint = ws.laborAllocation?.painter || 0;
      partsDept.Electrical = ws.laborAllocation?.electrical || 0;
      partsDept.Warehouse = ws.laborAllocation?.warehouse || 0;

      modules.push({
        name: ws.name || `Worksheet ${index + 1}`,
        description: ws.description,
        hours: partsDept,
        overhead: laborCalc.overhead,
        totalHours: laborCalc.totalHours
      });
    });

    // Graphics - no production labor hours (outsourced print)
    if ((estimate.graphics || []).length > 0) {
      const gfxDept = {};
      TRADES.forEach(t => gfxDept[t] = 0);
      modules.push({ name: 'Graphics', hours: gfxDept });
    }

    // Crates
    const crates = estimate.crates || [];
    if (crates.length > 0) {
      const crateDept = {};
      TRADES.forEach(t => crateDept[t] = 0);
      crates.forEach(c => {
        crateDept.Carpenter += (c.carpenterHours || 0) * (c.qty || 0);
      });
      modules.push({ name: 'Crates', hours: crateDept });
    }

    // Calculate totals
    const totals = {};
    TRADES.forEach(t => totals[t] = 0);
    modules.forEach(m => {
      TRADES.forEach(t => {
        totals[t] += m.hours[t] || 0;
      });
    });

    const totalAllHours = Object.values(totals).reduce((s, v) => s + v, 0);

    return { modules, totals, totalAllHours };
  }, [estimate]);

  return (
    <div>
      <PageHeader
        title="Labor Summary"
        subtitle={`Hours by trade across all worksheets • ${estimate.settings?.productionCity || 'Chicago'}`}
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
            <p className="text-xs font-medium text-slate-400 mb-1">Production City</p>
            <p className="text-sm text-slate-200">{estimate.settings?.productionCity || 'Chicago'}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400 mb-1">Labor Rate</p>
            <p className="text-sm text-slate-200">{formatCurrency(laborSellRate)}/hr</p>
          </div>
        </div>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card><Stat label="Total Labor Hours" value={formatNumber(laborData.totalAllHours, 1)} color="blue" /></Card>
        <Card><Stat label="Labor Cost (ST)" value={formatCurrency(laborData.totalAllHours * laborCost)} color="yellow" /></Card>
        <Card><Stat label="Labor Sell (ST)" value={formatCurrency(laborData.totalAllHours * laborSellRate)} color="green" /></Card>
        <Card><Stat label="Production Days" value={productionDays} color="white" /></Card>
      </div>

      {/* Hours by Trade - Per Worksheet */}
      <Card title="Hours by Trade - Per Worksheet" className="mb-6">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#334155] text-xs text-slate-500 uppercase">
                <th className="py-2 px-3 text-left">Worksheet</th>
                {TRADES.map(t => (
                  <th key={t} className="py-2 px-3 text-right">{t}</th>
                ))}
                <th className="py-2 px-3 text-right">Shop</th>
                <th className="py-2 px-3 text-right">Overhead</th>
                <th className="py-2 px-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {laborData.modules.map((m, i) => {
                const shopTotal = TRADES.reduce((s, t) => s + (m.hours[t] || 0), 0);
                const overheadTotal = m.overhead ?
                  (m.overhead.design + m.overhead.detailing + m.overhead.pm + m.overhead.amEst) : 0;
                return (
                  <tr key={i} className="border-b border-[#334155]/50 hover:bg-[#334155]/20">
                    <td className="py-2 px-3">
                      <p className="font-medium text-slate-200">{m.name}</p>
                      {m.description && <p className="text-xs text-slate-500">{m.description}</p>}
                    </td>
                    {TRADES.map(t => (
                      <td key={t} className="py-2 px-3 text-right text-slate-300">
                        {(m.hours[t] || 0) > 0 ? formatNumber(m.hours[t], 1) : '—'}
                      </td>
                    ))}
                    <td className="py-2 px-3 text-right text-slate-300">{formatNumber(shopTotal, 1)}</td>
                    <td className="py-2 px-3 text-right text-yellow-400">{formatNumber(overheadTotal, 1)}</td>
                    <td className="py-2 px-3 text-right font-medium text-blue-400">{formatNumber(m.totalHours || shopTotal, 1)}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#475569] font-semibold">
                <td className="py-2 px-3 text-slate-200">Grand Total</td>
                {TRADES.map(t => (
                  <td key={t} className="py-2 px-3 text-right text-slate-200">
                    {laborData.totals[t] > 0 ? formatNumber(laborData.totals[t], 1) : '—'}
                  </td>
                ))}
                <td className="py-2 px-3 text-right text-slate-200">{formatNumber(laborData.totalAllHours, 1)}</td>
                <td className="py-2 px-3 text-right text-yellow-400">—</td>
                <td className="py-2 px-3 text-right text-blue-400">{formatNumber(laborData.totalAllHours, 1)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      {/* Overhead Breakdown */}
      <Card title="Overhead Department Hours" className="mb-6">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#334155] text-xs text-slate-500 uppercase">
                <th className="py-2 px-3 text-left">Worksheet</th>
                <th className="py-2 px-3 text-right">Design (5%)</th>
                <th className="py-2 px-3 text-right">Detail (4%)</th>
                <th className="py-2 px-3 text-right">PM (4%)</th>
                <th className="py-2 px-3 text-right">AM/EST (2%)</th>
                <th className="py-2 px-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {laborData.modules.filter(m => m.overhead).map((m, i) => {
                const total = m.overhead.design + m.overhead.detailing + m.overhead.pm + m.overhead.amEst;
                return (
                  <tr key={i} className="border-b border-[#334155]/50 hover:bg-[#334155]/20">
                    <td className="py-2 px-3">
                      <p className="font-medium text-slate-200">{m.name}</p>
                    </td>
                    <td className="py-2 px-3 text-right text-slate-300">
                      {formatNumber(m.overhead.design, 1)}
                      <span className="text-xs text-slate-500 ml-1">@ ${prodSummary.departmentRates.Design}/hr</span>
                    </td>
                    <td className="py-2 px-3 text-right text-slate-300">
                      {formatNumber(m.overhead.detailing, 1)}
                      <span className="text-xs text-slate-500 ml-1">@ ${prodSummary.departmentRates.Detail}/hr</span>
                    </td>
                    <td className="py-2 px-3 text-right text-slate-300">
                      {formatNumber(m.overhead.pm, 1)}
                      <span className="text-xs text-slate-500 ml-1">@ ${prodSummary.departmentRates.PM}/hr</span>
                    </td>
                    <td className="py-2 px-3 text-right text-slate-300">
                      {formatNumber(m.overhead.amEst, 1)}
                      <span className="text-xs text-slate-500 ml-1">@ ${prodSummary.departmentRates.AM}/hr</span>
                    </td>
                    <td className="py-2 px-3 text-right font-medium text-yellow-400">{formatNumber(total, 1)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Cost Breakdown by Trade */}
      <Card title="Cost Breakdown by Trade">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {TRADES.filter(t => laborData.totals[t] > 0).map(trade => (
            <div key={trade} className="p-3 rounded-lg border border-[#334155]">
              <p className="text-xs text-slate-500">{trade}</p>
              <p className="text-lg font-bold text-slate-200">{formatNumber(laborData.totals[trade], 1)} hrs</p>
              <div className="flex justify-between mt-2 text-xs">
                <span className="text-slate-500">Cost: <span className="text-yellow-400">{formatCurrency(laborData.totals[trade] * laborCost)}</span></span>
                <span className="text-slate-500">Sell: <span className="text-green-400">{formatCurrency(laborData.totals[trade] * laborSellRate)}</span></span>
              </div>
              {/* Visual bar */}
              <div className="mt-2 h-1.5 bg-[#334155] rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 rounded-full"
                  style={{ width: `${laborData.totalAllHours > 0 ? (laborData.totals[trade] / laborData.totalAllHours * 100) : 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        {TRADES.every(t => laborData.totals[t] === 0) && (
          <p className="text-center py-8 text-slate-500">No labor hours recorded. Add parts or crates to see labor breakdown.</p>
        )}
      </Card>

      {/* Rate Reference */}
      <Card title="Labor Rate Reference" className="mt-6">
        <div className="grid grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-xs text-slate-500">Straight Time</p>
            <p className="text-slate-200 font-medium">{formatCurrency(laborCost)}/hr (cost) → {formatCurrency(laborSellRate)}/hr (sell)</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Overtime (1.5x)</p>
            <p className="text-slate-200 font-medium">{formatCurrency(laborCost * 1.5)}/hr (cost) → {formatCurrency(laborSellRate * 1.5)}/hr (sell)</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Double Time (2x)</p>
            <p className="text-slate-200 font-medium">{formatCurrency(laborCost * 2)}/hr (cost) → {formatCurrency(laborSellRate * 2)}/hr (sell)</p>
          </div>
        </div>
      </Card>
    </div>
  );
}