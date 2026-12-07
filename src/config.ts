// Every tuning value lives in data/config.json (value, min, max, step); data/config-notes.md says
// what each one means. The game reads them live through tune.<name>.
import data from '../data/config.json';

export interface Entry { value: number; min: number; max: number; step: number }
type Data = typeof data;
/** The keys of config.json that are tuning entries (all but seed). */
export type TuneKey = { [K in keyof Data]: Data[K] extends Entry ? K : never }[keyof Data];
export type Tune = { readonly [K in TuneKey]: number };

export const CONFIG = data;
const entries = data as unknown as Record<string, Entry>;
/** Live reads: tune.moveSpeed is CONFIG.moveSpeed.value, read each time it is needed. */
export const tune: Tune = new Proxy({} as Tune, { get: (_, k) => entries[k as string].value });
