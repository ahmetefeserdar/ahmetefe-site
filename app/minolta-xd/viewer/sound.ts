// The camera's sounds. Every click is a real one, cut out of a recording by modeling/sound.py;
// viewer/timing.ts says when each one plays, so any shutter speed comes out right.
import { CURTAIN_TRAVEL, FIRST_CURTAIN, MIRROR_DOWN, MIRROR_RISES, MIRROR_UP, SETTLE } from "./timing.ts";

/** Seconds each clip lasts in sounds/camera.wav, in the order they are stored. */
export const CLIPS = {
  contact: 0.07, latch: 0.07, mirrorUp: 0.07, firstCurtain: 0.07, secondCurtain: 0.07, mirrorDown: 0.07, settle: 0.07,
  ratchet: 0.52, snap: 0.15,
};
export type Clip = keyof typeof CLIPS;
export type Hit = { clip: Clip; at: number };

/** From contact until the first curtain has landed. */
export const opening = (): Hit[] => [
  { clip: "contact", at: 0 },
  { clip: "latch", at: MIRROR_RISES },
  { clip: "mirrorUp", at: MIRROR_UP },
  { clip: "firstCurtain", at: FIRST_CURTAIN + CURTAIN_TRAVEL },
];

/** From the second curtain's release, which is time 0 here, until everything is still. */
export const closing = (): Hit[] => [
  { clip: "secondCurtain", at: CURTAIN_TRAVEL },
  { clip: "mirrorDown", at: CURTAIN_TRAVEL + MIRROR_DOWN },
  { clip: "settle", at: CURTAIN_TRAVEL + MIRROR_DOWN + SETTLE },
];

/** Every click of a whole shot. The gap between the two halves is the shutter speed itself. */
export const shotHits = (open: number): Hit[] => [...opening(), ...closing().map(hit => ({ ...hit, at: hit.at + FIRST_CURTAIN + open }))];

/** How far into its clip the lever hits its stop. */
const SNAP = 0.045;

/** The wind lever: `stroke` seconds out over the ratchet, then `back` seconds home. */
export const windHits = (stroke: number, back: number): Hit[] => [
  { clip: "ratchet", at: stroke - CLIPS.ratchet },
  { clip: "snap", at: stroke + back - SNAP },
];

export class CameraSound {
  private context: AudioContext | null = null;
  private sheet: AudioBuffer | null = null;
  private playing = new Set<AudioBufferSourceNode>();

  /** Browsers only allow sound after a click, so call this from one. */
  async wake() {
    if (this.context) return void this.context.resume();
    const context = (this.context = new AudioContext({ latencyHint: "interactive" }));
    void context.resume();
    try {
      const file = await fetch(new URL("./sounds/camera.wav", import.meta.url).href);
      this.sheet = await context.decodeAudioData(await file.arrayBuffer());
    } catch {
      // Without its sounds the camera still works. The next switch-on tries again.
      this.context = null;
      void context.close();
    }
  }

  /** Plays the hits on the sound card's own clock, so even 1/1000 s is exact. */
  play(hits: Hit[]) {
    const { context, sheet } = this;
    if (!context || !sheet) return;
    // Clips strike 2 ms in, so this makes the total delay 5 ms.
    const start = context.currentTime + 0.003;
    const names = Object.keys(CLIPS) as Clip[];
    for (const { clip, at } of hits) {
      const offset = names.slice(0, names.indexOf(clip)).reduce((sum, name) => sum + CLIPS[name], 0);
      const source = context.createBufferSource();
      source.buffer = sheet;
      source.connect(context.destination);
      source.onended = () => this.playing.delete(source);
      this.playing.add(source);
      source.start(start + at, offset, CLIPS[clip]);
    }
  }

  stop() {
    for (const source of this.playing) source.stop();
    this.playing.clear();
  }
}
