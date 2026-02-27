import { useMemo } from 'react';
import { Card, PageHeader, Stat } from '../components/UI';
import { formatCurrency, formatNumber } from '../utils/calculations';
import controlPanel from '../data/control-panel.json';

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

    // Process each worksheet
    const worksheets = estimate.worksheets || [];
    worksheets.forEach((ws, index) => {
      if (!ws.parts || ws.parts.length === 0) return;

      const partsDept = {};
      TRADES.forEach(t => partsDept[t] = 0);

      ws.parts.forEach(p => {
        const qty = p.qty || 0;
        partsDept.GEM += (p.totalHandlLabor || 0) * qty;
        // Fab hours go to appropriate department based on category
        if (p.category?.includes('Cor-Lite') || p.category?.includes('Melamine') || p.category?.includes('Hard Wall')) {
          partsDept.GEM += (p.fabHours || 0) * qty;
        } else if (p.category?.includes('AGAM') || p.category?.includes('Metal')) {
          partsDept.Metal += (p.fabHours || 0) * qty;
        } else if (p.category?.includes('plywood') || p.category?.includes('Counter') || p.category?.includes('Custom')) {
          partsDept.Carpenter += (p.fabHours || 0) * qty;
        } else {
          partsDept.GEM += (p.fabHours || 0) * qty;
        }
      });

      modules.push({
        name: ws.name || `Worksheet ${index + 1}`,
        description: ws.description,
        hours: partsDept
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

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card><Stat label="Total Labor Hours" value={formatNumber(laborData.totalAllHours, 1)} color="blue" /></Card>
        <Card><Stat label="Labor Cost (ST)" value={formatCurrency(laborData.totalAllHours * laborCost)} color="yellow" /></Card>
        <Card><Stat label="Labor Sell (ST)" value={formatCurrency(laborData.totalAllHours * laborSellRate)} color="green" /></Card>
        <Card><Stat label="Production Days" value={productionDays} color="white" /></Card>
      </div>

      {/* Hours by Trade */}
      <Card title="Hours by Trade" className="mb-6">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#334155] text-xs text-slate-500 uppercase">
                <th className="py-2 px-3 text-left">Module</th>
                {TRADES.map(t => (
                  <th key={t} className="py-2 px-3 text-right">{t}</th>
                ))}
                <th className="py-2 px-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {laborData.modules.map((m, i) => {
                const modTotal = TRADES.reduce((s, t) => s + (m.hours[t] || 0), 0);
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
                    <td className="py-2 px-3 text-right font-medium text-blue-400">{formatNumber(modTotal, 1)}</td>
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
                <td className="py-2 px-3 text-right text-blue-400">{formatNumber(laborData.totalAllHours, 1)}</td>
              </tr>
            </tfoot>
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