// The regions in the order the map counts them. Neighbours are 1, 2, 3 and 4
// apart in this list, either way round, so what stands so near one another here
// has to look well side by side. The middle of the world is the first.

import { plain } from './plain.js';

const NAMES = [['causeway', 'Causeway'], ['wave', 'Tiki Sea'], ['race', 'Paper Dunes'], ['avalanche', 'Blue Hour'], ['pulse', 'Pulse'], ['ribbon', 'Night Garden'], ['gravity', 'Moons'], ['hook', 'Spires'], ['descent', 'Red Sun'], ['infall', 'Infall'], ['leviathan', 'Leviathan']];
/** Each, its own or, as long as that is not there, a plain one. */
export const regions = async () => Promise.all(NAMES.map(async ([id, name], i) => { try { return { name, ...(await import(`./${id}.js`)).default }; } catch (e) { if (!/fetch|import|404|loading/i.test(e.message)) throw e; return plain(id, name, i / 11); } }));
