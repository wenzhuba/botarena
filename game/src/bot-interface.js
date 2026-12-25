// bot-interface.js — the bot interface and the built-in reference bots.
//
// A bot is an object { name, version, description, bid(view) }.
// bid(view) receives only what a bot may see and returns an integer bid or
// null to pass. view = { order:{size,ceiling}, orderIndex, ordersLeft,
// capacityLeft, score, seat, costPerUnit, seed }. A bid is valid only if
// costPerUnit*size < bid <= ceiling and capacityLeft >= size (engine checks).
// Bots must be deterministic: no Math.random, no Date, no network.

import { seededRandom } from './duel-engine.js';

function clampBid(bid, view) {
  const cost = view.costPerUnit * view.order.size;
  if (view.capacityLeft < view.order.size) return null;
  if (bid <= cost) bid = cost + 1;
  if (bid > view.order.ceiling) return null; // cannot bid profitably
  return bid;
}

/** Sprint: bids just above cost to win volume. */
export const sprintBot = {
  name: 'Sprint', version: 'v1', description: 'Bids low to win volume.',
  bid(view) { return clampBid(view.costPerUnit * view.order.size + 1, view); },
};

/** Marge: bids for margin, near the ceiling. */
export const margeBot = {
  name: 'Marge', version: 'v1', description: 'Bids for margin near the ceiling.',
  bid(view) { return clampBid(Math.floor(view.order.ceiling * 0.85), view); },
};

/** Taktik: adapts margin to remaining capacity and orders left. */
export const taktikBot = {
  name: 'Taktik', version: 'v2', description: 'Adapts to remaining capacity and orders left.',
  bid(view) {
    const cost = view.costPerUnit * view.order.size;
    const capacityRatio = view.capacityLeft / 24;
    const urgency = view.ordersLeft <= 6 ? 0.15 : 0.45; // late: take what is left
    const margin = Math.max(1, Math.round((view.order.ceiling - cost) * urgency * (0.5 + capacityRatio)));
    return clampBid(cost + margin, view);
  },
};

/** Taktik v1: earlier, cruder margin — used for version comparison. */
export const taktikV1Bot = {
  name: 'Taktik', version: 'v1', description: 'Fixed 40% margin (old version).',
  bid(view) {
    const cost = view.costPerUnit * view.order.size;
    return clampBid(cost + Math.max(1, Math.round((view.order.ceiling - cost) * 0.4)), view);
  },
};

/** Zufall-fix: seeded pseudo-random, fully deterministic per seed+order. */
export const zufallFixBot = {
  name: 'Zufall-fix', version: 'v1', description: 'Seeded pseudo-random bids.',
  bid(view) {
    const cost = view.costPerUnit * view.order.size;
    const rand = seededRandom((view.seed ^ (view.orderIndex * 2654435761) ^ (view.seat * 40503)) >>> 0);
    const span = view.order.ceiling - cost;
    if (span <= 0) return null;
    return clampBid(cost + 1 + Math.floor(rand() * span), view);
  },
};

/** Sniper: passes on small orders, contests big profitable ones. */
export const sniperBot = {
  name: 'Sniper', version: 'v1', description: 'Only contests large, profitable orders.',
  bid(view) {
    const cost = view.costPerUnit * view.order.size;
    if (view.order.ceiling - cost < 6) return null;
    return clampBid(cost + 2, view);
  },
};

export const BUILT_IN_BOTS = [sprintBot, margeBot, taktikBot, zufallFixBot, sniperBot];
export const botByName = (name) => BUILT_IN_BOTS.find((b) => b.name === name);
