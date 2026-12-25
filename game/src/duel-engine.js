// duel-engine.js — deterministic sealed-bid delivery-order duel engine.
// Rules: 30 orders; each order needs 1-5 capacity units, price ceiling 8-28 points.
// Each bot starts each playing with 24 capacity units. A bid is valid only if it is
// an integer above cost (3 points per capacity unit), not above the ceiling, and the
// bot has enough capacity left. Lowest valid bid wins; equal bids go to seat A
// (fixed seat priority, shown in the UI). Winner spends capacity, earns bid - cost.
// An order with no valid bid goes to nobody. The order sequence is played twice
// with seats swapped; higher total score wins, equal totals draw.

export const ORDERS_PER_DUEL = 30;
export const START_CAPACITY = 24;
export const COST_PER_UNIT = 3;

/** mulberry32 seeded PRNG: same seed, same stream, everywhere. */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The 30 delivery orders for a seed: [{size:1..5, ceiling:8..28}]. */
export function generateOrders(seed) {
  const rand = seededRandom(seed);
  const orders = [];
  for (let i = 0; i < ORDERS_PER_DUEL; i++) {
    orders.push({ size: 1 + Math.floor(rand() * 5), ceiling: 8 + Math.floor(rand() * 21) });
  }
  return orders;
}

export function isValidBid(bid, order, capacityLeft) {
  return Number.isInteger(bid)
    && bid > COST_PER_UNIT * order.size
    && bid <= order.ceiling
    && capacityLeft >= order.size;
}

/**
 * Play one pass over the orders. botSeatA/botSeatB are bot functions (see
 * bot-interface.js). Returns per-order log entries plus totals.
 */
export function playOrderSequence(orders, botSeatA, botSeatB, seed) {
  const seats = [
    { bot: botSeatA, capacity: START_CAPACITY, score: 0, won: 0 },
    { bot: botSeatB, capacity: START_CAPACITY, score: 0, won: 0 },
  ];
  const log = [];
  orders.forEach((order, index) => {
    const bids = seats.map((seat, seatIndex) => {
      const view = {
        order, orderIndex: index, ordersLeft: orders.length - index,
        capacityLeft: seat.capacity, score: seat.score, seat: seatIndex,
        costPerUnit: COST_PER_UNIT, seed,
      };
      const bid = seat.bot.bid(view);
      return isValidBid(bid, order, seat.capacity) ? bid : null;
    });
    let winner = null;
    if (bids[0] !== null && bids[1] !== null) winner = bids[0] <= bids[1] ? 0 : 1; // tie -> seat A
    else if (bids[0] !== null) winner = 0;
    else if (bids[1] !== null) winner = 1;
    let profit = 0;
    if (winner !== null) {
      profit = bids[winner] - COST_PER_UNIT * order.size;
      seats[winner].capacity -= order.size;
      seats[winner].score += profit;
      seats[winner].won += 1;
    }
    log.push({
      order: index + 1, size: order.size, ceiling: order.ceiling,
      bidA: bids[0], bidB: bids[1], winner, profit,
      capacityA: seats[0].capacity, capacityB: seats[1].capacity,
      scoreA: seats[0].score, scoreB: seats[1].score,
      why: explainOrder(order, bids, winner),
    });
  });
  return { log, scoreA: seats[0].score, scoreB: seats[1].score, wonA: seats[0].won, wonB: seats[1].won };
}

export function explainOrder(order, bids, winner) {
  const cost = COST_PER_UNIT * order.size;
  if (winner === null) {
    return `No valid bid (cost ${cost}, ceiling ${order.ceiling}) — order goes to nobody.`;
  }
  const other = 1 - winner;
  if (bids[other] === null) return `Seat ${'AB'[winner]} bid ${bids[winner]}, the only valid bid — wins, profit ${bids[winner] - cost}.`;
  if (bids[0] === bids[1]) return `Equal bids ${bids[0]} — fixed seat priority gives it to seat A, profit ${bids[0] - cost}.`;
  return `Seat ${'AB'[winner]} bid ${bids[winner]} under ${bids[other]} — wins, profit ${bids[winner] - cost}.`;
}

/** Full duel: same orders played twice, seats swapped. Bot identities tracked. */
export function runDuel(botX, botY, seed) {
  const orders = generateOrders(seed);
  const leg1 = playOrderSequence(orders, botX, botY, seed); // X in seat A
  const leg2 = playOrderSequence(orders, botY, botX, seed); // Y in seat A
  const totalX = leg1.scoreA + leg2.scoreB;
  const totalY = leg1.scoreB + leg2.scoreA;
  const duel = {
    seed, botX: botX.name, botY: botY.name, orders,
    legs: [leg1, leg2], totalX, totalY,
    winner: totalX === totalY ? null : (totalX > totalY ? botX.name : botY.name),
  };
  duel.logHash = hashDuelLog(duel);
  return duel;
}

/** FNV-1a hash of the canonical duel log: short, stable, shown on replay. */
export function hashDuelLog(duel) {
  const canonical = JSON.stringify({
    seed: duel.seed, botX: duel.botX, botY: duel.botY,
    legs: duel.legs.map((leg) => leg.log.map((e) => [e.size, e.ceiling, e.bidA, e.bidB, e.winner, e.profit])),
    totalX: duel.totalX, totalY: duel.totalY,
  });
  let h = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    h ^= canonical.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Round-robin leaderboard: every pair duels (both seat orders inside runDuel). */
export function runLeaderboard(bots, seeds) {
  const table = new Map(bots.map((b) => [b.name, { name: b.name, wins: 0, draws: 0, losses: 0, points: 0, scoreSum: 0, duels: 0 }]));
  for (let i = 0; i < bots.length; i++) {
    for (let j = i + 1; j < bots.length; j++) {
      for (const seed of seeds) {
        const duel = runDuel(bots[i], bots[j], seed);
        const a = table.get(bots[i].name); const b = table.get(bots[j].name);
        a.duels++; b.duels++; a.scoreSum += duel.totalX; b.scoreSum += duel.totalY;
        if (duel.winner === null) { a.draws++; b.draws++; a.points += 1; b.points += 1; }
        else if (duel.winner === bots[i].name) { a.wins++; b.losses++; a.points += 3; }
        else { b.wins++; a.losses++; b.points += 3; }
      }
    }
  }
  return [...table.values()]
    .map((r) => ({ ...r, avgScore: r.duels ? +(r.scoreSum / r.duels).toFixed(1) : 0 }))
    .sort((x, y) => y.points - x.points || y.avgScore - x.avgScore);
}

/** Version comparison: X and Y vs same opponents on same seeds; list changed orders. */
export function compareBotVersions(botX, botY, opponents, seeds) {
  const rows = [];
  const changedOrders = [];
  for (const opponent of opponents) {
    for (const seed of seeds) {
      const dx = runDuel(botX, opponent, seed);
      const dy = runDuel(botY, opponent, seed);
      rows.push({
        opponent: opponent.name, seed,
        scoreX: dx.totalX, scoreY: dy.totalX, diff: dy.totalX - dx.totalX,
        resultX: dx.winner === null ? 'draw' : dx.winner === botX.name ? 'win' : 'loss',
        resultY: dy.winner === null ? 'draw' : dy.winner === botY.name ? 'win' : 'loss',
      });
      dx.legs.forEach((leg, legIndex) => {
        leg.log.forEach((entry, orderIndex) => {
          const other = dy.legs[legIndex].log[orderIndex];
          if (entry.winner !== other.winner || entry.profit !== other.profit) {
            changedOrders.push({ opponent: opponent.name, seed, leg: legIndex + 1, order: orderIndex + 1, before: entry.why, after: other.why });
          }
        });
      });
    }
  }
  return { rows, changedOrders, totalDiff: rows.reduce((s, r) => s + r.diff, 0) };
}
