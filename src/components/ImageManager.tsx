/**
 * @file ImageManager.tsx
 * @description Asset panel for browsing and importing images (~400 lines).
 * Key features: virtualised grid view (custom scroll), source filter (Project/All),
 * GUI-asset toggle, scan-directory management, multi-select, drag-and-drop to canvas.
 * Integration: reads image list from `App.tsx` state; triggers imports via `onCopyImagesToProject`;
 * context menu (scene/show) rendered via `ImageContextMenu`; tiles rendered via `ImageThumbnail`.
 */

import { MsAdd, MsDelete, MsImage, MsProgressActivity, MsRefresh } from '@/components/icons';
import React, { useState, useMemo, useEffect, useRef } from 'react';
import type { ProjectImage, ImageMetadata } from '@/types';
import ImageContextMenu from './ImageContextMenu';
import ImageThumbnail from './ImageThumbnail';

interface ImageManagerProps {
  images: ProjectImage[];
  metadata: Map<string, ImageMetadata>;
  scanDirectories: string[];
  onAddScanDirectory: () => void;
  onRemoveScanDirectory: (dirName: string) => void;
  onCopyImagesToProject: (sourceFilePaths: string[]) => void;
  onOpenImageEditor: (filePath: string) => void;
  isFileSystemApiSupported: boolean;
  lastScanned: number | null;
  isRefreshing: boolean;
  onRefresh: () => void;
  onCreatePlaceholder?: () => void;
}

const GRID_ITEM_WIDTH = 120;
const GRID_ITEM_HEIGHT = 120;
const GAP = 12;

const ImageManager: React.FC<ImageManagerProps> = ({ images, metadata, scanDirectories, onAddScanDirectory, onRemoveScanDirectory, onCopyImagesToProject, onOpenImageEditor, isFileSystemApiSupported, lastScanned, isRefreshing, onRefresh, onCreatePlaceholder }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSource, setSelectedSource] = useState('Project');
  const [hideGuiAssets, setHideGuiAssets] = useState(true);
  const [selectedImagePaths, setSelectedImagePaths] = useState(new Set<string>());
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; image: ProjectImage } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(300);
  const [scrollTop, setScrollTop] = useState(0);

  const sources = useMemo(() => {
    return ['all', 'Project', ...scanDirectories];
  }, [scanDirectories]);

  useEffect(() => {
    // If the currently selected source directory is removed, reset the filter to 'all'
    if (!sources.includes(selectedSource)) {
        setSelectedSource('all');
    }
  }, [sources, selectedSource]);
  
  const filteredImages = useMemo(() => {
    let visibleImages = images;
    
    if (selectedSource !== 'all') {
      if (selectedSource === 'Project') {
        visibleImages = visibleImages.filter(img => {
          if (!img.isInProject) return false;
          if (hideGuiAssets) {
            const normalizedPath = img.filePath.replace(/\\/g, '/');
            if (normalizedPath.includes('/gui/')) return false;
          }
          return true;
        });
      } else {
        // Normalize selectedSource to match internal forward-slash paths
        const normalizedSource = selectedSource.replace(/\\/g, '/').replace(/\/$/, '');
        visibleImages = visibleImages.filter(img => {
             const normalizedPath = img.filePath.replace(/\\/g, '/');
             return normalizedPath.startsWith(`${normalizedSource}/`);
        });
      }
    } else {
      // When viewing 'all', hide external images that have already been copied to the project
      // to avoid showing duplicates (one external, one project).
      // We keep images that are IN the project, OR external images that haven't been copied yet.
      visibleImages = visibleImages.filter(img => img.isInProject || !img.projectFilePath);
    }
    
    if (searchTerm) {
        const lowerSearch = searchTerm.toLowerCase();
        visibleImages = visibleImages.filter(img => 
            img.fileName.toLowerCase().includes(lowerSearch) || 
            (metadata.get(img.projectFilePath || '')?.renpyName || '').toLowerCase().includes(lowerSearch) ||
            (metadata.get(img.projectFilePath || '')?.tags || []).some(tag => tag.toLowerCase().includes(lowerSearch))
        );
    }
    return visibleImages;
  }, [images, metadata, searchTerm, selectedSource, hideGuiAssets]);

  useEffect(() => {
    if (!containerRef.current) return;
    const resizeObserver = new ResizeObserver(entries => {
      if (entries[0]) setContainerWidth(entries[0].contentRect.width);
    });
    resizeObserver.observe(containerRef.current);
    // Initial width set
    setContainerWidth(containerRef.current.clientWidth);
    return () => resizeObserver.disconnect();
  }, []);

  const { virtualItems, totalHeight } = useMemo(() => {
    if (containerWidth === 0 || filteredImages.length === 0) {
      return { virtualItems: [], totalHeight: 0 };
    }

    const columns = Math.max(1, Math.floor(containerWidth / GRID_ITEM_WIDTH));
    const totalHeight = Math.ceil(filteredImages.length / columns) * GRID_ITEM_HEIGHT;
    
    const containerHeight = containerRef.current?.clientHeight || 0;
    const startIndex = Math.floor(scrollTop / GRID_ITEM_HEIGHT) * columns;
    const endIndex = Math.min(
      filteredImages.length,
      startIndex + (Math.ceil(containerHeight / GRID_ITEM_HEIGHT) * columns) + columns // render one extra row for buffer
    );

    const virtualItems = [];
    for (let i = startIndex; i < endIndex; i++) {
        virtualItems.push({
            image: filteredImages[i],
            style: {
                position: 'absolute',
                top: `${Math.floor(i / columns) * GRID_ITEM_HEIGHT}px`,
                left: `${(i % columns) * GRID_ITEM_WIDTH}px`,
                width: `${GRID_ITEM_WIDTH - GAP}px`,
                height: `${GRID_ITEM_HEIGHT - GAP}px`,
            } as React.CSSProperties
        });
    }

    return { virtualItems, totalHeight };
  }, [filteredImages, containerWidth, scrollTop]);

  const handleSelectImage = (filePath: string, isCurrentlySelected: boolean) => {
      setSelectedImagePaths(prev => {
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
    onCopyImagesToProject(Array.from(selectedImagePaths));
    setSelectedImagePaths(new Set());
  };

  const handleContextMenu = (event: React.MouseEvent, image: ProjectImage) => {
    event.preventDefault();
    setContextMenu({
      x: event.clientX,
      y: event.clientY,
      image,
    });
  };

  const handleCloseContextMenu = () => {
    setContextMenu(null);
  };

  const getRenpyImageTag = (image: ProjectImage): string => {
    const meta = metadata.get(image.projectFilePath || image.filePath);
    const name = meta?.renpyName || image.fileName.split('.').slice(0, -1).join('.');
    const tags = (meta?.tags || []).join(' ');
    return `${name}${tags ? ` ${tags}` : ''}`.trim().replace(/\s+/g, ' ');
  };

  const handleContextMenuSelect = (type: 'scene' | 'show') => {
    if (!contextMenu) return;
    const imageTag = getRenpyImageTag(contextMenu.image);
    const statement = `${type} ${imageTag}`;
    navigator.clipboard.writeText(statement);
    handleCloseContextMenu();
  };

  const handleDragStart = (e: React.DragEvent, image: ProjectImage) => {
      const imageTag = getRenpyImageTag(image);
      e.dataTransfer.setData('application/renpy-dnd', JSON.stringify({
          text: `show ${imageTag}`
      }));
      e.dataTransfer.setData('text/plain', `show ${imageTag}`);
      // Add specific path for Scene Composer / Screen Layout Composer drop targets
      e.dataTransfer.setData('application/renpy-image-path', image.filePath);
      if (image.dataUrl) e.dataTransfer.setData('application/renpy-image-dataurl', image.dataUrl);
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
            <h3 className="font-semibold mb-2">Image Sources</h3>
            <div className="flex items-center space-x-2">
                <select
                    value={selectedSource}
                    onChange={(e) => setSelectedSource(e.target.value)}
                    className="flex-grow p-2 rounded bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                >
                    {sources.map(source => (
                    <option key={source} value={source}>
                        {source === 'Project' ? 'Project Images' : source}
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
            {selectedSource === 'Project' && (
                <label className="flex items-center gap-2 mt-2 cursor-pointer text-xs text-gray-500 dark:text-gray-400 select-none">
                    <input
                        type="checkbox"
                        checked={!hideGuiAssets}
                        onChange={e => setHideGuiAssets(!e.target.checked)}
                        className="h-3.5 w-3.5 rounded"
                    />
                    Show UI assets (gui/)
                </label>
            )}
            <div className="flex space-x-2 mt-2">
                <button
                    onClick={onAddScanDirectory}
                    disabled={!isFileSystemApiSupported}
                    title={isFileSystemApiSupported ? "Add external folder to scan for images" : "Open a project folder to enable this feature"}
                    className="flex-1 px-3 py-2 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                >
                    <MsAdd className="h-5 w-5" />
                    <span>Scan Dir</span>
                </button>
                {onCreatePlaceholder && (
                    <button
                        onClick={onCreatePlaceholder}
                        disabled={!isFileSystemApiSupported}
                        title="Generate a dummy image"
                        className="flex-1 px-3 py-2 rounded bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                    >
                        <MsImage className="h-5 w-5" />
                        <span>Placeholder</span>
                    </button>
                )}
            </div>
        </div>
        <div className="flex items-center space-x-2 mt-4">
            <input
                type="text"
                placeholder="Search images by name or tag..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="flex-grow p-2 rounded bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 focus:ring-indigo-500 focus:border-indigo-500"
            />
             <button
                onClick={handleCopySelected}
                disabled={selectedImagePaths.size === 0}
                className="px-3 py-2 rounded bg-green-600 hover:bg-green-700 text-white text-sm font-bold disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
                Copy ({selectedImagePaths.size})
            </button>
        </div>
      </div>
      <div ref={containerRef} onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)} className="relative">
        {containerWidth > 0 && (
          <div style={{ position: 'relative', height: `${totalHeight}px` }}>
            {virtualItems.map(({ image, style }) => (
              <div key={image.filePath} style={style}>
                <ImageThumbnail
                  image={image}
                  isSelected={selectedImagePaths.has(image.filePath)}
                  onSelect={handleSelectImage}
                  onDoubleClick={onOpenImageEditor}
                  onContextMenu={handleContextMenu}
                  onDragStart={(e) => handleDragStart(e, image)}
                />
              </div>
            ))}
          </div>
        )}
        {filteredImages.length === 0 && images.length === 0 && (
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
                No images yet — drag some in to get started!
            </p>
        )}
        {filteredImages.length === 0 && images.length > 0 && (
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
                No images found matching criteria.
            </p>
        )}
      </div>
      {contextMenu && (
        <ImageContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          imageTag={getRenpyImageTag(contextMenu.image)}
          onSelect={handleContextMenuSelect}
          onClose={handleCloseContextMenu}
        />
      )}
    </>
  );
};

export default ImageManager;
