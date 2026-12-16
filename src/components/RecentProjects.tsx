/**
 * @file RecentProjects.tsx
 * @description Welcome-screen list of recent projects. Entries whose folder is
 * gone are marked, and any entry can be removed from the list.
 */
import React, { useEffect, useState } from 'react';
import { MsClose, MsFolderOpen } from '@/components/icons';

interface RecentProjectsProps {
  projects: string[];
  onOpen: (path: string) => void;
  onRemove: (path: string) => void;
}

const RecentProjects: React.FC<RecentProjectsProps> = ({ projects, onOpen, onRemove }) => {
  const [missing, setMissing] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    window.electronAPI?.getMissingRecentProjects?.()
      .then(paths => { if (!cancelled) setMissing(new Set(paths)); })
      .catch(() => { /* Unknown is treated as present. */ });
    return () => { cancelled = true; };
  }, [projects]);

  if (projects.length === 0) return null;

  return (
    <div className="pt-6 border-t border-gray-200 dark:border-gray-700 text-left">
      <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">Recent Projects</h3>
      <ul className="space-y-1 max-h-64 overflow-y-auto">
        {projects.map(p => {
          const folderName = p.replace(/[/\\]$/, '').split(/[/\\]/).pop();
          const isMissing = missing.has(p);
          return (
            <li key={p} className="group flex items-center gap-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
              <button
                onClick={() => onOpen(p)}
                disabled={isMissing}
                className="flex-1 min-w-0 text-left px-3 py-2 flex items-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <MsFolderOpen className="h-4 w-4 flex-shrink-0 text-gray-400" />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-gray-900 dark:text-gray-200 truncate">{folderName}</span>
                  <span className="block text-xs text-gray-500 truncate">{isMissing ? `Folder not found: ${p}` : p}</span>
                </span>
              </button>
              <button
                onClick={() => onRemove(p)}
                aria-label={`Remove ${folderName} from recent projects`}
                title="Remove from recent projects"
                className={`mr-2 p-1 rounded text-gray-400 hover:text-red-500 focus-visible:opacity-100 group-hover:opacity-100 ${isMissing ? '' : 'opacity-0'}`}
              >
                <MsClose className="h-4 w-4" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default RecentProjects;
