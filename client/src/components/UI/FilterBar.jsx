import React from 'react';
import { Filter, X } from 'lucide-react';

const FilterBar = ({ filters, onFilterChange, onReset, children }) => {
  const hasActiveFilters = Object.values(filters || {}).some(v => v && v !== '');

  return (
    <div className="card mb-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-sm font-medium text-neutral-600">
          <Filter className="w-4 h-4" />
          <span>Filters</span>
        </div>
        <div className="flex flex-wrap items-center gap-3 flex-1">
          {children}
        </div>
        {hasActiveFilters && (
          <button
            onClick={onReset}
            className="flex items-center gap-1.5 text-xs text-neutral-500 hover:text-danger-600 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            Reset
          </button>
        )}
      </div>
    </div>
  );
};

export const FilterSelect = ({ label, value, onChange, options, placeholder = 'All' }) => (
  <div className="flex items-center gap-2">
    {label && <label className="text-xs text-neutral-500 whitespace-nowrap">{label}</label>}
    <select value={value} onChange={(e) => onChange(e.target.value)}
      className="select text-xs py-1.5 px-2 min-w-[120px]">
      <option value="">{placeholder}</option>
      {options.map((opt) => (
        <option key={opt.value ?? opt} value={opt.value ?? opt}>
          {opt.label ?? opt}
        </option>
      ))}
    </select>
  </div>
);

export const FilterInput = ({ label, value, onChange, placeholder = 'Search...' }) => (
  <div className="flex items-center gap-2 flex-1 min-w-[200px]">
    {label && <label className="text-xs text-neutral-500 whitespace-nowrap">{label}</label>}
    <input
      type="text" value={value} onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="input text-xs py-1.5 flex-1"
    />
  </div>
);

export const FilterDate = ({ label, value, onChange }) => (
  <div className="flex items-center gap-2">
    {label && <label className="text-xs text-neutral-500 whitespace-nowrap">{label}</label>}
    <input type="date" value={value} onChange={(e) => onChange(e.target.value)}
      className="input text-xs py-1.5 w-auto" />
  </div>
);

export default FilterBar;
