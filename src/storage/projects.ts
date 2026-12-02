import { Directory, File, Paths } from 'expo-file-system';

import type { Doc } from '@/editor/model';

/**
 * On-device project storage. Nothing here touches the network.
 *
 * documents/projects/<id>/
 *   project.json   – StoredProject (doc + metadata)
 *   thumb-<t>.jpg  – latest thumbnail
 *   assets/        – copies of imported photos (referenced by file name)
 */

export type StoredProject = {
  id: string;
  createdAt: number;
  updatedAt: number;
  thumb: string | null;
  doc: Doc;
};

export type ProjectSummary = Pick<StoredProject, 'id' | 'createdAt' | 'updatedAt'> & {
  thumbUri: string | null;
  aspectRatio: number;
};

function root() {
  const dir = new Directory(Paths.document, 'projects');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

function projectDir(id: string) {
  return new Directory(root(), id);
}

function assetsDir(id: string) {
  const dir = new Directory(projectDir(id), 'assets');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

export function assetUri(projectId: string, fileName: string) {
  return new File(projectDir(projectId), 'assets', fileName).uri;
}

/** Copy a picked photo into the project so it survives picker cache cleanup. */
export async function importAsset(projectId: string, sourceUri: string) {
  const source = new File(sourceUri);
  const ext = (source.extension || '.jpg').toLowerCase();
  const name = `img-${Date.now().toString(36)}${ext.startsWith('.') ? ext : `.${ext}`}`;
  const dest = new File(assetsDir(projectId), name);
  await source.copy(dest, { overwrite: true });
  return name;
}

export async function saveProject(project: StoredProject) {
  const dir = projectDir(project.id);
  if (!dir.exists) dir.create({ intermediates: true });
  const tmp = new File(dir, 'project.json.tmp');
  await tmp.write(JSON.stringify(project));
  // Write-then-move so a crash mid-save never leaves a half-written project.
  await tmp.move(new File(dir, 'project.json'), { overwrite: true });
}

export async function loadProject(id: string): Promise<StoredProject | null> {
  const file = new File(projectDir(id), 'project.json');
  if (!file.exists) return null;
  try {
    return JSON.parse(await file.text()) as StoredProject;
  } catch {
    return null;
  }
}

export async function listProjects(): Promise<ProjectSummary[]> {
  const out: ProjectSummary[] = [];
  for (const entry of root().list()) {
    if (!(entry instanceof Directory)) continue;
    const project = await loadProject(entry.name);
    if (!project) continue;
    out.push({
      id: project.id,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      thumbUri: project.thumb ? new File(entry, project.thumb).uri : null,
      aspectRatio: project.doc.width / project.doc.height,
    });
  }
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function deleteProject(id: string) {
  const dir = projectDir(id);
  if (dir.exists) dir.delete();
}

/** Move a freshly captured thumbnail into the project; returns its file name. */
export async function storeThumbnail(id: string, tmpUri: string, previous: string | null) {
  const dir = projectDir(id);
  if (!dir.exists) dir.create({ intermediates: true });
  const name = `thumb-${Date.now().toString(36)}.jpg`;
  await new File(tmpUri).move(new File(dir, name), { overwrite: true });
  if (previous && previous !== name) {
    const old = new File(dir, previous);
    if (old.exists) old.delete();
  }
  return name;
}

/** Remove imported photos no longer referenced (called when history is fresh). */
export function pruneAssets(id: string, keep: string[]) {
  const dir = new Directory(projectDir(id), 'assets');
  if (!dir.exists) return;
  for (const entry of dir.list()) {
    if (entry instanceof File && !keep.includes(entry.name)) entry.delete();
  }
}
