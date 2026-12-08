import { describe, expect, it } from 'vitest';
import {
  isPathInsideFolder,
  normalizeFolderPath,
  resolveFolderIdsForPath,
} from '../src/canva/model/watchedPaths';
import type { CanvaWatchedFolder } from '../src/canva/model/types';

describe('watchedPaths', () => {
  it('normalizes trailing slashes', () => {
    expect(normalizeFolderPath('/Users/stanley/twitter///')).toBe('/Users/stanley/twitter');
    expect(normalizeFolderPath('/')).toBe('/');
  });

  it('matches files inside folder without prefix false-positives', () => {
    expect(isPathInsideFolder('/Users/stanley/twitter/img.png', '/Users/stanley/twitter')).toBe(
      true
    );
    expect(
      isPathInsideFolder('/Users/stanley/twitter/sub/img.png', '/Users/stanley/twitter/')
    ).toBe(true);
    expect(isPathInsideFolder('/Users/stanley/twitter2/img.png', '/Users/stanley/twitter')).toBe(
      false
    );
  });

  it('resolves folderIds only for enabled watched folders with a linked folderId', () => {
    const watched: CanvaWatchedFolder[] = [
      { id: 'wf1', path: '/Users/stanley/twitter', name: 'twitter', folderId: 'f_tw', enabled: true },
      { id: 'wf2', path: '/Users/stanley/Downloads', name: 'Downloads', enabled: true },
      { id: 'wf3', path: '/Users/stanley/paused', name: 'paused', folderId: 'f_p', enabled: false },
    ];

    expect(resolveFolderIdsForPath('/Users/stanley/twitter/a.jpg', watched)).toEqual(['f_tw']);
    expect(resolveFolderIdsForPath('/Users/stanley/Downloads/b.jpg', watched)).toEqual([]);
    expect(resolveFolderIdsForPath('/Users/stanley/paused/c.jpg', watched)).toEqual([]);
  });
});
