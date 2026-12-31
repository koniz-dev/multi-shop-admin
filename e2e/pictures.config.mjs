// Takes the README pictures.
const { default: base } = await import('./uat.config.mjs');

export default {
  ...base,
  testMatch: 'pictures.mjs',
  projects: [
    { name: 'setup', testMatch: 'setup.mjs' },
    { name: 'pictures', testMatch: 'pictures.mjs', dependencies: ['setup'] },
  ],
};
