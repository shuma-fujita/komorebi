// Explicit static imports keep custom facades synchronous during map geometry creation.
import familymart from './Q1191685.js';
import sukiya from './Q6137375.js';
const FACADES=Object.freeze({Q1191685:familymart,Q6137375:sukiya});
export const getCustomFacadeOptions=id=>FACADES[id]?.()??null;
