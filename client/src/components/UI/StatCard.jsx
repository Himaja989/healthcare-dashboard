import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

const StatCard = ({
  title, value, subtitle, icon: Icon, color = 'primary',
  trend, trendValue, loading = false, onClick, className = ''
}) => {
  const colorMap = {
    primary: {
      bg: 'bg-primary-50', icon: 'text-primary-600',
      border: 'border-primary-100', ring: 'ring-primary-200'
    },
    success: {
      bg: 'bg-success-50', icon: 'text-success-600',
      border: 'border-success-100', ring: 'ring-success-200'
    },
    warning: {
      bg: 'bg-warning-50', icon: 'text-warning-600',
      border: 'border-warning-100', ring: 'ring-warning-200'
    },
    danger: {
      bg: 'bg-danger-50', icon: 'text-danger-600',
      border: 'border-danger-100', ring: 'ring-danger-200'
    },
    neutral: {
      bg: 'bg-neutral-100', icon: 'text-neutral-600',
      border: 'border-neutral-200', ring: 'ring-neutral-200'
    }
  };
  const c = colorMap[color] || colorMap.primary;

  if (loading) {
    return (
      <div className={`card ${className}`}>
        <div className="flex items-start justify-between">
          <div className="space-y-2 flex-1">
            <div className="skeleton h-3 w-24 rounded" />
            <div className="skeleton h-8 w-16 rounded" />
            <div className="skeleton h-3 w-32 rounded" />
          </div>
          <div className={`skeleton w-12 h-12 rounded-xl`} />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`card ${onClick ? 'cursor-pointer hover:shadow-card-hover transition-shadow' : ''} ${className}`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">{title}</p>
          <p className="text-3xl font-bold text-neutral-900 mt-1.5 leading-none">{value ?? '—'}</p>
          {subtitle && <p className="text-sm text-neutral-500 mt-1">{subtitle}</p>}
          {(trend !== undefined || trendValue !== undefined) && (
            <div className="flex items-center gap-1 mt-2">
              {trend === 'up' && <TrendingUp className="w-3.5 h-3.5 text-success-600" />}
              {trend === 'down' && <TrendingDown className="w-3.5 h-3.5 text-danger-600" />}
              {trend === 'neutral' && <Minus className="w-3.5 h-3.5 text-neutral-400" />}
              {trendValue && (
                <span className={`text-xs font-medium ${
                  trend === 'up' ? 'text-success-600' :
                  trend === 'down' ? 'text-danger-600' :
                  'text-neutral-500'
                }`}>
                  {trendValue}
                </span>
              )}
            </div>
          )}
        </div>
        {Icon && (
          <div className={`w-12 h-12 rounded-xl ${c.bg} flex items-center justify-center flex-shrink-0 ml-4 border ${c.border}`}>
            <Icon className={`w-6 h-6 ${c.icon}`} />
          </div>
        )}
      </div>
    </div>
  );
};

export default StatCard;
