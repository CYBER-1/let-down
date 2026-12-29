// The film is drawn by several programs side by side, so ids and stock lines have to come out the same in each of them.
import crypto, { createHash } from 'node:crypto';
import { syncBuiltinESMExports } from 'node:module';
import { turns } from '../server/lines.js';

const real = crypto.randomBytes;
let n = 0;
// Sixteen bytes is what the browser's remote control asks for; those may be as random as they like
crypto.randomBytes = (size, ...more) => (size === 16 ? real(size, ...more) : createHash('sha256').update(`film ${n++}`).digest().subarray(0, size));
syncBuiltinESMExports();
turns.first = () => 0;
