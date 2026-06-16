import { LocalFileAdapter } from './LocalFileAdapter'

/**
 * Pick the right FileAdapter for the current browser.
 * Returns 'native' | 'fallback' so the UI can show the right flow.
 */
export function detectFileMode(): 'native' | 'fallback' {
  return LocalFileAdapter.isSupported() ? 'native' : 'fallback'
}

/**
 * Connect a native folder adapter (Chrome/Edge). Throws if unsupported.
 * The fallback path is handled in the UI (UploadDownloadFileAdapter).
 */
export async function connectNativeFolder(): Promise<LocalFileAdapter> {
  const adapter = new LocalFileAdapter()
  await adapter.requestPermission()
  return adapter
}
