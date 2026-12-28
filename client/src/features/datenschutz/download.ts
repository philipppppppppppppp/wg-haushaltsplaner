/*
 * Die Auskunft als JSON-Datei (AK-D-1a). Im Browser ein gewöhnlicher Download; die native App
 * kann das nicht und reicht die Datei über den Teilen-Dialog weiter.
 */
import { clientKind } from '../../lib/platform';
import { clearExportFiles } from '../../lib/traces';

export const exportFileName = (exportedAt: string) => `wg-planer-daten-${exportedAt.slice(0, 10)}.json`;

async function shareFile(name: string, text: string): Promise<void> {
  const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ]);
  // Die Datei bleibt nach dem Teilen liegen, weil die Ziel-App sie unter Android sonst noch nicht gelesen haben könnte.
  await clearExportFiles();
  const { uri } = await Filesystem.writeFile({
    path: name,
    data: text,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  try {
    await Share.share({ title: name, files: [uri] });
  } catch (error) {
    // So meldet das Plugin auf iOS und Android, dass die Person abgebrochen hat.
    if (!(error instanceof Error && error.message === 'Share canceled')) throw error;
    await clearExportFiles();
  }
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
