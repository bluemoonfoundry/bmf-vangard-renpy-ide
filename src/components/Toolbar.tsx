/**
 * @file Toolbar.tsx
 * @description Main application toolbar (~250 lines).
 * Key features: file operations (save), undo/redo, canvas controls (tidy, sticky note),
 * run/stop Ren'Py game, diagnostics error count badge, drafting-mode toggle, settings access.
 * Integration: sits at the top of `App.tsx`; receives save status, dirty-state sets, canvas type,
 * and all action callbacks directly from `App.tsx` state.
 */
import { MsAdd, MsBarChart, MsEditNote, MsEditNoteFilled, MsError, MsErrorFilled, MsForkRight, MsForkRightFilled, MsKeyboard, MsMap, MsMapFilled, MsMyLocation, MsNoteStack, MsNoteStackFilled, MsPlayCircleFilled, MsProgressActivity, MsRedo, MsSave, MsSchema, MsSchemaFilled, MsSettings, MsStickyNote2, MsStopCircleFilled, MsTranslate, MsUndo, MsWandStars } from '@/components/icons';
import React, { useMemo } from 'react';
import logo from '../../vangard.png';
import { useDualPane } from '@/contexts/DualPaneContext';
type SaveStatus = 'saving' | 'saved' | 'error';

interface ToolbarProps {
  activeCanvasType: 'story' | 'route' | 'choice' | 'notecard' | null;
  projectRootPath: string | null;
  hasUnsavedSettings: boolean;
  saveStatus: SaveStatus;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  addBlock: () => void;
  handleTidyUp: () => void;
  handleSave: () => void;
  onOpenSettings: () => void;
  onOpenShortcuts: () => void;
  onOpenStaticTab: (type: 'canvas' | 'route-canvas' | 'choice-canvas' | 'notecard-canvas' | 'stats' | 'diagnostics' | 'translations' | 'screen-preview') => void;
  diagnosticsErrorCount: number;
  /** null = disabled (no canvas active that supports notes) */
  onAddStickyNote: (() => void) | null;
  isGameRunning: boolean;
  onRunGame: () => void;
  onWarpToLabel: () => void;
  onStopGame: () => void;
  isRenpyPathValid: boolean;
  draftingMode: boolean;
  onToggleDraftingMode: (enabled: boolean) => void;
  /** Hide undo/redo buttons when a composer tab owns its own undo stack */
  hideUndoRedo?: boolean;
}

const ToolbarButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & {
  children: React.ReactNode;
  variant?: 'default' | 'primary';
}> = ({ children, variant = 'default', ...props }) => {
  const childrenArray = React.Children.toArray(children);
  const hasText = childrenArray.some(child => typeof child === 'string' || (React.isValidElement(child) && child.type === 'span'));
  const layoutClass = hasText ? 'px-3 py-2 space-x-2' : 'p-2';
  const variantClass = variant === 'primary'
    ? 'btn-primary'
    : 'bg-tertiary hover:bg-tertiary-hover text-primary disabled:opacity-50 disabled:cursor-not-allowed';
  return (
    <button
      {...props}
      className={`flex items-center justify-center rounded-md text-sm font-medium transition-colors ${variantClass} ${layoutClass} ${props.className || ''}`}
    >
      {children}
    </button>
  );
};

const Toolbar: React.FC<ToolbarProps> = ({
  projectRootPath,
  activeCanvasType,
  hasUnsavedSettings,
  saveStatus,
  canUndo,
  canRedo,
  undo,
  redo,
  addBlock,
  handleTidyUp,
  handleSave,
  onOpenSettings,
  onOpenShortcuts,
  onOpenStaticTab,
  diagnosticsErrorCount,
  onAddStickyNote,
  isGameRunning,
  onRunGame,
  onWarpToLabel,
  onStopGame,
  isRenpyPathValid,
  draftingMode,
  onToggleDraftingMode,
  hideUndoRedo = false,
}) => {
  const { dirtyBlockIds, dirtyEditors } = useDualPane();

  const totalUnsavedCount = useMemo(() => {
    return new Set([...dirtyBlockIds, ...dirtyEditors]).size;
  }, [dirtyBlockIds, dirtyEditors]);

  const hasUnsavedChanges = totalUnsavedCount > 0 || hasUnsavedSettings;
  const unsavedItemsCount = totalUnsavedCount + (hasUnsavedSettings ? 1 : 0);

  // Redraw is only meaningful for story and route canvases
  const canRedraw = activeCanvasType === 'story' || activeCanvasType === 'route';
  const redrawLabel = activeCanvasType === 'route' ? 'Route' : 'Story';

  const SaveStatusIndicator: React.FC = () => {
    switch (saveStatus) {
      case 'saving':
        return (
          <div className="flex items-center space-x-2 text-sm text-secondary">
            <MsProgressActivity className="animate-spin h-8 w-8" />
            <span>Saving...</span>
          </div>
        );
      case 'error':
        return (
          <div className="flex items-center space-x-2 text-sm text-red-600 dark:text-red-400">
            <MsErrorFilled className="h-8 w-8" />
            <span>Save Error</span>
          </div>
        );
      default:
        return null;
    }
  };

  // Shared style for canvas switcher buttons
  const canvasBtn = (active: boolean) =>
    `flex items-center justify-center p-2 transition-colors border-r last:border-r-0 border-gray-200 dark:border-gray-600 ${
      active
        ? 'bg-indigo-600 text-white'
        : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
    }`;

  return (
    <header className="flex-shrink-0 h-16 bg-header border-b border-primary grid grid-cols-[auto_1fr_auto] items-center px-6 gap-3 z-30">

      {/* ── Far left: logo ── */}
      <div className="flex items-center shrink-0">
        <img src={logo} alt="Vangard Studio Logo" className="h-12 w-auto shrink-0" />
        <div className="h-6 w-px bg-primary shrink-0 ml-3" />
      </div>

      {/* ── Center column: editing tools + canvas switcher ──
          Was `absolute left-1/2 -translate-x-1/2`, centered on the full header
          width with no awareness of the left/right columns' widths -- as more
          buttons were added here over time, it grew wide enough to overlap
          the right section at the default 1280px window width (confirmed:
          Flow Canvas button and the Drafting Mode toggle overlapped by 36px,
          silently swallowing clicks meant for the canvas switcher). A grid
          track can never overlap a sibling track the way absolute
          positioning can -- `1fr` here always yields whatever space is left
          after the two `auto` columns, so overflow-x-auto is a fallback for
          extremely narrow windows, not something expected to engage at the
          default size. */}
      <div className="flex items-center justify-center gap-3 min-w-0 overflow-x-auto">
        {!hideUndoRedo && (<>
          <ToolbarButton onClick={undo} disabled={!canUndo} title="Undo (Ctrl+Z)" aria-label="Undo">
            <MsUndo className="h-8 w-8" />
          </ToolbarButton>
          <ToolbarButton onClick={redo} disabled={!canRedo} title="Redo (Ctrl+Y)" aria-label="Redo">
            <MsRedo className="h-8 w-8" />
          </ToolbarButton>
          <div className="h-6 w-px bg-primary shrink-0" />
        </>)}

        <ToolbarButton
          onClick={addBlock}
          disabled={activeCanvasType !== 'story'}
          title={activeCanvasType === 'story' ? "New Scene (N)" : "Switch to Project Canvas to add scenes"}
          aria-label="New Scene"
          variant="primary"
          data-tutorial="new-scene-button"
        >
          <MsAdd className="h-8 w-8" />
        </ToolbarButton>

        <ToolbarButton
          onClick={onAddStickyNote ?? undefined}
          disabled={!onAddStickyNote}
          title={onAddStickyNote ? 'Leave a Note on active canvas' : 'Open a canvas to add notes'}
          aria-label="Add sticky note"
        >
          <MsStickyNote2 className="h-8 w-8" />
        </ToolbarButton>

        <ToolbarButton
          onClick={canRedraw ? handleTidyUp : undefined}
          disabled={!canRedraw}
          title={canRedraw ? `Organize ${redrawLabel} Layout` : 'No active canvas to organize'}
          aria-label={canRedraw ? `Organize ${redrawLabel} Layout` : 'Organize layout'}
        >
          <MsWandStars className="h-8 w-8" aria-hidden="true" />
        </ToolbarButton>
        <div className="h-6 w-px bg-primary shrink-0" />

        <ToolbarButton onClick={() => onOpenStaticTab('diagnostics')} title="Diagnostics" aria-label="Diagnostics">
          <div className="relative">
            <MsError className="h-8 w-8" />
            {diagnosticsErrorCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 px-1 py-px text-[9px] font-bold bg-red-500 text-white rounded-full min-w-[14px] text-center leading-tight">
                {diagnosticsErrorCount}
              </span>
            )}
          </div>
        </ToolbarButton>

        <ToolbarButton onClick={() => onOpenStaticTab('stats')} title="Script Statistics" aria-label="Script Statistics">
          <MsBarChart className="h-8 w-8" />
        </ToolbarButton>

        <ToolbarButton onClick={() => onOpenStaticTab('translations')} title="Translation Dashboard" aria-label="Translation Dashboard">
          <MsTranslate className="h-8 w-8" />
        </ToolbarButton>

        <div className="h-6 w-px bg-primary shrink-0" />

        {/* Canvas switcher */}
        <div
          className="flex rounded-lg border border-gray-200 dark:border-gray-600 overflow-hidden shadow-sm"
          role="group"
          aria-label="Switch canvas"
          data-tutorial="canvas-tabs"
        >
          <button
            onClick={() => onOpenStaticTab('canvas')}
            className={canvasBtn(activeCanvasType === 'story')}
            title="Project Canvas — bird's-eye view of your script files"
            aria-label="Project Canvas"
            aria-pressed={activeCanvasType === 'story'}
          >
            {activeCanvasType==='story' ? <MsMapFilled className="h-8 w-8" aria-hidden="true" /> : <MsMap className="h-8 w-8" aria-hidden="true" />}
          </button>
          <button
            onClick={() => onOpenStaticTab('route-canvas')}
            className={canvasBtn(activeCanvasType === 'route')}
            title="Flow Canvas — trace your story's narrative flow"
            aria-label="Flow Canvas"
            aria-pressed={activeCanvasType === 'route'}
          >
            {activeCanvasType==='route' ? <MsSchemaFilled className="h-8 w-8" aria-hidden="true" /> : <MsSchema className="h-8 w-8" aria-hidden="true" />}
          </button>
          <button
            onClick={() => onOpenStaticTab('choice-canvas')}
            className={canvasBtn(activeCanvasType === 'choice')}
            title="Choices Canvas — player decision tree"
            aria-label="Choices Canvas"
            aria-pressed={activeCanvasType === 'choice'}
          >
            {activeCanvasType==='choice' ? <MsForkRightFilled className="h-8 w-8" aria-hidden="true" /> : <MsForkRight className="h-8 w-8" aria-hidden="true" />}
          </button>
          <button
            onClick={() => onOpenStaticTab('notecard-canvas')}
            className={canvasBtn(activeCanvasType === 'notecard')}
            title="Notecard Canvas — freeform scratchpad, not tied to your script"
            aria-label="Notecard Canvas"
            aria-pressed={activeCanvasType === 'notecard'}
          >
            {activeCanvasType==='notecard' ? <MsNoteStackFilled className="h-8 w-8" aria-hidden="true" /> : <MsNoteStack className="h-8 w-8" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* ── Right column: mode toggles + run + save ── */}
      <div className="flex items-center justify-end space-x-3 shrink-0">
        {/* Drafting Mode Toggle */}
        <div className="flex items-center space-x-1.5 mr-2">
          {draftingMode ? <MsEditNoteFilled className={`h-8 w-8 shrink-0 ${draftingMode ? 'text-green-600 dark:text-green-400' : 'text-gray-400 dark:text-gray-500'}`} aria-hidden="true" /> : <MsEditNote className={`h-8 w-8 shrink-0 ${draftingMode ? 'text-green-600 dark:text-green-400' : 'text-gray-400 dark:text-gray-500'}`} aria-hidden="true" />}
          <button
            onClick={() => onToggleDraftingMode(!draftingMode)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 ${draftingMode ? 'bg-green-600' : 'bg-gray-300 dark:bg-gray-600'}`}
            title={draftingMode ? 'Drafting Mode: ON — click to disable' : 'Drafting Mode: OFF — click to enable'}
            aria-label={draftingMode ? 'Disable Drafting Mode' : 'Enable Drafting Mode'}
          >
            <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${draftingMode ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>
        </div>

        {isGameRunning ? (
          <button onClick={onStopGame} title="Stop Game" aria-label="Stop Game" className="flex items-center justify-center rounded-md text-sm font-medium p-2 bg-red-600 hover:bg-red-700 text-white transition-colors">
            <MsStopCircleFilled className="h-8 w-8" />
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              onClick={onWarpToLabel}
              disabled={!projectRootPath || !isRenpyPathValid}
              title="Warp to Label..."
              aria-label="Warp to Label"
              className="flex items-center justify-center rounded-md text-sm font-medium p-2 btn-primary disabled:bg-gray-400 dark:disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors"
            >
              <MsMyLocation className="h-8 w-8" aria-hidden="true" />
            </button>
            <button onClick={onRunGame} disabled={!projectRootPath} title={isRenpyPathValid ? 'Run Project (F5)' : "Configure Ren'Py SDK path (F5)"} aria-label="Run Project" className="flex items-center justify-center rounded-md text-sm font-medium p-2 bg-green-600 hover:bg-green-700 text-white disabled:bg-gray-400 dark:disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors">
              <MsPlayCircleFilled className="h-8 w-8" />
            </button>
          </div>
        )}
        <div className="h-6 w-px bg-primary" />

        <ToolbarButton
          onClick={handleSave}
          disabled={!hasUnsavedChanges}
          variant={hasUnsavedChanges ? 'primary' : 'default'}
          title={
            !hasUnsavedChanges
              ? 'No changes to save'
              : `Save All (${unsavedItemsCount} unsaved change${unsavedItemsCount === 1 ? '' : 's'}) (Ctrl+S)`
          }
          aria-label="Save All"
        >
          <MsSave className="h-8 w-8" />
        </ToolbarButton>

        <SaveStatusIndicator />

        <ToolbarButton onClick={onOpenShortcuts} title="Keyboard Shortcuts (Ctrl+/)" aria-label="Keyboard Shortcuts">
          <MsKeyboard className="h-8 w-8" />
        </ToolbarButton>

        <ToolbarButton onClick={onOpenSettings} title="Settings" aria-label="Settings">
          <MsSettings className="h-8 w-8" />
        </ToolbarButton>
      </div>
    </header>
  );
};

export default Toolbar;
