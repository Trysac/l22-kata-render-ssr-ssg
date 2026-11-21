/**
 * Process helpers for the local stack and the benchmarks. On Windows `child.kill()` ends only that
 * process, without running its exit handlers, so its own children (L13, the servers, `next start`)
 * would be orphaned and keep their ports (code review CR-1): stop whole trees instead.
 */
import { spawnSync, type ChildProcess } from 'node:child_process';

/** Ends a process and every descendant. */
export function killTree(child: ChildProcess | number | undefined | null): void {
  const pid = typeof child === 'number' ? child : child?.pid;
  if (!pid) return;
  if (process.platform === 'win32')
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
  else
    try {
      process.kill(-pid, 'SIGTERM');
    } catch {
      try {
        process.kill(pid, 'SIGTERM');
      } catch {
        /* already gone */
      }
    }
}

/** True when nothing answers on 127.0.0.1:<port>. */
export async function portFree(port: number): Promise<boolean> {
  return fetch(`http://127.0.0.1:${String(port)}/`).then(
    () => false,
    () => true,
  );
}

/** Throws when a port is taken: a leftover server would be measured instead of the new one. */
export async function requireFree(port: number): Promise<void> {
  if (!(await portFree(port)))
    throw new Error(`port ${String(port)} is already in use; stop that process first`);
}
