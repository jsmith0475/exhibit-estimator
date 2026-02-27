export function calculateMilestones(showOpenDate, showCloseDate, productionDays = 14) {
  if (!showOpenDate) return [];

  const open = new Date(showOpenDate);
  const close = showCloseDate ? new Date(showCloseDate) : null;

  const milestones = [
    {
      name: 'Client Presentation',
      date: addDays(open, -90),
      daysFromOpen: -90,
      description: 'Initial concept presentation to client'
    },
    {
      name: 'Signed Contract',
      date: addDays(open, -75),
      daysFromOpen: -75,
      description: 'Contract execution and deposit received'
    },
    {
      name: 'Graphic Art Due',
      date: addDays(open, -45),
      daysFromOpen: -45,
      description: 'Final artwork files due from client'
    },
    {
      name: 'Client Preview',
      date: addDays(open, -30),
      daysFromOpen: -30,
      description: 'Pre-show client review and walkthrough'
    },
    {
      name: 'Load Out',
      date: addDays(open, -productionDays),
      daysFromOpen: -productionDays,
      description: 'Exhibit ships from production facility'
    },
    {
      name: 'Move In',
      date: addDays(open, -2),
      daysFromOpen: -2,
      description: 'Installation begins at show venue'
    },
    {
      name: 'Show Open',
      date: open,
      daysFromOpen: 0,
      description: 'Exhibition opens to attendees'
    }
  ];

  if (close) {
    milestones.push({
      name: 'Show Close',
      date: close,
      daysFromOpen: Math.floor((close - open) / (1000 * 60 * 60 * 24)),
      description: 'Exhibition closes, dismantling begins'
    });
  }

  return milestones.map(m => ({
    ...m,
    dateString: formatMilestoneDate(m.date),
    isPast: m.date < new Date(),
    isToday: isToday(m.date),
    isFuture: m.date > new Date()
  }));
}

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function isToday(date) {
  const today = new Date();
  return date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear();
}

export function formatMilestoneDate(date) {
  const options = {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  };
  return date.toLocaleDateString('en-US', options);
}

export function getMilestoneStatus(milestone) {
  if (milestone.isPast) return { color: 'slate', label: 'Complete' };
  if (milestone.isToday) return { color: 'blue', label: 'Today' };
  if (milestone.daysFromOpen >= -7 && milestone.daysFromOpen <= 0) {
    return { color: 'yellow', label: 'Upcoming' };
  }
  return { color: 'green', label: 'Scheduled' };
}