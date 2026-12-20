// Resolves shared, uncommitted media. Worktrees don't contain media/, so we fall
// back to the media/ folder next to the main checkout (parent of the git common dir).
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

export function mediaDir(cwd = process.cwd()) {
  if (process.env.MEDIA_DIR) return path.resolve(process.env.MEDIA_DIR);
  const local = path.resolve(cwd, 'media');
  if (existsSync(path.join(local, 'track.mp3'))) return local;
  try {
    const common = execSync('git rev-parse --path-format=absolute --git-common-dir', { cwd }).toString().trim();
    const shared = path.join(path.dirname(common), 'media');
    if (existsSync(path.join(shared, 'track.mp3'))) return shared;
  } catch {}
  return local;
}

export const trackPath = (cwd) => path.join(mediaDir(cwd), 'track.mp3');
