// QID-only static imports keep facade options synchronous during map geometry creation.
import q1191685 from './Q1191685.js';
import q6137375 from './Q6137375.js';
import q259340 from './Q259340.js';
import q1038929 from './Q1038929.js';
const FACADES=Object.freeze({Q1191685:q1191685,Q6137375:q6137375,Q259340:q259340,Q1038929:q1038929});
export const getCustomFacadeOptions=id=>FACADES[id]?.()??null;
