import React, { useState, useEffect } from 'react';
import { Plus, X, Trash2 } from 'lucide-react';

/**
 * Reusable custom category selector allowing users to select from their own
 * categories or create/remove categories on the fly.
 */
export default function CategorySelector({
  categories = [],
  value = '',
  onChange,
  onCreateCategory,
  onDeleteCategory,
}) {
  const [isCreating, setIsCreating] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  useEffect(() => {
    if (categories.length === 0) {
      setIsCreating(false);
    }
  }, [categories.length]);

  const handleCreate = () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;

    const existing = categories.find(
      (cat) => cat.toLowerCase() === trimmed.toLowerCase()
    );
    const finalName = existing || trimmed;

    if (!existing && onCreateCategory) {
      onCreateCategory(finalName);
    }
    onChange(finalName);
    setNewCategoryName('');
    setIsCreating(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleCreate();
    } else if (e.key === 'Escape') {
      setIsCreating(false);
      setNewCategoryName('');
    }
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <label className="text-slate-300 font-medium">Category</label>
        {!isCreating && categories.length > 0 && (
          <button
            type="button"
            onClick={() => setIsCreating(true)}
            className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center space-x-0.5 transition"
          >
            <Plus className="w-3 h-3" />
            <span>New</span>
          </button>
        )}
      </div>

      {isCreating || categories.length === 0 ? (
        <div className="flex items-center space-x-1.5">
          <input
            type="text"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type category name..."
            maxLength={32}
            autoFocus={isCreating}
            className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#101217] border border-[#232733] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 text-xs"
          />
          <button
            type="button"
            onClick={handleCreate}
            disabled={!newCategoryName.trim()}
            className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-medium transition shrink-0"
            title="Create and select category"
          >
            Add
          </button>
          {categories.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setIsCreating(false);
                setNewCategoryName('');
              }}
              className="p-1.5 rounded-lg bg-[#101217] border border-[#232733] text-slate-400 hover:text-white transition shrink-0"
              title="Cancel"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ) : (
        <div className="flex items-center space-x-1.5">
          <select
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#101217] border border-[#232733] rounded-lg text-white focus:outline-none focus:border-blue-500 text-xs"
          >
            <option value="">No Category</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          {value && onDeleteCategory && (
            <button
              type="button"
              onClick={() => {
                const toRemove = value;
                onChange('');
                onDeleteCategory(toRemove);
              }}
              className="p-1.5 rounded-lg bg-[#101217] border border-[#232733] text-slate-500 hover:text-rose-400 transition shrink-0"
              title={`Delete "${value}" category`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
