// SPDX-License-Identifier: MIT
const test = require('node:test');
const assert = require('node:assert/strict');
const { createQueue } = require('../../dashboard/assets/factory-visuals.js');

for (const limit of [1, 3]) {
  test(`at most ${limit} visual jobs run concurrently, including model construction`, async () => {
    let active = 0, peak = 0, pauses = 0;
    const queue = createQueue({ limit, selected: () => null, pause: () => { pauses++; } });
    const values = await Promise.all(Array.from({ length: 31 }, (_, i) => queue(async () => {
      peak = Math.max(peak, ++active);
      await Promise.resolve();
      active--;
      return i;
    })));
    assert.equal(peak, limit);
    assert.equal(active, 0);
    assert.ok(pauses >= values.length - limit);
    assert.deepEqual(values, Array.from({ length: 31 }, (_, i) => i));
  });
}

test('a seat change reprioritizes pending portraits and a failed job frees its slot', async () => {
  const order = [];
  let selected = 'p02';
  const queue = createQueue({ limit: 1, selected: () => selected, pause: () => { order.push('yield'); } });
  const work = ['p01', 'p02', 'p03', 'p04'].map(profile => queue(() => {
    order.push(profile);
    if (profile === 'p03') throw new Error('invalid image');
    return profile;
  }, profile));
  selected = 'p03';
  const results = await Promise.allSettled(work);
  assert.deepEqual(order, ['p01', 'yield', 'p03', 'yield', 'p02', 'yield', 'p04']);
  assert.equal(results[2].reason.message, 'invalid image');
  assert.equal(results[3].value, 'p04');
  assert.equal(await queue(() => 42), 42);
});
