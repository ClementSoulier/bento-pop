import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { IOS_LINK_PATHS } from './app-links';

type AppJson = {
  expo: { android: { intentFilters: Array<{ data: Array<{ pathPrefix: string }> }> } };
};

describe('les liens qui ouvrent l’app (chantier 49)', () => {
  it('l’iPhone ouvre les mêmes adresses qu’Android', () => {
    const app = JSON.parse(
      readFileSync(join(process.cwd(), '../mobile/app.json'), 'utf8'),
    ) as AppJson;
    const android = app.expo.android.intentFilters.flatMap((filter) =>
      filter.data.map((data) => `${data.pathPrefix}*`),
    );
    assert.deepEqual([...IOS_LINK_PATHS].sort(), android.sort());
  });
});
