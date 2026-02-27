import { useState, useMemo } from 'react';
import { useAuth } from '@clerk/clerk-react';
import { Plus, Trash2 } from 'lucide-react';
import { Card, Input, Select, Button, PageHeader, Stat } from '../components/UI';
import { formatCurrency, formatNumber, calcGraphicSqFt, generateId } from '../utils/calculations';
import { saveEstimate } from '../utils/storage';
import controlPanel from '../data/control-panel.json';

const substrateTypes = controlPanel.rushPricing.map(r => r.type);

const rushTierLabels = [
  { key: 'over45days', label: '> 45 days' },
  { key: 'days45to30', label: '45-30 days' },
  { key: 'days29to15', label: '29-15 days' },
  { key: 'days15to8', label: '15-8 days' },
  { key: 'days7to4', label: '7-4 days' },
  { key: 'days3', label: '3 days' },
];

export default function GraphicsCalculator({ estimate, setEstimate }) {
  const { getToken } = useAuth();
  if (!estimate) {
    return <div className="text-center py-20"><p className="text-slate-400">Please create or select an estimate from the Dashboard first.</p></div>;
  }

  const [items, setItems] = useState(estimate.graphics || []);
  const [rushTier, setRushTier] = useState(estimate.graphicsRushTier || 'over45days');

  function updateItems(newItems) {
    setItems(newItems);
    const updated = { ...estimate, graphics: newItems, graphicsRushTier: rushTier };
    setEstimate(updated);
    saveEstimate(updated, getToken);
  }

  function addItem() {
    const newItem = {
      id: generateId(),
      qty: 1,
      description: '',
      width: 0,
      height: 0,
      substrateType: substrateTypes[0] || 'White  FC (3/16")',
    };
    updateItems([...items, newItem]);
  }

  function updateItem(idx, field, value) {
    const newItems = [...items];
    if (field === 'qty' || field === 'width' || field === 'height') {
      newItems[idx] = { ...newItems[idx], [field]: parseFloat(value) || 0 };
    } else {
      newItems[idx] = { ...newItems[idx], [field]: value };
    }
    updateItems(newItems);
  }

  function removeItem(idx) {
    updateItems(items.filter((_, i) => i !== idx));
  }

  function getRushRate(substrateType) {
    const pricing = controlPanel.rushPricing.find(r => r.type === substrateType);
    if (!pricing) return { cost: 0, sell: 0 };
    const costPerSF = pricing[rushTier] || pricing.baseCost;
    const sellPerSF = costPerSF * 2; // 2x markup on graphics
    return { cost: costPerSF, sell: sellPerSF };
  }

  const totals = useMemo(() => {
    let totalSqFt = 0, totalCost = 0, totalSell = 0;
    items.forEach(item => {
      const sqft = calcGraphicSqFt(item.width, item.height) * (item.qty || 1);
      const rates = getRushRate(item.substrateType);
      totalSqFt += sqft;
      totalCost += sqft * rates.cost;
      totalSell += sqft * rates.sell;
    });
    return { totalSqFt, totalCost, totalSell };
  }, [items, rushTier]);

  return (
    <div>
      <PageHeader
        title="Graphics Calculator"
        subtitle="Calculate graphics costs by substrate type and size"
        actions={<Button onClick={addItem}><Plus size={16} /> Add Graphic</Button>}
      />

      {/* Rush Tier Selection */}
      <Card className="mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Select
            label="Production Timeline (Rush Tier)"
            tooltip="Pricing varies based on how many days until the show"
            value={rushTier}
            onChange={e => {
              setRushTier(e.target.value);
              const updated = { ...estimate, graphicsRushTier: e.target.value };
              setEstimate(updated);
              saveEstimate(updated, getToken);
            }}
            options={rushTierLabels.map(t => ({ value: t.key, label: t.label }))}
          />
          <div className="flex items-end">
            <div className="text-sm text-slate-400">
              <p>Rush pricing affects per-square-foot rates for all graphic items.</p>
              <p className="text-xs text-slate-500 mt-1">Earlier production = lower cost per SF.</p>
            </div>
          </div>
        </div>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card><Stat label="Total Sq Ft" value={formatNumber(totals.totalSqFt, 1)} color="blue" /></Card>
        <Card><Stat label="Total Cost" value={formatCurrency(totals.totalCost)} color="yellow" /></Card>
        <Card><Stat label="Total Sell" value={formatCurrency(totals.totalSell)} color="green" /></Card>
        <Card><Stat label="Items" value={items.length} color="white" /></Card>
      </div>

      {/* Graphics Items */}
      <Card title="Graphic Items">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#334155] text-xs text-slate-500 uppercase">
                <th className="py-2 px-2 text-right w-14">Qty</th>
                <th className="py-2 px-2 text-left">Description</th>
                <th className="py-2 px-2 text-right w-20">Width"</th>
                <th className="py-2 px-2 text-right w-20">Height"</th>
                <th className="py-2 px-2 text-left w-44">Substrate</th>
                <th className="py-2 px-2 text-right w-20">Sq Ft</th>
                <th className="py-2 px-2 text-right w-20">$/SF</th>
                <th className="py-2 px-2 text-right w-24">Cost</th>
                <th className="py-2 px-2 text-right w-24">Sell</th>
                <th className="py-2 px-2 w-8"></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, i) => {
                const sqft = calcGraphicSqFt(item.width, item.height) * (item.qty || 1);
                const rates = getRushRate(item.substrateType);
                const cost = sqft * rates.cost;
                const sell = sqft * rates.sell;
                return (
                  <tr key={item.id} className="border-b border-[#334155]/50 hover:bg-[#334155]/20">
                    <td className="py-1 px-2">
                      <input type="number" min="1"
                        className="bg-[#334155] rounded px-2 py-1 w-14 text-right text-slate-200 text-sm"
                        value={item.qty} onChange={e => updateItem(i, 'qty', e.target.value)} />
                    </td>
                    <td className="py-1 px-2">
                      <input className="bg-transparent w-full text-slate-200 focus:outline-none placeholder-slate-500"
                        placeholder="Graphic description"
                        value={item.description} onChange={e => updateItem(i, 'description', e.target.value)} />
                    </td>
                    <td className="py-1 px-2">
                      <input type="number" min="0"
                        className="bg-[#334155] rounded px-2 py-1 w-20 text-right text-slate-200 text-sm"
                        value={item.width} onChange={e => updateItem(i, 'width', e.target.value)} />
                    </td>
                    <td className="py-1 px-2">
                      <input type="number" min="0"
                        className="bg-[#334155] rounded px-2 py-1 w-20 text-right text-slate-200 text-sm"
                        value={item.height} onChange={e => updateItem(i, 'height', e.target.value)} />
                    </td>
                    <td className="py-1 px-2">
                      <select
                        className="bg-[#334155] border border-[#475569] rounded px-2 py-1 text-sm text-slate-200 w-full"
                        value={item.substrateType}
                        onChange={e => updateItem(i, 'substrateType', e.target.value)}
                      >
                        {substrateTypes.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </td>
                    <td className="py-1 px-2 text-right text-slate-300">{formatNumber(sqft, 1)}</td>
                    <td className="py-1 px-2 text-right text-slate-400">{formatCurrency(rates.cost)}</td>
                    <td className="py-1 px-2 text-right text-yellow-400">{formatCurrency(cost)}</td>
                    <td className="py-1 px-2 text-right text-green-400 font-medium">{formatCurrency(sell)}</td>
                    <td className="py-1 px-2">
                      <button onClick={() => removeItem(i)} className="text-red-400 hover:text-red-300">
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {items.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-[#475569] font-semibold">
                  <td colSpan={5} className="py-2 px-2 text-slate-400">Totals</td>
                  <td className="py-2 px-2 text-right text-slate-300">{formatNumber(totals.totalSqFt, 1)}</td>
                  <td></td>
                  <td className="py-2 px-2 text-right text-yellow-400">{formatCurrency(totals.totalCost)}</td>
                  <td className="py-2 px-2 text-right text-green-400">{formatCurrency(totals.totalSell)}</td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
          {items.length === 0 && (
            <div className="text-center py-12 text-slate-500">
              <p>No graphics items yet</p>
              <p className="text-xs mt-1">Click "Add Graphic" to start</p>
            </div>
          )}
        </div>
      </Card>

      {/* Rush Pricing Reference */}
      <Card title="Rush Pricing Reference" className="mt-6">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#334155] text-slate-500 uppercase">
                <th className="py-2 px-2 text-left">Substrate</th>
                <th className="py-2 px-2 text-right">Base</th>
                {rushTierLabels.map(t => (
                  <th key={t.key} className={`py-2 px-2 text-right ${t.key === rushTier ? 'text-blue-400' : ''}`}>{t.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {controlPanel.rushPricing.map((r, i) => (
                <tr key={i} className="border-b border-[#334155]/50">
                  <td className="py-1 px-2 text-slate-300">{r.type}</td>
                  <td className="py-1 px-2 text-right text-slate-400">{formatCurrency(r.baseCost)}</td>
                  {rushTierLabels.map(t => (
                    <td key={t.key} className={`py-1 px-2 text-right ${t.key === rushTier ? 'text-blue-400 font-medium' : 'text-slate-500'}`}>
                      {formatCurrency(r[t.key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
