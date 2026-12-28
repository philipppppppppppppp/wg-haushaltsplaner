/** Q-WA-4: keine Importe zwischen Feature-Ordnern, keine Zyklen. */
const noCrossFeature = (side) => ({
  name: `${side}-keine-feature-quer-importe`,
  comment: 'Gemeinsames gehört nach components/, lib/ oder domain/, nicht in ein anderes Feature.',
  severity: 'error',
  from: { path: `^${side}/src/features/([^/]+)/` },
  to: { path: `^${side}/src/features/`, pathNot: `^${side}/src/features/$1/` },
});

module.exports = {
  forbidden: [
    noCrossFeature('client'),
    noCrossFeature('server'),
    {
      name: 'spiele-bleibt-rein',
      comment: 'Die Spielregeln laufen in Server und Browser: keine Importe von außerhalb.',
      severity: 'error',
      from: { path: '^spiele/src/', pathNot: '\\.test\\.ts$' },
      to: { pathNot: '^spiele/src/' },
    },
    { name: 'keine-zyklen', severity: 'error', from: {}, to: { circular: true } },
    {
      name: 'alles-aufloesbar',
      comment: 'Ein nicht auflösbarer Import würde die anderen Regeln unbemerkt aushebeln.',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.tsx', '.d.ts', '.js', '.jsx', '.json'],
    },
  },
};
