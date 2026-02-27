import { useState, useMemo } from 'react';
import { useAuth } from '@clerk/clerk-react';
import { Card, Select, PageHeader, Stat, Input } from '../components/UI';
import { formatCurrency, formatNumber } from '../utils/calculations';
import { saveEstimate } from '../utils/storage';
import freightData from '../data/freight.json';
import controlPanel from '../data/control-panel.json';

export default function FreightCalculator({ estimate, setEstimate }) {
  const { getToken } = useAuth();
  if (!estimate) {
    return <div className="text-center py-20"><p className="text-slate-400">Please create or select an estimate from the Dashboard first.</p></div>;
  }

  const [origin, setOrigin] = useState(estimate.freight?.origin || '');
  const [destination, setDestination] = useState(estimate.freight?.destination || '');
  const [trailerReq, setTrailerReq] = useState(estimate.freight?.trailerReq || 1);
  const [roundTrip, setRoundTrip] = useState(estimate.freight?.roundTrip ?? true);

  // Use shippingMethod from settings, defaulting to 'Standard'
  const shippingMethod = estimate.settings?.shippingMethod || 'Standard';
  const freightType = shippingMethod.toLowerCase();

  const freightMatrix = freightType === 'advance' ? freightData.advance
    : freightType === 'direct' ? freightData.direct
    : freightData.standard;

  const origins = freightMatrix.origins.map(o => o.code || o.name);
  const destinations = freightMatrix.destinations;

  function updateFreight(updates) {
    const newFreight = { ...estimate.freight, ...updates };
    const updated = { ...estimate, freight: newFreight };
    setEstimate(updated);
    saveEstimate(updated, getToken);
  }

  const rate = useMemo(() => {
    if (!origin || !destination) return null;
    const originData = freightMatrix.origins.find(o => (o.code || o.name) === origin);
    if (!originData) return null;
    return originData.rates[destination] || null;
  }, [origin, destination, freightMatrix]);

  const totalCost = rate ? rate * trailerReq * (roundTrip ? 2 : 1) : 0;

  // Build full rate table for selected origin
  const rateTable = useMemo(() => {
    if (!origin) return [];
    const originData = freightMatrix.origins.find(o => (o.code || o.name) === origin);
    if (!originData) return [];
    return destinations.map(dest => ({
      city: dest,
      rate: originData.rates[dest] || null,
    })).filter(r => r.rate !== null);
  }, [origin, freightMatrix, destinations]);

  // Trailer requirements reference
  const boothSize = estimate.boothSize || '20 x 20';
  const sizeMatch = controlPanel.boothSizes.find(s => s.size === boothSize);
  const suggestedTrailer = sizeMatch?.trailerReq || 1;

  return (
    <div>
      <PageHeader
        title="Freight Calculator"
        subtitle="Calculate shipping costs between production and show locations"
      />

      {/* Configuration */}
      <Card className="mb-6">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <Select
            label="Shipping Method"
            tooltip="Standard, Advance, or Direct show shipping"
            value={shippingMethod}
            onChange={async (e) => {
              const updated = {
                ...estimate,
                settings: { ...estimate.settings, shippingMethod: e.target.value }
              };
              setEstimate(updated);
              await saveEstimate(updated, getToken);
            }}
            options={[
              { value: 'Standard', label: 'Standard Shows' },
              { value: 'Advance', label: 'Advance Shows' },
              { value: 'Direct', label: 'Direct Shows' },
            ]}
          />
          <Select
            label="Origin (Production City)"
            value={origin}
            onChange={e => { setOrigin(e.target.value); updateFreight({ origin: e.target.value }); }}
            options={[{ value: '', label: 'Select origin...' }, ...origins.map(o => ({ value: o, label: o }))]}
          />
          <Select
            label="Destination (Show City)"
            value={destination}
            onChange={e => { setDestination(e.target.value); updateFreight({ destination: e.target.value }); }}
            options={[{ value: '', label: 'Select destination...' }, ...destinations.map(d => ({ value: d, label: d }))]}
          />
          <Select
            label={`Trailer Requirement (suggested: ${suggestedTrailer})`}
            tooltip="Based on booth size — larger booths need more trailers"
            value={trailerReq}
            onChange={e => { setTrailerReq(parseFloat(e.target.value)); updateFreight({ trailerReq: parseFloat(e.target.value) }); }}
            options={controlPanel.trailerOptions.map(t => ({ value: t, label: t + (t === 1 ? ' trailer' : ' trailers') }))}
          />
          <Select
            label="Trip Type"
            value={roundTrip ? 'round' : 'one'}
            onChange={e => { const rt = e.target.value === 'round'; setRoundTrip(rt); updateFreight({ roundTrip: rt }); }}
            options={[
              { value: 'one', label: 'One Way' },
              { value: 'round', label: 'Round Trip' },
            ]}
          />
        </div>
      </Card>

      {/* Result */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <Stat
            label="One-Way Rate"
            value={rate ? formatCurrency(rate) : '—'}
            color="blue"
            subtitle="Per trailer"
          />
        </Card>
        <Card>
          <Stat
            label="Trailer Req."
            value={trailerReq}
            color="white"
            subtitle={`Booth: ${boothSize}`}
          />
        </Card>
        <Card>
          <Stat
            label={roundTrip ? 'Round Trip Cost' : 'One-Way Cost'}
            value={formatCurrency(totalCost)}
            color="green"
          />
        </Card>
        <Card>
          <Stat
            label="Markup (1.3x)"
            value={formatCurrency(totalCost * 1.3)}
            color="yellow"
            subtitle="Typical field markup"
          />
        </Card>
      </div>

      {/* Rate Table for selected origin */}
      {origin && (
        <Card title={`Rates from ${origin}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#334155] text-xs text-slate-500 uppercase">
                  <th className="py-2 px-3 text-left">Destination</th>
                  <th className="py-2 px-3 text-right">One-Way Rate</th>
                  <th className="py-2 px-3 text-right">× {trailerReq} Trailer{trailerReq !== 1 ? 's' : ''}</th>
                  <th className="py-2 px-3 text-right">Round Trip</th>
                </tr>
              </thead>
              <tbody>
                {rateTable.map((r, i) => (
                  <tr
                    key={i}
                    className={`border-b border-[#334155]/50 hover:bg-[#334155]/20 ${r.city === destination ? 'bg-blue-600/10' : ''}`}
                  >
                    <td className="py-2 px-3 text-slate-200">{r.city} {r.city === destination && <span className="text-xs text-blue-400 ml-1">← selected</span>}</td>
                    <td className="py-2 px-3 text-right text-slate-300">{formatCurrency(r.rate)}</td>
                    <td className="py-2 px-3 text-right text-slate-300">{formatCurrency(r.rate * trailerReq)}</td>
                    <td className="py-2 px-3 text-right text-green-400">{formatCurrency(r.rate * trailerReq * 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rateTable.length === 0 && (
              <p className="text-center py-8 text-slate-500">No rates available from this origin</p>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-4">
            Note: Rates are one way (deliver to or pickup from convention center). Round trip includes return.
          </p>
        </Card>
      )}
    </div>
  );
}
