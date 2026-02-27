import { useState, useMemo } from 'react';
import { useAuth } from '@clerk/clerk-react';
import { Plus, Trash2, Search, X, Edit2, Check, ChevronDown, ChevronUp } from 'lucide-react';
import { Card, Input, Select, Button, PageHeader, Stat } from '../components/UI';
import { formatCurrency, formatNumber, calcWorksheetTotals, calcWorksheetLabor } from '../utils/calculations';
import { saveEstimate } from '../utils/storage';
import partsCatalog from '../data/parts-catalog.json';
import controlPanel from '../data/control-panel.json';

export default function DetailedEstimating({ estimate, setEstimate }) {
  const { getToken } = useAuth();
  if (!estimate) {
    return <div className="text-center py-20"><p className="text-slate-400">Please create or select an estimate from the Dashboard first.</p></div>;
  }

  // Ensure estimate has worksheets
  if (!estimate.worksheets || !Array.isArray(estimate.worksheets)) {
    const migratedEstimate = {
      ...estimate,
      worksheets: Array.from({ length: 6 }, (_, i) => ({
        id: `ws-${i + 1}`,
        name: `Worksheet ${i + 1}`,
        description: '',
        parts: i === 0 && estimate.parts ? estimate.parts : []
      }))
    };
    delete migratedEstimate.parts;
    delete migratedEstimate.worksheetName;
    delete migratedEstimate.worksheetDescription;
    setEstimate(migratedEstimate);
    saveEstimate(migratedEstimate, getToken);
  }

  const [activeWorksheetId, setActiveWorksheetId] = useState(estimate.worksheets?.[0]?.id || 'ws-1');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [editingTab, setEditingTab] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [expandedLabor, setExpandedLabor] = useState(false);

  const activeWorksheet = estimate.worksheets?.find(ws => ws.id === activeWorksheetId) || estimate.worksheets?.[0];

  const laborRateData = controlPanel.laborRates.find(r => r.city === (estimate.settings?.productionCity || 'Chicago'));
  const laborRate = laborRateData?.totalCost || 69.54;
  const laborSellRate = laborRateData?.rate || 93;
  const materialMarkup = estimate.settings?.materialMarkup || 1.59;

  const categories = useMemo(() => {
    const cats = new Set();
    partsCatalog.forEach(p => { if (p.category) cats.add(p.category); });
    return ['', ...Array.from(cats)];
  }, []);

  const filteredParts = useMemo(() => {
    return partsCatalog.filter(p => {
      const matchSearch = !search || p.description?.toLowerCase().includes(search.toLowerCase()) ||
        p.sku?.toLowerCase().includes(search.toLowerCase()) ||
        p.category?.toLowerCase().includes(search.toLowerCase());
      const matchCat = !categoryFilter || p.category === categoryFilter;
      return matchSearch && matchCat;
    }).slice(0, 100);
  }, [search, categoryFilter]);

  function updateWorksheet(worksheetId, updates) {
    const newWorksheets = estimate.worksheets.map(ws =>
      ws.id === worksheetId ? { ...ws, ...updates } : ws
    );
    const updated = { ...estimate, worksheets: newWorksheets };
    setEstimate(updated);
    saveEstimate(updated, getToken);
  }

  function addWorksheet() {
    if (estimate.worksheets.length >= 6) return;

    const num = estimate.worksheets.length + 1;
    const newWorksheet = {
      id: `ws-${num}`,
      name: `Worksheet ${num}`,
      description: '',
      parts: []
    };

    const updated = { ...estimate, worksheets: [...estimate.worksheets, newWorksheet] };
    setEstimate(updated);
    saveEstimate(updated, getToken);
    setActiveWorksheetId(newWorksheet.id);
  }

  function deleteWorksheet(worksheetId) {
    if (estimate.worksheets.length <= 1) return;

    const newWorksheets = estimate.worksheets.filter(ws => ws.id !== worksheetId);
    const updated = { ...estimate, worksheets: newWorksheets };
    setEstimate(updated);
    saveEstimate(updated, getToken);

    if (activeWorksheetId === worksheetId) {
      setActiveWorksheetId(newWorksheets[0].id);
    }
  }

  function startEditingTab(worksheetId, currentName) {
    setEditingTab(worksheetId);
    setEditingName(currentName);
  }

  function saveTabName(worksheetId) {
    updateWorksheet(worksheetId, { name: editingName });
    setEditingTab(null);
    setEditingName('');
  }

  function addPart(part) {
    const newParts = [...(activeWorksheet.parts || []), { ...part, qty: 1, partIndex: activeWorksheet.parts?.length || 0 }];
    updateWorksheet(activeWorksheetId, { parts: newParts });
  }

  function updatePartQty(idx, qty) {
    const newParts = [...(activeWorksheet.parts || [])];
    newParts[idx] = { ...newParts[idx], qty: parseInt(qty) || 0 };
    updateWorksheet(activeWorksheetId, { parts: newParts });
  }

  function removePart(idx) {
    const newParts = (activeWorksheet.parts || []).filter((_, i) => i !== idx);
    updateWorksheet(activeWorksheetId, { parts: newParts });
  }

  const totals = useMemo(() => {
    return calcWorksheetTotals(activeWorksheet, {
      laborCost: laborRate,
      materialMarkup: materialMarkup
    });
  }, [activeWorksheet, laborRate, materialMarkup]);

  const laborAllocation = useMemo(() => {
    return calcWorksheetLabor(activeWorksheet, {
      laborCost: laborRate
    });
  }, [activeWorksheet, laborRate]);

  function updateLaborAllocation(field, value) {
    const currentAllocation = activeWorksheet.laborAllocation || {};
    const updated = {
      ...currentAllocation,
      [field]: parseFloat(value) || 0
    };
    updateWorksheet(activeWorksheetId, { laborAllocation: updated });
  }

  return (
    <div>
      <PageHeader
        title="Detailed Estimating Engine"
        subtitle="Full parts catalog with cost buildup across multiple worksheets"
      />

      {/* Worksheet Tabs */}
      <Card className="mb-4">
        <div className="flex items-center gap-2 overflow-x-auto">
          {estimate.worksheets?.map((ws) => (
            <div key={ws.id} className="flex items-center group">
              {editingTab === ws.id ? (
                <div className="flex items-center gap-1">
                  <input
                    className="bg-[#334155] border border-[#475569] rounded px-2 py-1 text-sm text-slate-200"
                    value={editingName}
                    onChange={e => setEditingName(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && saveTabName(ws.id)}
                    autoFocus
                  />
                  <button onClick={() => saveTabName(ws.id)} className="text-green-400 hover:text-green-300">
                    <Check size={14} />
                  </button>
                  <button onClick={() => setEditingTab(null)} className="text-red-400 hover:text-red-300">
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setActiveWorksheetId(ws.id)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                    activeWorksheetId === ws.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-[#334155] text-slate-300 hover:bg-[#475569]'
                  }`}
                >
                  <span>{ws.name || `Tab ${ws.id.split('-')[1]}`}</span>
                  {ws.parts?.length > 0 && (
                    <span className="text-xs bg-black/20 px-1.5 py-0.5 rounded">
                      {ws.parts.length}
                    </span>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      startEditingTab(ws.id, ws.name);
                    }}
                    className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-slate-200"
                  >
                    <Edit2 size={12} />
                  </button>
                  {estimate.worksheets.length > 1 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteWorksheet(ws.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-300"
                    >
                      <X size={12} />
                    </button>
                  )}
                </button>
              )}
            </div>
          ))}
          {estimate.worksheets?.length < 6 && (
            <button
              onClick={addWorksheet}
              className="px-3 py-2 rounded-lg bg-[#334155] text-slate-400 hover:bg-[#475569] hover:text-slate-200 flex items-center gap-1"
            >
              <Plus size={14} />
              <span className="text-sm">Add Tab</span>
            </button>
          )}
        </div>
      </Card>

      {/* Worksheet info */}
      <Card className="mb-6">
        <div className="space-y-4">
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
              <p className="text-sm text-slate-200">{estimate.settings?.productionCity || 'Chicago'} — {formatCurrency(laborSellRate)}/hr</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400 mb-1">Active Worksheet</p>
              <p className="text-sm text-slate-200">{activeWorksheet?.name}</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Worksheet Description"
              value={activeWorksheet?.description || ''}
              onChange={e => updateWorksheet(activeWorksheetId, { description: e.target.value })}
            />
            <Select label="Booth Type" value={estimate.settings?.boothType || 'Purchase'}
              options={controlPanel.boothTypes.map(t => ({ value: t, label: t }))}
              onChange={e => {
                const updated = { ...estimate, settings: { ...estimate.settings, boothType: e.target.value } };
                setEstimate(updated);
                saveEstimate(updated, getToken);
              }} />
          </div>
        </div>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4 mb-6">
        <Card><Stat label="Total Sell" value={formatCurrency(totals.totalSell)} color="green" /></Card>
        <Card><Stat label="Total Cost" value={formatCurrency(totals.totalCost)} color="yellow" /></Card>
        <Card><Stat label="Margin" value={(totals.margin * 100).toFixed(1) + '%'} color={totals.margin > 0.3 ? 'green' : 'red'} /></Card>
        <Card><Stat label="Total Hours" value={formatNumber(totals.totalHours, 1)} color="blue" /></Card>
        <Card><Stat label="Weight (lbs)" value={formatNumber(totals.totalWeight, 0)} color="white" /></Card>
        <Card><Stat label="Parts" value={activeWorksheet?.parts?.length || 0} color="blue" /></Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Parts Catalog (left) */}
        <Card title="Parts Catalog" className="lg:col-span-1">
          <div className="space-y-3 mb-4">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-2.5 text-slate-500" />
              <input
                className="bg-[#334155] border border-[#475569] rounded-lg pl-9 pr-3 py-2 text-sm text-slate-200 w-full focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Search parts..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <Select
              options={categories.map(c => ({ value: c, label: c || 'All Categories' }))}
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
            />
          </div>
          <div className="space-y-1 max-h-[600px] overflow-y-auto">
            {filteredParts.map((part, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-2 rounded hover:bg-[#334155] cursor-pointer group"
                onClick={() => addPart(part)}
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-200 truncate">{part.description}</p>
                  <p className="text-xs text-slate-500">{part.category} {part.sku ? `• ${part.sku}` : ''}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-green-400">{formatCurrency(part.eachPrice)}</span>
                  <Plus size={14} className="text-blue-400 opacity-0 group-hover:opacity-100" />
                </div>
              </div>
            ))}
            {filteredParts.length === 0 && <p className="text-center text-slate-500 py-4">No parts found</p>}
          </div>
        </Card>

        {/* Selected Parts (right) */}
        <Card title={`${activeWorksheet?.name} Parts (${activeWorksheet?.parts?.length || 0})`} className="lg:col-span-2">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#334155] text-xs text-slate-500 uppercase">
                  <th className="py-2 px-2 text-left">Part</th>
                  <th className="py-2 px-2 text-right w-16">Qty</th>
                  <th className="py-2 px-2 text-right w-24">Each</th>
                  <th className="py-2 px-2 text-right w-24">Total Sell</th>
                  <th className="py-2 px-2 text-right w-24">Cost</th>
                  <th className="py-2 px-2 text-right w-16">Hrs</th>
                  <th className="py-2 px-2 text-right w-16">Wt</th>
                  <th className="py-2 px-2 w-8"></th>
                </tr>
              </thead>
              <tbody>
                {activeWorksheet?.parts?.map((part, i) => {
                  const laborCost = (part.fabHours || 0) * laborRate * (part.qty || 0);
                  const materialCost = (part.substrateCostTotal || 0) * (part.qty || 0) * materialMarkup;
                  const totalCost = laborCost + materialCost;
                  const sellPrice = (part.eachPrice || 0) * (part.qty || 0);
                  const weight = (part.weight || 0) * (part.qty || 0);
                  const hours = (part.fabHours || 0) * (part.qty || 0);

                  return (
                    <tr key={i} className="border-b border-[#334155]/50 hover:bg-[#334155]/20">
                      <td className="py-1 px-2">
                        <p className="text-slate-200 truncate max-w-xs">{part.description}</p>
                        <p className="text-xs text-slate-500">{part.category}</p>
                      </td>
                      <td className="py-1 px-2">
                        <input type="number" min="0"
                          className="bg-[#334155] rounded px-2 py-1 w-16 text-right text-slate-200 text-sm"
                          value={part.qty}
                          onChange={e => updatePartQty(i, e.target.value)}
                        />
                      </td>
                      <td className="py-1 px-2 text-right text-slate-300">{formatCurrency(part.eachPrice)}</td>
                      <td className="py-1 px-2 text-right text-green-400 font-medium">{formatCurrency(sellPrice)}</td>
                      <td className="py-1 px-2 text-right text-yellow-400">{formatCurrency(totalCost)}</td>
                      <td className="py-1 px-2 text-right text-slate-400">{formatNumber(hours, 1)}</td>
                      <td className="py-1 px-2 text-right text-slate-400">{formatNumber(weight, 0)}</td>
                      <td className="py-1 px-2">
                        <button onClick={() => removePart(i)} className="text-red-400 hover:text-red-300">
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {activeWorksheet?.parts?.length > 0 && (
                <tfoot>
                  <tr className="border-t-2 border-[#475569] font-semibold">
                    <td className="py-2 px-2 text-slate-400">Totals</td>
                    <td className="py-2 px-2 text-right text-slate-300">
                      {activeWorksheet.parts.reduce((s, p) => s + (p.qty || 0), 0)}
                    </td>
                    <td></td>
                    <td className="py-2 px-2 text-right text-green-400">{formatCurrency(totals.totalSell)}</td>
                    <td className="py-2 px-2 text-right text-yellow-400">{formatCurrency(totals.totalCost)}</td>
                    <td className="py-2 px-2 text-right text-slate-300">{formatNumber(totals.totalHours, 1)}</td>
                    <td className="py-2 px-2 text-right text-slate-300">{formatNumber(totals.totalWeight, 0)}</td>
                    <td></td>
                  </tr>
                </tfoot>
              )}
            </table>
            {(!activeWorksheet?.parts || activeWorksheet.parts.length === 0) && (
              <div className="text-center py-12 text-slate-500">
                <p>No parts selected</p>
                <p className="text-xs mt-1">Search and click parts from the catalog to add them</p>
              </div>
            )}
          </div>
        </Card>

        {/* Labor Allocation Section */}
        <Card className="mt-4">
          <div
            className="flex items-center justify-between cursor-pointer p-4 -m-4 mb-0"
            onClick={() => setExpandedLabor(!expandedLabor)}
          >
            <h3 className="text-lg font-semibold text-slate-200">Labor Allocation</h3>
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-400">
                Total: {formatNumber(laborAllocation.totalHours, 1)} hrs
              </span>
              {expandedLabor ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </div>
          </div>

          {expandedLabor && (
            <div className="mt-4 pt-4 border-t border-[#334155]">
              {/* Auto-calculated GEM hours */}
              <div className="mb-4">
                <h4 className="text-sm font-medium text-slate-300 mb-2">Auto-Calculated (from parts)</h4>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  <div className="p-2 bg-[#1e293b] rounded">
                    <p className="text-xs text-slate-500">GEM Handling</p>
                    <p className="text-slate-200">{formatNumber(laborAllocation.departments.gemHandling, 1)} hrs</p>
                  </div>
                  <div className="p-2 bg-[#1e293b] rounded">
                    <p className="text-xs text-slate-500">GEM Fabrication</p>
                    <p className="text-slate-200">{formatNumber(laborAllocation.departments.gemFab, 1)} hrs</p>
                  </div>
                  <div className="p-2 bg-[#1e293b] rounded">
                    <p className="text-xs text-slate-500">GEM Total</p>
                    <p className="text-blue-400 font-medium">{formatNumber(laborAllocation.departments.gemTotal, 1)} hrs</p>
                  </div>
                </div>
              </div>

              {/* Manual department inputs */}
              <div className="mb-4">
                <h4 className="text-sm font-medium text-slate-300 mb-2">Manual Department Hours</h4>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="text-xs text-slate-500">Carpenter</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      className="w-full bg-[#334155] rounded px-2 py-1 text-sm text-slate-200"
                      value={activeWorksheet.laborAllocation?.carpenter || 0}
                      onChange={e => updateLaborAllocation('carpenter', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">CNC</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      className="w-full bg-[#334155] rounded px-2 py-1 text-sm text-slate-200"
                      value={activeWorksheet.laborAllocation?.carpenterCnc || 0}
                      onChange={e => updateLaborAllocation('carpenterCnc', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Foreman</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      className="w-full bg-[#334155] rounded px-2 py-1 text-sm text-slate-200"
                      value={activeWorksheet.laborAllocation?.foreman || 0}
                      onChange={e => updateLaborAllocation('foreman', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Metal Shop</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      className="w-full bg-[#334155] rounded px-2 py-1 text-sm text-slate-200"
                      value={activeWorksheet.laborAllocation?.metalShop || 0}
                      onChange={e => updateLaborAllocation('metalShop', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Electrical</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      className="w-full bg-[#334155] rounded px-2 py-1 text-sm text-slate-200"
                      value={activeWorksheet.laborAllocation?.electrical || 0}
                      onChange={e => updateLaborAllocation('electrical', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Painter</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      className="w-full bg-[#334155] rounded px-2 py-1 text-sm text-slate-200"
                      value={activeWorksheet.laborAllocation?.painter || 0}
                      onChange={e => updateLaborAllocation('painter', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Graphics</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      className="w-full bg-[#334155] rounded px-2 py-1 text-sm text-slate-200"
                      value={activeWorksheet.laborAllocation?.graphics || 0}
                      onChange={e => updateLaborAllocation('graphics', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Graphics Mgr</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      className="w-full bg-[#334155] rounded px-2 py-1 text-sm text-slate-200"
                      value={activeWorksheet.laborAllocation?.graphicsMgr || 0}
                      onChange={e => updateLaborAllocation('graphicsMgr', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Warehouse</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      className="w-full bg-[#334155] rounded px-2 py-1 text-sm text-slate-200"
                      value={activeWorksheet.laborAllocation?.warehouse || 0}
                      onChange={e => updateLaborAllocation('warehouse', e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Overhead calculations */}
              <div className="mb-4">
                <h4 className="text-sm font-medium text-slate-300 mb-2">Overhead (Auto-calculated)</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-2 bg-[#1e293b] rounded">
                    <p className="text-xs text-slate-500">Design (5%)</p>
                    <p className="text-slate-200">{formatNumber(laborAllocation.overhead.design, 1)} hrs</p>
                    <p className="text-xs text-slate-500 mt-1">@ {formatCurrency(81.70)}/hr</p>
                  </div>
                  <div className="p-2 bg-[#1e293b] rounded">
                    <p className="text-xs text-slate-500">Detail (4%)</p>
                    <p className="text-slate-200">{formatNumber(laborAllocation.overhead.detailing, 1)} hrs</p>
                    <p className="text-xs text-slate-500 mt-1">@ {formatCurrency(46.77)}/hr</p>
                  </div>
                  <div className="p-2 bg-[#1e293b] rounded">
                    <p className="text-xs text-slate-500">PM (4%)</p>
                    <p className="text-slate-200">{formatNumber(laborAllocation.overhead.pm, 1)} hrs</p>
                    <p className="text-xs text-slate-500 mt-1">@ {formatCurrency(72.25)}/hr</p>
                  </div>
                  <div className="p-2 bg-[#1e293b] rounded">
                    <p className="text-xs text-slate-500">AM/EST (2%)</p>
                    <p className="text-slate-200">{formatNumber(laborAllocation.overhead.amEst, 1)} hrs</p>
                    <p className="text-xs text-slate-500 mt-1">@ {formatCurrency(60.10)}/hr</p>
                  </div>
                </div>
              </div>

              {/* Summary */}
              <div className="grid grid-cols-3 gap-3 pt-4 border-t border-[#334155]">
                <div className="text-center">
                  <p className="text-xs text-slate-500">Shop Hours</p>
                  <p className="text-lg font-bold text-slate-200">{formatNumber(laborAllocation.totalShopHours, 1)}</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-slate-500">Overhead Hours</p>
                  <p className="text-lg font-bold text-yellow-400">{formatNumber(laborAllocation.totalOverheadHours, 1)}</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-slate-500">Total Hours</p>
                  <p className="text-lg font-bold text-blue-400">{formatNumber(laborAllocation.totalHours, 1)}</p>
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}