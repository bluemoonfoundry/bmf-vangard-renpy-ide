/**
 * @file CanvasNavControls.tsx
 * @description Fit-to-screen and go-to-start navigation buttons for canvas views (~50 lines).
 * Key features: "Fit all to screen" button (F shortcut hint), conditional "Go to start label"
 * button; shared across `StoryCanvas`, `RouteCanvas`, and `ChoiceCanvas`.
 * Integration: rendered inside the bottom-right control cluster of each canvas component;
 * calls `onFit` and `onGoToStart` callbacks provided by the parent canvas.
 */
import { MsFitScreen, MsFlag } from '@/components/icons';
import React from 'react';

interface CanvasNavControlsProps {
  onFit: () => void;
  fitTitle?: string;
  onGoToStart?: () => void;
  hasStart?: boolean;
}

/**
 * Fit-to-screen and go-to-start buttons, anchored in the bottom-right canvas
 * cluster above the Minimap. Shared across StoryCanvas, RouteCanvas, and ChoiceCanvas.
 */
const CanvasNavControls: React.FC<CanvasNavControlsProps> = ({
  onFit,
  fitTitle = 'Fit all to screen (F)',
  onGoToStart,
  hasStart = false,
}) => (
  <div className="flex items-center gap-1.5">
    {hasStart && onGoToStart && (
      <button
        onClick={onGoToStart}
        title="Go to start label"
        aria-label="Go to start label"
        className="h-9 w-9 rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex items-center justify-center shadow"
      >
        <MsFlag className="h-4 w-4" />
      </button>
    )}
    <button
      onClick={onFit}
      title={fitTitle}
      aria-label="Fit all to screen"
      className="h-9 w-9 rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex items-center justify-center shadow"
    >
      <MsFitScreen className="h-4 w-4" />
    </button>
  </div>
);

export default CanvasNavControls;
