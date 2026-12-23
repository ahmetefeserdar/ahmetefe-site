// When each part of the camera moves during a shot, in seconds after the button makes
// contact. The picture and the sound both follow this, so they cannot drift apart.

/** From the service manual, adjustment pages 41 and 42, and the shutter block's own pages. */
export const MIRROR_RISES = 0.056;
/** "Within 100 ms". */
export const FIRST_CURTAIN = 0.096;
/** 6 to 6.5 ms for the 21 mm it is measured over. */
export const CURTAIN_TRAVEL = 0.00625;

/** An estimate that fits between the figures above. */
export const BLADES = [0.012, 0.042] as const;
/** Measured in a recording of a real XD. */
export const MIRROR_UP = 0.087;
/** After the second curtain has landed. */
export const MIRROR_FALLS = 0.006;
export const MIRROR_DOWN = 0.036;
/** The last small click, after the mirror is down. */
export const SETTLE = 0.068;

const between = (at: number, from: number, to: number) => (at <= from ? 0 : Math.min(1, (at - from) / (to - from)));

/** Where the parts are at a moment. `open` is the exposure, or Infinity while B is held. */
export function shotAt(at: number, open: number) {
  const closing = FIRST_CURTAIN + open;
  const landed = closing + CURTAIN_TRAVEL;
  const back = between(at, landed + MIRROR_FALLS, landed + MIRROR_DOWN);
  return {
    blades: between(at, ...BLADES) * (1 - back),
    mirror: between(at, MIRROR_RISES, MIRROR_UP) * (1 - back),
    first: between(at, FIRST_CURTAIN, FIRST_CURTAIN + CURTAIN_TRAVEL),
    second: between(at, closing, landed),
    back,
  };
}

/** From contact until everything is still again. */
export const shotLength = (open: number) => FIRST_CURTAIN + open + CURTAIN_TRAVEL + MIRROR_DOWN;
