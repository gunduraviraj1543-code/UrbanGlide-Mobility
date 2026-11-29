import React from 'react';

interface StatusBadgeProps {
  status: string;
  className?: string;
}

const statusMap: Record<string, { label: string; cls: string }> = {
  // Ride statuses
  REQUESTED: { label: 'Requested', cls: 'badge-warning' },
  DRIVER_ASSIGNED: { label: 'Driver Assigned', cls: 'badge-info' },
  IN_PROGRESS: { label: 'In Progress', cls: 'badge-cyan' },
  COMPLETED: { label: 'Completed', cls: 'badge-success' },
  CANCELLED: { label: 'Cancelled', cls: 'badge-error' },
  // Payment statuses
  SUCCESS: { label: 'Success', cls: 'badge-success' },
  PENDING: { label: 'Pending', cls: 'badge-warning' },
  FAILED: { label: 'Failed', cls: 'badge-error' },
  REFUNDED: { label: 'Refunded', cls: 'badge-info' },
  // Subscription statuses
  ACTIVE: { label: 'Active', cls: 'badge-success' },
  EXPIRED: { label: 'Expired', cls: 'badge-error' },
  EXHAUSTED: { label: 'Exhausted', cls: 'badge-error' },
};

const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
  const normalized = status?.toUpperCase() ?? '';
  const config = statusMap[normalized] ?? { label: status, cls: 'badge-info' };

  return (
    <span className={`badge ${config.cls} ${className}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current inline-block"></span>
      {config.label}
    </span>
  );
};

export default StatusBadge;
