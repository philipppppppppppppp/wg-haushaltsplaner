/*
 * Die Auskunft als JSON-Datei (AK-D-1a). Im Browser ein gewöhnlicher Download; die native App
 * kann das nicht und reicht die Datei über den Teilen-Dialog weiter.
 */
import { clientKind } from '../../lib/platform';

export const exportFileName = (exportedAt: string) => `wg-planer-daten-${exportedAt.slice(0, 10)}.json`;

let written: string | null = null;

async function shareFile(name: string, text: string): Promise<void> {
  const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ]);
  const { uri } = await Filesystem.writeFile({
    path: name,
    data: text,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  written = name;
  await Share.share({ title: name, files: [uri] });
}

function downloadFile(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Manche Browser lesen die Datei erst nach dem Klick.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function saveExport(name: string, text: string): Promise<void> {
  if (clientKind() === 'native') await shareFile(name, text);
  else downloadFile(name, text);
}

/** Beim Löschen des Kontos bleibt auch keine Kopie der Auskunft in der App zurück. */
export async function removeSavedExport(): Promise<void> {
  if (!written) return;
  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  await Filesystem.deleteFile({ path: written, directory: Directory.Cache }).catch(() => {});
  written = null;
}
