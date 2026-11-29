import React from 'react';

interface LoadingSkeletonProps {
  rows?: number;
  className?: string;
}

const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({ rows = 3, className = '' }) => {
  return (
    <div className={`space-y-4 ${className}`}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="card">
          <div className="space-y-3">
            <div className="shimmer h-4 rounded w-1/3" style={{ background: 'var(--bg-elevated)' }}></div>
            <div className="shimmer h-3 rounded w-2/3" style={{ background: 'var(--bg-elevated)' }}></div>
            <div className="shimmer h-3 rounded w-1/2" style={{ background: 'var(--bg-elevated)' }}></div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default LoadingSkeleton;
