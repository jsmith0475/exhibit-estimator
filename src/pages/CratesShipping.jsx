import { useState, useMemo } from 'react';
import { useAuth } from '@clerk/clerk-react';
import { Plus, Trash2, ChevronDown, ChevronUp, Phone } from 'lucide-react';
import { Card, Input, Select, Button, PageHeader, Stat } from '../components/UI';
import { formatCurrency, formatNumber, calcCrateCost, generateId } from '../utils/calculations';
import { saveEstimate } from '../utils/storage';
import cratesData from '../data/crates.json';
import controlPanel from '../data/control-panel.json';

export default function CratesShipping({ estimate, setEstimate }) {
  const { getToken } = useAuth();
  if (!estimate) {
    return <div className="text-center py-20"><p className="text-slate-400">Please create or select an estimate from the Dashboard first.</p></div>;
  }

  const [items, setItems] = useState(estimate.crates || []);
  const [vendorExpanded, setVendorExpanded] = useState(false);

  // Vendor directory static data
  const vendors = [
    { name: "Don & Lee's Awning", contact: "Bob", phone: "384-8606" },
    { name: "Double Decks Unlimited", contact: "Lisa", phone: "888/763-4700" },
    { name: "DSA Phototech", contact: "Beverly Frick", phone: "310/559-9870" }
  ];

  const laborRateData = controlPanel.laborRates.find(r => r.city === (estimate.settings?.productionCity || 'Chicago'));
  const laborRate = laborRateData?.rate || 93;
  const materialMarkup = estimate.settings?.materialMarkup || 1.59;

  function updateItems(newItems) {
    setItems(newItems);
    const updated = { ...estimate, crates: newItems };
    setEstimate(updated);
    saveEstimate(updated, getToken);
  }

  function addFromTemplate(template) {
    const newItem = {
      id: generateId(),
      name: template.name,
      materialCost: template.materialCost,
      carpenterHours: template.carpenterHours,
      weight: template.weight || 0,
      qty: 1,
      packagingCost: template.packagingCost || 50,
    };
    updateItems([...items, newItem]);
  }

  function addCustom() {
    updateItems([...items, {
      id: generateId(),
      name: 'Custom Crate',
      materialCost: 0,
      carpenterHours: 1,
      weight: 0,
      qty: 1,
      packagingCost: 50,
    }]);
  }

  function updateItem(idx, field, value) {
    const newItems = [...items];
    newItems[idx] = { ...newItems[idx], [field]: field === 'name' ? value : (parseFloat(value) || 0) };
    updateItems(newItems);
  }

  function removeItem(idx) {
    updateItems(items.filter((_, i) => i !== idx));
  }

  const totals = useMemo(() => {
    let totalMaterial = 0, totalLabor = 0, totalSell = 0, totalWeight = 0, totalHours = 0;
    items.forEach(item => {
      const calc = calcCrateCost(item, item.qty, laborRate, materialMarkup);
      totalMaterial += calc.markedUpMaterial + (item.packagingCost || 0) * (item.qty || 0);
      totalLabor += calc.laborCost;
      totalSell += calc.totalCost + (item.packagingCost || 0) * (item.qty || 0) * materialMarkup;
      totalWeight += calc.weight;
      totalHours += calc.hours;
    });
    return { totalMaterial, totalLabor, totalSell, totalWeight, totalHours };
  }, [items, laborRate, materialMarkup]);

  return (
    <div>
      <PageHeader
        title="Crates & Shipping"
        subtitle="Crate types, packaging materials, and labor calculations"
        actions={<Button onClick={addCustom}><Plus size={16} /> Add Custom</Button>}
      />

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <Card><Stat label="Total Sell" value={formatCurrency(totals.totalSell)} color="green" /></Card>
        <Card><Stat label="Material Cost" value={formatCurrency(totals.totalMaterial)} color="yellow" /></Card>
        <Card><Stat label="Labor Cost" value={formatCurrency(totals.totalLabor)} color="blue" /></Card>
        <Card><Stat label="Carpenter Hrs" value={formatNumber(totals.totalHours, 1)} color="white" /></Card>
        <Card><Stat label="Total Weight" value={formatNumber(totals.totalWeight, 0) + ' lbs'} color="white" /></Card>
      </div>

      {/* Templates */}
      <Card title="Quick Add from Templates" className="mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {cratesData.templates.map((tmpl, i) => (
            <button
              key={i}
              onClick={() => addFromTemplate(tmpl)}
              className="text-left p-3 rounded-lg border border-[#334155] hover:border-blue-500/50 hover:bg-[#334155]/50 transition-colors"
            >
              <p className="text-sm font-medium text-slate-200">{tmpl.name}</p>
              <div className="flex gap-4 mt-1 text-xs text-slate-500">
                <span>Mat: {formatCurrency(tmpl.materialCost)}</span>
                <span>{tmpl.carpenterHours}h</span>
                <span>{tmpl.weight} lbs</span>
              </div>
            </button>
          ))}
        </div>
      </Card>

      {/* Selected Crates */}
      <Card title={`Crates (${items.length})`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#334155] text-xs text-slate-500 uppercase">
                <th className="py-2 px-2 text-left">Name</th>
                <th className="py-2 px-2 text-right w-16">Qty</th>
                <th className="py-2 px-2 text-right w-24">Material $</th>
                <th className="py-2 px-2 text-right w-24">Packaging $</th>
                <th className="py-2 px-2 text-right w-16">Carp Hrs</th>
                <th className="py-2 px-2 text-right w-20">Weight</th>
                <th className="py-2 px-2 text-right w-24">Marked Up</th>
                <th className="py-2 px-2 text-right w-24">Labor</th>
                <th className="py-2 px-2 text-right w-24">Total</th>
                <th className="py-2 px-2 w-8"></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, i) => {
                const calc = calcCrateCost(item, item.qty, laborRate, materialMarkup);
                const pkgTotal = (item.packagingCost || 0) * (item.qty || 0);
                const total = calc.totalCost + pkgTotal * materialMarkup;
                return (
                  <tr key={item.id} className="border-b border-[#334155]/50 hover:bg-[#334155]/20">
                    <td className="py-1 px-2">
                      <input className="bg-transparent w-full text-slate-200 focus:outline-none"
                        value={item.name} onChange={e => updateItem(i, 'name', e.target.value)} />
                    </td>
                    <td className="py-1 px-2">
                      <input type="number" min="1" className="bg-[#334155] rounded px-2 py-1 w-16 text-right text-slate-200 text-sm"
                        value={item.qty} onChange={e => updateItem(i, 'qty', e.target.value)} />
                    </td>
                    <td className="py-1 px-2">
                      <input type="number" className="bg-[#334155] rounded px-2 py-1 w-24 text-right text-slate-200 text-sm"
                        value={item.materialCost} onChange={e => updateItem(i, 'materialCost', e.target.value)} />
                    </td>
                    <td className="py-1 px-2">
                      <input type="number" className="bg-[#334155] rounded px-2 py-1 w-24 text-right text-slate-200 text-sm"
                        value={item.packagingCost} onChange={e => updateItem(i, 'packagingCost', e.target.value)} />
                    </td>
                    <td className="py-1 px-2">
                      <input type="number" step="0.5" className="bg-[#334155] rounded px-2 py-1 w-16 text-right text-slate-200 text-sm"
                        value={item.carpenterHours} onChange={e => updateItem(i, 'carpenterHours', e.target.value)} />
                    </td>
                    <td className="py-1 px-2">
                      <input type="number" className="bg-[#334155] rounded px-2 py-1 w-20 text-right text-slate-200 text-sm"
                        value={item.weight} onChange={e => updateItem(i, 'weight', e.target.value)} />
                    </td>
                    <td className="py-1 px-2 text-right text-slate-300">{formatCurrency(calc.markedUpMaterial + pkgTotal * materialMarkup)}</td>
                    <td className="py-1 px-2 text-right text-blue-400">{formatCurrency(calc.laborCost)}</td>
                    <td className="py-1 px-2 text-right text-green-400 font-medium">{formatCurrency(total)}</td>
                    <td className="py-1 px-2">
                      <button onClick={() => removeItem(i)} className="text-red-400 hover:text-red-300"><Trash2 size={14} /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {items.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-[#475569] font-semibold">
                  <td className="py-2 px-2 text-slate-400">Totals</td>
                  <td className="py-2 px-2 text-right text-slate-300">{items.reduce((s, i) => s + (i.qty || 0), 0)}</td>
                  <td colSpan={2}></td>
                  <td className="py-2 px-2 text-right text-slate-300">{formatNumber(totals.totalHours, 1)}</td>
                  <td className="py-2 px-2 text-right text-slate-300">{formatNumber(totals.totalWeight, 0)}</td>
                  <td className="py-2 px-2 text-right text-slate-300">{formatCurrency(totals.totalMaterial)}</td>
                  <td className="py-2 px-2 text-right text-blue-400">{formatCurrency(totals.totalLabor)}</td>
                  <td className="py-2 px-2 text-right text-green-400">{formatCurrency(totals.totalSell)}</td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
          {items.length === 0 && (
            <div className="text-center py-12 text-slate-500">
              <p>No crates added yet</p>
              <p className="text-xs mt-1">Select a template above or add a custom crate</p>
            </div>
          )}
        </div>
      </Card>

      {/* Vendor Directory */}
      <Card
        title={
          <div className="flex items-center justify-between">
            <span>Vendor Directory</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setVendorExpanded(!vendorExpanded)}
            >
              {vendorExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </Button>
          </div>
        }
      >
        {vendorExpanded && (
          <div className="space-y-3">
            {vendors.map((vendor, index) => (
              <div
                key={index}
                className="flex items-center justify-between p-3 rounded-lg border border-slate-700 bg-slate-800/20"
              >
                <div>
                  <div className="font-medium text-slate-200">{vendor.name}</div>
                  <div className="text-sm text-slate-400">Contact: {vendor.contact}</div>
                </div>
                <div className="flex items-center gap-2 text-blue-400">
                  <Phone size={14} />
                  <span className="font-mono">{vendor.phone}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
