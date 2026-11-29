// ============================================================
// Formatting utilities
// ============================================================

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
};

export const formatDate = (dateStr: string | null | undefined): string => {
  if (!dateStr) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(dateStr));
  } catch {
    return dateStr;
  }
};

export const formatDateTime = (dateStr: string | null | undefined): string => {
  if (!dateStr) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(dateStr));
  } catch {
    return dateStr;
  }
};

export const getRideStatusColor = (status: string): string => {
  const map: Record<string, string> = {
    REQUESTED: 'badge-warning',
    DRIVER_ASSIGNED: 'badge-info',
    IN_PROGRESS: 'badge-cyan',
    COMPLETED: 'badge-success',
    CANCELLED: 'badge-error',
  };
  return map[status?.toUpperCase()] ?? 'badge-info';
};

export const getPaymentStatusColor = (status: string): string => {
  const map: Record<string, string> = {
    SUCCESS: 'badge-success',
    PENDING: 'badge-warning',
    FAILED: 'badge-error',
    REFUNDED: 'badge-info',
  };
  return map[status?.toUpperCase()] ?? 'badge-info';
};

export const getSubscriptionStatusColor = (status: string): string => {
  const map: Record<string, string> = {
    ACTIVE: 'badge-success',
    PENDING: 'badge-warning',
    EXPIRED: 'badge-error',
    CANCELLED: 'badge-error',
    EXHAUSTED: 'badge-error',
  };
  return map[status?.toUpperCase()] ?? 'badge-info';
};
