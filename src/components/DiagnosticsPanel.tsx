/**
 * @file DiagnosticsPanel.tsx
 * @description Split panel showing Issues and Tasks tabs for project health (~400 lines).
 * Key features: severity filter, per-rule ignore/unignore, click-to-navigate to source line,
 * manual punchlist tasks with completion toggling.
 * Integration: receives `DiagnosticsResult` from `useDiagnostics`; navigates blocks via
 * `onOpenBlock`/`onHighlightBlock`; persists tasks and ignored rules back to `ProjectSettings`.
 */
import { MsAssignment, MsCheckCircle, MsCheckCircleFilled, MsClose, MsDelete, MsErrorFilled, MsInfoFilled, MsKeyboardArrowRight, MsOpenInNew, MsRemove, MsSearch, MsStickyNote2, MsTaskAlt, MsWarningFilled } from '@/components/icons';
import React, { useState, useMemo } from 'react';
import type {
  Block,
  StickyNote,
  DiagnosticsResult,
  DiagnosticIssue,
  DiagnosticSeverity,
  DiagnosticsTask,
  IgnoredDiagnosticRule,
} from '@/types';
import { createIgnoredDiagnosticRule } from '@/lib/diagnosticIgnores';
import {
  diagnosticIssuesToMarkdown,
  diagnosticIssuesToCSV,
  diagnosticsTasksToMarkdown,
  diagnosticsTasksToCSV,
} from '@/lib/exportReport';
import ExportMenu from '@/components/ExportMenu';

interface DiagnosticsPanelProps {
  diagnostics: DiagnosticsResult;
  blocks: Block[];
  stickyNotes: StickyNote[];
  tasks: DiagnosticsTask[];
  ignoredDiagnostics: IgnoredDiagnosticRule[];
  onUpdateTasks: (tasks: DiagnosticsTask[]) => void;
  onUpdateIgnoredDiagnostics: (rules: IgnoredDiagnosticRule[]) => void;
  onOpenBlock: (blockId: string, line: number) => void;
  onHighlightBlock: (blockId: string) => void;
}

type ActiveView = 'issues' | 'tasks';
type SeverityFilter = 'all' | DiagnosticSeverity;

// ---------------------------------------------------------------------------
// Severity icon
// ---------------------------------------------------------------------------
function SeverityIcon({ severity }: { severity: DiagnosticSeverity }) {
  if (severity === 'error') {
    return (
      <MsErrorFilled className="h-4 w-4 text-icon-error flex-none" aria-label="Error" />
    );
  }
  if (severity === 'warning') {
    return (
      <MsWarningFilled className="h-4 w-4 text-icon-warning flex-none" aria-label="Warning" />
    );
  }
  return (
    <MsInfoFilled className="h-4 w-4 text-icon-info flex-none" aria-label="Info" />
  );
}

// Category display labels
const CATEGORY_LABELS: Record<string, string> = {
  'invalid-jump':          'Invalid Jump',
  'syntax':                'Syntax',
  'missing-image':         'Missing Image',
  'missing-audio':         'Missing Audio',
  'undefined-character':   'Undefined Character',
  'undefined-screen':      'Undefined Screen',
  'undefined-variable':    'Undefined Variable',
  'unused-character':      'Unused Character',
  'unreachable-label':     'Unreachable Label',
  'dead-end-label':        'Dead-End Label',
  'jump-cycle':            'Jump Cycle',
  'unused-variable':       'Unused Variable',
  'pickle-unsafe-variable':'Pickle Unsafe',
  'define-mutated':        'Define Mutated',
  'implicit-variable':     'Implicit Variable',
};

const CATEGORY_COLORS: Record<string, string> = {
  'invalid-jump':           'bg-red-50    text-red-700    dark:bg-red-900/30    dark:text-red-300',
  'syntax':                 'bg-red-50    text-red-700    dark:bg-red-900/30    dark:text-red-300',
  'missing-image':          'bg-orange-50 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
  'missing-audio':          'bg-pink-50   text-pink-700   dark:bg-pink-900/30   dark:text-pink-300',
  'undefined-character':    'bg-yellow-50 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
  'undefined-screen':       'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
  'undefined-variable':     'bg-rose-50   text-rose-700   dark:bg-rose-900/30   dark:text-rose-300',
  'unused-character':       'bg-blue-50   text-blue-700   dark:bg-blue-900/30   dark:text-blue-300',
  'unreachable-label':      'bg-gray-100  text-gray-600   dark:bg-gray-700      dark:text-gray-300',
  'dead-end-label':         'bg-teal-50   text-teal-700   dark:bg-teal-900/30   dark:text-teal-300',
  'jump-cycle':             'bg-red-50    text-red-700    dark:bg-red-900/30    dark:text-red-300',
  'unused-variable':        'bg-gray-100  text-gray-600   dark:bg-gray-700      dark:text-gray-300',
  'pickle-unsafe-variable': 'bg-amber-50  text-amber-700  dark:bg-amber-900/30  dark:text-amber-300',
  'define-mutated':         'bg-orange-50 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
  'implicit-variable':      'bg-blue-50   text-blue-700   dark:bg-blue-900/30   dark:text-blue-300',
};

// ---------------------------------------------------------------------------
// Issue row
// ---------------------------------------------------------------------------
function IssueRow({ issue, blocks, onIgnoreIssue, onOpenBlock }: {
  issue: DiagnosticIssue;
  blocks: Block[];
  onIgnoreIssue: (issue: DiagnosticIssue) => void;
  onOpenBlock: (blockId: string, line: number) => void;
}) {
  const block = blocks.find(b => b.id === issue.blockId);
  const fileName = block?.filePath
    ? block.filePath.split(/[\\/]/).pop()
    : issue.blockId ?? '—';

  const canNavigate = !!issue.blockId;
  const locationText = issue.line ? `${fileName}:${issue.line}` : fileName;
  const categoryLabel = CATEGORY_LABELS[issue.category] ?? issue.category;
  const categoryColor = CATEGORY_COLORS[issue.category] ?? 'bg-gray-100 text-gray-600';

  return (
    <div
      className="flex items-start gap-2 px-3 py-2 border-b border-gray-100 dark:border-gray-700 last:border-0"
    >
      <div className="mt-0.5">
        <SeverityIcon severity={issue.severity} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-gray-800 dark:text-gray-200 leading-snug">{issue.message}</p>
        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
          <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${categoryColor}`}>
            {categoryLabel}
          </span>
          {locationText && (
            <span className="text-[11px] text-gray-400 dark:text-gray-500 font-mono">
              {locationText}
            </span>
          )}
        </div>
      </div>
      {canNavigate && (
        <button
          type="button"
          className="flex-none p-1 text-gray-400 hover:text-indigo-500 rounded"
          title={`Go to ${locationText}`}
          aria-label={`Open ${locationText}`}
          onClick={() => onOpenBlock(issue.blockId!, issue.line ?? 1)}
        >
          <MsOpenInNew className="h-4 w-4" />
        </button>
      )}
      <button
        type="button"
        className="flex-none p-1 text-gray-400 hover:text-indigo-500 rounded"
        title="Ignore issue"
        aria-label="Ignore issue"
        onClick={() => onIgnoreIssue(issue)}
      >
        <MsClose className="h-4 w-4" />
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
const DiagnosticsPanel: React.FC<DiagnosticsPanelProps> = ({
  diagnostics,
  blocks,
  stickyNotes,
  tasks,
  ignoredDiagnostics,
  onUpdateTasks,
  onUpdateIgnoredDiagnostics,
  onOpenBlock,
  onHighlightBlock,
}) => {
  const [activeView, setActiveView] = useState<ActiveView>('issues');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');
  const [filterText, setFilterText] = useState('');
  const [collapsedFiles, setCollapsedFiles] = useState<Set<string>>(new Set());
  const [newTaskTitle, setNewTaskTitle] = useState('');

  // ---- Issues filtering + grouping ----------------------------------------

  const filteredIssues = useMemo(() => {
    let list = diagnostics.issues;
    if (severityFilter !== 'all') list = list.filter(i => i.severity === severityFilter);
    if (filterText) {
      const lower = filterText.toLowerCase();
      list = list.filter(i => i.message.toLowerCase().includes(lower) || (i.filePath ?? '').toLowerCase().includes(lower));
    }
    return list;
  }, [diagnostics.issues, severityFilter, filterText]);

  // Group issues by file
  const groupedIssues = useMemo(() => {
    const map = new Map<string, DiagnosticIssue[]>();
    for (const issue of filteredIssues) {
      const key = issue.filePath ?? issue.blockId ?? '(unknown file)';
      const existing = map.get(key) ?? [];
      existing.push(issue);
      map.set(key, existing);
    }
    // Sort: errors first within each file
    map.forEach(list => list.sort((a, b) => {
      const order = { error: 0, warning: 1, info: 2 };
      return (order[a.severity] - order[b.severity]) || ((a.line ?? 0) - (b.line ?? 0));
    }));
    return map;
  }, [filteredIssues]);

  // function toggleFile(key: string) {
  //   setCollapsedFiles(prev => {
  //     const next = new Set(prev);
  //     next.has(key) ? next.delete(key) : next.add(key);
  //     return next;
  //   });
  // }

  function toggleFile(key: string) {
  setCollapsedFiles(prev => {
    const next = new Set(prev);
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    return next;
  });
}

  // ---- Tasks (user-defined + sticky notes) ---------------------------------

  // Sticky notes auto-appear as non-persisted task previews
  const stickyNoteTasks: DiagnosticsTask[] = useMemo(() =>
    stickyNotes.map(note => ({
      id: `sticky:${note.id}`,
      title: note.content?.split('\n')[0]?.trim() || '(Empty note)',
      status: 'open' as const,
      stickyNoteId: note.id,
      createdAt: 0,
    })),
    [stickyNotes]
  );

  const allTasks = useMemo(() => {
    // Merge persisted tasks + sticky note previews, avoiding duplicates
    const stickyIds = new Set(stickyNotes.map(n => n.id));
    const nonStickyPersisted = tasks.filter(t => !t.stickyNoteId || !stickyIds.has(t.stickyNoteId));
    return [...stickyNoteTasks, ...nonStickyPersisted];
  }, [tasks, stickyNoteTasks, stickyNotes]);

  const filteredTasks = useMemo(() => {
    if (!filterText) return allTasks;
    const lower = filterText.toLowerCase();
    return allTasks.filter(t => t.title.toLowerCase().includes(lower) || (t.description ?? '').toLowerCase().includes(lower));
  }, [allTasks, filterText]);

  function addTask() {
    const title = newTaskTitle.trim();
    if (!title) return;
    const newTask: DiagnosticsTask = {
      id: crypto.randomUUID(),
      title,
      status: 'open',
      createdAt: Date.now(),
    };
    onUpdateTasks([...tasks, newTask]);
    setNewTaskTitle('');
  }

  function toggleTask(id: string) {
    onUpdateTasks(tasks.map(t =>
      t.id === id ? { ...t, status: t.status === 'open' ? 'completed' : 'open' } : t
    ));
  }

  function deleteTask(id: string) {
    onUpdateTasks(tasks.filter(t => t.id !== id));
  }

  function ignoreIssue(issue: DiagnosticIssue) {
    const rule = createIgnoredDiagnosticRule(issue);
    const exists = ignoredDiagnostics.some(existing =>
      existing.category === rule.category &&
      existing.filePath === rule.filePath &&
      existing.blockId === rule.blockId &&
      existing.line === rule.line &&
      existing.message === rule.message
    );
    if (!exists) {
      onUpdateIgnoredDiagnostics([...ignoredDiagnostics, rule]);
    }
  }

  function removeIgnoredRule(rule: IgnoredDiagnosticRule) {
    onUpdateIgnoredDiagnostics(
      ignoredDiagnostics.filter(existing =>
        !(
          existing.category === rule.category &&
          existing.filePath === rule.filePath &&
          existing.blockId === rule.blockId &&
          existing.line === rule.line &&
          existing.message === rule.message
        )
      )
    );
  }

  // ---- Tab counts ----------------------------------------------------------

  const openTaskCount = allTasks.filter(t => t.status === 'open').length;

  // ---- Render --------------------------------------------------------------

  return (
    <div className="flex flex-col h-full bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100">
      {/* Header: view toggle + search */}
      <div className="flex items-center gap-2 px-3 pt-3 pb-2 border-b border-gray-200 dark:border-gray-700 flex-none">
        {/* Segmented control */}
        <div className="flex rounded-md border border-gray-200 dark:border-gray-600 overflow-hidden text-sm flex-none">
          <button
            className={`px-3 py-1 ${activeView === 'issues' ? 'bg-indigo-500 text-white' : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'}`}
            onClick={() => setActiveView('issues')}
          >
            Issues
            {diagnostics.errorCount + diagnostics.warningCount + diagnostics.infoCount > 0 && (
              <span className={`ml-1.5 px-1.5 rounded-full text-[11px] font-semibold ${activeView === 'issues' ? 'bg-white/30 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'}`}>
                {diagnostics.errorCount + diagnostics.warningCount + diagnostics.infoCount}
              </span>
            )}
          </button>
          <button
            className={`px-3 py-1 border-l border-gray-200 dark:border-gray-600 ${activeView === 'tasks' ? 'bg-indigo-500 text-white' : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'}`}
            onClick={() => setActiveView('tasks')}
          >
            Tasks
            {openTaskCount > 0 && (
              <span className={`ml-1.5 px-1.5 rounded-full text-[11px] font-semibold ${activeView === 'tasks' ? 'bg-white/30 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'}`}>
                {openTaskCount}
              </span>
            )}
          </button>
        </div>

        {/* Search */}
        <div className="flex-1 relative">
          <MsSearch className="h-3.5 w-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Filter…"
            value={filterText}
            onChange={e => setFilterText(e.target.value)}
            className="w-full pl-7 pr-2 py-1 text-sm bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded focus:outline-none focus:ring-1 focus:ring-indigo-400"
          />
        </div>

        {/* Export */}
        <ExportMenu
          filenameBase={activeView === 'issues' ? 'diagnostics-issues' : 'diagnostics-tasks'}
          disabled={activeView === 'issues' ? filteredIssues.length === 0 : filteredTasks.length === 0}
          getMarkdown={() =>
            activeView === 'issues'
              ? diagnosticIssuesToMarkdown(filteredIssues, blocks)
              : diagnosticsTasksToMarkdown(filteredTasks, blocks)
          }
          getCSV={() =>
            activeView === 'issues'
              ? diagnosticIssuesToCSV(filteredIssues, blocks)
              : diagnosticsTasksToCSV(filteredTasks, blocks)
          }
        />
      </div>

      {/* Issues view */}
      {activeView === 'issues' && (
        <div className="flex flex-col flex-1 min-h-0">
          {ignoredDiagnostics.length > 0 && (
            <div className="px-3 py-2 border-b border-gray-100 dark:border-gray-700 flex-none">
              <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1.5">
                Ignored Issues ({ignoredDiagnostics.length})
              </div>
              <div className="space-y-1 max-h-24 overflow-y-auto">
                {ignoredDiagnostics.map((rule, index) => (
                  <div key={`${rule.category}:${rule.filePath ?? rule.blockId ?? 'unknown'}:${rule.line ?? 0}:${index}`} className="flex items-start gap-2 text-xs">
                    <div className="flex-1 min-w-0 text-gray-500 dark:text-gray-400">
                      <div className="truncate">{rule.message}</div>
                      <div className="font-mono text-[10px] opacity-75">
                        {rule.filePath ?? rule.blockId ?? 'unknown'}
                        {rule.line ? `:${rule.line}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="flex-none p-1 text-gray-400 hover:text-indigo-500 rounded"
                      title="Unignore issue"
                      aria-label="Unignore issue"
                      onClick={() => removeIgnoredRule(rule)}
                    >
                      <MsRemove className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Severity filter pills */}
          <div className="flex items-center gap-1.5 px-3 py-2 border-b border-gray-100 dark:border-gray-700 flex-none flex-wrap">
            {(['all', 'error', 'warning', 'info'] as const).map(s => {
              const count = s === 'all' ? diagnostics.issues.length
                : s === 'error' ? diagnostics.errorCount
                : s === 'warning' ? diagnostics.warningCount
                : diagnostics.infoCount;
              const active = severityFilter === s;
              const colors = s === 'error' ? 'bg-red-500 text-white' :
                s === 'warning' ? 'bg-yellow-500 text-white' :
                s === 'info' ? 'bg-blue-400 text-white' :
                'bg-indigo-500 text-white';
              return (
                <button
                  key={s}
                  onClick={() => setSeverityFilter(s)}
                  className={`px-2.5 py-0.5 rounded-full text-xs font-medium border transition-colors ${active ? colors : 'border-gray-200 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-500'}`}
                >
                  {s === 'all' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)} ({count})
                </button>
              );
            })}
          </div>

          {/* Issue list */}
          <div className="flex-1 overflow-y-auto">
            {groupedIssues.size === 0 && (
              <div className="flex flex-col items-center justify-center h-full gap-2 text-gray-400 dark:text-gray-500 p-8 text-center">
                <MsKeyboardArrowRight className="h-10 w-10 opacity-40" />
                <p className="text-sm font-medium">No issues found</p>
                <p className="text-xs">Your project looks clean!</p>
              </div>
            )}
            {Array.from(groupedIssues.entries()).map(([fileKey, fileIssues]) => {
              const fileName = fileKey.split(/[\\/]/).pop() ?? fileKey;
              const isCollapsed = collapsedFiles.has(fileKey);
              const errorCount = fileIssues.filter(i => i.severity === 'error').length;
              const warnCount = fileIssues.filter(i => i.severity === 'warning').length;

              return (
                <div key={fileKey} className="border-b border-gray-100 dark:border-gray-700 last:border-0">
                  {/* File header */}
                  <button
                    className="w-full flex items-center gap-2 px-3 py-1.5 bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-750 text-left"
                    onClick={() => toggleFile(fileKey)}
                  >
                    <MsTaskAlt className={`h-3 w-3 text-gray-400 transition-transform ${isCollapsed ? '' : 'rotate-90'}`} />
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-200 truncate flex-1">{fileName}</span>
                    <span className="flex items-center gap-1 flex-none">
                      {errorCount > 0 && <span className="text-[10px] font-bold text-red-500">{errorCount}E</span>}
                      {warnCount > 0 && <span className="text-[10px] font-bold text-yellow-500">{warnCount}W</span>}
                      {fileIssues.length - errorCount - warnCount > 0 && (
                        <span className="text-[10px] font-bold text-blue-400">{fileIssues.length - errorCount - warnCount}I</span>
                      )}
                    </span>
                  </button>
                  {/* Issue rows */}
                  {!isCollapsed && fileIssues.map(issue => (
                    <IssueRow
                      key={issue.id}
                      issue={issue}
                      blocks={blocks}
                      onIgnoreIssue={ignoreIssue}
                      onOpenBlock={onOpenBlock}
                    />
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tasks view */}
      {activeView === 'tasks' && (
        <div className="flex flex-col flex-1 min-h-0">
          {/* Add task input */}
          <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-100 dark:border-gray-700 flex-none">
            <input
              type="text"
              placeholder="New task… (Enter to add)"
              value={newTaskTitle}
              onChange={e => setNewTaskTitle(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') addTask(); }}
              className="flex-1 px-2.5 py-1.5 text-sm bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded focus:outline-none focus:ring-1 focus:ring-indigo-400"
            />
            <button
              onClick={addTask}
              disabled={!newTaskTitle.trim()}
              className="px-3 py-1.5 text-sm bg-indigo-500 text-white rounded hover:bg-indigo-600 disabled:opacity-40 disabled:cursor-not-allowed flex-none"
            >
              Add
            </button>
          </div>

          {/* Task list */}
          <div className="flex-1 overflow-y-auto">
            {filteredTasks.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full gap-2 text-gray-400 dark:text-gray-500 p-8 text-center">
                <MsAssignment className="h-10 w-10 opacity-40" />
                <p className="text-sm font-medium">No tasks yet</p>
                <p className="text-xs">Add tasks above, or they'll appear from canvas sticky notes.</p>
              </div>
            )}
            {filteredTasks.map(task => {
              const isSticky = !!task.stickyNoteId;
              const stickyNote = isSticky ? stickyNotes.find(n => n.id === task.stickyNoteId) : undefined;
              const isPersisted = tasks.some(t => t.id === task.id);

              return (
                <div
                  key={task.id}
                  className={`flex items-start gap-2 px-3 py-2.5 border-b border-gray-100 dark:border-gray-700 last:border-0 ${task.status === 'completed' ? 'opacity-60' : ''}`}
                >
                  {/* Status toggle (only for persisted tasks) */}
                  {isPersisted ? (
                    <button
                      onClick={() => toggleTask(task.id)}
                      className="mt-0.5 flex-none text-gray-400 hover:text-indigo-500"
                      aria-label={task.status === 'completed' ? 'Mark open' : 'Mark complete'}
                    >
                      {task.status === 'completed' ? (
                        <MsCheckCircleFilled className="h-4 w-4 text-icon-success" />
                      ) : (
                        <MsCheckCircle className="h-4 w-4" />
                      )}
                    </button>
                  ) : (
                    /* Sticky note indicator */
                    <div className="mt-0.5 flex-none">
                      <MsStickyNote2 className="h-4 w-4 text-yellow-400" aria-label="Canvas sticky note" />
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <p className={`text-sm leading-snug ${task.status === 'completed' ? 'line-through text-gray-400' : 'text-gray-800 dark:text-gray-200'}`}>
                      {task.title}
                    </p>
                    {task.description && (
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 truncate">{task.description}</p>
                    )}
                    {/* Sticky note: navigate to it on canvas */}
                    {isSticky && stickyNote && (
                      <button
                        onClick={() => onHighlightBlock(stickyNote.id)}
                        className="text-[11px] text-indigo-500 hover:text-indigo-400 mt-0.5"
                      >
                        Show on canvas
                      </button>
                    )}
                    {/* File link */}
                    {task.blockId && (
                      <button
                        onClick={() => onOpenBlock(task.blockId!, task.line ?? 1)}
                        className="text-[11px] text-indigo-500 hover:text-indigo-400 mt-0.5 block"
                      >
                        {blocks.find(b => b.id === task.blockId)?.filePath?.split(/[\\/]/).pop() ?? task.blockId}
                        {task.line ? `:${task.line}` : ''}
                      </button>
                    )}
                  </div>

                  {/* Delete (only persisted tasks) */}
                  {isPersisted && (
                    <button
                      onClick={() => deleteTask(task.id)}
                      className="mt-0.5 flex-none text-gray-300 hover:text-red-400 dark:text-gray-600 dark:hover:text-red-400"
                      aria-label="Delete task"
                    >
                      <MsDelete className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default DiagnosticsPanel;
