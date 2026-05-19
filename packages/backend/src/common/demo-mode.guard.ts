import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';

/**
 * When DEMO_MODE=true, every state-changing request returns 403 unless it
 * matches one of the allowlisted routes below. Read traffic (GET / HEAD /
 * OPTIONS) is always allowed.
 *
 * Allowlist purpose:
 *   - login + refresh + logout: visitors must be able to sign in to see the
 *     teacher and student portals.
 *   - student engagement events: students can play with Quick Checks, mark
 *     a lesson complete, give feedback. These are append-only and have no
 *     side-effect that compromises the demo.
 */
@Injectable()
export class DemoModeGuard implements CanActivate {
  private readonly enabled: boolean;
  /** [METHOD, regex matching the URL path (post-prefix, no /api)] */
  private readonly allowlist: Array<[string, RegExp]> = [
    ['POST', /^\/auth\/login\/?$/],
    ['POST', /^\/auth\/student-login\/?$/],
    ['POST', /^\/auth\/refresh\/?$/],
    // Pomodoro is ephemeral, in-memory state with a 15s TTL — no persisted
    // demo data, just lets a study session survive a refresh.
    ['PUT',    /^\/me\/pomodoro\/?$/],
    ['DELETE', /^\/me\/pomodoro\/?$/],
  ];

  constructor() {
    this.enabled = (process.env.DEMO_MODE ?? '').toLowerCase() === 'true';
  }

  canActivate(context: ExecutionContext): boolean {
    if (!this.enabled) return true;

    const req = context.switchToHttp().getRequest();
    const method: string = (req.method || 'GET').toUpperCase();

    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;

    // req.url includes the global /api prefix - strip it for matching.
    const url: string = (req.originalUrl || req.url || '').split('?')[0];
    const path = url.replace(/^\/api/, '');

    const allowed = this.allowlist.some(([m, rx]) => m === method && rx.test(path));
    if (allowed) return true;

    throw new ForbiddenException(
      'This is a read-only demo. Mutations are disabled. Visit github.com/mhd12e/lumi to run your own copy.',
    );
  }
}
