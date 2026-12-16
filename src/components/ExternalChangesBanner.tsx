import { MsWarningFilled } from '@/components/icons';
import React, { useState } from 'react';
import ConfirmModal from '@/components/ConfirmModal';

interface ExternalFileChange {
  relativePath: string;
}

interface ExternalChangesBannerProps {
  items: ExternalFileChange[];
  onReload: (item: ExternalFileChange) => void;
  onKeep: (relativePath: string) => void;
}

const ExternalChangesBanner: React.FC<ExternalChangesBannerProps> = ({ items, onReload, onKeep }) => {
  const [pendingReload, setPendingReload] = useState<ExternalFileChange | null>(null);

  if (items.length === 0) return null;
  return (
    <div className="flex-none border-b border-yellow-300 dark:border-yellow-600 bg-yellow-50 dark:bg-yellow-900/30">
      {items.map(item => {
        const fileName = item.relativePath.split('/').pop() ?? item.relativePath;
        return (
          <div key={item.relativePath} className="flex items-center gap-2 px-3 py-1.5 text-sm text-yellow-800 dark:text-yellow-200">
            <MsWarningFilled className="h-4 w-4 flex-shrink-0 text-icon-warning" />
            <span className="font-medium truncate max-w-xs" title={item.relativePath}>{fileName}</span>
            <span className="text-yellow-700 dark:text-yellow-300">was modified outside the editor.</span>
            <button
              onClick={() => setPendingReload(item)}
              className="ml-1 px-2 py-0.5 rounded text-xs font-medium bg-yellow-200 hover:bg-yellow-300 dark:bg-yellow-700 dark:hover:bg-yellow-600 text-yellow-900 dark:text-yellow-100 transition-colors"
            >
              Reload
            </button>
            <button
              onClick={() => onKeep(item.relativePath)}
              className="px-2 py-0.5 rounded text-xs font-medium text-yellow-700 dark:text-yellow-300 hover:bg-yellow-100 dark:hover:bg-yellow-800/50 transition-colors"
            >
              Keep current
            </button>
          </div>
        );
      })}
      {pendingReload && (
        <ConfirmModal
          title="Discard unsaved changes?"
          confirmText="Discard Changes"
          onConfirm={() => {
            onReload(pendingReload);
            setPendingReload(null);
          }}
          onClose={() => setPendingReload(null)}
        >
          {(pendingReload.relativePath.split('/').pop() ?? pendingReload.relativePath)} was modified outside the
          editor. Reloading it from disk will permanently discard your unsaved changes in this file. This cannot
          be undone.
        </ConfirmModal>
      )}
    </div>
  );
};

export default ExternalChangesBanner;
