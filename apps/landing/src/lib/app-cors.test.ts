import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { APP_WEB_ORIGIN, appCors, appPreflight, appWebOrigin } from './app-cors';

const ROUTES = [
  ['api/blog/route.ts', 'GET'],
  ['api/blog/[slug]/route.ts', 'GET'],
  ['api/episodes/route.ts', 'GET'],
  ['api/thermometre/app/route.ts', 'GET, POST'],
  ['api/newsletter/app/route.ts', 'GET, POST'],
] as const;

describe('les routes de l’app ouvertes à l’app web (chantier 51, D7)', () => {
  it('une seule adresse, jamais *', () => {
    const before = process.env.APP_WEB_ORIGIN;
    delete process.env.APP_WEB_ORIGIN;
    assert.equal(appWebOrigin(), APP_WEB_ORIGIN);
    assert.equal(appCors('GET')['Access-Control-Allow-Origin'], 'https://app.bento-pop.com');
    process.env.APP_WEB_ORIGIN = ' http://127.0.0.1:3353 ';
    assert.equal(appWebOrigin(), 'http://127.0.0.1:3353');
    if (before === undefined) delete process.env.APP_WEB_ORIGIN;
    else process.env.APP_WEB_ORIGIN = before;
  });

  it('répond à la question du navigateur, jeton compris', () => {
    const answer = appPreflight('GET, POST');
    assert.equal(answer.status, 204);
    assert.equal(answer.headers.get('access-control-allow-methods'), 'GET, POST, OPTIONS');
    assert.match(answer.headers.get('access-control-allow-headers') ?? '', /Authorization/);
  });

  for (const [route, methods] of ROUTES) {
    it(`${route} : OPTIONS, et l’en-tête sur chaque réponse`, () => {
      const source = readFileSync(join(__dirname, '..', 'app', route), 'utf8');
      assert.match(
        source,
        new RegExp(`export function OPTIONS\\(\\) \\{\\s+return appPreflight\\('${methods}'\\)`),
      );
      const replies = source.match(/NextResponse\.json\(/g)?.length ?? 0;
      const opened = source.match(/appCors\('/g)?.length ?? 0;
      assert.ok(replies > 0 && opened >= 1, 'appCors absent');
      assert.doesNotMatch(source, /Access-Control-Allow-Origin['"]?\s*:\s*['"]\*/);
    });
  }
});
