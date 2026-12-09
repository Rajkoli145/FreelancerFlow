module.exports = {
  setupFiles: ['<rootDir>/src/__tests__/setup/env.js'],
  globalSetup: '<rootDir>/src/__tests__/setup/globalSetup.js',
  globalTeardown: '<rootDir>/src/__tests__/setup/globalTeardown.js',
  testEnvironment: 'node',
  verbose: true,
  testMatch: ['**/__tests__/**/*.test.js'],
  // All suites share one in-memory database (see globalSetup). Running them in
  // parallel would have them clear each other's data, so they run one at a time.
  maxWorkers: 1,
};
