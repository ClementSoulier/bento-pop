import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import { MCP_CLIENTS, isAllowedRedirect } from './clients';
import {
  AUTHORIZATION_FIELDS,
  callbackUrl,
  checkAuthorization,
  isPkceValid,
  randomToken,
  sha256,
  singleField,
} from './oauth';
import { isMcpMachinePath } from './paths';

const CLAUDE = 'https://claude.ai/oauth/mcp-oauth-client-metadata';
const CODE = 'https://claude.ai/oauth/claude-code-client-metadata';
const HERE = { resource: 'https://admin.test/mcp', issuer: 'https://admin.test' };
const verifier = 'v'.repeat(50);
const challenge = createHash('sha256').update(verifier).digest('base64url');
const request = {
  client_id: CLAUDE,
  redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
  response_type: 'code',
  code_challenge: challenge,
  code_challenge_method: 'S256',
  state: 'etat',
  resource: HERE.resource,
};

describe('demande de connexion', () => {
  it('accepte Claude', () => {
    const check = checkAuthorization(request, HERE);
    assert.ok(check.ok);
    assert.equal(check.request.client.name, 'Claude');
    assert.equal(check.request.state, 'etat');
  });

  it('ne renvoie jamais vers une adresse inconnue', () => {
    for (const change of [
      { client_id: undefined },
      { client_id: 'https://autre.test/client' },
      { redirect_uri: undefined },
      { redirect_uri: 'https://claude.ai.pirate.test/api/mcp/auth_callback' },
      { redirect_uri: 'https://claude.ai/api/mcp/auth_callback?vers=ailleurs' },
      { redirect_uri: 'http://localhost/callback' },
    ]) {
      const check = checkAuthorization({ ...request, ...change }, HERE);
      assert.ok(!check.ok);
      assert.equal(check.redirect, undefined);
    }
  });

  it('refuse une demande mal faite en revenant chez Claude, avec l’état', () => {
    for (const [change, error] of [
      [{ response_type: 'token' }, 'unsupported_response_type'],
      [{ code_challenge: undefined }, 'invalid_request'],
      [{ code_challenge_method: 'plain' }, 'invalid_request'],
      [{ code_challenge: 'court' }, 'invalid_request'],
      [{ resource: 'https://autre.test/mcp' }, 'invalid_target'],
    ] as const) {
      const check = checkAuthorization({ ...request, ...change }, HERE);
      assert.ok(!check.ok && check.redirect);
      const back = new URL(check.redirect);
      assert.equal(back.origin, 'https://claude.ai');
      assert.equal(back.searchParams.get('error'), error);
      assert.equal(back.searchParams.get('state'), 'etat');
      assert.equal(back.searchParams.get('iss'), HERE.issuer);
    }
  });

  it('laisse à Claude Code le choix du port, rien d’autre', () => {
    const code = MCP_CLIENTS.get(CODE)!;
    assert.ok(isAllowedRedirect(code, 'http://localhost:51234/callback'));
    assert.ok(isAllowedRedirect(code, 'http://127.0.0.1:9/callback'));
    for (const bad of [
      'https://localhost:1/callback',
      'http://localhost:1/autre',
      'http://localhost.pirate.test/callback',
      'http://a@localhost:1/callback',
      'http://localhost:1/callback#x',
      'pas une adresse',
    ]) {
      assert.ok(!isAllowedRedirect(code, bad), bad);
    }
  });
});

describe('la réponse de la personne', () => {
  it('un champ répété ne vaut rien : l’adresse ne répond pas à sa place', () => {
    const form = new FormData();
    form.append('answer', 'allow');
    form.append('answer', 'deny');
    form.append('mode', 'read');
    assert.equal(singleField(form, 'answer'), undefined);
    assert.equal(singleField(form, 'mode'), 'read');
    assert.equal(singleField(form, 'absent'), undefined);
  });

  it('ni la réponse ni les droits ne viennent de l’adresse', () => {
    const fields: readonly string[] = AUTHORIZATION_FIELDS;
    assert.ok(!fields.includes('answer') && !fields.includes('mode'));
  });
});

describe('preuve et jetons', () => {
  it('vérifie la preuve PKCE', () => {
    assert.ok(isPkceValid(verifier, challenge));
    assert.ok(!isPkceValid('w'.repeat(50), challenge));
    assert.ok(!isPkceValid('court', challenge));
    assert.ok(!isPkceValid(undefined, challenge));
  });

  it('tire des jetons de la forme attendue, tous différents', () => {
    const tokens = Array.from({ length: 50 }, randomToken);
    assert.ok(tokens.every((t) => /^[A-Za-z0-9\-_]{43}$/.test(t)));
    assert.equal(new Set(tokens.map(sha256)).size, 50);
  });

  it('écarte les valeurs absentes de l’adresse de retour', () => {
    const url = new URL(
      callbackUrl(request.redirect_uri, HERE.issuer, { code: 'c', state: undefined }),
    );
    assert.deepEqual([...url.searchParams.keys()], ['code', 'iss']);
  });
});

describe('adresses ouvertes sans session', () => {
  it('seules celles que Claude appelle', () => {
    for (const path of [
      '/mcp',
      '/mcp/depot/x',
      '/oauth/token',
      '/.well-known/oauth-protected-resource',
    ]) {
      assert.ok(isMcpMachinePath(path), path);
    }
    for (const path of [
      '/',
      '/mcpx',
      '/oauth/authorize',
      '/oauth/token/x',
      '/acces-claude',
      '/journal',
    ]) {
      assert.ok(!isMcpMachinePath(path), path);
    }
  });
});
