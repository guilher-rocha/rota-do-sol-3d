// PROTOTYPE - NOT FOR PRODUCTION
// Question: a Rota do Sol em 3D de verdade, com carros modelados em detalhe, fica mais divertida e bonita?
// Date: 2026-11-15
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
// Speeds are shares of the base top speed (one road segment per step, shown as topKmh).
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.7, min: 0, max: 1, step: 0.05 },          // master volume
  musicVolume: { value: 0.5, min: 0, max: 1, step: 0.05 },     // music bus
  sfxVolume: { value: 0.75, min: 0, max: 1, step: 0.05 },      // engine, tyres, weather and effects

  // Driving
  topKmh: { value: 260, min: 120, max: 400, step: 5 },         // km/h on the speedometer at the base top speed
  accel: { value: 0.3, min: 0.1, max: 1, step: 0.01 },         // share of top speed gained per second, full throttle
  braking: { value: 0.9, min: 0.2, max: 2, step: 0.05 },       // share of top speed lost per second, braking
  decel: { value: 0.12, min: 0, max: 0.6, step: 0.01 },        // share lost per second, coasting
  offroadDecel: { value: 0.9, min: 0.1, max: 3, step: 0.05 },  // share lost per second on sand, down to the limit
  offroadLimit: { value: 0.45, min: 0.1, max: 1, step: 0.01 }, // top speed on sand (a buggy keeps most of its speed)
  steer: { value: 2.0, min: 0.5, max: 5, step: 0.1 },          // road half-widths per second, at speed
  centrifugal: { value: 0.3, min: 0, max: 1, step: 0.01 },     // how hard a bend pushes the car outwards
  rainGrip: { value: 0.72, min: 0.3, max: 1, step: 0.01 },     // grip on a fully wet road (1 = dry)

  // Drift and nitro
  driftSteer: { value: 1.55, min: 1, max: 3, step: 0.05 },     // extra turn while drifting into the bend
  driftCentrifugal: { value: 0.45, min: 0, max: 1, step: 0.05 }, // share of the bend's push felt while drifting
  driftDrag: { value: 0.05, min: 0, max: 0.3, step: 0.01 },    // share of top speed lost per second drifting
  driftCharge: { value: 0.3, min: 0, max: 1, step: 0.01 },     // nitro gained per second of drift
  nitroStart: { value: 0.4, min: 0, max: 1, step: 0.05 },      // nitro in the tank at the start
  nitroBoost: { value: 1.25, min: 1, max: 1.8, step: 0.01 },   // top speed with nitro, times the car's
  nitroAccel: { value: 0.6, min: 0, max: 2, step: 0.05 },      // extra share of top speed per second with nitro
  nitroDrain: { value: 0.3, min: 0.05, max: 1, step: 0.01 },   // tank used per second
  nearMissNitro: { value: 0.08, min: 0, max: 0.3, step: 0.01 },// nitro for passing a rival very close
  itemSpacing: { value: 150, min: 80, max: 260, step: 10 }, // spacing between groups of item boxes, in track segments
  itemRespawn: { value: 12, min: 3, max: 40, step: 1 }, // seconds before a collected box returns
  nitroBoxGain: { value: 0.35, min: 0.05, max: 1, step: 0.05 }, // nitro tank gained from a blue box
  shieldTime: { value: 6, min: 2, max: 12, step: 0.5 }, // seconds of protection after using a shield
  oilRange: { value: 42, min: 15, max: 90, step: 1 }, // maximum oil throw range in metres
  oilTime: { value: 10, min: 4, max: 20, step: 1 }, // seconds an armed oil slick remains on the road
  oilSlow: { value: 0.24, min: 0.05, max: 0.55, step: 0.01 }, // share of speed lost on an unshielded oil hit
  slipTime: { value: 1.8, min: 0.5, max: 4, step: 0.1 }, // duration of steering slip after an oil hit
  oilHitNitro: { value: 0.18, min: 0, max: 0.5, step: 0.01 }, // nitro rewarded when the player's oil hits a rival
  aiSlickDodge: { value: 1, min: 0, max: 1.5, step: 0.05 }, // strength of rival avoidance for active oil slicks
  jumpGravity: { value: 12, min: 6, max: 20, step: 0.5 }, // gravity during a ramp jump, metres per second squared
  rampLaunch: { value: 7.2, min: 3, max: 12, step: 0.2 }, // upward speed at the end of a ramp, metres per second
  rampHeight: { value: 1.4, min: 0.6, max: 3, step: 0.1 }, // ramp exit height above the road, metres
  rampLength: { value: 18, min: 10, max: 32, step: 1 }, // physical ramp length, metres
  rampMinSpeed: { value: 110, min: 60, max: 220, step: 5 }, // minimum speed for takeoff, km/h
  airSteer: { value: 0.35, min: 0, max: 1, step: 0.05 }, // temporary lateral steering strength while airborne
  rampsPerTrack: { value: 2, min: 2, max: 5, step: 1 }, // deterministic ramp count on each track
  perfectStart: { value: 0.4, min: 0.1, max: 1, step: 0.05 },  // seconds before the green light that count as a perfect start

  // The race
  laps: { value: 3, min: 1, max: 9, step: 1 },
  rivals: { value: 7, min: 1, max: 9, step: 1 },
  aiTop: { value: 1.0, min: 0.7, max: 1.2, step: 0.01 },      // rivals' top speed, share of their car's
  aiSpread: { value: 0.07, min: 0, max: 0.3, step: 0.01 },     // spread between the fastest and slowest rival
  aiAccel: { value: 0.4, min: 0.1, max: 1, step: 0.01 },       // rivals' acceleration
  aiCurveSlow: { value: 0.022, min: 0, max: 0.08, step: 0.002 }, // rivals' slowdown per unit of bend
  catchup: { value: 0.12, min: 0, max: 0.3, step: 0.01 },       // rivals ease off ahead of you and push behind you

  // Camera and look
  fov: { value: 100, min: 70, max: 130, step: 1 },             // degrees
  fovBoost: { value: 16, min: 0, max: 40, step: 1 },           // extra degrees at top speed
  camHeight: { value: 1000, min: 600, max: 2000, step: 50 },   // world units above the road
  drawDistance: { value: 240, min: 100, max: 400, step: 10 },  // segments drawn ahead
  shake: { value: 1, min: 0, max: 2, step: 0.1 },              // camera shake (0 turns it off)
  weatherFade: { value: 7, min: 1, max: 30, step: 1 },         // seconds for the weather to change
};
