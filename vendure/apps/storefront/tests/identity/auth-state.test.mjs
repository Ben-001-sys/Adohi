import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import path from 'node:path';
import ts from 'typescript';

const root = path.join(import.meta.dirname, '..', '..');
const require = createRequire(import.meta.url);

function loadTs(relativePath) {
    const file = path.join(root, relativePath);
    const source = ts.sys.readFile(file);
    const transpiled = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
        fileName: file,
    });
    const module = { exports: {} };
    const fn = new Function('require', 'module', 'exports', transpiled.outputText);
    fn(require, module, module.exports);
    return module.exports;
}

const states = loadTs('src/platform/identity/states.ts');
const returnTo = loadTs('src/platform/identity/return-to.ts');
const stateToken = loadTs('src/platform/identity/state-token.ts');
const errors = loadTs('src/platform/identity/errors.ts');

test('session found becomes APP_AUTHENTICATED', () => {
    assert.equal(states.nextAuthState('CHECKING_APP_SESSION', { type: 'SESSION_FOUND' }), 'APP_AUTHENTICATED');
});

test('missing session starts SSO once', () => {
    assert.equal(states.nextAuthState('CHECKING_APP_SESSION', { type: 'SESSION_MISSING' }), 'TRYING_SSO');
    assert.equal(states.shouldAttemptSilentSso('TRYING_SSO', false), true);
    assert.equal(states.shouldAttemptSilentSso('TRYING_SSO', true), false);
});

test('failed SSO shows the login widget and does not retry automatically', () => {
    assert.equal(states.nextAuthState('TRYING_SSO', { type: 'SSO_FAILED', reason: 'login_required' }), 'SSO_FAILED');
    assert.equal(states.shouldShowKeycloakWidget('SSO_FAILED'), true);
    assert.equal(states.shouldShowKeycloakWidget('APP_AUTHENTICATED'), false);
});

test('returnTo rejects open redirects', () => {
    assert.equal(returnTo.safeReturnTo('/account/orders'), '/account/orders');
    assert.equal(returnTo.safeReturnTo('https://evil.example'), '/');
    assert.equal(returnTo.safeReturnTo('//evil.example'), '/');
});

test('oauth state comparison rejects mismatches', () => {
    assert.equal(stateToken.statesMatch('abc', 'abc'), true);
    assert.equal(stateToken.statesMatch('abc', 'abd'), false);
    assert.equal(stateToken.statesMatch(undefined, 'abc'), false);
    assert.equal(stateToken.isSilentState('silent:123'), true);
});

test('auth error mapping stays user-safe', () => {
    assert.equal(errors.mapAuthFailure('No administrator found with email: x'), 'unknown_administrator');
    assert.equal(errors.mapAuthFailure('login_required'), 'login_required');
    assert.match(errors.userFacingAuthMessage('invalid_state'), /verified/i);
});
