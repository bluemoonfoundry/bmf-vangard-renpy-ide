/**
 * @file StatusBar.tsx
 * @description Bottom status strip showing project health and activity indicators (~80 lines).
 * Key features: prioritised activity messages (save error > saving > scanning > analysis > idle),
 * block count, diagnostics error/warning counts with colour coding.
 * Integration: rendered at the bottom of `App.tsx`; all props are derived from top-level app state.
 */
import { MsErrorFilled, MsPhotoCamera, MsProgressActivity, MsWarningFilled } from '@/components/icons';
import React from 'react';
import type { FileSizeThresholds } from '@/types';
import { getFileSizeSeverity, getFileSizeSeverityLabel, getFileSizeSeverityTextClass } from '@/lib/fileSizeSeverity';

interface StatusBarProps {
  isAnalysisPending: boolean;
  isScanningAssets: boolean;
  saveStatus: 'saving' | 'saved' | 'error';
  blockCount: number;
  errorCount: number;
  warningCount: number;
  screenshotCount: number;
  onOpenScreenshotsFolder?: () => void;
  onClearScreenshots?: () => void;
  onCopyLatestScreenshotPath?: () => void;
  activeFileLineCount: number | null;
  fileSizeThresholds: FileSizeThresholds;
  onCancelScan?: () => void;
}

const Spinner: React.FC = () => (
  <MsProgressActivity className="animate-spin h-3 w-3 flex-shrink-0" />
);

const StatusBar: React.FC<StatusBarProps> = ({
  isAnalysisPending,
  isScanningAssets,
  saveStatus,
  blockCount,
  errorCount,
  warningCount,
  screenshotCount,
  onOpenScreenshotsFolder,
  onClearScreenshots,
  onCopyLatestScreenshotPath,
  activeFileLineCount,
  fileSizeThresholds,
  onCancelScan,
}) => {
  const [showContextMenu, setShowContextMenu] = React.useState(false);
  const contextMenuRef = React.useRef<HTMLDivElement>(null);
  // Priority: save error > saving > scanning > analysis pending > idle
  const activity = (() => {
    if (saveStatus === 'error') {
      return { spinner: false, color: 'text-red-400', label: 'Save failed — check file permissions' };
    }
    if (saveStatus === 'saving') {
      return { spinner: true, color: 'text-blue-400', label: 'Saving...' };
    }
    if (isScanningAssets) {
      return { spinner: true, color: 'text-indigo-400', label: 'Scanning assets...' };
    }
    if (isAnalysisPending) {
      return { spinner: true, color: 'text-indigo-400', label: 'Analyzing...' };
    }
    return { spinner: false, color: 'text-secondary', label: 'Ready' };
  })();

  return (
    <div className="flex-shrink-0 h-6 bg-header border-t border-primary flex items-center justify-between px-3 text-xs select-none">
      {/* Left — current activity */}
      <div className={`flex items-center gap-1.5 ${activity.color}`}>
        {activity.spinner && <Spinner />}
        <span>{activity.label}</span>
        {isScanningAssets && onCancelScan && (
          <button
            onClick={onCancelScan}
            className="ml-1 px-1.5 rounded hover:bg-black/10 text-secondary hover:text-primary transition-colors"
            aria-label="Cancel scan"
            title="Cancel scan"
          >
            Cancel
          </button>
        )}
      </div>

      {/* Right — project summary + version */}
      <div className="flex items-center gap-3 text-secondary">
        {/* Screenshot indicator - only shown after first screenshot */}
        {screenshotCount > 0 && (
          <div className="relative">
            <button
              onClick={onOpenScreenshotsFolder}
              onContextMenu={(e) => {
                e.preventDefault();
                setShowContextMenu(!showContextMenu);
              }}
              className="flex items-center gap-1 hover:text-primary transition-colors cursor-pointer"
              title={`View screenshots (${screenshotCount} captured)`}
              aria-label={`View screenshots (${screenshotCount} captured)`}
            >
              <MsPhotoCamera className="h-3 w-3" />
              <span className="text-[10px] font-semibold">{screenshotCount}</span>
            </button>
            {/* Context menu */}
            {showContextMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowContextMenu(false)}
                />
                <div
                  ref={contextMenuRef}
                  className="absolute bottom-full right-0 mb-1 bg-header border border-primary rounded shadow-lg py-1 text-xs whitespace-nowrap z-50"
                >
                  <button
                    onClick={() => {
                      onOpenScreenshotsFolder?.();
                      setShowContextMenu(false);
                    }}
                    className="w-full px-3 py-1.5 hover:bg-primary/10 text-left transition-colors"
                  >
                    Open Screenshots Folder
                  </button>
                  <button
                    onClick={async () => {
                      onCopyLatestScreenshotPath?.();
                      setShowContextMenu(false);
                    }}
                    className="w-full px-3 py-1.5 hover:bg-primary/10 text-left transition-colors"
                  >
                    Copy Latest Screenshot Path
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`Clear all ${screenshotCount} screenshots?`)) {
                        onClearScreenshots?.();
                      }
                      setShowContextMenu(false);
                    }}
                    className="w-full px-3 py-1.5 hover:bg-red-500/10 text-red-400 text-left transition-colors"
                  >
                    Clear All Screenshots
                  </button>
                </div>
              </>
            )}
          </div>
        )}
        {errorCount > 0 && (
          <span className="flex items-center gap-1 text-red-400">
            <MsErrorFilled className="h-3 w-3" />
            {errorCount} error{errorCount !== 1 ? 's' : ''}
          </span>
        )}
        {warningCount > 0 && (
          <span className="flex items-center gap-1 text-yellow-400">
            <MsWarningFilled className="h-3 w-3" />
            {warningCount} warning{warningCount !== 1 ? 's' : ''}
          </span>
        )}
        {activeFileLineCount !== null && (() => {
          const severity = getFileSizeSeverity(activeFileLineCount, fileSizeThresholds);
          return (
            <span className={`flex items-center gap-1 ${getFileSizeSeverityTextClass(severity)}`}>
              {activeFileLineCount.toLocaleString()} lines ({getFileSizeSeverityLabel(severity)})
            </span>
          );
        })()}
        <span>{blockCount} file{blockCount !== 1 ? 's' : ''}</span>
        <span className="border-l border-primary pl-3 opacity-50">
          v{process.env.APP_VERSION}
          {process.env.BUILD_NUMBER && process.env.BUILD_NUMBER !== 'dev' && (
            <span className="opacity-70"> ({process.env.BUILD_NUMBER})</span>
          )}
        </span>
      </div>
    </div>
  );
};

export default StatusBar;
