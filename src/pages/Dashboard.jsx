import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { Plus, FileDown, FileUp, Trash2, Clock, DollarSign, FileText } from 'lucide-react';
import { Card, Button, PageHeader, Stat, Badge, Input } from '../components/UI';
import { getAllEstimates, deleteEstimate, exportEstimate, importEstimate, saveEstimate } from '../utils/storage';
import { formatCurrency, generateId } from '../utils/calculations';
import { PDFDownloadLink, pdf } from '@react-pdf/renderer';
import ProposalPDF from '../components/ProposalPDF';
import { generateProposalFilename } from '../utils/pdfHelpers';

export default function Dashboard({ estimate, setEstimate }) {
  const navigate = useNavigate();
  const { getToken } = useAuth();
  const [estimates, setEstimates] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEstimates();
  }, []);

  async function loadEstimates() {
    setLoading(true);
    try {
      const data = await getAllEstimates(getToken);
      setEstimates(data);
    } catch (error) {
      console.error('Error loading estimates:', error);
      setEstimates([]);
    } finally {
      setLoading(false);
    }
  }

  async function createNew() {
    const newEst = {
      id: generateId(),
      clientName: '',
      showName: '',
      boothSize: '20 x 20',
      budget: 0,
      budgetItems: [],
      parts: [],
      graphics: [],
      crates: [],
      freight: {},
      settings: {
        productionCity: 'Chicago',
        boothType: 'Purchase',
        estimator: '',
        ae: '',
        materialMarkup: 1.59,
        buyOutsMarkup: 3.14,
        productionDays: 30,
      },
    };
    setEstimate(newEst);
    await saveEstimate(newEst, getToken);
    await loadEstimates();
    navigate('/budget');
  }

  function loadEstimate(est) {
    setEstimate(est);
    navigate('/budget');
  }

  async function handleDelete(id) {
    if (confirm('Delete this estimate?')) {
      await deleteEstimate(id, getToken);
      await loadEstimates();
      if (estimate?.id === id) setEstimate(null);
    }
  }

  function handleExport(est) {
    exportEstimate(est);
  }

  async function handleImport(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = await importEstimate(file);
      saveEstimate(data);
      setEstimates(getAllEstimates());
      setEstimate(data);
    } catch (err) {
      alert('Failed to import: ' + err.message);
    }
    e.target.value = '';
  }

  async function handleGenerateProposal(est) {
    const blob = await pdf(
      <ProposalPDF estimate={est} settings={est.settings} />
    ).toBlob();

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = generateProposalFilename(est);
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <PageHeader
        title="Exhibit Estimator"
        subtitle="Trade show exhibit cost estimation tool"
        actions={
          <>
            <Button onClick={createNew}><Plus size={16} /> New Estimate</Button>
            <label>
              <Button variant="secondary" as="span">
                <FileUp size={16} /> Import
              </Button>
              <input type="file" accept=".json" className="hidden" onChange={handleImport} />
            </label>
          </>
        }
      />

      {/* Quick stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <Stat label="Total Estimates" value={estimates.length} color="blue" />
        </Card>
        <Card>
          <Stat
            label="Current Estimate"
            value={estimate?.clientName || 'None'}
            color={estimate ? 'green' : 'white'}
          />
        </Card>
        <Card>
          <Stat
            label="Current Budget"
            value={formatCurrency(estimate?.budget || 0)}
            color="yellow"
          />
        </Card>
        <Card>
          <Stat
            label="Booth Size"
            value={estimate?.boothSize || '—'}
            color="white"
          />
        </Card>
      </div>

      {/* Estimates list */}
      <Card title="Saved Estimates">
        {estimates.length === 0 ? (
          <div className="text-center py-12">
            <DollarSign size={48} className="mx-auto text-slate-600 mb-4" />
            <p className="text-slate-400 mb-2">No estimates yet</p>
            <p className="text-slate-500 text-sm mb-4">Create your first estimate to get started</p>
            <Button onClick={createNew}><Plus size={16} /> Create Estimate</Button>
          </div>
        ) : (
          <div className="space-y-2">
            {estimates.map(est => (
              <div
                key={est.id}
                className={`flex items-center justify-between p-4 rounded-lg border transition-colors cursor-pointer ${
                  estimate?.id === est.id
                    ? 'border-blue-500/50 bg-blue-600/10'
                    : 'border-[#334155] hover:bg-[#334155]/50'
                }`}
                onClick={() => loadEstimate(est)}
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-200">{est.clientName || 'Untitled'}</span>
                    {estimate?.id === est.id && <Badge color="green">Active</Badge>}
                    <Badge>{est.settings?.boothType || 'Purchase'}</Badge>
                  </div>
                  <div className="flex items-center gap-4 mt-1 text-xs text-slate-500">
                    <span>{est.showName || 'No show'}</span>
                    <span>{est.boothSize}</span>
                    <span className="flex items-center gap-1">
                      <Clock size={12} />
                      {est.updatedAt ? new Date(est.updatedAt).toLocaleDateString() : '—'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-lg font-semibold text-green-400">{formatCurrency(est.budget || 0)}</span>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); handleGenerateProposal(est); }} title="Generate Proposal">
                      <FileText size={14} />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); handleExport(est); }} title="Export JSON">
                      <FileDown size={14} />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); handleDelete(est.id); }} title="Delete">
                      <Trash2 size={14} className="text-red-400" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
