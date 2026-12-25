// test.mjs — determinism and rules tests. Run: node test.mjs
import assert from 'node:assert';
import { runDuel, runLeaderboard, compareBotVersions, generateOrders } from './game/src/duel-engine.js';
import { BUILT_IN_BOTS, botByName, taktikBot, taktikV1Bot } from './game/src/bot-interface.js';
import { exportDuelLogJson, importDuelLogJson } from './game/src/duel-log-export-import.js';

const a = runDuel(botByName('Taktik'), botByName('Sprint'), 42);
const b = runDuel(botByName('Taktik'), botByName('Sprint'), 42);
assert.equal(a.logHash, b.logHash);
assert.deepEqual(a.legs, b.legs);
console.log('ok same seed+bots -> identical log and hash', a.logHash);

const hashes = new Set();
for (let seed = 1; seed <= 12; seed++) hashes.add(runDuel(botByName('Zufall-fix'), botByName('Marge'), seed).logHash);
assert.ok(hashes.size >= 10, 'different seeds diverge');
console.log('ok different seeds diverge:', hashes.size, 'hashes / 12 seeds');

for (const order of generateOrders(7)) {
  assert.ok(order.size >= 1 && order.size <= 5);
  assert.ok(order.ceiling >= 8 && order.ceiling <= 28);
}
assert.equal(generateOrders(7).length, 30);
console.log('ok 30 orders, size 1-5, ceiling 8-28');

for (const leg of a.legs) {
  assert.equal(leg.log.length, 30);
  for (const e of leg.log) {
    assert.ok(e.capacityA >= 0 && e.capacityB >= 0, 'capacity never negative');
    if (e.winner !== null) {
      const bid = e.winner === 0 ? e.bidA : e.bidB;
      assert.ok(bid > 3 * e.size && bid <= e.ceiling, 'winning bid valid');
      assert.equal(e.profit, bid - 3 * e.size);
    }
  }
}
console.log('ok capacity, bid validity and profit rules hold every order');

const roundTrip = importDuelLogJson(exportDuelLogJson(a));
assert.equal(roundTrip.logHash, a.logHash);
console.log('ok duel log JSON export/import round-trip');

const board = runLeaderboard(BUILT_IN_BOTS, [1, 2, 3]);
assert.equal(board.length, BUILT_IN_BOTS.length);
for (const r of board) assert.equal(r.wins + r.draws + r.losses, r.duels);
console.log('ok leaderboard accounts balance; leader:', board[0].name, board[0].points, 'pts');

const cmp = compareBotVersions(taktikV1Bot, taktikBot, BUILT_IN_BOTS.filter(x => x.name !== 'Taktik').slice(0, 3), [42, 7, 99]);
assert.equal(cmp.rows.length, 9);
console.log('ok version comparison rows; total diff', cmp.totalDiff, '; changed orders', cmp.changedOrders.length);

console.log('All tests passed.');
