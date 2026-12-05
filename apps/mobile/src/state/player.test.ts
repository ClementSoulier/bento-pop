import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { STALL_MS, type PlayableEpisode, type ProgressMap } from '@/lib/player-rules';
import { configurePlayer, usePlayer, type EngineStatus } from './player';

const EPISODE: PlayableEpisode = {
  id: 'e1',
  slug: 'un',
  title: 'Un épisode',
  audioUrl: 'https://exemple.test/un.mp3',
  coverUrl: null,
  durationSeconds: 1000,
};
const OTHER: PlayableEpisode = { ...EPISODE, id: 'e2', slug: 'deux', title: 'Un autre' };

const IDLE: EngineStatus = {
  position: 0,
  duration: 1000,
  playing: false,
  waiting: false,
  loaded: true,
  finished: false,
  speed: 1,
  error: null,
};

let calls: string[] = [];
let time = 0;
let status: EngineStatus | null = null;
let saved: ProgressMap | null = null;
let failures = 0;
let tick: (() => void) | null = null;
let endSeek: (() => void) | null = null;
let slowSeek = false;

const player = () => usePlayer.getState();
/** Le lecteur natif parle, bien après le dernier ordre. */
function native(next: Partial<EngineStatus>, after = 1000) {
  time += after;
  status = { ...IDLE, ...next };
  player().onStatus(status);
}
/** L'épisode chargé, ouvert et qui joue. */
function playing(episode = EPISODE, at?: number) {
  player().start(episode, at);
  native({ position: 0, loaded: true });
  native({ position: player().position, playing: true });
  calls = [];
}
const settle = () => new Promise((resolve) => setImmediate(resolve));

beforeEach(() => {
  calls = [];
  time = 100_000;
  status = null;
  saved = null;
  failures = 0;
  tick = null;
  slowSeek = false;
  endSeek = null;
  configurePlayer({
    engine: {
      load: (e) => calls.push(`load ${e.id}`),
      play: (speed) => calls.push(`play ${speed}`),
      pause: () => calls.push('pause'),
      seekTo: (s) => {
        calls.push(`seek ${s}`);
        if (!slowSeek) return Promise.resolve();
        return new Promise((resolve) => (endSeek = resolve));
      },
      setSpeed: (s) => calls.push(`speed ${s}`),
      unload: () => calls.push('unload'),
      read: () => status,
    },
    now: () => time,
    every: (_ms, fn) => {
      tick = fn;
      return () => {
        tick = null;
      };
    },
    saveProgress: (map) => (saved = map),
    onFailure: () => (failures += 1),
  });
});

describe('le chargement', () => {
  it('ouvre, puis joue une fois prêt', () => {
    player().start(EPISODE);
    assert.deepEqual(calls, ['load e1']);
    assert.equal(player().playing, true);
    assert.equal(player().waiting, true);
    native({ loaded: false, waiting: true });
    assert.deepEqual(calls, ['load e1']);
    native({});
    assert.deepEqual(calls, ['load e1', 'play 1']);
    native({ playing: true, position: 1 });
    assert.equal(player().waiting, false);
    assert.equal(player().position, 1);
  });

  it('reprend où l’épisode en était, et l’écran le dit tout de suite', async () => {
    player().setProgress({ e1: { position: 400, duration: 1000, at: 1 } });
    player().start(EPISODE);
    assert.equal(player().position, 400);
    native({ loaded: false, waiting: true, position: 0 });
    assert.equal(player().position, 400);
    native({ position: 0 });
    assert.deepEqual(calls, ['load e1', 'seek 400', 'play 1']);
    await settle();
    native({ playing: true, position: 401 });
    assert.equal(player().position, 401);
  });

  it('ne prend pas l’état d’un épisode d’avant pour l’ouverture du suivant', () => {
    playing();
    player().start(OTHER);
    // Dans la file : l'ancien se disait prêt ; le nouveau ne l'est pas.
    status = { ...IDLE, loaded: false };
    player().onStatus({ ...IDLE, loaded: true, playing: true, position: 500 });
    assert.deepEqual(calls, ['load e2']);
    assert.equal(player().position, 0);
  });

  it('reste en pause si on l’a mis en pause pendant l’ouverture', () => {
    player().start(EPISODE);
    player().pause();
    native({});
    assert.ok(!calls.some((c) => c.startsWith('play')));
    assert.equal(player().playing, false);
  });

  it('prend le saut demandé pendant l’ouverture', () => {
    player().start(EPISODE);
    player().seekTo(250);
    assert.ok(!calls.some((c) => c.startsWith('seek')));
    native({});
    assert.deepEqual(calls, ['load e1', 'seek 250', 'play 1']);
  });

  it('range la reprise de l’épisode quitté', () => {
    playing();
    native({ playing: true, position: 300 });
    player().start(OTHER);
    assert.equal(saved?.['e1']?.position, 300);
    assert.equal(player().position, 0);
  });

  it('rejoue l’épisode déjà chargé sans le rouvrir, au besoin ailleurs', () => {
    playing();
    player().pause();
    calls = [];
    player().start(EPISODE);
    player().start(EPISODE, 600);
    assert.deepEqual(calls, ['play 1', 'seek 600', 'play 1']);
  });
});

describe('les commandes', () => {
  it('saute sans sortir de l’épisode', () => {
    playing();
    native({ playing: true, position: 10 });
    player().skip(-15);
    assert.equal(player().position, 0);
    player().seekTo(990);
    player().skip(30);
    assert.equal(player().position, 1000);
    assert.deepEqual(calls, ['seek 0', 'seek 990', 'seek 1000']);
  });

  it('ne ramène pas la barre en arrière pendant un saut', async () => {
    playing();
    slowSeek = true;
    player().seekTo(500);
    native({ playing: true, position: 12 });
    assert.equal(player().position, 500);
    endSeek?.();
    await settle();
    native({ playing: true, position: 501 });
    assert.equal(player().position, 501);
  });

  it('tourne entre les vitesses', () => {
    playing();
    player().cycleSpeed();
    player().cycleSpeed();
    assert.deepEqual(calls, ['speed 1.25', 'speed 1.5']);
    player().pause();
    player().play();
    assert.equal(calls.at(-1), 'play 1.5');
  });

  it('ferme : range la reprise et rend l’écran verrouillé', () => {
    playing();
    native({ playing: true, position: 120 });
    player().close();
    assert.equal(calls.at(-1), 'unload');
    assert.equal(player().episode, null);
    assert.equal(player().playing, false);
    assert.equal(saved?.['e1']?.position, 120);
    assert.equal(tick, null);
    // Un dernier état en retard ne rouvre rien.
    native({ playing: true, position: 121 });
    assert.equal(player().playing, false);
  });

  it('ne fait rien sans lecteur natif (D32)', () => {
    configurePlayer(null);
    player().start(EPISODE);
    player().play();
    player().close();
    assert.equal(player().episode, null);
  });
});

describe('ce qui vient d’ailleurs', () => {
  it('suit l’écran verrouillé, dans les deux sens', () => {
    playing();
    native({ position: 40 });
    assert.equal(player().playing, false);
    assert.equal(saved?.['e1']?.position, 40);
    native({ playing: true, position: 41 });
    assert.equal(player().playing, true);
    assert.ok(tick);
  });

  it('n’écoute pas l’état d’avant juste après un ordre', () => {
    playing();
    player().pause();
    native({ playing: true, position: 5 }, 100);
    assert.equal(player().playing, false);
    player().play();
    native({ playing: false, position: 5 }, 100);
    assert.equal(player().playing, true);
    // L'état tient : il finit par l'emporter.
    native({ playing: false, position: 5 });
    assert.equal(player().playing, false);
  });

  it('garde l’intention pendant l’attente', () => {
    playing();
    native({ waiting: true, position: 40 });
    assert.equal(player().playing, true);
    assert.equal(player().waiting, true);
    native({ playing: true, position: 41 });
    assert.equal(player().waiting, false);
  });

  it('remet la vitesse choisie quand le système la perd', () => {
    playing();
    player().cycleSpeed();
    calls = [];
    native({ playing: true, position: 50, speed: 1 });
    assert.deepEqual(calls, ['speed 1.25']);
    native({ playing: true, position: 51, speed: 1.25 });
    assert.deepEqual(calls, ['speed 1.25']);
  });

  it('relit la position au retour : un saut en pause ne s’annonce pas', () => {
    playing();
    native({ position: 40 });
    status = { ...IDLE, position: 55 };
    player().refresh();
    assert.equal(player().position, 55);
  });
});

describe('la reprise', () => {
  it('se range toutes les dix secondes, et quand l’app s’en va', () => {
    playing();
    saved = null;
    native({ playing: true, position: 20 }, 5000);
    assert.equal(saved, null);
    native({ playing: true, position: 26 }, 5000);
    assert.equal((saved as ProgressMap | null)?.['e1']?.position, 26);
    native({ playing: true, position: 28 }, 2000);
    player().save();
    assert.equal((saved as ProgressMap | null)?.['e1']?.position, 28);
  });

  it('s’efface une fois l’épisode fini, qui repart du début', async () => {
    playing();
    native({ playing: true, position: 800 }, 11_000);
    assert.equal(saved?.['e1']?.position, 800);
    calls = [];
    native({ finished: true, position: 1000 });
    assert.deepEqual(saved, {});
    assert.deepEqual(calls, ['pause', 'seek 0']);
    assert.equal(player().playing, false);
    assert.equal(player().position, 0);
    await settle();
    player().play();
    assert.equal(calls.at(-1), 'play 1');
  });
});

describe('les pannes', () => {
  it('se met en pause à sa place, et rouvre le fichier pour rejouer', () => {
    playing();
    native({ playing: true, position: 300 });
    calls = [];
    native({ error: 'réseau', position: 0 });
    assert.equal(failures, 1);
    assert.equal(player().playing, false);
    assert.equal(player().position, 300);
    // Plus rien ne bouge tant qu'on ne rejoue pas.
    native({ position: 0 });
    native({ error: 'encore' });
    assert.equal(failures, 1);
    assert.equal(player().position, 300);
    calls = [];
    player().play();
    assert.deepEqual(calls, ['load e1']);
    native({});
    assert.deepEqual(calls, ['load e1', 'seek 300', 'play 1']);
  });

  it('coupe l’attente à vingt secondes (D35)', () => {
    playing();
    native({ playing: true, position: 300 });
    native({ waiting: true, position: 300 });
    time += STALL_MS - 2000;
    tick?.();
    assert.equal(failures, 0);
    time += 2000;
    tick?.();
    assert.equal(failures, 1);
    assert.equal(player().playing, false);
    assert.equal(tick, null);
  });

  it('coupe aussi une ouverture qui n’aboutit pas', () => {
    player().start(EPISODE);
    time += STALL_MS;
    tick?.();
    assert.equal(failures, 1);
    assert.equal(player().episode?.id, 'e1');
  });

  it('ne coupe pas une lecture qui avance', () => {
    playing();
    for (let i = 1; i <= 40; i++) {
      native({ playing: true, position: i });
      tick?.();
    }
    assert.equal(failures, 0);
    assert.equal(player().playing, true);
  });

  it('un saut relance l’attente', () => {
    playing();
    native({ waiting: true, position: 300 });
    time += STALL_MS - 1000;
    player().seekTo(600);
    time += STALL_MS - 1000;
    tick?.();
    assert.equal(failures, 0);
  });
});
