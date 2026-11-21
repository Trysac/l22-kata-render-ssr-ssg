import { createContext } from 'react-router';

/** Per-request CSP nonce, set by scripts/serve-ssr.ts, read by entry.server and the root. */
export const nonceContext = createContext<string>('');
