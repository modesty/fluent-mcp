import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { loggerFixture } from '../support/fixtures.js';

// SessionManager only logs through the shared logger; keep the run quiet.
mock.module('../../src/utils/logger.js', loggerFixture().mockOptions);

const { SessionManager } = await import('../../src/utils/sessionManager.js');

describe('SessionManager', () => {
  it('clearSession drops the working directory, the auth alias and the validation result', () => {
    const manager = SessionManager.getInstance();
    manager.setWorkingDirectory('/test-dir');
    manager.setAuthAlias('dev');
    manager.setAuthValidationResult({ status: 'authenticated', message: 'ok', timestamp: '2026-01-01T00:00:00.000Z' });

    manager.clearSession();

    assert.equal(manager.getWorkingDirectory(), undefined);
    assert.equal(manager.getAuthAlias(), undefined);
    assert.equal(manager.getAuthValidationResult(), undefined);
  });
});
