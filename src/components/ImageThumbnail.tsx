/**
 * @file ImageThumbnail.tsx
 * @description Single image tile in the `ImageManager` grid view (~60 lines).
 * Key features: lazy-loaded image preview, green border for project-resident images,
 * selection ring on click, drag-and-drop initiation, context menu trigger.
 * Integration: rendered by `ImageManager` in a virtualised grid; memoised for scroll performance.
 */

import { MsError } from '@/components/icons';
import React from 'react';
import type { ProjectImage } from '@/types';

interface ImageThumbnailProps {
  image: ProjectImage;
  isSelected: boolean;
  onSelect: (filePath: string, isSelected: boolean) => void;
  onDoubleClick: (filePath: string) => void;
  onContextMenu: (event: React.MouseEvent, image: ProjectImage) => void;
  onDragStart: (event: React.DragEvent) => void;
}

const ImageThumbnail: React.FC<ImageThumbnailProps> = ({ image, isSelected, onSelect, onDoubleClick, onContextMenu, onDragStart }) => {
  // Use a green border to indicate the image is part of the project (or has been copied).
  const borderClass = (image.isInProject || image.projectFilePath) ? 'border-green-500 dark:border-green-400' : 'border-transparent';
  const selectionClass = isSelected ? 'ring-2 ring-offset-2 ring-indigo-500 dark:ring-indigo-400 ring-offset-gray-50 dark:ring-offset-gray-900' : '';

  return (
    <div
      className={`relative w-full h-full bg-gray-200 dark:bg-gray-700 rounded-md overflow-hidden cursor-pointer group transition-all duration-150 border-2 ${borderClass} ${selectionClass}`}
      title={image.filePath}
      onClick={() => onSelect(image.filePath, isSelected)}
      onDoubleClick={() => onDoubleClick(image.filePath)}
      onContextMenu={(e) => onContextMenu(e, image)}
      draggable
      onDragStart={onDragStart}
    >
      {image.dataUrl ? (
        <img src={image.dataUrl} alt={image.fileName} className="w-full h-full object-cover" loading="lazy" />
      ) : (
         <div className="w-full h-full flex items-center justify-center text-red-500" title="Image URL not available">
            <MsError className="h-6 w-6" />
        </div>
      )}
      <div className="absolute inset-0 bg-black bg-opacity-60 opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-1">
        <p className="text-white text-xs font-mono break-all">{image.fileName}</p>
      </div>
    </div>
  );
};

export default ImageThumbnail;
