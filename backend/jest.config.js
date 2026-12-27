function project(displayName, suffix) {
  return {
    displayName,
    testEnvironment: 'node',
    setupFilesAfterEnv: ['<rootDir>/test/setup.mjs'],
    testMatch: ['<rootDir>/test/**/*.' + suffix + '.ts'],
    extensionsToTreatAsEsm: ['.ts'],
    transform: { '^.+\\.ts$': ['ts-jest', { useESM: true }] },
    moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
  };
}

export default {
  projects: [project('unit', 'spec'), project('integration', 'e2e-spec')],
  collectCoverageFrom: ['src/**/*.ts'],
  coverageProvider: 'v8',
  coverageReporters: ['text', 'json-summary'],
};
