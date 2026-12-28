/* Mehr: Wege zu den übrigen Bereichen, WG, Konto und Darstellung. */
import { PageHeader } from '../../components/PageHeader';
import { Segment } from '../../components/Segment';
import { useKeepFocus } from '../../lib/useKeepFocus';
import { setTheme, THEME_LABELS, useTheme, type Theme } from '../../lib/theme';
import { AccountSection } from './AccountSection';
import { MoreMenu } from './MoreMenu';
import { WgSection } from './WgSection';

const THEMES = (['system', 'light', 'dark'] as const).map((value: Theme) => ({
  value,
  label: THEME_LABELS[value],
}));

function ThemeSection() {
  const theme = useTheme();
  return (
    <section aria-labelledby="theme-title">
      <h2 id="theme-title">Darstellung</h2>
      <Segment label="Darstellung" options={THEMES} value={theme} onChange={setTheme} />
      <p className="wg-muted wg-small">„System“ folgt der Einstellung deines Geräts.</p>
    </section>
  );
}

export default function MehrPage() {
  useKeepFocus();
  return (
    <>
      <PageHeader title="Mehr" text="Deine WG, dein Konto und Einstellungen" />
      <div className="wg-more">
        <MoreMenu />
        <WgSection />
        <div className="wg-more__side">
          <AccountSection />
          <ThemeSection />
        </div>
      </div>
    </>
  );
}
