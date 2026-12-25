/** Every number the rules use. Meters, seconds and "weight". See docs/GDD.md for the reasons. */
export const TUNING = Object.freeze({
  dt: 1 / 120,
  // Helmet air: change per second by corners on the hose. The last entry covers any more.
  airMax: 30, airRates: [6, 0, -1, -2], bellFill: 40, grace: 4, cornerDegrees: 35, cornerJoin: 1.3,
  speed: 6, weightDrag: 0.05, grip: 12, sink: 0.4,
  pushTime: 0.26, pushSpeed: 2.4, pushCost: 0.5, pushCool: 0.5, buffer: 0.12,
  winchSpeed: 15, winchCost: 2, winchDelay: 0.12, ringHold: 0.7,
  day: 90, dayWarn: 15, bellReach: 1.8,
  halfWidth: 0.4, halfHeight: 0.8, hoseRadius: 0.12, slip: 0.35,
  reach: 1.5, coinReach: 1.3, coinValue: 5, dropGap: 2.4, valueBase: 20, valueDepth: 50,
  surgeFirst: 14, surgeEvery: 21, surgeWarn: 1.6, surgeTime: 2.2, surgeSpeed: 5.5, huge: 10, hugeSpare: 2, hugeWinch: 7.5, flowGrip: 9,
  eel: Object.freeze({ see: 12, bellFear: 5, patrol: 3.4, chase: 5.4, notice: 0.7, near: 4.6, windup: 0.5, lunge: 15, lungeTime: 0.42, miss: 1, retreat: 5, forget: 3, bite: 1.15, air: 6, knock: 9 }),
  // Eels that hunt further than the rest, where the dive says so.
  keen: Object.freeze({ see: 16, patrol: 4.4, forget: 5 }),
  fallWarn: 0.9, fallSpeed: 9, fallHit: 1.3, fallAir: 4,
});

/** Seconds between the end of a dive and its end screen, by how it ended. `calm` is for reduced motion. R skips them. */
export const MOMENTS = Object.freeze({ lost: 1.1, surfaced: 1.25, calm: 0.35 });

/** Hose lengths in meters and what each costs. The first is yours. */
export const HOSES = Object.freeze([{ length: 60, cost: 0 }, { length: 80, cost: 350 }, { length: 100, cost: 900 }, { length: 120, cost: 1600 }]);
