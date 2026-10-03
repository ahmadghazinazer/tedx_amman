import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Loader2, Users, Building2, MessageSquare, FileCheck2, X } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { fetchNetlifyFunction } from '../../utils/api';

interface SearchResult {
  id: string;
  type: 'registration' | 'sponsor' | 'contact' | 'organizer';
  title: string;
  subtitle: string;
  url: string;
}

export default function OmniSearch() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const navigate = useNavigate();
  const { token, isAuthenticated } = useAdminAuth();

  // Handle Cmd+K / Ctrl+K to open
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen(prev => !prev);
      }
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery('');
      setResults([]);
      setSelectedIndex(0);
    }
  }, [isOpen]);

  // Cancel obsolete searches so slow responses cannot replace newer results.
  useEffect(() => {
    const term = query.trim();
    if (!isOpen || term.length < 2) { setResults([]); setLoading(false); setError(''); return; }
    const controller = new AbortController();
    setLoading(true); setError(''); setResults([]);
    const timer = setTimeout(async () => {
      try {
        const response = await fetchNetlifyFunction(`admin-api/global-search?q=${encodeURIComponent(term)}`, {
          headers: { Authorization: `Bearer ${token}` }, signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok || !Array.isArray(data)) throw new Error(data.error || 'Unable to search. Try again.');
        if (!controller.signal.aborted) { setResults(data); setSelectedIndex(0); }
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Search failed.');
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, token, isOpen]);

  const handleSelect = (result: SearchResult) => {
    setIsOpen(false);
    navigate(result.url);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => Math.max(0, Math.min(prev + 1, results.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      handleSelect(results[selectedIndex]);
    }
  };

  if (!isAuthenticated || !isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[15vh] px-4 sm:px-0">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={() => setIsOpen(false)}
      />

      <div role="dialog" aria-modal="true" aria-label="Search admin records" className="relative w-full max-w-2xl bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col transform transition-all">
        {/* Search Input Area */}
        <div className="flex items-center px-4 py-3 border-b border-zinc-800">
          <Search className="text-gray-400 mr-3 shrink-0" size={20} />
          <input
            aria-label="Search admin records"
            ref={inputRef}
            type="text"
            className="flex-1 bg-transparent border-none text-white outline-none placeholder:text-gray-500 text-lg"
            placeholder="Search attendees, sponsors, or messages..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          {loading ? (
            <Loader2 className="animate-spin text-gray-500 shrink-0" size={18} />
          ) : (
            <button aria-label="Close search" onClick={() => setIsOpen(false)} className="text-gray-500 hover:text-white p-1 rounded-md transition-colors shrink-0">
              <X size={18} />
            </button>
          )}
        </div>

        {/* Results Area */}
        {query.length > 1 && (
          <div className="max-h-[60vh] overflow-y-auto p-2">
            {results.length === 0 && !loading ? (
              <div className="py-8 text-center text-gray-500 text-sm">
                {error || `No results found for "${query}"`}
              </div>
            ) : (
              <ul className="space-y-1">
                {results.map((res, idx) => {
                  const isSelected = idx === selectedIndex;
                  return (
                    <li
                      key={`${res.type}-${res.id}`}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => handleSelect(res)}
                      className={`flex items-center gap-4 p-3 rounded-xl cursor-pointer transition-colors ${
                        isSelected ? 'bg-ted-red/10 text-white' : 'hover:bg-zinc-800 text-gray-300'
                      }`}
                    >
                      <div className={`p-2 rounded-lg shrink-0 ${isSelected ? 'bg-ted-red/20 text-ted-red' : 'bg-zinc-800 text-gray-400'}`}>
                        {res.type === 'registration' && <Users size={18} />}
                        {res.type === 'sponsor' && <Building2 size={18} />}
                        {res.type === 'contact' && <MessageSquare size={18} />}
                        {res.type === 'organizer' && <FileCheck2 size={18} />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-bold truncate text-sm">{res.title}</div>
                        <div className={`text-xs truncate ${isSelected ? 'text-ted-red/70' : 'text-gray-500'}`}>
                          {res.subtitle}
                        </div>
                      </div>
                      <div className={`text-[10px] uppercase tracking-wider font-bold shrink-0 ${isSelected ? 'text-ted-red' : 'text-gray-600'}`}>
                        {res.type}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {/* Footer Hint */}
        <div className="px-4 py-2 border-t border-zinc-800/50 bg-zinc-950/30 flex items-center justify-between text-[10px] text-gray-500">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1"><kbd className="bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5">↑</kbd> <kbd className="bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5">↓</kbd> to navigate</span>
            <span className="flex items-center gap-1"><kbd className="bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5">Enter</kbd> to select</span>
          </div>
          <span className="flex items-center gap-1"><kbd className="bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5">Esc</kbd> to close</span>
        </div>
      </div>
    </div>
  );
}
