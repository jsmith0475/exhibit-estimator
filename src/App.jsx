import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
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
import About from './pages/About';
import UserManual from './pages/UserManual';
import { Login } from './pages/Login';
import { Signup } from './pages/Signup';
import { ProtectedRoute } from './components/ProtectedRoute';
import { getAllEstimates, saveEstimate } from './utils/storage';
import demoEstimate from './data/demo-estimate.json';

export default function App() {
  const [estimate, setEstimate] = useState(null);
  const [loading, setLoading] = useState(true);
  const { getToken, isLoaded, isSignedIn } = useAuth();

  useEffect(() => {
    async function loadEstimates() {
      if (!isLoaded) return;

      setLoading(true);
      try {
        if (isSignedIn && getToken) {
          const estimates = await getAllEstimates(getToken);
          if (estimates.length > 0) {
            setEstimate(estimates[0]);
          } else {
            const newEstimate = { ...demoEstimate, id: crypto.randomUUID() };
            const saved = await saveEstimate(newEstimate, getToken);
            setEstimate(saved);
          }
        } else {
          const estimates = await getAllEstimates();
          if (estimates.length > 0) {
            setEstimate(estimates[estimates.length - 1]);
          } else {
            await saveEstimate(demoEstimate);
            setEstimate(demoEstimate);
          }
        }
      } catch (error) {
        console.error('Error loading estimates:', error);
        setEstimate(demoEstimate);
      } finally {
        setLoading(false);
      }
    }

    loadEstimates();
  }, [isLoaded, isSignedIn, getToken]);

  if (loading || !estimate) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-gray-400">Loading estimates...</div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <Layout estimate={estimate} onEstimateChange={setEstimate}>
                <Routes>
                  <Route path="/" element={<Dashboard estimate={estimate} setEstimate={setEstimate} />} />
                  <Route path="/budget" element={<BudgetCalculator estimate={estimate} setEstimate={setEstimate} />} />
                  <Route path="/estimating" element={<DetailedEstimating estimate={estimate} setEstimate={setEstimate} />} />
                  <Route path="/graphics" element={<GraphicsCalculator estimate={estimate} setEstimate={setEstimate} />} />
                  <Route path="/crates" element={<CratesShipping estimate={estimate} setEstimate={setEstimate} />} />
                  <Route path="/production" element={<ProductionSummary estimate={estimate} setEstimate={setEstimate} />} />
                  <Route path="/labor" element={<LaborSummary estimate={estimate} />} />
                  <Route path="/freight" element={<FreightCalculator estimate={estimate} setEstimate={setEstimate} />} />
                  <Route path="/settings" element={<ControlPanelPage estimate={estimate} setEstimate={setEstimate} />} />
                  <Route path="/manual" element={<UserManual />} />
                  <Route path="/about" element={<About />} />
                </Routes>
              </Layout>
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
