import React, { useState } from 'react';

interface AddressSearchProps {
  onSearch: (query: string) => void;
  isLoading: boolean;
}

export default function AddressSearch({ onSearch, isLoading }: AddressSearchProps) {
  const [query, setQuery] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    onSearch(query.trim());
  };

  return (
    <form id="address-search-form" onSubmit={handleSubmit} className="w-full max-w-sm lg:max-w-md">
      <div className="relative flex items-center">
        <span className="absolute left-3 text-zinc-500 font-mono select-none">⌕</span>
        <input
          id="address-search-input"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Taproot address (bc1p...)"
          className="w-full bg-[#09090b] border border-[#27272a] hover:border-[#22d3ee]/50 focus:border-[#22d3ee] outline-none text-xs text-zinc-200 placeholder-zinc-500 rounded-lg px-8 py-2.5 transition-all font-mono"
          disabled={isLoading}
        />
        {isLoading && (
          <div className="absolute right-3">
            <svg
              id="search-loader-spinner"
              className="animate-spin h-3.5 w-3.5 text-[#22d3ee]"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              ></circle>
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              ></path>
            </svg>
          </div>
        )}
      </div>
    </form>
  );
}
