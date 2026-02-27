import { useState } from 'react';
import { useAuth } from '@clerk/clerk-react';
import { Save } from 'lucide-react';
import { Card, Input, Select, Button, PageHeader, Stat } from '../components/UI';
import { formatCurrency, formatPercent, formatNumber } from '../utils/calculations';
import { saveEstimate } from '../utils/storage';
import controlPanel from '../data/control-panel.json';

export default function ControlPanelPage({ estimate, setEstimate }) {
  const { getToken } = useAuth();
  if (!estimate) {
    return <div className="text-center py-20"><p className="text-slate-400">Please create or select an estimate from the Dashboard first.</p></div>;
  }

  const settings = estimate.settings || {};

  function updateSetting(key, value) {
    const updated = {
      ...estimate,
      settings: { ...settings, [key]: value },
    };
    setEstimate(updated);
    saveEstimate(updated, getToken);
  }

  const selectedCity = controlPanel.laborRates.find(r => r.city === (settings.productionCity || 'Chicago'));

  return (
    <div>
      <PageHeader
        title="Control Panel"
        subtitle="Configure labor rates, markups, and production settings"
      />

      {/* Project Settings */}
      <Card title="Project Settings" className="mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Select
            label="Production City"
            tooltip="Affects labor rates and overhead calculations"
            value={settings.productionCity || 'Chicago'}
            onChange={e => updateSetting('productionCity', e.target.value)}
            options={controlPanel.laborRates.map(r => ({ value: r.city, label: r.city }))}
          />
          <Select
            label="Booth Type"
            tooltip="Rental, Purchase, Custom Purchase, etc."
            value={settings.boothType || 'Purchase'}
            onChange={e => updateSetting('boothType', e.target.value)}
            options={controlPanel.boothTypes.map(t => ({ value: t, label: t }))}
          />
          <Select
            label="Estimator"
            value={settings.estimator || ''}
            onChange={e => updateSetting('estimator', e.target.value)}
            options={[{ value: '', label: 'Select...' }, ...controlPanel.estimatorList.map(e => ({ value: e, label: e }))]}
          />
          <Select
            label="Account Executive"
            value={settings.ae || ''}
            onChange={e => updateSetting('ae', e.target.value)}
            options={[{ value: '', label: 'Select...' }, ...controlPanel.aeList.map(a => ({ value: a, label: a }))]}
          />
        </div>
      </Card>

      {/* Markup Settings */}
      <Card title="Markup Settings" className="mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Input
            label="Material Markup"
            tooltip="Applied to raw material costs (default: 1.59x)"
            type="number"
            step="0.01"
            value={settings.materialMarkup || 1.59}
            onChange={e => updateSetting('materialMarkup', parseFloat(e.target.value) || 1.59)}
          />
          <Input
            label="Buy-Outs Markup"
            tooltip="Applied to outsourced/purchased items (default: 3.14x)"
            type="number"
            step="0.01"
            value={settings.buyOutsMarkup || 3.14}
            onChange={e => updateSetting('buyOutsMarkup', parseFloat(e.target.value) || 3.14)}
          />
          <Input
            label="Production Days"
            tooltip="Number of days to build — affects overtime calculations"
            type="number"
            value={settings.productionDays || 30}
            onChange={e => updateSetting('productionDays', parseInt(e.target.value) || 30)}
          />
          <Input
            label="Default Exhibit Markup"
            tooltip="Standard markup for construction items (default: 1.7x)"
            type="number"
            step="0.1"
            value={settings.defaultMarkup || 1.7}
            onChange={e => updateSetting('defaultMarkup', parseFloat(e.target.value) || 1.7)}
          />
        </div>
      </Card>

      {/* Selected City Details */}
      {selectedCity && (
        <Card title={`Labor Rates — ${selectedCity.city}`} className="mb-6">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
            <div>
              <p className="text-xs text-slate-500">Warehouse Rate</p>
              <p className="text-lg font-bold text-slate-200">{formatCurrency(selectedCity.warehouse)}/hr</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Fringe %</p>
              <p className="text-lg font-bold text-slate-200">{formatPercent(selectedCity.fringePercent)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Overhead %</p>
              <p className="text-lg font-bold text-slate-200">{formatPercent(selectedCity.ohPercent)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Shop Cost</p>
              <p className="text-lg font-bold text-yellow-400">{formatCurrency(selectedCity.shopCost)}/hr</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Markup</p>
              <p className="text-lg font-bold text-slate-200">{formatNumber(selectedCity.markup, 2)}x</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Sell Rate</p>
              <p className="text-lg font-bold text-green-400">{formatCurrency(selectedCity.shopSellRate)}/hr</p>
            </div>
          </div>
        </Card>
      )}

      {/* All Labor Rates Reference */}
      <Card title="Labor Rates by City" className="mb-6">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#334155] text-xs text-slate-500 uppercase">
                <th className="py-2 px-3 text-left">City</th>
                <th className="py-2 px-3 text-right">Warehouse</th>
                <th className="py-2 px-3 text-right">Fringe %</th>
                <th className="py-2 px-3 text-right">OH %</th>
                <th className="py-2 px-3 text-right">Shop Cost</th>
                <th className="py-2 px-3 text-right">Markup</th>
                <th className="py-2 px-3 text-right">Sell Rate</th>
              </tr>
            </thead>
            <tbody>
              {controlPanel.laborRates.map((rate, i) => (
                <tr
                  key={i}
                  className={`border-b border-[#334155]/50 hover:bg-[#334155]/20 ${
                    rate.city === (settings.productionCity || 'Chicago') ? 'bg-blue-600/10' : ''
                  }`}
                >
                  <td className="py-2 px-3 font-medium text-slate-200">
                    {rate.city}
                    {rate.city === (settings.productionCity || 'Chicago') && (
                      <span className="text-xs text-blue-400 ml-2">← selected</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-right text-slate-300">{formatCurrency(rate.warehouse)}</td>
                  <td className="py-2 px-3 text-right text-slate-300">{formatPercent(rate.fringePercent)}</td>
                  <td className="py-2 px-3 text-right text-slate-300">{formatPercent(rate.ohPercent)}</td>
                  <td className="py-2 px-3 text-right text-yellow-400">{formatCurrency(rate.shopCost)}</td>
                  <td className="py-2 px-3 text-right text-slate-300">{formatNumber(rate.markup, 2)}x</td>
                  <td className="py-2 px-3 text-right text-green-400 font-medium">{formatCurrency(rate.shopSellRate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Booth Size Reference */}
      <Card title="Booth Size & Trailer Requirements">
        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-[#1e293b]">
              <tr className="border-b border-[#334155] text-xs text-slate-500 uppercase">
                <th className="py-2 px-3 text-left">Size</th>
                <th className="py-2 px-3 text-right">Sq Ft</th>
                <th className="py-2 px-3 text-right">Trailer Req.</th>
              </tr>
            </thead>
            <tbody>
              {controlPanel.boothSizes.map((s, i) => (
                <tr
                  key={i}
                  className={`border-b border-[#334155]/50 ${
                    s.size === estimate.boothSize ? 'bg-blue-600/10' : ''
                  }`}
                >
                  <td className="py-1 px-3 text-slate-200">
                    {s.size}
                    {s.size === estimate.boothSize && <span className="text-xs text-blue-400 ml-2">← current</span>}
                  </td>
                  <td className="py-1 px-3 text-right text-slate-300">{s.sqft}</td>
                  <td className="py-1 px-3 text-right text-slate-300">{s.trailerReq}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
