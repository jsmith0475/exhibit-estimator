import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { UserButton } from '@clerk/clerk-react';
import {
  Home, Calculator, Wrench, Image, Package, FileText, Users, Truck, Settings,
  Menu, X, ChevronRight, Info, BookOpen
} from 'lucide-react';

const navItems = [
  { path: '/', label: 'Dashboard', icon: Home },
  { path: '/budget', label: 'Quick Budget', icon: Calculator },
  { path: '/estimating', label: 'Detailed Estimate', icon: Wrench },
  { path: '/graphics', label: 'Graphics', icon: Image },
  { path: '/crates', label: 'Crates & Shipping', icon: Package },
  { path: '/production', label: 'Production Summary', icon: FileText },
  { path: '/labor', label: 'Labor Summary', icon: Users },
  { path: '/freight', label: 'Freight Calculator', icon: Truck },
  { path: '/settings', label: 'Control Panel', icon: Settings },
  { path: '/manual', label: 'User Manual', icon: BookOpen },
  { path: '/about', label: 'About', icon: Info },
];

export default function Layout({ children, estimate, onEstimateChange }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const location = useLocation();

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'w-64' : 'w-16'} bg-[#1e293b] border-r border-[#334155] flex flex-col transition-all duration-200 no-print`}>
        <div className="p-4 flex items-center justify-between border-b border-[#334155]">
          {sidebarOpen && (
            <div className="flex-1">
              <h1 className="text-lg font-bold text-blue-400">Exhibit</h1>
              <p className="text-xs text-slate-400">Estimator Pro</p>
            </div>
          )}
          <div className="flex items-center gap-2">
            <UserButton
              appearance={{
                elements: {
                  avatarBox: 'w-8 h-8',
                  userButtonPopoverCard: 'bg-gray-800 border-gray-700',
                  userButtonPopoverText: 'text-gray-300',
                  userButtonPopoverActionButton: 'text-gray-300 hover:text-white hover:bg-gray-700',
                }
              }}
            />
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-1 hover:bg-[#334155] rounded">
              {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        <nav className="flex-1 py-2 overflow-y-auto">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-4 py-2.5 mx-2 rounded-lg text-sm transition-colors ${
                  active
                    ? 'bg-blue-600/20 text-blue-400 font-medium'
                    : 'text-slate-400 hover:bg-[#334155] hover:text-slate-200'
                }`}
              >
                <Icon size={18} />
                {sidebarOpen && <span>{item.label}</span>}
                {sidebarOpen && active && <ChevronRight size={14} className="ml-auto" />}
              </Link>
            );
          })}
        </nav>

        {sidebarOpen && estimate?.clientName && (
          <div className="p-4 border-t border-[#334155]">
            <p className="text-xs text-slate-500">Current Estimate</p>
            <p className="text-sm text-slate-300 truncate">{estimate.clientName}</p>
            <p className="text-xs text-slate-500">{estimate.showName || 'No show'}</p>
          </div>
        )}
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto bg-[#0f172a]">
        <div className="p-6 max-w-[1600px] mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
