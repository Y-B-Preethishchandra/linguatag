import type { TrackItem } from '../types';
import { detectAudioFormat, isSupportedAudioFile, readTrackMetadata } from './id3Engine';

export interface ScannedFileEntry {
  file: File;
  fileHandle?: FileSystemFileHandle;
  relativePath: string;
}

export function supportsFileSystemAccessWrite(): boolean {
  if (typeof window === 'undefined') return false;
  const inIframe = window.self !== window.top;
  return !inIframe && typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
}

/**
 * Recursively scans a directory using the File System Access API (macOS Chrome/Edge/Arc).
 * Returns writable FileSystemFileHandles so ID3 tags can be written directly in-place.
 */
export async function pickDirectoryWithHandles(): Promise<{
  rootName: string;
  entries: ScannedFileEntry[];
}> {
  const picker = (
    window as unknown as {
      showDirectoryPicker: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
    }
  ).showDirectoryPicker;

  const rootHandle = await picker({ mode: 'readwrite' });
  const entries: ScannedFileEntry[] = [];

  async function walk(dirHandle: FileSystemDirectoryHandle, prefix: string) {
    const iter = (
      dirHandle as unknown as {
        values: () => AsyncIterable<FileSystemHandle>;
      }
    ).values();

    for await (const handle of iter) {
      if (handle.name.startsWith('.')) continue; // Skip hidden macOS files like .DS_Store
      const rel = prefix ? `${prefix}/${handle.name}` : handle.name;
      if (handle.kind === 'directory') {
        await walk(handle as FileSystemDirectoryHandle, rel);
      } else if (handle.kind === 'file') {
        if (isSupportedAudioFile(handle.name)) {
          const fileHandle = handle as FileSystemFileHandle;
          const file = await fileHandle.getFile();
          entries.push({
            file,
            fileHandle,
            relativePath: rel,
          });
        }
      }
    }
  }

  await walk(rootHandle, rootHandle.name);
  return { rootName: rootHandle.name, entries };
}

/**
 * Processes a FileList from <input type="file" webkitdirectory multiple />
 */
export function scanFileList(fileList: FileList | File[]): {
  rootName: string;
  entries: ScannedFileEntry[];
} {
  const files = Array.from(fileList);
  const entries: ScannedFileEntry[] = [];
  let rootName = 'Selected Audio';

  for (const file of files) {
    if (file.name.startsWith('.')) continue;
    if (!isSupportedAudioFile(file.name)) continue;
    const rel =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
      file.name;
    if (rel.includes('/') && rootName === 'Selected Audio') {
      rootName = rel.split('/')[0];
    }
    entries.push({
      file,
      relativePath: rel,
    });
  }

  return { rootName, entries };
}

/**
 * Recursively extracts audio files from drag-and-drop DataTransferItemList.
 */
export async function scanDroppedItems(items: DataTransferItemList): Promise<{
  rootName: string;
  entries: ScannedFileEntry[];
}> {
  const entries: ScannedFileEntry[] = [];
  let rootName = 'Dropped Library';

  async function readEntry(entry: FileSystemEntry, prefix: string) {
    if (entry.name.startsWith('.')) return;
    if (entry.isFile) {
      const fileEntry = entry as FileSystemFileEntry;
      const file = await new Promise<File>((resolve, reject) =>
        fileEntry.file(resolve, reject),
      );
      if (isSupportedAudioFile(file.name)) {
        const rel = prefix ? `${prefix}/${file.name}` : file.name;
        entries.push({ file, relativePath: rel });
      }
    } else if (entry.isDirectory) {
      const dirEntry = entry as FileSystemDirectoryEntry;
      if (rootName === 'Dropped Library' && !prefix) {
        rootName = entry.name;
      }
      const reader = dirEntry.createReader();
      const children: FileSystemEntry[] = [];
      // readEntries may return batches of 100 on macOS Chrome
      while (true) {
        const batch = await new Promise<FileSystemEntry[]>((resolve, reject) =>
          reader.readEntries(resolve, reject),
        );
        if (batch.length === 0) break;
        children.push(...batch);
      }
      const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
      for (const child of children) {
        await readEntry(child, nextPrefix);
      }
    }
  }

  const rootEntries: FileSystemEntry[] = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const entry = item.webkitGetAsEntry?.();
    if (entry) {
      rootEntries.push(entry);
    } else {
      const file = item.getAsFile();
      if (file && isSupportedAudioFile(file.name)) {
        entries.push({ file, relativePath: file.name });
      }
    }
  }

  for (const entry of rootEntries) {
    await readEntry(entry, '');
  }

  return { rootName, entries };
}

/**
 * Hydrates scanned audio file entries into full TrackItem records with parsed ID3 tags.
 */
export async function hydrateTrackEntries(
  entries: ScannedFileEntry[],
  onItemProgress?: (loaded: number, total: number) => void,
): Promise<TrackItem[]> {
  const results: TrackItem[] = [];
  const total = entries.length;

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const format = detectAudioFormat(entry.file.name);
    const metadata = await readTrackMetadata(entry.file);

    results.push({
      id: `${entry.relativePath}-${entry.file.size}-${i}`,
      file: entry.file,
      fileHandle: entry.fileHandle,
      fileName: entry.file.name,
      relativePath: entry.relativePath,
      sizeBytes: entry.file.size,
      format,
      id3Writable: format === 'mp3' || format === 'wav',
      metadata,
      waveform: [],
      status: 'pending',
    });

    onItemProgress?.(i + 1, total);
  }

  return results;
}
