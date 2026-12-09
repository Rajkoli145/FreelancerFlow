import React from 'react';

export default function ClientStatusBadge({ status }) {
  // Covers both client lifecycle states ('Active'/'Archived') and the invoice
  // states this badge is also reused for on the client detail page.
  const statusConfig = {
    active: {
      label: 'Active',
      classes: 'bg-green-100 text-green-700 border-green-200',
    },
    archived: {
      label: 'Archived',
      classes: 'bg-gray-100 text-gray-700 border-gray-200',
    },
    paid: {
      label: 'Paid',
      classes: 'bg-green-100 text-green-700 border-green-200',
    },
    pending: {
      label: 'Pending',
      classes: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    },
    partial: {
      label: 'Partial',
      classes: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    },
    draft: {
      label: 'Draft',
      classes: 'bg-gray-100 text-gray-700 border-gray-200',
    },
    sent: {
      label: 'Sent',
      classes: 'bg-blue-100 text-blue-700 border-blue-200',
    },
    viewed: {
      label: 'Viewed',
      classes: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    },
    overdue: {
      label: 'Overdue',
      classes: 'bg-red-100 text-red-700 border-red-200',
    },
  };

  const config = statusConfig[status?.toLowerCase()] || statusConfig.pending;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${config.classes}`}
    >
      {config.label}
    </span>
  );
}
