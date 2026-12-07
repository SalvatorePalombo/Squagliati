// PROTOTYPE - NOT FOR PRODUCTION
// Question: litigarsi un'ombra a spintoni è divertente per 5 round di fila?
// Date: 2026-11-29
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html).
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },

  // Arena
  arenaRadius: { value: 9, min: 6, max: 14, step: 0.5 },        // units; past it is the sea
  seaPenalty: { value: 30, min: 0, max: 100, step: 5 },         // hp lost falling in the sea
  seaRespawn: { value: 1.0, min: 0.2, max: 3, step: 0.1 },      // s in the water before popping back

  // Movement and shove
  moveSpeed: { value: 5.2, min: 2, max: 10, step: 0.1 },        // units/s top speed
  accel: { value: 26, min: 5, max: 60, step: 1 },               // units/s² toward the stick
  friction: { value: 7, min: 1, max: 20, step: 0.5 },           // 1/s velocity damping with no input
  shoveDash: { value: 10, min: 3, max: 20, step: 0.5 },         // units/s burst forward on shove
  shoveTime: { value: 0.18, min: 0.05, max: 0.5, step: 0.01 },  // s the dash can hit
  shoveForce: { value: 11, min: 3, max: 25, step: 0.5 },        // units/s knock given to who you hit
  shoveCooldown: { value: 1.0, min: 0.2, max: 3, step: 0.05 },  // s
  stunTime: { value: 0.35, min: 0, max: 1.5, step: 0.05 },      // s with no control after being hit
  bodyRadius: { value: 0.5, min: 0.3, max: 1, step: 0.05 },     // units
  bumpBounce: { value: 3.5, min: 0, max: 10, step: 0.25 },      // units/s push apart on plain bumps

  // Melting
  hpPerScoop: { value: 34, min: 10, max: 80, step: 1 },         // hp; 3 scoops = ~100
  meltSun: { value: 5, min: 1, max: 20, step: 0.25 },         // hp/s lost in the sun at round start
  meltShade: { value: 0.12, min: 0, max: 1, step: 0.01 },       // share of sun melt still lost in shade
  heatRamp: { value: 0.025, min: 0, max: 0.1, step: 0.005 },    // +share of melt per second of round
  lateSunRound: { value: 4, min: 2, max: 9, step: 1 },          // from this round the sun bites harder
  lateSunMult: { value: 1.3, min: 1, max: 2.5, step: 0.05 },
  trailingBonus: { value: 34, min: 0, max: 80, step: 1 },       // extra hp (a scoop) for whoever trails

  // Shade
  cloudSize: { value: 2.3, min: 1, max: 4, step: 0.1 },         // units, long radius of a cloud shadow
  umbrellaSize: { value: 1.55, min: 0.8, max: 3, step: 0.05 },  // units, radius of the umbrella shade
  cloudSpeed: { value: 1.25, min: 0.2, max: 4, step: 0.05 },    // units/s
  umbrellaHopEvery: { value: 6.5, min: 2, max: 15, step: 0.5 }, // s between umbrella moves
  umbrellaHopTime: { value: 1.4, min: 0.3, max: 4, step: 0.1 }, // s the move takes
  shrinkPerRound: { value: 0.09, min: 0, max: 0.25, step: 0.01 },// shade lost per round after the 1st
  minShade: { value: 0.6, min: 0.3, max: 1, step: 0.05 },       // smallest shade scale
  speedPerRound: { value: 0.18, min: 0, max: 0.5, step: 0.01 }, // cloud speed gained per round

  // Match
  winsToMatch: { value: 3, min: 1, max: 7, step: 1 },
  introTime: { value: 1.6, min: 0.5, max: 4, step: 0.1 },       // s the round goal shows
  winnerTime: { value: 1.8, min: 0.5, max: 4, step: 0.1 },      // s of the winner moment
  boardTime: { value: 2.6, min: 1, max: 6, step: 0.1 },         // s the scoreboard shows
  joinCountdown: { value: 3, min: 1, max: 8, step: 0.5 },       // s on the title once someone joined

  // Bots
  botThink: { value: 0.22, min: 0.05, max: 1, step: 0.01 },     // s between bot decisions
  botAimError: { value: 0.35, min: 0, max: 1.2, step: 0.05 },   // radians of shove aim error
  botShoveRange: { value: 1.7, min: 0.8, max: 3, step: 0.1 },   // units
  botLookAhead: { value: 0.7, min: 0, max: 2, step: 0.05 },     // s they predict shade motion
};
