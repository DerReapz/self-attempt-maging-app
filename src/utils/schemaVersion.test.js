import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SCHEMA_VERSION,
  isValidSchemaVersion,
  resolveSchemaVersion,
} from './schemaVersion.js';

test('schema version 1 is the legacy and bootstrap default', () => {
  assert.equal(DEFAULT_SCHEMA_VERSION, 1);
  assert.equal(resolveSchemaVersion(undefined), 1);
  assert.equal(resolveSchemaVersion(null), 1);
});

test('schema versions are positive safe integers only', () => {
  for (const value of [1, 2, 99, Number.MAX_SAFE_INTEGER]) {
    assert.equal(isValidSchemaVersion(value), true);
  }

  for (const value of [0, -1, 1.5, '2', NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(isValidSchemaVersion(value), false);
  }
});

test('valid versions are preserved without clamping to this client version', () => {
  assert.equal(resolveSchemaVersion(1), 1);
  assert.equal(resolveSchemaVersion(4), 4);
  assert.equal(resolveSchemaVersion(99), 99);
});

test('invalid versions resolve to the safe default', () => {
  for (const value of [undefined, null, 0, -2, 1.25, '3', NaN]) {
    assert.equal(resolveSchemaVersion(value), DEFAULT_SCHEMA_VERSION);
  }
});
