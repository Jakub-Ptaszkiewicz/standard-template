import {readFileSync} from 'node:fs';
import starlight from '@astrojs/starlight';
import {defineConfig} from 'astro/config';
import starlightLinksValidator from 'starlight-links-validator';

const {name, version} = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
);

export default defineConfig({
  srcDir: '.',
  outDir: '../../dist/docs',
  // The container may not write to node_modules, where the cache is by default.
  cacheDir: '../../.cache/astro',
  integrations: [
    starlight({
      title: `${name} ${version}`,
      credits: false,
      plugins: [starlightLinksValidator()],
      sidebar: [
        {label: 'Guide', items: [{autogenerate: {directory: 'guide'}}]},
        {
          label: 'Development',
          items: [{autogenerate: {directory: 'development'}}],
        },
        {
          label: 'Decisions',
          collapsed: true,
          items: [{autogenerate: {directory: 'decisions'}}],
        },
      ],
    }),
  ],
});
