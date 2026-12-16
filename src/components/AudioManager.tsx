/**
 * @file AudioManager.tsx
 * @description Asset panel for browsing and importing audio files (~400 lines).
 * Key features: virtualised list (useVirtualList), search/filter, drag-and-drop to canvas,
 * playback queue via HTML audio element, scan-directory management, AudioEditorView launch.
 * Integration: reads audio list from `AssetContext`; triggers imports via `onCopyAudiosToProject`;
 * context menu (play/queue) rendered via `AudioContextMenu`.
 */

import { MsAdd, MsDelete, MsPlayCircle, MsProgressActivity, MsRefresh, MsStopCircle, MsVolumeUp } from '@/components/icons';
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { logger } from '@/lib/logger';
import type { RenpyAudio, AudioMetadata } from '@/types';
import { useVirtualList } from '@/hooks/useVirtualList';

const AUDIO_ITEM_HEIGHT = 56; // card: p-2 (16px) + border-2 (4px) + h-5 icon (20px) = 40px; slot: height - 8 = 48px (fits card + ring-offset); 8px gap between rows
import AudioContextMenu from './AudioContextMenu';

interface AudioManagerProps {
  audios: RenpyAudio[];
  metadata: Map<string, AudioMetadata>;
  scanDirectories: string[];
  onAddScanDirectory: () => void;
  onRemoveScanDirectory: (dirName: string) => void;
  onCopyAudiosToProject: (sourceFilePaths: string[]) => void;
  onOpenAudioEditor: (filePath: string) => void;
  isFileSystemApiSupported: boolean;
  lastScanned: number | null;
  isRefreshing: boolean;
  onRefresh: () => void;
}

const AudioItem: React.FC<{
  audio: RenpyAudio;
  isSelected: boolean;
  onSelect: (filePath: string, isSelected: boolean) => void;
  onDoubleClick: (filePath: string) => void;
  onContextMenu: (event: React.MouseEvent, audio: RenpyAudio) => void;
  onDragStart: (event: React.DragEvent) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
}> = ({ audio, isSelected, onSelect, onDoubleClick, onContextMenu, onDragStart, isPlaying, onTogglePlay }) => {
  const borderClass = (audio.isInProject || audio.projectFilePath) ? 'border-red-500 dark:border-red-400' : 'border-transparent';
  const selectionClass = isSelected ? 'ring-2 ring-offset-2 ring-indigo-500 dark:ring-indigo-400 ring-offset-gray-50 dark:ring-offset-gray-900' : '';

  return (
    <div
      className={`relative p-2 bg-gray-200 dark:bg-gray-700 rounded-md cursor-pointer group transition-all duration-150 border-2 ${borderClass} ${selectionClass} flex items-center space-x-2`}
      title={audio.filePath}
      onClick={() => onSelect(audio.filePath, isSelected)}
      onDoubleClick={() => onDoubleClick(audio.filePath)}
      onContextMenu={(e) => onContextMenu(e, audio)}
      draggable
      onDragStart={onDragStart}
    >
      <button 
        onClick={(e) => { e.stopPropagation(); onTogglePlay(); }}
        className="p-1 rounded-full hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-300 transition-colors focus:outline-none flex-shrink-0"
        title={isPlaying ? "Stop" : "Play Preview"}
      >
        {isPlaying ? (
            <MsStopCircle className="h-5 w-5" />
        ) : (
            <MsPlayCircle className="h-5 w-5" />
        )}
      </button>
      <MsVolumeUp className="h-5 w-5 text-gray-500 dark:text-gray-400 flex-shrink-0 opacity-50" />
      <p className="text-sm font-mono truncate">{audio.fileName}</p>
    </div>
  );
};

const AudioManager: React.FC<AudioManagerProps> = ({ audios, metadata, scanDirectories, onAddScanDirectory, onRemoveScanDirectory, onCopyAudiosToProject, onOpenAudioEditor, isFileSystemApiSupported, lastScanned, isRefreshing, onRefresh }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSource, setSelectedSource] = useState('Project');
  const [selectedAudioPaths, setSelectedAudioPaths] = useState(new Set<string>());
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; audio: RenpyAudio } | null>(null);
  
  const [playingFile, setPlayingFile] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
      return () => {
          if (audioRef.current) {
              audioRef.current.pause();
              audioRef.current.src = "";
              audioRef.current = null;
          }
      };
  }, []);

  const sources = useMemo(() => {
    return ['all', 'Project', ...scanDirectories];
  }, [scanDirectories]);

  useEffect(() => {
    if (!sources.includes(selectedSource)) {
        setSelectedSource('all');
    }
  }, [sources, selectedSource]);

  const filteredAudios = useMemo(() => {
    let visibleAudios = audios;

    if (selectedSource !== 'all') {
      if (selectedSource === 'Project') {
        visibleAudios = visibleAudios.filter(aud => aud.isInProject);
      } else {
        // Normalize selectedSource to match internal forward-slash paths
        const normalizedSource = selectedSource.replace(/\\/g, '/').replace(/\/$/, '');
        visibleAudios = visibleAudios.filter(aud => {
             const normalizedPath = aud.filePath.replace(/\\/g, '/');
             return normalizedPath.startsWith(`${normalizedSource}/`);
        });
      }
    } else {
      // When viewing 'all', hide external audios that have already been copied to the project
      // to avoid showing duplicates.
      visibleAudios = visibleAudios.filter(aud => aud.isInProject || !aud.projectFilePath);
    }

    if (searchTerm) {
      const lowerSearch = searchTerm.toLowerCase();
      visibleAudios = visibleAudios.filter(aud =>
        aud.fileName.toLowerCase().includes(lowerSearch) ||
        (metadata.get(aud.projectFilePath || '')?.renpyName || '').toLowerCase().includes(lowerSearch) ||
        (metadata.get(aud.projectFilePath || '')?.tags || []).some(tag => tag.toLowerCase().includes(lowerSearch))
      );
    }
    return visibleAudios;
  }, [audios, metadata, searchTerm, selectedSource]);

  const { containerRef, handleScroll, virtualItems, totalHeight } = useVirtualList(filteredAudios, AUDIO_ITEM_HEIGHT);

  const handleSelectAudio = (filePath: string, isCurrentlySelected: boolean) => {
    setSelectedAudioPaths(prev => {
      const newSet = new Set(prev);
      if (isCurrentlySelected) {
        newSet.delete(filePath);
      } else {
        newSet.add(filePath);
      }
      return newSet;
    });
  };

  const handleCopySelected = () => {
    onCopyAudiosToProject(Array.from(selectedAudioPaths));
    setSelectedAudioPaths(new Set());
  };

  const handleContextMenu = (event: React.MouseEvent, audio: RenpyAudio) => {
    event.preventDefault();
    setContextMenu({
      x: event.clientX,
      y: event.clientY,
      audio,
    });
  };

  // Helper to get clean path for drag/drop and clipboard
  const getSmartAudioPath = (audio: RenpyAudio) => {
      let path = audio.projectFilePath || audio.filePath;
      // Normalize separators to forward slashes
      path = path.replace(/\\/g, '/');
      
      // Ren'Py searches game/audio recursively by default, so we can strip that prefix
      // to make the code cleaner (e.g. play music "track.mp3" instead of "game/audio/track.mp3")
      if (path.startsWith('game/audio/')) {
          return path.substring('game/audio/'.length);
      }
      return path;
  };

  const handleContextMenuSelect = (type: 'play' | 'queue') => {
    if (!contextMenu) return;
    const filePath = getSmartAudioPath(contextMenu.audio);
    const command = `${type} audio "${filePath}"`;
    navigator.clipboard.writeText(command);
    setContextMenu(null);
  };

  const handleTogglePlay = (audio: RenpyAudio) => {
      if (playingFile === audio.filePath) {
          // If currently playing, just stop it.
          if (audioRef.current) {
              audioRef.current.pause();
              audioRef.current.currentTime = 0;
          }
          setPlayingFile(null);
      } else {
          // Stop any previous audio
          if (audioRef.current) {
              audioRef.current.pause();
              audioRef.current = null;
          }

          // Create a new Audio object to avoid reuse issues
          const newAudio = new Audio();
          audioRef.current = newAudio;
          
          newAudio.onended = () => {
              setPlayingFile(null);
          };
          newAudio.onerror = (e) => {
              logger.error("Audio playback error", e);
              setPlayingFile(null);
          };
          
          newAudio.src = audio.dataUrl;
          newAudio.play().catch(e => {
              logger.error("Playback failed", e);
              setPlayingFile(null);
          });
          
          setPlayingFile(audio.filePath);
      }
  };

  const handleDragStart = (e: React.DragEvent, audio: RenpyAudio) => {
      const filePath = getSmartAudioPath(audio);
      const statement = `play audio "${filePath}"`;
      e.dataTransfer.setData('application/renpy-dnd', JSON.stringify({
          text: statement
      }));
      e.dataTransfer.setData('text/plain', statement);
      e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <>
      <div className="space-y-4 mb-4">
        <div className="flex justify-between items-center">
            <span className="text-xs text-gray-500 dark:text-gray-400">
                {lastScanned ? `Last scanned: ${new Date(lastScanned).toLocaleTimeString()}` : 'Not scanned.'}
            </span>
            <button onClick={onRefresh} disabled={!isFileSystemApiSupported || isRefreshing} className="px-2 py-1 rounded bg-gray-200 dark:bg-gray-600 hover:bg-gray-300 dark:hover:bg-gray-500 text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-1">
                 {isRefreshing ? (
                    <MsProgressActivity className="animate-spin h-4 w-4" />
                 ) : (
                    <MsRefresh className="h-4 w-4" />
                 )}
                 <span>Refresh</span>
            </button>
        </div>
        <div>
          <h3 className="font-semibold mb-2">Audio Sources</h3>
            <div className="flex items-center space-x-2">
                <select
                    value={selectedSource}
                    onChange={(e) => setSelectedSource(e.target.value)}
                    className="flex-grow p-2 rounded bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                >
                    {sources.map(source => (
                    <option key={source} value={source}>
                        {source === 'Project' ? 'Project Audio' : source}
                    </option>
                    ))}
                </select>
                {selectedSource !== 'all' && selectedSource !== 'Project' && (
                    <button
                        onClick={() => onRemoveScanDirectory(selectedSource)}
                        className="p-2 rounded-md hover:bg-red-200 dark:hover:bg-red-800/50 text-gray-500 dark:text-gray-400 hover:text-red-700 dark:hover:text-red-300 flex-shrink-0"
                        title={`Remove ${selectedSource} from scan list`}
                    >
                        <MsDelete className="h-5 w-5" />
                    </button>
                )}
            </div>
           <button
              onClick={onAddScanDirectory}
              disabled={!isFileSystemApiSupported}
              title={isFileSystemApiSupported ? "Add external folder to scan for audio" : "Open a project folder to enable this feature"}
              className="w-full mt-2 px-3 py-2 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
            >
              <MsAdd className="h-5 w-5" />
              <span>Add Directory to Scan</span>
            </button>
        </div>
        <div className="flex items-center space-x-2 mt-4">
          <input
            type="text"
            placeholder="Search audio by name or tag..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="flex-grow p-2 rounded bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 focus:ring-indigo-500 focus:border-indigo-500"
          />
          <button
            onClick={handleCopySelected}
            disabled={selectedAudioPaths.size === 0}
            className="px-3 py-2 rounded bg-green-600 hover:bg-green-700 text-white text-sm font-bold disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            Copy to Project ({selectedAudioPaths.size})
          </button>
        </div>
      </div>
      <div
        ref={containerRef}
        className="relative"
        onScroll={handleScroll}
      >
        <div style={{ height: totalHeight, position: 'relative' }}>
          {virtualItems.map(({ item: audio, offsetTop }) => (
            <div key={audio.filePath} style={{ position: 'absolute', top: offsetTop, left: 0, right: '1rem', height: AUDIO_ITEM_HEIGHT - 8 }}>
              <AudioItem
                audio={audio}
                isSelected={selectedAudioPaths.has(audio.filePath)}
                onSelect={handleSelectAudio}
                onDoubleClick={onOpenAudioEditor}
                onContextMenu={handleContextMenu}
                onDragStart={(e) => handleDragStart(e, audio)}
                isPlaying={playingFile === audio.filePath}
                onTogglePlay={() => handleTogglePlay(audio)}
              />
            </div>
          ))}
        </div>
        {audios.length === 0 && <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">Add music and sound effects to bring your story to life.</p>}
        {audios.length > 0 && filteredAudios.length === 0 && <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">No audio files match your filter.</p>}
      </div>
      {contextMenu && (
        <AudioContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          filePath={getSmartAudioPath(contextMenu.audio)}
          onSelect={handleContextMenuSelect}
          onClose={() => setContextMenu(null)}
        />
      )}
    </>
  );
};

export default AudioManager;
