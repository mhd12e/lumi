const API_BASE = '/api';

class ApiClient {
  private accessToken: string | null = null;

  setToken(token: string | null) {
    this.accessToken = token;
  }

  getToken(): string | null {
    return this.accessToken;
  }

  async fetch(path: string, options: RequestInit & { _isRetry?: boolean } = {}): Promise<any> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((options.headers as Record<string, string>) || {}),
    };

    if (this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    }

    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });

    if (res.status === 401 && !options._isRetry) {
      const refreshed = await this.tryRefresh();
      if (refreshed) {
        return this.fetch(path, { ...options, _isRetry: true });
      }
    }

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const message = body.message || 'Request failed';
      if (res.status === 403 && typeof message === 'string' && message.includes('read-only demo')) {
        window.dispatchEvent(new CustomEvent('lumi:demo-blocked'));
      }
      throw new ApiError(res.status, message);
    }

    return res.json();
  }

  private async tryRefresh(): Promise<boolean> {
    const refreshToken = localStorage.getItem('refreshToken');
    if (!refreshToken) return false;
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        this.accessToken = null;
        return false;
      }
      const { accessToken, refreshToken: newRefresh } = await res.json();
      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', newRefresh);
      this.accessToken = accessToken;
      return true;
    } catch {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      this.accessToken = null;
      return false;
    }
  }

  get(path: string) {
    return this.fetch(path);
  }

  post(path: string, data?: unknown) {
    return this.fetch(path, { method: 'POST', body: JSON.stringify(data) });
  }

  patch(path: string, data?: unknown) {
    return this.fetch(path, { method: 'PATCH', body: JSON.stringify(data) });
  }

  delete(path: string) {
    return this.fetch(path, { method: 'DELETE' });
  }
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

export const api = new ApiClient();
