import { useState, useMemo } from 'react';
import { useAuth } from '@clerk/clerk-react';
import { Card, Input, Select, Button, PageHeader, Stat, Table } from '../components/UI';
import { formatCurrency, formatPercent, calcBudgetLineItem, calcBudgetPerSqFt } from '../utils/calculations';
import { saveEstimate } from '../utils/storage';
import budgetData from '../data/budget.json';
import controlPanel from '../data/control-panel.json';

export default function BudgetCalculator({ estimate, setEstimate }) {
  const { getToken } = useAuth();
  if (!estimate) {
    return (
      <div className="text-center py-20">
        <p className="text-slate-400">Please create or select an estimate from the Dashboard first.</p>
      </div>
    );
  }

  const [items, setItems] = useState(() => {
    if (estimate.budgetItems?.length > 0) return estimate.budgetItems;
    return budgetData.constructionItems.map((item, i) => ({
      id: i,
      description: item.description,
      detail: item.detail,
      cost: item.defaultCost || 0,
      qty: item.defaultQty || 1,
      markup: item.defaultMarkup || 1.7,
      taxCategory: item.taxCategory,
    }));
  });

  const [fieldItems, setFieldItems] = useState(() => {
    if (estimate.fieldItems?.length > 0) return estimate.fieldItems;
    return budgetData.fieldItems.map((item, i) => ({
      id: i + 100,
      description: item.description,
      detail: item.detail,
      cost: item.defaultCost || 0,
      qty: item.defaultQty || 1,
      markup: item.defaultMarkup || 1.3,
      taxCategory: item.taxCategory,
    }));
  });

  function updateEstimate(updates) {
    const updated = { ...estimate, ...updates };
    setEstimate(updated);
    saveEstimate(updated, getToken);
  }

  function updateItem(idx, field, value) {
    const newItems = [...items];
    newItems[idx] = { ...newItems[idx], [field]: parseFloat(value) || 0 };
    setItems(newItems);
    updateEstimate({ budgetItems: newItems });
  }

  function updateFieldItem(idx, field, value) {
    const newItems = [...fieldItems];
    newItems[idx] = { ...newItems[idx], [field]: parseFloat(value) || 0 };
    setFieldItems(newItems);
    updateEstimate({ fieldItems: newItems });
  }

  function addItem() {
    const newItems = [...items, {
      id: Date.now(),
      description: 'New Item',
      cost: 0, qty: 1, markup: 1.7,
    }];
    setItems(newItems);
    updateEstimate({ budgetItems: newItems });
  }

  const boothSize = estimate.boothSize || '20 x 20';
  const sizeMatch = controlPanel.boothSizes.find(s => s.size === boothSize);
  const sqft = sizeMatch?.sqft || 400;

  const constructionTotals = useMemo(() => {
    let totalCost = 0, totalSell = 0;
    items.forEach(item => {
      const { unitCost, total } = calcBudgetLineItem(item.cost, item.qty, item.markup);
      totalCost += unitCost;
      totalSell += total;
    });
    return { totalCost, totalSell };
  }, [items]);

  const fieldTotals = useMemo(() => {
    let totalCost = 0, totalSell = 0;
    fieldItems.forEach(item => {
      const { unitCost, total } = calcBudgetLineItem(item.cost, item.qty, item.markup);
      totalCost += unitCost;
      totalSell += total;
    });
    return { totalCost, totalSell };
  }, [fieldItems]);

  const grandTotal = constructionTotals.totalSell + fieldTotals.totalSell;
  const variance = (estimate.budget || 0) - grandTotal;

  return (
    <div>
      <PageHeader
        title="Quick Budget Calculator"
        subtitle="Ballpark budget estimation for trade show exhibits"
        actions={<Button variant="secondary" onClick={addItem}>+ Add Line Item</Button>}
      />

      {/* Project Info */}
      <Card className="mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Input
            label="Client Name"
            value={estimate.clientName || ''}
            onChange={e => updateEstimate({ clientName: e.target.value })}
            placeholder="Enter client name"
          />
          <Input
            label="Show Name"
            value={estimate.showName || ''}
            onChange={e => updateEstimate({ showName: e.target.value })}
            placeholder="Enter show name"
          />
          <Select
            label="Booth Size"
            value={estimate.boothSize || '20 x 20'}
            onChange={e => updateEstimate({ boothSize: e.target.value })}
            options={controlPanel.boothSizes.map(s => ({ value: s.size, label: `${s.size} (${s.sqft} SF)` }))}
          />
          <Input
            label="Budget"
            type="number"
            value={estimate.budget || ''}
            onChange={e => updateEstimate({ budget: parseFloat(e.target.value) || 0 })}
            placeholder="75000"
          />
        </div>
      </Card>

      {/* Budget Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <Card><Stat label="Square Footage" value={sqft} color="blue" /></Card>
        <Card><Stat label="Budget $/SF" value={formatCurrency(calcBudgetPerSqFt(estimate.budget || 0, sqft))} color="blue" /></Card>
        <Card><Stat label="Actual $/SF" value={formatCurrency(calcBudgetPerSqFt(grandTotal, sqft))} color="yellow" /></Card>
        <Card><Stat label="Grand Total" value={formatCurrency(grandTotal)} color={variance >= 0 ? 'green' : 'red'} /></Card>
        <Card><Stat label="Variance" value={formatCurrency(variance)} color={variance >= 0 ? 'green' : 'red'} /></Card>
      </div>

      {/* Construction Items */}
      <Card title="Construction & Exhibit Items" className="mb-6">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#334155] text-xs text-slate-500 uppercase">
                <th className="py-2 px-2 text-left w-8">#</th>
                <th className="py-2 px-2 text-left">Description</th>
                <th className="py-2 px-2 text-right w-28">Cost</th>
                <th className="py-2 px-2 text-right w-20">Qty</th>
                <th className="py-2 px-2 text-right w-28">Unit Cost</th>
                <th className="py-2 px-2 text-right w-20">Markup</th>
                <th className="py-2 px-2 text-right w-28">Total</th>
                <th className="py-2 px-2 text-right w-16">%</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, i) => {
                const { unitCost, total } = calcBudgetLineItem(item.cost, item.qty, item.markup);
                const pct = grandTotal > 0 ? total / grandTotal : 0;
                return (
                  <tr key={item.id} className="border-b border-[#334155]/50 hover:bg-[#334155]/20">
                    <td className="py-1 px-2 text-slate-500">{i + 1}</td>
                    <td className="py-1 px-2">
                      <input
                        className="bg-transparent w-full text-slate-200 focus:outline-none"
                        value={item.description}
                        onChange={e => {
                          const n = [...items]; n[i] = { ...n[i], description: e.target.value }; setItems(n);
                          updateEstimate({ budgetItems: n });
                        }}
                      />
                      {item.detail && <p className="text-xs text-slate-500 truncate max-w-md">{item.detail}</p>}
                    </td>
                    <td className="py-1 px-2">
                      <input type="number" className="bg-[#334155] rounded px-2 py-1 w-full text-right text-slate-200 text-sm" value={item.cost} onChange={e => updateItem(i, 'cost', e.target.value)} />
                    </td>
                    <td className="py-1 px-2">
                      <input type="number" className="bg-[#334155] rounded px-2 py-1 w-full text-right text-slate-200 text-sm" value={item.qty} onChange={e => updateItem(i, 'qty', e.target.value)} />
                    </td>
                    <td className="py-1 px-2 text-right text-slate-300">{formatCurrency(unitCost)}</td>
                    <td className="py-1 px-2">
                      <input type="number" step="0.1" className="bg-[#334155] rounded px-2 py-1 w-full text-right text-slate-200 text-sm" value={item.markup} onChange={e => updateItem(i, 'markup', e.target.value)} />
                    </td>
                    <td className="py-1 px-2 text-right font-medium text-green-400">{formatCurrency(total)}</td>
                    <td className="py-1 px-2 text-right text-slate-400">{formatPercent(pct)}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#475569] font-semibold">
                <td colSpan={4}></td>
                <td className="py-2 px-2 text-right text-slate-300">{formatCurrency(constructionTotals.totalCost)}</td>
                <td className="py-2 px-2 text-right text-slate-400">
                  {constructionTotals.totalCost > 0 ? (constructionTotals.totalSell / constructionTotals.totalCost).toFixed(2) + 'x' : '—'}
                </td>
                <td className="py-2 px-2 text-right text-green-400">{formatCurrency(constructionTotals.totalSell)}</td>
                <td className="py-2 px-2 text-right text-slate-400">
                  {grandTotal > 0 ? formatPercent(constructionTotals.totalSell / grandTotal) : '—'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      {/* Field Services */}
      <Card title="Field Services">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#334155] text-xs text-slate-500 uppercase">
                <th className="py-2 px-2 text-left w-8">#</th>
                <th className="py-2 px-2 text-left">Description</th>
                <th className="py-2 px-2 text-right w-28">Cost</th>
                <th className="py-2 px-2 text-right w-20">Qty</th>
                <th className="py-2 px-2 text-right w-28">Unit Cost</th>
                <th className="py-2 px-2 text-right w-20">Markup</th>
                <th className="py-2 px-2 text-right w-28">Total</th>
                <th className="py-2 px-2 text-right w-16">%</th>
              </tr>
            </thead>
            <tbody>
              {fieldItems.map((item, i) => {
                const { unitCost, total } = calcBudgetLineItem(item.cost, item.qty, item.markup);
                const pct = grandTotal > 0 ? total / grandTotal : 0;
                return (
                  <tr key={item.id} className="border-b border-[#334155]/50 hover:bg-[#334155]/20">
                    <td className="py-1 px-2 text-slate-500">{i + 1}</td>
                    <td className="py-1 px-2">
                      <input className="bg-transparent w-full text-slate-200 focus:outline-none" value={item.description}
                        onChange={e => {
                          const n = [...fieldItems]; n[i] = { ...n[i], description: e.target.value }; setFieldItems(n);
                          updateEstimate({ fieldItems: n });
                        }}
                      />
                    </td>
                    <td className="py-1 px-2">
                      <input type="number" className="bg-[#334155] rounded px-2 py-1 w-full text-right text-slate-200 text-sm" value={item.cost} onChange={e => updateFieldItem(i, 'cost', e.target.value)} />
                    </td>
                    <td className="py-1 px-2">
                      <input type="number" className="bg-[#334155] rounded px-2 py-1 w-full text-right text-slate-200 text-sm" value={item.qty} onChange={e => updateFieldItem(i, 'qty', e.target.value)} />
                    </td>
                    <td className="py-1 px-2 text-right text-slate-300">{formatCurrency(unitCost)}</td>
                    <td className="py-1 px-2">
                      <input type="number" step="0.1" className="bg-[#334155] rounded px-2 py-1 w-full text-right text-slate-200 text-sm" value={item.markup} onChange={e => updateFieldItem(i, 'markup', e.target.value)} />
                    </td>
                    <td className="py-1 px-2 text-right font-medium text-green-400">{formatCurrency(total)}</td>
                    <td className="py-1 px-2 text-right text-slate-400">{formatPercent(pct)}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#475569] font-semibold">
                <td colSpan={4}></td>
                <td className="py-2 px-2 text-right text-slate-300">{formatCurrency(fieldTotals.totalCost)}</td>
                <td className="py-2 px-2 text-right text-slate-400">
                  {fieldTotals.totalCost > 0 ? (fieldTotals.totalSell / fieldTotals.totalCost).toFixed(2) + 'x' : '—'}
                </td>
                <td className="py-2 px-2 text-right text-green-400">{formatCurrency(fieldTotals.totalSell)}</td>
                <td className="py-2 px-2 text-right text-slate-400">
                  {grandTotal > 0 ? formatPercent(fieldTotals.totalSell / grandTotal) : '—'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>
    </div>
  );
}
