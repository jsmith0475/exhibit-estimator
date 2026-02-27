import { Card, PageHeader } from '../components/UI';
import { Mail, Globe, Phone, Building2 } from 'lucide-react';

export default function About() {
  return (
    <div>
      <PageHeader
        title="About Exhibit Estimator Pro"
        subtitle="Professional trade show exhibit cost estimation platform"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <Card title="About the Application">
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <p>
              Exhibit Estimator Pro is a comprehensive trade show exhibit cost estimation platform designed
              for exhibit houses, designers, and project managers. It streamlines the entire estimating workflow —
              from quick budgets and detailed part-by-part costing to graphics, crating, freight, and labor calculations.
            </p>
            <p>
              The platform generates professional client-facing PDF proposals with a single click,
              supports multi-user accounts with secure cloud storage, and calculates production summaries
              with margin analysis, overtime scenarios, and department-level hour breakdowns.
            </p>
            <p className="text-slate-500 text-xs">
              Version 1.0 · Built with React + Vite · © {new Date().getFullYear()} All rights reserved.
            </p>
          </div>
        </Card>

        <Card title="Contact">
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3 bg-[#1e293b] rounded-lg">
              <div className="w-12 h-12 bg-blue-600/20 rounded-full flex items-center justify-center">
                <Building2 size={20} className="text-blue-400" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-200">David Henclewski</p>
                <p className="text-xs text-slate-400">Creator & Lead Developer</p>
              </div>
            </div>

            <div className="space-y-3 pl-1">
              <a
                href="mailto:dhenclewsko@mac.com"
                className="flex items-center gap-3 text-sm text-slate-300 hover:text-blue-400 transition-colors"
              >
                <Mail size={16} className="text-slate-500" />
                dhenclewsko@mac.com
              </a>
            </div>

            <div className="mt-6 p-3 bg-[#334155]/30 rounded-lg">
              <p className="text-xs text-slate-400">
                For feature requests, bug reports, or general inquiries, please reach out via email.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
