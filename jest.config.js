// oxlint-disable-next-line typescript/no-var-requires
const nextJest = require('next/jest');

const createJestConfig = nextJest({
  dir: './',
});

/** @type {import('jest').Config} */
const customJestConfig = {
  moduleNameMapper: {
    /* Handle libraries */
    '^d3-force$': '<rootDir>/__mocks__/d3-force.ts',
    '^d3-drag$': '<rootDir>/__mocks__/d3-drag.ts',
    '^d3-zoom$': '<rootDir>/__mocks__/d3-zoom.ts',
    '^d3-selection$': '<rootDir>/__mocks__/d3-selection.ts',
    '^next/router$': '<rootDir>/__mocks__/next-router.ts',
  },
  testPathIgnorePatterns: ['<rootDir>/e2e/'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  moduleDirectories: ['node_modules', '<rootDir>/'],
  testEnvironment: 'jest-environment-jsdom',
};

// The Markdown parser's packages only ship ES modules, so Jest has to transform
// them. They're added to the packages that next/jest already transforms, which
// can't be done through the config above.
const ESM_PACKAGES = [
  'bail',
  'ccount',
  'character-entities.*',
  'decode-named-character-reference',
  'devlop',
  'escape-string-regexp',
  'is-plain-obj',
  'longest-streak',
  'markdown-table',
  'mdast-util-.*',
  'micromark.*',
  'remark-.*',
  'trough',
  'unified',
  'unist-util-.*',
  'vfile.*',
  'zwitch',
];

module.exports = async () => {
  const config = await createJestConfig(customJestConfig)();
  return {
    ...config,
    transformIgnorePatterns: config.transformIgnorePatterns.map((pattern) =>
      pattern.replace(
        '/node_modules/(?!.pnpm)(?!(',
        `$&${ESM_PACKAGES.join('|')}|`
      )
    ),
  };
};
