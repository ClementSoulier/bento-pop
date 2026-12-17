import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createSoundDesk, type SoundDeskDeps, type SoundUse } from './sound-mode';

/** Un bureau d'essai : ce que fait le lecteur, et chaque réglage posé, dans l'ordre. */
function desk(apply?: SoundDeskDeps['apply']) {
  const state: { podcast: 'none' | 'paused' | 'playing' } = { podcast: 'none' };
  const posed: string[] = [];
  const made = createSoundDesk({
    podcast: () => state.podcast,
    apply: async (use, options) => {
      posed.push(options.quiet ? `${use} sans bruit` : use);
      await apply?.(use, options);
    },
  });
  return { state, posed, ...made };
}

/** Un réglage qui ne se pose qu'au signal. */
function slow() {
  const gates: (() => void)[] = [];
  return {
    apply: () => new Promise<void>((resolve) => gates.push(resolve)),
    open: async () => {
      gates.shift()?.();
      await new Promise((resolve) => setImmediate(resolve));
    },
  };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

describe('le réglage du son, prêté et rendu (D23)', () => {
  it('se pose une seule fois pour les podcasts, d’un épisode à l’autre', async () => {
    const d = desk();
    assert.equal(d.ready('podcast'), false);
    await d.take();
    await d.take();
    assert.deepEqual(d.posed, ['podcast']);
    assert.equal(d.ready('podcast'), true);
  });

  it('se prête au quiz sans épisode, et une seule fois pour toute la partie', async () => {
    const d = desk();
    assert.equal(await d.lend(), true);
    assert.equal(await d.lend(), true);
    assert.deepEqual(d.posed, ['quiz']);
  });

  it('ne se prête pas pendant qu’un épisode joue : le quiz se tait (D22)', async () => {
    const d = desk();
    await d.take();
    d.state.podcast = 'playing';
    assert.equal(await d.lend(), false);
    assert.deepEqual(d.posed, ['podcast']);
    assert.equal(d.ready('podcast'), true);
  });

  it('se prête quand l’épisode est en pause, et se rend sans couper la musique', async () => {
    const d = desk();
    await d.take();
    d.state.podcast = 'paused';
    assert.equal(await d.lend(), true);
    await d.giveBack();
    assert.deepEqual(d.posed, ['podcast', 'quiz', 'podcast sans bruit']);
    assert.equal(d.ready('podcast'), true);
  });

  it('sans épisode, rien à rendre : le prochain reprendra le sien en s’ouvrant', async () => {
    const d = desk();
    await d.lend();
    await d.giveBack();
    assert.deepEqual(d.posed, ['quiz']);
    await d.take();
    assert.deepEqual(d.posed, ['quiz', 'podcast']);
  });

  it('rendre ne fait rien quand le quiz n’a rien emprunté', async () => {
    const d = desk();
    d.state.podcast = 'paused';
    await d.giveBack();
    assert.deepEqual(d.posed, []);
  });

  it('un épisode qui repart pendant le quiz le reprend, et le quiz se tait', async () => {
    const d = desk();
    await d.take();
    d.state.podcast = 'paused';
    await d.lend();
    d.state.podcast = 'playing';
    await d.take();
    assert.equal(d.ready('podcast'), true);
    assert.equal(await d.lend(), false);
    assert.deepEqual(d.posed, ['podcast', 'quiz', 'podcast']);
  });

  it('un épisode lancé pendant que le quiz emprunte passe devant', async () => {
    const gate = slow();
    const d = desk(gate.apply);
    const lent = d.lend();
    await settle();
    d.state.podcast = 'playing';
    const taken = d.take();
    assert.equal(d.owner(), 'podcast');
    assert.equal(d.ready('podcast'), false);
    await gate.open();
    assert.equal(await lent, false);
    await gate.open();
    await taken;
    assert.equal(d.ready('podcast'), true);
    assert.deepEqual(d.posed, ['quiz', 'podcast']);
  });

  it('une demande dépassée avant d’être posée ne se pose pas', async () => {
    const gate = slow();
    const d = desk(gate.apply);
    const first = d.take();
    await settle();
    d.state.podcast = 'paused';
    void d.lend();
    void d.take();
    await gate.open();
    await first;
    await settle();
    assert.deepEqual(d.posed, ['podcast']);
    assert.equal(d.ready('podcast'), true);
  });

  it('un réglage refusé se réessaie à la demande suivante', async (t) => {
    t.mock.method(console, 'warn', () => {});
    let refused: SoundUse | null = 'quiz';
    const d = desk(async (use) => {
      if (use === refused) throw new Error('occupé');
    });
    assert.equal(await d.lend(), false);
    refused = null;
    assert.equal(await d.lend(), true);
    assert.deepEqual(d.posed, ['quiz', 'quiz']);
  });
});
