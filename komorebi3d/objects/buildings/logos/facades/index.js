// QID-only static imports keep facade options synchronous during map geometry creation.
import q1191685 from './Q1191685.js';
import q6137375 from './Q6137375.js';
const FACADES=Object.freeze({Q1191685:q1191685,Q6137375:q6137375});
export const getCustomFacadeOptions=id=>FACADES[id]?.()??null;
