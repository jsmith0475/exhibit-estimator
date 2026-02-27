import { Card, PageHeader } from '../components/UI';

function Section({ title, children }) {
  return (
    <Card title={title} className="mb-6">
      <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
        {children}
      </div>
    </Card>
  );
}

function Step({ number, title, children }) {
  return (
    <div className="flex gap-3">
      <div className="w-7 h-7 bg-blue-600/20 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
        <span className="text-xs font-bold text-blue-400">{number}</span>
      </div>
      <div>
        <p className="font-medium text-slate-200 mb-1">{title}</p>
        <div className="text-slate-400 text-sm">{children}</div>
      </div>
    </div>
  );
}

export default function UserManual() {
  return (
    <div>
      <PageHeader
        title="User Manual"
        subtitle="How to use Exhibit Estimator Pro"
      />

      <Section title="Getting Started">
        <Step number="1" title="Create an Estimate">
          <p>From the <strong>Dashboard</strong>, click <strong>"+ New Estimate"</strong> to create a new project. Enter the client name and show name to get started.</p>
        </Step>
        <Step number="2" title="Choose Your Workflow">
          <p>Use <strong>Quick Budget</strong> for ballpark estimates, or <strong>Detailed Estimate</strong> for part-by-part costing. Both feed into the same production summary.</p>
        </Step>
        <Step number="3" title="Generate a Proposal">
          <p>When your estimate is complete, click <strong>"Generate Proposal"</strong> to download a professional PDF you can send directly to your client.</p>
        </Step>
      </Section>

      <Section title="Dashboard">
        <p>
          The Dashboard is your home base. It shows all your saved estimates with client names, show names, and last-modified dates.
          From here you can create new estimates, open existing ones, import/export estimate files, delete estimates, or generate client proposals.
        </p>
        <p>
          Click any estimate to load it into the workspace. The currently active estimate appears in the sidebar footer.
        </p>
      </Section>

      <Section title="Quick Budget Calculator">
        <p>
          The Quick Budget tool provides a high-level cost estimate organized into two categories:
          <strong> Construction & Exhibit Items</strong> and <strong>Field Services</strong>.
        </p>
        <p>
          Each line item has a cost, quantity, and markup multiplier. The tool calculates sell prices automatically
          and shows budget variance — how your actual estimate compares to the client's stated budget.
        </p>
        <p>
          <strong>Key metrics:</strong> Square footage cost ($/SF), grand total, and budget variance are displayed at the top.
          Green means under budget; red means over.
        </p>
      </Section>

      <Section title="Detailed Estimating">
        <p>
          For precise estimates, the Detailed Estimating page lets you define individual parts with specific
          materials, fabrication hours, handling labor, substrate costs, and dimensions. Each part calculates
          its own sell price, weight, and footage.
        </p>
        <p>
          Parts are grouped into worksheets. You can name each worksheet (e.g., "Reception Counter", "Meeting Room Walls")
          and add descriptions. All parts roll up into the Production Summary automatically.
        </p>
      </Section>

      <Section title="Graphics Calculator">
        <p>
          Calculate graphics costs based on substrate type, dimensions, quantity, and production timeline.
          The calculator supports rush pricing tiers — the shorter your production window, the higher the per-square-foot cost.
        </p>
        <p>
          <strong>Rush tiers:</strong> 45+ days (standard), 30-45 days, 15-29 days, 8-14 days, 4-7 days, and 1-3 days (premium rush).
          Pricing adjusts automatically based on the selected tier.
        </p>
      </Section>

      <Section title="Crates & Shipping">
        <p>
          Define custom crate dimensions, materials, and packaging requirements. The calculator factors in
          lumber costs, hardware, labor hours for crate construction, and packaging materials.
          Weight calculations feed directly into the Freight Calculator.
        </p>
      </Section>

      <Section title="Freight Calculator">
        <p>
          Estimate shipping costs based on weight, distance, and carrier. Configure origin and destination cities,
          and the calculator provides freight estimates for your exhibit shipment.
        </p>
      </Section>

      <Section title="Production Summary">
        <p>
          The Production Summary is your master rollup — it aggregates data from all modules (detailed parts, graphics, crates)
          into a single view showing total hours, material costs, labor costs, sell prices, margins, and weight.
        </p>
        <p>
          It includes overhead calculations (design, project management, detailing, estimating) as percentage-based
          allocations of total production hours, plus fee calculations (material handling, credit card fees, sales commission).
        </p>
        <p>
          <strong>Overtime scenarios</strong> show cost impact for compressed production timelines (29-day, 21-day, and 14-day schedules).
        </p>
      </Section>

      <Section title="Labor Summary">
        <p>
          Breaks down labor hours by department (GEM, Carpenter, Foreman, etc.) and shows cost-per-hour calculations
          by production city. Use this to plan staffing and identify labor-heavy modules.
        </p>
      </Section>

      <Section title="Control Panel (Settings)">
        <p>
          Configure global settings that affect all calculations:
        </p>
        <ul className="list-disc list-inside space-y-1 text-slate-400 ml-2">
          <li><strong>Production City</strong> — sets labor rates (Chicago, Las Vegas, Orlando, etc.)</li>
          <li><strong>Booth Type</strong> — Purchase vs. Rental affects pricing calculations</li>
          <li><strong>Material Markup</strong> — default multiplier for material costs</li>
          <li><strong>Buy-Outs Markup</strong> — multiplier for outsourced items</li>
          <li><strong>Production Days</strong> — affects overtime scenario calculations</li>
          <li><strong>Estimator / AE</strong> — names appear on generated proposals</li>
        </ul>
      </Section>

      <Section title="Generating Client Proposals">
        <p>
          The <strong>Generate Proposal</strong> button (available on Dashboard and Production Summary) creates a
          professional PDF document formatted for your client. The proposal includes:
        </p>
        <ul className="list-disc list-inside space-y-1 text-slate-400 ml-2">
          <li>Cover page with client name, show, and booth details</li>
          <li>Executive summary with total investment</li>
          <li>Detailed cost breakdown by category (construction, graphics, crating, freight, field services, overhead)</li>
          <li>Standard terms and assumptions</li>
        </ul>
        <p className="text-yellow-400/80 text-xs mt-2">
          <strong>Important:</strong> The PDF shows only sell prices — no internal costs, markups, or margins are included.
          It is safe to send directly to clients.
        </p>
      </Section>

      <Section title="Import & Export">
        <p>
          <strong>Export:</strong> Download any estimate as a JSON file for backup or sharing between team members.
          Use the export icon on the Dashboard next to each estimate.
        </p>
        <p>
          <strong>Import:</strong> Upload a previously exported JSON file to restore an estimate.
          Click the import button on the Dashboard to load from file.
        </p>
      </Section>

      <Section title="Tips & Best Practices">
        <p><strong>Start with Quick Budget</strong> for initial client conversations, then move to Detailed Estimating
          once the project scope is confirmed.</p>
        <p><strong>Check the Production Summary</strong> before generating a proposal — it catches calculation issues
          across all modules in one view.</p>
        <p><strong>Use the Control Panel</strong> to set your city and markups before starting a new estimate —
          these defaults apply to all new line items.</p>
        <p><strong>Export regularly</strong> as a backup, especially before making major changes to an estimate.</p>
      </Section>
    </div>
  );
}
