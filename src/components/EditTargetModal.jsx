import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import CategorySelector from './CategorySelector';

export default function EditTargetModal({
  isOpen,
  onClose,
  playlist,
  onSaveCategory,
  categories = [],
  onCreateCategory,
  onDeleteCategory
}) {
  const [category, setCategory] = useState('');

  useEffect(() => {
    if (playlist) {
      setCategory(playlist.category || '');
    }
  }, [playlist]);

  if (!isOpen || !playlist) return null;

  const handleSave = () => {
    onSaveCategory(playlist.id, category);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-sm bg-[#161821] border border-[#232733] rounded-xl shadow-2xl overflow-hidden flex flex-col">
        
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#232733]">
          <h2 className="text-sm font-semibold text-white">Edit Category</h2>
          <button 
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 text-xs">
          <p className="text-slate-300 font-medium truncate">{playlist.title}</p>

          <CategorySelector
            categories={categories}
            value={category}
            onChange={setCategory}
            onCreateCategory={onCreateCategory}
            onDeleteCategory={onDeleteCategory}
          />
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#232733] flex items-center justify-end space-x-2">
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-xs text-slate-400 hover:text-white transition"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition"
          >
            Save
          </button>
        </div>

      </div>
    </div>
  );
}
