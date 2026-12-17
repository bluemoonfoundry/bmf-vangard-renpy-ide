/**
 * @file CanvasLayoutControls.tsx
 * @description Toolbar widget for switching canvas layout, grouping mode, and view level (~150 lines).
 * Key features: layout mode (auto/manual/force/grid), grouping mode, file/label view level toggle;
 * `allowedLayoutModes` filter; `embedded` prop for borderless rendering inside `CanvasToolbox`.
 * Integration: used in `StoryCanvas` and `ChoiceCanvas` toolboxes; state managed by the parent
 * canvas via `ProjectSettings` persisted in `App.tsx`.
 */
import { MsBlock, MsEast, MsFolderSpecial, MsHub, MsShare, MsSouth, MsWorkspaces } from '@/components/icons';
import React from 'react';
import type { StoryCanvasGroupingMode, StoryCanvasLayoutMode } from '@/types';

interface CanvasLayoutControlsProps {
  canvasLabel: string;
  layoutMode: StoryCanvasLayoutMode;
  groupingMode: StoryCanvasGroupingMode;
  onChangeLayoutMode: (mode: StoryCanvasLayoutMode) => void;
  onChangeGroupingMode: (mode: StoryCanvasGroupingMode) => void;
  className?: string;
  viewLevel?: 'label' | 'file';
  onChangeViewLevel?: (level: 'label' | 'file') => void;
  /** Restrict which layout modes are shown. Defaults to all four. */
  allowedLayoutModes?: StoryCanvasLayoutMode[];
  /** Whether to show the grouping mode row. Defaults to true. */
  showGrouping?: boolean;
  /**
   * When true, renders without an outer container (no border/bg/shadow).
   * Use when embedding inside CanvasToolbox which provides the container.
   */
  embedded?: boolean;
}

const baseButtonClass = 'h-9 w-9 rounded-md border transition-colors flex items-center justify-center';

const iconClass = 'h-4 w-4';

const LayoutIconButton: React.FC<{
  active: boolean;
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ active, title, onClick, children }) => (
  <button
    type="button"
    title={title}
    aria-label={title}
    aria-pressed={active}
    onClick={onClick}
    className={`${baseButtonClass} ${
      active
        ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm'
        : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
    }`}
  >
    {children}
  </button>
);

const ALL_LAYOUT_MODES: StoryCanvasLayoutMode[] = ['flow-td', 'flow-lr', 'connected-components', 'clustered-flow'];

const CanvasLayoutControls: React.FC<CanvasLayoutControlsProps> = ({
  canvasLabel,
  layoutMode,
  groupingMode,
  onChangeLayoutMode,
  onChangeGroupingMode,
  className = '',
  viewLevel,
  onChangeViewLevel,
  allowedLayoutModes = ALL_LAYOUT_MODES,
  showGrouping = true,
  embedded = false,
}) => {
  return (
    <div
      className={
        embedded
          ? `p-3 ${className}`
          : `layout-panel z-20 rounded-xl border border-gray-200 dark:border-gray-700 bg-white/95 dark:bg-gray-900/95 shadow-lg backdrop-blur p-2 ${className}`
      }
      onPointerDown={event => event.stopPropagation()}
    >
      <div className="px-1 pb-2 text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
        {canvasLabel} Layout
      </div>
      <div className="flex flex-col gap-2">
        {onChangeViewLevel && viewLevel !== undefined && (
          <div>
            <div className="px-1 pb-1 text-[10px] font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500">
              Level
            </div>
            <div className="flex gap-1">
              {(['label', 'file'] as const).map(level => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={viewLevel === level}
                  onClick={() => onChangeViewLevel(level)}
                  className={`h-9 flex-1 rounded-md border text-xs font-medium transition-colors ${
                    viewLevel === level
                      ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm'
                      : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  {level === 'label' ? 'Labels' : 'Files'}
                </button>
              ))}
            </div>
          </div>
        )}
        <div>
          <div className="px-1 pb-1 text-[10px] font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500">
            Flow
          </div>
          <div className="flex gap-1">
            {allowedLayoutModes.includes('flow-td') && (
              <LayoutIconButton
                active={layoutMode === 'flow-td'}
                title="Flow top to bottom"
                onClick={() => onChangeLayoutMode('flow-td')}
              >
                <MsSouth className={iconClass} />
              </LayoutIconButton>
            )}
            {allowedLayoutModes.includes('flow-lr') && (
              <LayoutIconButton
                active={layoutMode === 'flow-lr'}
                title="Flow left to right"
                onClick={() => onChangeLayoutMode('flow-lr')}
              >
                <MsEast className={iconClass} />
              </LayoutIconButton>
            )}
            {allowedLayoutModes.includes('connected-components') && (
              <LayoutIconButton
                active={layoutMode === 'connected-components'}
                title="Separate connected components"
                onClick={() => onChangeLayoutMode('connected-components')}
              >
                <MsWorkspaces className={iconClass} />
              </LayoutIconButton>
            )}
            {allowedLayoutModes.includes('clustered-flow') && (
              <LayoutIconButton
                active={layoutMode === 'clustered-flow'}
                title="Clustered flow"
                onClick={() => onChangeLayoutMode('clustered-flow')}
              >
                <MsHub className={iconClass} />
              </LayoutIconButton>
            )}
          </div>
        </div>
        {showGrouping && (
        <div>
          <div className="px-1 pb-1 text-[10px] font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500">
            Group
          </div>
          <div className="flex gap-1">
            <LayoutIconButton
              active={groupingMode === 'none'}
              title="No grouping"
              onClick={() => onChangeGroupingMode('none')}
            >
              <MsBlock className={iconClass} />
            </LayoutIconButton>
            <LayoutIconButton
              active={groupingMode === 'connected-component'}
              title="Group by connected component"
              onClick={() => onChangeGroupingMode('connected-component')}
            >
              <MsShare className={iconClass} />
            </LayoutIconButton>
            <LayoutIconButton
              active={groupingMode === 'filename-prefix'}
              title="Group by filename prefix"
              onClick={() => onChangeGroupingMode('filename-prefix')}
            >
              <MsFolderSpecial className={iconClass} />
            </LayoutIconButton>
          </div>
        </div>
        )}
      </div>
    </div>
  );
};

export default CanvasLayoutControls;
