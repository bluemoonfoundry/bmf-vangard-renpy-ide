/**
 * @file StoryElementsPanel.tsx
 * @description Tabbed sidebar panel aggregating all story element managers (~700 lines).
 * Key features: tabs for Characters, Variables, Images, Audio, Screens, Snippets, and Menu
 * Templates; each tab hosts the corresponding manager component with virtualised lists.
 * Integration: rendered in the right sidebar of `App.tsx`; receives all asset and analysis data
 * as props; actions (add/edit/delete/import) propagate back to `App.tsx` `useImmer` state.
 */
import { MsDataObject, MsDataObjectFilled, MsDelete, MsEdit, MsExtension, MsExtensionFilled, MsImage, MsImageFilled, MsList, MsListFilled, MsLocationOn, MsLocationOnFilled, MsMovie, MsMovieFilled, MsMusicNote, MsMusicNoteFilled, MsPalette, MsPaletteFilled, MsPerson, MsPersonFilled, MsRocketLaunch, MsRocketLaunchFilled, MsSearch, MsWebAsset, MsWebAssetFilled } from '@/components/icons';
import React, { useState, useMemo, useEffect } from 'react';
import type { Character, Variable, ProjectImage, ImageMetadata, RenpyAudio, AudioMetadata, RenpyAnalysisResult, UserSnippet, MenuTemplate, PersistedProjectSettings } from '@/types';
import type { PaletteColor } from '@/lib/colorPalettes';
import VariableManager from './VariableManager';
import ImageManager from './ImageManager';
import AudioManager from './AudioManager';
import SnippetManager from './SnippetManager';
import ScreenManager from './ScreenManager';
import { MenuTemplateManager } from './MenuTemplateManager';
import ColorPickerPane from './ColorPickerPane';
import ATLPresetBrowser from './ATLPresetBrowser';

type SubTabId =
    | 'characters' | 'variables' | 'screens'
    | 'images' | 'audio'
    | 'scenes' | 'imagemaps'
    | 'snippets' | 'animations' | 'menuTemplates' | 'colorPalette';

interface SubPane {
    id: SubTabId;
    tooltip: string;
    icon: React.ReactNode;
    activeIcon: React.ReactNode;
}

const SUB_PANES: SubPane[] = [
    {
        id: 'characters',
        tooltip: 'Characters',
        icon: <MsPerson className="h-4 w-4" />,
        activeIcon: <MsPersonFilled className="h-4 w-4" />,
    },
    {
        id: 'variables',
        tooltip: 'Variables',
        icon: <MsDataObject className="h-4 w-4" />,
        activeIcon: <MsDataObjectFilled className="h-4 w-4" />,
    },
    {
        id: 'screens',
        tooltip: 'Screens',
        icon: <MsWebAsset className="h-4 w-4" />,
        activeIcon: <MsWebAssetFilled className="h-4 w-4" />,
    },
    {
        id: 'images',
        tooltip: 'Images',
        icon: <MsImage className="h-4 w-4" />,
        activeIcon: <MsImageFilled className="h-4 w-4" />,
    },
    {
        id: 'audio',
        tooltip: 'Audio',
        icon: <MsMusicNote className="h-4 w-4" />,
        activeIcon: <MsMusicNoteFilled className="h-4 w-4" />,
    },
    {
        id: 'scenes',
        tooltip: 'Scene Compositions',
        icon: <MsMovie className="h-4 w-4" />,
        activeIcon: <MsMovieFilled className="h-4 w-4" />,
    },
    {
        id: 'imagemaps',
        tooltip: 'Image Maps',
        icon: <MsLocationOn className="h-4 w-4" />,
        activeIcon: <MsLocationOnFilled className="h-4 w-4" />,
    },
    {
        id: 'snippets',
        tooltip: 'Code Snippets',
        icon: <MsExtension className="h-4 w-4" />,
        activeIcon: <MsExtensionFilled className="h-4 w-4" />,
    },
    {
        id: 'animations',
        tooltip: 'ATL Animations',
        icon: <MsRocketLaunch className="h-4 w-4" />,
        activeIcon: <MsRocketLaunchFilled className="h-4 w-4" />,
    },
    {
        id: 'menuTemplates',
        tooltip: 'Menu Templates',
        icon: <MsList className="h-4 w-4" />,
        activeIcon: <MsListFilled className="h-4 w-4" />,
    },
    {
        id: 'colorPalette',
        tooltip: 'Color Palette',
        icon: <MsPalette className="h-4 w-4" />,
        activeIcon: <MsPaletteFilled className="h-4 w-4" />,
    },
];

interface StoryElementsPanelProps {
    analysisResult: RenpyAnalysisResult;
    // Character callbacks
    onOpenCharacterEditor: (tag: string) => void;
    onFindCharacterUsages: (tag: string) => void;
    // Variable callbacks
    onAddVariable: (variable: Omit<Variable, 'definedInBlockId' | 'line'>) => void;
    onEditVariable: (oldName: string, updated: Omit<Variable, 'definedInBlockId' | 'line'>) => void;
    onFindVariableUsages: (variableName: string) => void;
    pendingVariablePrefill?: { name: string; initialValue: string } | null;
    onVariablePrefillConsumed?: () => void;
    // Screen callbacks
    onFindScreenDefinition: (screenName: string) => void;
    // Image props & callbacks
    projectImages: Map<string, ProjectImage>;
    imageMetadata: Map<string, ImageMetadata>;
    imageScanDirectories: Map<string, FileSystemDirectoryHandle>;
    onAddImageScanDirectory: () => void;
    onRemoveImageScanDirectory: (dirName: string) => void;
    onCopyImagesToProject: (sourceFilePaths: string[]) => void;
    onOpenImageEditor: (filePath: string) => void;
    imagesLastScanned: number | null;
    isRefreshingImages: boolean;
    onRefreshImages: () => void;
    // Audio props & callbacks
    projectAudios: Map<string, RenpyAudio>;
    audioMetadata: Map<string, AudioMetadata>;
    audioScanDirectories: Map<string, FileSystemDirectoryHandle>;
    onAddAudioScanDirectory: () => void;
    onRemoveAudioScanDirectory: (dirName: string) => void;
    onCopyAudiosToProject: (sourceFilePaths: string[]) => void;
    onOpenAudioEditor: (filePath: string) => void;
    audiosLastScanned: number | null;
    isRefreshingAudios: boolean;
    onRefreshAudios: () => void;
    isFileSystemApiSupported: boolean;
    // Hover highlight callbacks
    onHoverHighlightStart: (key: string, type: 'character' | 'variable') => void;
    onHoverHighlightEnd: () => void;

    // Scene Props
    scenes: { id: string, name: string }[];
    onOpenScene: (sceneId: string) => void;
    onCreateScene: (name?: string) => void;
    onDeleteScene: (sceneId: string) => void;

    // ImageMap Props
    imagemaps: { id: string, name: string }[];
    onOpenImageMap: (imagemapId: string) => void;
    onCreateImageMap: (name?: string) => void;
    onDeleteImageMap: (imagemapId: string) => void;

    // Snippet Props
    userSnippets?: UserSnippet[];
    onCreateSnippet?: () => void;
    onEditSnippet?: (snippet: UserSnippet) => void;
    onDeleteSnippet?: (snippetId: string) => void;
    projectRootPath?: string | null;

    // ATL Animation Presets
    onInsertATLPresetAtCursor?: (code: string) => void;

    // Menu Template Props
    menuTemplates: MenuTemplate[];
    onCreateMenuTemplate: () => void;
    onEditMenuTemplate: (template: MenuTemplate) => void;
    onDeleteMenuTemplate: (templateId: string) => void;

    // Color Picker
    onInsertColorAtCursor: (hex: string) => void;
    onWrapColorSelection: (hex: string) => void;
    onCopyColorHex: (hex: string) => void;
    projectColors?: PaletteColor[];

    // Tab/Subsection State Props
    projectSettings: PersistedProjectSettings;
    onUpdateProjectSettings: (updater: (draft: PersistedProjectSettings) => void) => void;
    hasProject: boolean;

    // Implicit variable hint banner
    dismissedImplicitVarHint: boolean;
    onDismissImplicitVarHint: () => void;
    onOpenDiagnostics: () => void;
}

const StoryElementsPanel: React.FC<StoryElementsPanelProps> = ({
    analysisResult,
    onOpenCharacterEditor, onFindCharacterUsages,
    onAddVariable, onEditVariable, onFindVariableUsages,
    pendingVariablePrefill, onVariablePrefillConsumed,
    onFindScreenDefinition,
    projectImages, imageMetadata, onAddImageScanDirectory, onRemoveImageScanDirectory, imageScanDirectories, onCopyImagesToProject, onOpenImageEditor, imagesLastScanned, isRefreshingImages, onRefreshImages,
    projectAudios, audioMetadata, onAddAudioScanDirectory, onRemoveAudioScanDirectory, audioScanDirectories, onCopyAudiosToProject, onOpenAudioEditor, audiosLastScanned, isRefreshingAudios, onRefreshAudios,
    isFileSystemApiSupported,
    onHoverHighlightStart, onHoverHighlightEnd,
    scenes, onOpenScene, onCreateScene, onDeleteScene,
    imagemaps, onOpenImageMap, onCreateImageMap, onDeleteImageMap,
    userSnippets, onCreateSnippet, onEditSnippet, onDeleteSnippet, projectRootPath,
    onInsertATLPresetAtCursor,
    menuTemplates, onCreateMenuTemplate, onEditMenuTemplate, onDeleteMenuTemplate,
    onInsertColorAtCursor,
    onWrapColorSelection,
    onCopyColorHex,
    projectColors,
    projectSettings, onUpdateProjectSettings, hasProject,
    dismissedImplicitVarHint, onDismissImplicitVarHint, onOpenDiagnostics,
}) => {
    const [activeSubTab, setActiveSubTab] = useState<SubTabId>(
        projectSettings.storyElementsTabState?.activeSubTab ?? 'characters'
    );

    useEffect(() => {
        onUpdateProjectSettings(draft => {
            if (!draft.storyElementsTabState) draft.storyElementsTabState = {} as typeof draft.storyElementsTabState;
            draft.storyElementsTabState.activeSubTab = activeSubTab;
        });
    }, [activeSubTab, onUpdateProjectSettings]);

    useEffect(() => {
        if (pendingVariablePrefill) {
            setActiveSubTab('variables');
        }
    }, [pendingVariablePrefill]);

    const imagesArray = useMemo(() => Array.from(projectImages.values()), [projectImages]);
    const audiosArray = useMemo(() => Array.from(projectAudios.values()), [projectAudios]);

    const { characters, characterUsage } = analysisResult;
    const characterList = useMemo(
        () => Array.from(characters.values()).sort((a: Character, b: Character) => a.name.localeCompare(b.name)),
        [characters],
    );

    const handleCharacterDragStart = (e: React.DragEvent, char: Character) => {
        e.dataTransfer.setData('application/renpy-dnd', JSON.stringify({ text: `${char.tag} "..."` }));
        e.dataTransfer.setData('text/plain', `${char.tag} "..."`);
        e.dataTransfer.effectAllowed = 'copy';
    };

    return (
        <div className="h-full bg-secondary text-primary flex flex-row min-h-0" data-tutorial="story-elements">
            {/* Vertical icon nav */}
            <nav className="flex-none w-12 border-r border-primary flex flex-col overflow-y-auto" role="tablist" aria-label="Story Elements">
                <div className="flex flex-col mx-auto mt-14 mb-4">
                    {SUB_PANES.map(pane => (
                        <button
                            key={pane.id}
                            role="tab"
                            aria-selected={activeSubTab === pane.id}
                            disabled={!hasProject}
                            onClick={() => hasProject && setActiveSubTab(pane.id)}
                            title={pane.tooltip}
                            aria-label={pane.tooltip}
                            className={`flex-none w-full h-12 flex items-center justify-center transition-colors border-l-2 ${
                                !hasProject
                                    ? 'opacity-40 cursor-not-allowed border-transparent text-secondary'
                                    : activeSubTab === pane.id
                                        ? 'border-accent text-accent bg-accent/10'
                                        : 'border-transparent text-secondary hover:text-primary hover:bg-primary/5'
                            }`}
                        >
                            <span className="[&>svg]:h-8 [&>svg]:w-8">{activeSubTab === pane.id ? pane.activeIcon : pane.icon}</span>
                        </button>
                    ))}
                </div>
            </nav>

            {/* Pane content — full remaining height. Colors pane manages its own scroll internally. */}
            <div className={`flex-1 min-h-0 ${activeSubTab === 'colorPalette' ? 'overflow-hidden' : 'overflow-y-auto overscroll-contain p-4'}`}>
                {/* Characters */}
                {activeSubTab === 'characters' && (
                    <div>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-semibold">Characters ({characterList.length})</h2>
                            <button onClick={() => onOpenCharacterEditor('new_character')} className="px-3 py-1.5 rounded bg-accent hover:bg-accent-hover text-white text-sm font-bold">+ Add</button>
                        </div>
                        {characterList.length === 0 ? (
                            <p className="text-sm text-secondary italic">Characters bring your story to life. Click 'Add' to create your first one!</p>
                        ) : (
                            <div className="space-y-2">
                                {characterList.map((char) => (
                                    <div
                                        key={char.tag}
                                        draggable
                                        onDragStart={(e) => handleCharacterDragStart(e, char)}
                                        className="p-2 rounded-md bg-secondary border border-primary flex items-center justify-between cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow"
                                        onMouseEnter={() => onHoverHighlightStart(char.tag, 'character')}
                                        onMouseLeave={onHoverHighlightEnd}
                                        onDoubleClick={() => onOpenCharacterEditor(char.tag)}
                                        title="Drag to insert dialogue · Double-click to edit"
                                    >
                                        <div className="flex items-center space-x-3 min-w-0 pointer-events-none">
                                            <div className="w-6 h-6 rounded-full flex-shrink-0" style={{ backgroundColor: char.color }}></div>
                                            <div className="min-w-0">
                                                <p className="font-semibold truncate text-primary text-sm">{char.name}</p>
                                                <p className="text-xs text-secondary font-mono truncate">{char.tag}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center space-x-1 flex-shrink-0 pl-2">
                                            <span className="text-xs text-secondary mr-2">({characterUsage.get(char.tag) || 0})</span>
                                            <button onClick={() => onFindCharacterUsages(char.tag)} title="Find Usages" className="p-1 text-secondary hover:text-accent rounded" aria-label="Find usages">
                                                <MsSearch className="h-3 w-3" />
                                            </button>
                                            <button onClick={() => onOpenCharacterEditor(char.tag)} title="Edit Character" className="p-1 text-secondary hover:text-accent rounded" aria-label="Edit character">
                                                <MsEdit className="h-3 w-3" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}


                {/* Variables */}
                {activeSubTab === 'variables' && (
                    <div>
                        <h2 className="text-lg font-semibold mb-4">Variables ({analysisResult.variables.size})</h2>
                        <VariableManager
                            analysisResult={analysisResult}
                            onAddVariable={onAddVariable}
                            onEditVariable={onEditVariable}
                            onFindUsages={onFindVariableUsages}
                            onHoverHighlightStart={onHoverHighlightStart}
                            onHoverHighlightEnd={onHoverHighlightEnd}
                            dismissedImplicitVarHint={dismissedImplicitVarHint}
                            onDismissImplicitVarHint={onDismissImplicitVarHint}
                            onOpenDiagnostics={onOpenDiagnostics}
                            prefill={pendingVariablePrefill}
                            onPrefillConsumed={onVariablePrefillConsumed}
                        />
                    </div>
                )}

                {/* Screens */}
                {activeSubTab === 'screens' && (
                    <div>
                        <h2 className="text-lg font-semibold mb-4">Screens ({analysisResult.screens.size})</h2>
                        <ScreenManager
                            screens={analysisResult.screens}
                            onFindDefinition={onFindScreenDefinition}
                        />
                    </div>
                )}


                {/* Images */}
                {activeSubTab === 'images' && (
                    <div>
                        <h2 className="text-lg font-semibold mb-4">Images ({projectImages.size})</h2>
                        <ImageManager
                            images={imagesArray}
                            metadata={imageMetadata}
                            scanDirectories={Array.from(imageScanDirectories.keys())}
                            onAddScanDirectory={onAddImageScanDirectory}
                            onRemoveScanDirectory={onRemoveImageScanDirectory}
                            onCopyImagesToProject={onCopyImagesToProject}
                            onOpenImageEditor={onOpenImageEditor}
                            isFileSystemApiSupported={isFileSystemApiSupported}
                            lastScanned={imagesLastScanned}
                            isRefreshing={isRefreshingImages}
                            onRefresh={onRefreshImages}
                        />
                    </div>
                )}

                {/* Audio */}
                {activeSubTab === 'audio' && (
                    <div>
                        <h2 className="text-lg font-semibold mb-4">Audio ({projectAudios.size})</h2>
                        <AudioManager
                            audios={audiosArray}
                            metadata={audioMetadata}
                            scanDirectories={Array.from(audioScanDirectories.keys())}
                            onAddScanDirectory={onAddAudioScanDirectory}
                            onRemoveScanDirectory={onRemoveAudioScanDirectory}
                            onCopyAudiosToProject={onCopyAudiosToProject}
                            onOpenAudioEditor={onOpenAudioEditor}
                            isFileSystemApiSupported={isFileSystemApiSupported}
                            lastScanned={audiosLastScanned}
                            isRefreshing={isRefreshingAudios}
                            onRefresh={onRefreshAudios}
                        />
                    </div>
                )}


                {/* Scenes */}
                {activeSubTab === 'scenes' && (
                    <div>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-semibold">Scene Compositions ({scenes.length})</h2>
                            <button onClick={() => onCreateScene()} className="px-3 py-1.5 rounded bg-accent hover:bg-accent-hover text-white text-sm font-bold">+ New</button>
                        </div>
                        {scenes.length === 0 ? (
                            <p className="text-sm text-secondary italic">No scenes created yet.</p>
                        ) : (
                            <ul className="space-y-2">
                                {scenes.map(scene => (
                                    <li key={scene.id} className="p-3 rounded-md bg-secondary border border-primary flex items-center justify-between group hover:shadow-md transition-shadow">
                                        <div className="flex-grow cursor-pointer" onClick={() => onOpenScene(scene.id)}>
                                            <p className="font-semibold text-sm">{scene.name}</p>
                                        </div>
                                        <button
                                            onClick={() => onDeleteScene(scene.id)}
                                            className="p-1.5 text-secondary hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                            title="Delete Scene"
                                            aria-label="Delete scene"
                                        >
                                            <MsDelete className="h-4 w-4" />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}

                {/* ImageMaps */}
                {activeSubTab === 'imagemaps' && (
                    <div>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-semibold">ImageMaps ({imagemaps.length})</h2>
                            <button onClick={() => onCreateImageMap()} className="px-3 py-1.5 rounded bg-accent hover:bg-accent-hover text-white text-sm font-bold">+ New</button>
                        </div>
                        {imagemaps.length === 0 ? (
                            <p className="text-sm text-secondary italic">No imagemaps created yet.</p>
                        ) : (
                            <ul className="space-y-2">
                                {imagemaps.map(imagemap => (
                                    <li key={imagemap.id} className="p-3 rounded-md bg-secondary border border-primary flex items-center justify-between group hover:shadow-md transition-shadow">
                                        <div className="flex-grow cursor-pointer" onClick={() => onOpenImageMap(imagemap.id)}>
                                            <p className="font-semibold text-sm">{imagemap.name}</p>
                                        </div>
                                        <button
                                            onClick={() => onDeleteImageMap(imagemap.id)}
                                            className="p-1.5 text-secondary hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                            title="Delete ImageMap"
                                            aria-label="Delete imagemap"
                                        >
                                            <MsDelete className="h-4 w-4" />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}

                {/* Snippets */}
                {activeSubTab === 'snippets' && (
                    <div>
                        <h2 className="text-lg font-semibold mb-4">Code Snippets</h2>
                        <SnippetManager
                            userSnippets={userSnippets}
                            onCreateSnippet={onCreateSnippet}
                            onEditSnippet={onEditSnippet}
                            onDeleteSnippet={onDeleteSnippet}
                            projectRootPath={projectRootPath}
                        />
                    </div>
                )}

                {/* ATL Animations */}
                {activeSubTab === 'animations' && (
                    <div>
                        <h2 className="text-lg font-semibold mb-4">ATL Animations</h2>
                        <ATLPresetBrowser onInsertAtCursor={onInsertATLPresetAtCursor} />
                    </div>
                )}

                {/* Menu Templates */}
                {activeSubTab === 'menuTemplates' && (
                    <div>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-semibold">Menu Templates ({menuTemplates.length})</h2>
                            <button onClick={onCreateMenuTemplate} className="px-3 py-1.5 rounded bg-accent hover:bg-accent-hover text-white text-sm font-bold">+ New</button>
                        </div>
                        <MenuTemplateManager
                            templates={menuTemplates}
                            onCreateTemplate={onCreateMenuTemplate}
                            onEditTemplate={onEditMenuTemplate}
                            onDeleteTemplate={onDeleteMenuTemplate}
                        />
                    </div>
                )}

                {/* Color Picker — fills the bounded container, manages its own internal layout */}
                {activeSubTab === 'colorPalette' && (
                    <ColorPickerPane
                        onInsertAtCursor={onInsertColorAtCursor}
                        onWrapSelection={onWrapColorSelection}
                        onCopyHex={onCopyColorHex}
                        projectColors={projectColors}
                    />
                )}
            </div>
        </div>
    );
};

export default StoryElementsPanel;
