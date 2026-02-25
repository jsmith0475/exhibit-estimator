import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import BudgetCalculator from './pages/BudgetCalculator';
import DetailedEstimating from './pages/DetailedEstimating';
import GraphicsCalculator from './pages/GraphicsCalculator';
import CratesShipping from './pages/CratesShipping';
import ProductionSummary from './pages/ProductionSummary';
import LaborSummary from './pages/LaborSummary';
import FreightCalculator from './pages/FreightCalculator';
import ControlPanelPage from './pages/ControlPanel';
import { getAllEstimates, saveEstimate } from './utils/storage';
import demoEstimate from './data/demo-estimate.json';

function loadOrSeedEstimate() {
  const estimates = getAllEstimates();
  if (estimates.length > 0) return estimates[estimates.length - 1];
  // First visit — seed with a realistic demo estimate
  saveEstimate(demoEstimate);
  return demoEstimate;
}

export default function App() {
  const [estimate, setEstimate] = useState(loadOrSeedEstimate);

  return (
    <BrowserRouter>
      <Layout estimate={estimate} onEstimateChange={setEstimate}>
        <Routes>
          <Route path="/" element={<Dashboard estimate={estimate} setEstimate={setEstimate} />} />
          <Route path="/budget" element={<BudgetCalculator estimate={estimate} setEstimate={setEstimate} />} />
          <Route path="/estimating" element={<DetailedEstimating estimate={estimate} setEstimate={setEstimate} />} />
          <Route path="/graphics" element={<GraphicsCalculator estimate={estimate} setEstimate={setEstimate} />} />
          <Route path="/crates" element={<CratesShipping estimate={estimate} setEstimate={setEstimate} />} />
          <Route path="/production" element={<ProductionSummary estimate={estimate} />} />
          <Route path="/labor" element={<LaborSummary estimate={estimate} />} />
          <Route path="/freight" element={<FreightCalculator estimate={estimate} setEstimate={setEstimate} />} />
          <Route path="/settings" element={<ControlPanelPage estimate={estimate} setEstimate={setEstimate} />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
