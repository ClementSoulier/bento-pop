import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CODE_LIFETIME_MS,
  FORM_LIFETIME_MS,
  createFormMemory,
  type SyncStorage,
} from './form-memory';

/** Le stockage d'un navigateur, et une horloge qu'on avance. */
function browser() {
  const items = new Map<string, string>();
  const storage: SyncStorage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  };
  const clock = { now: 1_800_000_000_000 };
  /** La page rechargée : une mémoire neuve sur le même stockage. */
  const open = () => createFormMemory(storage, () => clock.now);
  return { items, clock, open };
}

describe('ce que la page garde d’un parcours par code (chantier 51, D3)', () => {
  it('retrouve le pseudo, l’adresse et le code attendu après un rechargement', () => {
    const { clock, open } = browser();
    const before = open();
    before.saveForm({ pseudo: 'lea.cine', email: 'lea@exemple.fr' });
    before.saveWait('publish', { email: 'lea@exemple.fr', sentAt: clock.now });
    clock.now += 90_000;
    const after = open();
    assert.deepEqual(after.form(), { pseudo: 'lea.cine', email: 'lea@exemple.fr' });
    assert.deepEqual(after.wait('publish'), {
      email: 'lea@exemple.fr',
      sentAt: clock.now - 90_000,
    });
  });

  it('n’attend plus un code expiré, ni un code d’un autre parcours', () => {
    const { clock, open } = browser();
    const memory = open();
    memory.saveWait('sign-in', { email: 'lea@exemple.fr', sentAt: clock.now });
    assert.equal(memory.wait('publish'), null);
    clock.now += CODE_LIFETIME_MS;
    assert.equal(memory.wait('sign-in'), null);
  });

  it('oublie le formulaire au bout d’un jour', () => {
    const { clock, open } = browser();
    const memory = open();
    memory.saveForm({ pseudo: 'lea.cine', email: '' });
    clock.now += FORM_LIFETIME_MS;
    assert.equal(memory.form(), null);
  });

  it('ne laisse rien derrière lui', () => {
    const { items, clock, open } = browser();
    const memory = open();
    memory.saveForm({ pseudo: 'lea.cine', email: 'lea@exemple.fr' });
    memory.saveWait('publish', { email: 'lea@exemple.fr', sentAt: clock.now });
    memory.saveWait('keep', { email: 'lea@exemple.fr', sentAt: clock.now });
    memory.clearAll();
    assert.equal(items.size, 0);
    memory.saveForm({ pseudo: '', email: '' });
    assert.equal(items.size, 0, 'un formulaire vide ne s’écrit pas');
  });

  it('lit sans rien croire d’un stockage abîmé', () => {
    const { items, clock, open } = browser();
    for (const raw of ['pas du json', 'null', '42', '{}', '{"email":3,"sentAt":1}']) {
      items.set('bp_code_wait:publish', raw);
      items.set('bp_publish_form', raw);
      assert.equal(open().wait('publish'), null, raw);
      assert.equal(open().form(), null, raw);
    }
    // Une horloge reculée : un envoi « dans le futur » ne compte pas.
    open().saveWait('publish', { email: 'lea@exemple.fr', sentAt: clock.now + 1 });
    assert.equal(open().wait('publish'), null);
  });

  it('sans stockage (l’app), ou refusé (navigation privée) : rien, sans lever', () => {
    const refused: SyncStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };
    for (const storage of [null, refused]) {
      const memory = createFormMemory(storage);
      memory.saveForm({ pseudo: 'lea.cine', email: 'lea@exemple.fr' });
      memory.saveWait('keep', { email: 'lea@exemple.fr', sentAt: Date.now() });
      assert.equal(memory.form(), null);
      assert.equal(memory.wait('keep'), null);
      memory.clearAll();
    }
  });
});
