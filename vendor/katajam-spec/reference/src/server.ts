/**
 * Stub (not part of the spec copy): the reference oracle is not vendored in L22. load-via-api.ts
 * imports it only for --spawn-oracle; this kata always loads the seed into L13 with --target
 * (scripts/l13-server.ts). The vendored loader stays byte-identical to the spec.
 */
import type { Server } from 'node:http';

export interface Oracle {
  server: Server;
}

export function createOracle(_opts: { testMode: boolean }): Oracle {
  throw new Error('the reference oracle is not vendored here: use --target <url>');
}

export function listen(_o: Oracle, _port: number): Promise<void> {
  return Promise.reject(new Error('the reference oracle is not vendored here'));
}
