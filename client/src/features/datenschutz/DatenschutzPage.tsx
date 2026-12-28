/* Datenschutz in Alltagssprache, Auskunft und Löschen (US-D-1, US-D-2). */
import { useState } from 'react';
import { Link } from 'react-router';
import type { User } from '../../api/types';
import { Button } from '../../components/Button';
import { PageHeader } from '../../components/PageHeader';
import { useSession } from '../../lib/session';
import { DeleteDialog } from './DeleteDialog';
import { ExportDialog } from './ExportDialog';

const TEXTS = [
  {
    title: 'Was wir speichern',
    lines: [
      'Deinen Namen und deine E-Mail-Adresse.',
      'Dein Passwort nur als Prüfwert. Niemand kann es lesen, auch wir nicht.',
      'Meldest du dich mit Apple oder Google an: deren Kennung für dich, kein Foto.',
      'Was ihr in der WG eintragt: Aufgaben, Tausch, Duelle, Ausgaben, Zahlungen, Einkauf und wann jemand weg ist.',
    ],
  },
  {
    title: 'Wer es sieht',
    lines: [
      'Die Einträge sehen nur die Leute aus deiner WG.',
      'Deine E-Mail-Adresse sehen sie nicht.',
      'Wer den Server betreibt, kann technisch auf die Datenbank zugreifen.',
    ],
  },
  {
    title: 'Wie lange',
    lines: [
      'Dein Konto, bis du es löschst. Die Einträge der WG, solange es die WG gibt.',
      'Gelöschtes lässt sich 10 Minuten zurückholen und wird spätestens einen Tag später entfernt. In Sicherungskopien bleibt es, bis sie überschrieben werden.',
      'Eine gelöschte Aufgabe, um die getauscht oder gespielt wurde, bleibt im Verlauf.',
      'Angemeldet bleibst du höchstens 180 Tage. Deine IP-Adresse merkt sich der Server höchstens zwei Stunden, um zu viele Versuche zu bremsen.',
    ],
  },
  {
    title: 'Keine Werbung, kein Tracking',
    lines: [
      'Es gibt keine Werbung, keine Auswertung deines Verhaltens und keine Schriften oder Skripte von Dritten.',
      'Ausnahme: Ist die Anmeldung mit Apple oder Google eingeschaltet, lädt deren Anmeldefunktion.',
    ],
  },
];

function Explanation() {
  return (
    <>
      {TEXTS.map(({ title, lines }) => (
        <section key={title} className="wg-privacy__part">
          <h2>{title}</h2>
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </section>
      ))}
    </>
  );
}

function Rights({ user }: { user: User }) {
  const [open, setOpen] = useState<'export' | 'delete' | null>(null);
  const close = () => setOpen(null);
  return (
    <>
      <section className="wg-privacy__part">
        <h2>Deine Daten</h2>
        <p>
          Du kannst dir die Angaben zu deinem Konto und deine Einträge in deiner WG ansehen und
          mitnehmen. Fragen oder Widerspruch richtest du an die Person, die den Server betreibt.
        </p>
        <Button variant="secondary" onClick={() => setOpen('export')}>
          Meine Daten ansehen
        </Button>
      </section>
      <section className="wg-privacy__part">
        <h2>Konto löschen</h2>
        <p>
          Deine Personendaten verschwinden. Gemeinsame Ausgaben bleiben ohne deinen Namen stehen,
          damit die Rechnung der anderen stimmt.
        </p>
        <Button variant="ghost" onClick={() => setOpen('delete')}>
          Konto löschen
        </Button>
      </section>
      {open === 'export' && <ExportDialog onClose={close} />}
      {open === 'delete' && <DeleteDialog user={user} onClose={close} />}
    </>
  );
}

export default function DatenschutzPage() {
  const { state } = useSession();
  const user = state.status === 'ready' || state.status === 'noWg' ? state.user : null;
  return (
    <div className="wg-privacy">
      <PageHeader
        title="Datenschutz"
        text="Was gespeichert wird, wer es sieht, und was du damit tun kannst."
        backToMore={state.status === 'ready'}
      />
      {state.status === 'noWg' && (
        <Link className="wg-link" to="/onboarding">
          Zurück
        </Link>
      )}
      <Explanation />
      {user && <Rights user={user} />}
    </div>
  );
}
