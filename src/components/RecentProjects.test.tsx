import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RecentProjects from '@/components/RecentProjects';
import { installElectronAPI, uninstallElectronAPI, createMockElectronAPI } from '@/test/mocks/electronAPI';

describe('RecentProjects', () => {
  afterEach(() => uninstallElectronAPI());

  const setup = (missing: string[] = []) => {
    const api = createMockElectronAPI();
    api.getMissingRecentProjects.mockResolvedValue(missing);
    installElectronAPI(api);
    const onOpen = vi.fn();
    const onRemove = vi.fn();
    render(<RecentProjects projects={['/games/alpha', '/games/beta']} onOpen={onOpen} onRemove={onRemove} />);
    return { onOpen, onRemove };
  };

  it('opens a project and removes one without opening it', () => {
    const { onOpen, onRemove } = setup();
    fireEvent.click(screen.getByText('alpha'));
    expect(onOpen).toHaveBeenCalledWith('/games/alpha');
    fireEvent.click(screen.getByLabelText('Remove beta from recent projects'));
    expect(onRemove).toHaveBeenCalledWith('/games/beta');
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('marks a missing folder and does not open it', async () => {
    const { onOpen } = setup(['/games/beta']);
    await waitFor(() => expect(screen.getByText('Folder not found: /games/beta')).toBeInTheDocument());
    fireEvent.click(screen.getByText('beta'));
    expect(onOpen).not.toHaveBeenCalled();
  });
});
