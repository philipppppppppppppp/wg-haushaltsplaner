import { describe, expect, it } from 'vitest';
import { fontPreload } from './fontPreload';

type Tags = { attrs: Record<string, unknown> }[];

function tags(files: string[]): Tags {
  const plugin = fontPreload();
  (plugin.configResolved as (config: { base: string }) => void)({ base: '/' });
  const hook = plugin.transformIndexHtml as unknown as {
    handler: (html: string, context: { bundle: object }) => Tags;
  };
  return hook.handler('', { bundle: Object.fromEntries(files.map((file) => [file, {}])) });
}

describe('Schrift vorab laden', () => {
  it('trägt nur den Grundzeichensatz mit seinem Prüfsummen-Namen ein', () => {
    const [link, ...rest] = tags([
      'assets/hanken-grotesk-latin-ext-wght-normal-AAAA.woff2',
      'assets/hanken-grotesk-latin-wght-normal-BB-q_1.woff2',
      'assets/index-CC.js',
    ]);
    expect(rest).toEqual([]);
    expect(link?.attrs).toEqual({
      rel: 'preload',
      as: 'font',
      type: 'font/woff2',
      fetchpriority: 'low',
      href: '/assets/hanken-grotesk-latin-wght-normal-BB-q_1.woff2',
      crossorigin: true,
    });
  });
});
