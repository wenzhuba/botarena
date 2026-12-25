// duel-log-export-import.js — JSON export and import of a full duel log.
// Export: exportDuelLogJson(duel) -> string. Import: importDuelLogJson(text)
// validates the shape and returns the duel object for the replay screen.
// Re-running runDuel with the exported seed and bots must reproduce logHash.

export function exportDuelLogJson(duel) {
  return JSON.stringify({
    format: 'botarena-duel-log/v1',
    seed: duel.seed, botX: duel.botX, botY: duel.botY,
    orders: duel.orders, legs: duel.legs,
    totalX: duel.totalX, totalY: duel.totalY, winner: duel.winner,
    logHash: duel.logHash,
  }, null, 2);
}

export function importDuelLogJson(text) {
  const data = JSON.parse(text);
  if (data.format !== 'botarena-duel-log/v1') throw new Error('Not a botarena-duel-log/v1 file.');
  if (!Number.isInteger(data.seed) || !Array.isArray(data.legs) || data.legs.length !== 2) {
    throw new Error('Duel log is missing seed or its two legs.');
  }
  for (const leg of data.legs) {
    if (!Array.isArray(leg.log) || leg.log.length !== 30) throw new Error('Each leg must hold 30 orders.');
  }
  return data;
}
