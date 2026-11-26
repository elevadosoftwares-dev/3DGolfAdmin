import { AxiosError } from 'axios'
import { describe, expect, it, vi } from 'vitest'
import { createApiClient } from './client'
import { createMemoryTokenStorage } from './tokenStorage'

/**
 * A tiny fake backend. Access tokens are valid only if they are in `validAccess`;
 * refresh tokens are single use, like the real API.
 */
function createFakeBackend({ validAccess = [], validRefresh = [] } = {}) {
  const state = {
    validAccess: new Set(validAccess),
    validRefresh: new Set(validRefresh),
    refreshCalls: 0,
    counter: 0,
    sessionEndedByReuse: false,
    /** @type {Record<string, (config: any) => any>} override responses per url */
    overrides: {},
  }

  const reply = (config, status, data) => {
    const response = { status, data, headers: {}, config, statusText: String(status) }
    if (status >= 400) {
      throw new AxiosError(
        `Request failed with status ${status}`,
        'ERR_BAD_REQUEST',
        config,
        null,
        response,
      )
    }
    return response
  }
  const error = (config, status, code) => reply(config, status, { error: { code, message: code } })

  /** @type {import('axios').AxiosAdapter} */
  const adapter = async (config) => {
    // Let the event loop run so concurrent requests overlap.
    await new Promise((resolve) => setTimeout(resolve, 5))
    const url = config.url
    if (state.overrides[url]) return state.overrides[url](config)

    if (url === '/api/admin/auth/refresh') {
      state.refreshCalls += 1
      const { refreshToken } = JSON.parse(config.data)
      if (!state.validRefresh.has(refreshToken)) {
        state.sessionEndedByReuse = true
        return error(config, 401, 'SESSION_EXPIRED')
      }
      state.validRefresh.delete(refreshToken)
      state.counter += 1
      const accessToken = `access-${state.counter}`
      const nextRefresh = `refresh-${state.counter}`
      state.validAccess.add(accessToken)
      state.validRefresh.add(nextRefresh)
      return reply(config, 200, { accessToken, refreshToken: nextRefresh, expiresIn: 900 })
    }

    const auth = config.headers?.Authorization
    if (!auth) return error(config, 401, 'UNAUTHENTICATED')
    const token = String(auth).replace('Bearer ', '')
    if (!state.validAccess.has(token)) return error(config, 401, 'TOKEN_EXPIRED')
    return reply(config, 200, { ok: true, url, token })
  }

  return { state, adapter, error, reply }
}

function setup({ access = 'stale', refresh = 'refresh-0', validAccess = [], locks = null } = {}) {
  const backend = createFakeBackend({ validAccess, validRefresh: [refresh] })
  const storage = createMemoryTokenStorage({ accessToken: access, refreshToken: refresh })
  const client = createApiClient({
    baseURL: 'http://api.test',
    storage,
    adapter: backend.adapter,
    locks,
  })
  const onEnd = vi.fn()
  client.onSessionEnd(onEnd)
  return { backend, storage, client, onEnd }
}

describe('api client', () => {
  it('sends the access token as a Bearer header', async () => {
    const { client } = setup({ access: 'good', validAccess: ['good'] })
    const res = await client.http.get('/api/admin/me')
    expect(res.data.token).toBe('good')
  })

  it('refreshes on TOKEN_EXPIRED, stores both new tokens and replays the request', async () => {
    const { client, storage, backend, onEnd } = setup()
    const res = await client.http.get('/api/admin/me')

    expect(res.data).toMatchObject({ ok: true, token: 'access-1' })
    expect(backend.state.refreshCalls).toBe(1)
    expect(storage.getAccessToken()).toBe('access-1')
    expect(storage.getRefreshToken()).toBe('refresh-1')
    expect(onEnd).not.toHaveBeenCalled()
  })

  it('makes only one refresh call for concurrent TOKEN_EXPIRED failures', async () => {
    const { client, backend, onEnd } = setup()
    const results = await Promise.all([
      client.http.get('/api/admin/users'),
      client.http.get('/api/admin/roles'),
      client.http.get('/api/admin/me'),
      client.http.get('/api/admin/audit-logs'),
    ])

    expect(backend.state.refreshCalls).toBe(1)
    expect(backend.state.sessionEndedByReuse).toBe(false)
    expect(results.map((r) => r.data.token)).toEqual([
      'access-1',
      'access-1',
      'access-1',
      'access-1',
    ])
    expect(onEnd).not.toHaveBeenCalled()
  })

  it('replays without refreshing when another request already refreshed', async () => {
    const { client, backend } = setup()
    await client.http.get('/api/admin/me') // refresh #1
    // A request sent earlier with the stale token now comes back expired.
    const res = await client.http.get('/api/admin/users', {
      headers: { Authorization: 'Bearer stale' },
    })
    expect(res.data.token).toBe('access-1')
    expect(backend.state.refreshCalls).toBe(1)
  })

  it('ends the session on SESSION_EXPIRED: clears tokens and notifies', async () => {
    const { client, storage, backend, onEnd } = setup({ access: 'good', validAccess: ['good'] })
    backend.state.overrides['/api/admin/users'] = (config) =>
      backend.error(config, 401, 'SESSION_EXPIRED')

    await expect(client.http.get('/api/admin/users')).rejects.toMatchObject({
      code: 'SESSION_EXPIRED',
      sessionEnded: true,
    })
    expect(storage.getAccessToken()).toBeNull()
    expect(storage.getRefreshToken()).toBeNull()
    expect(onEnd).toHaveBeenCalledWith('session')
  })

  it('ends the session when the refresh itself fails', async () => {
    const { client, storage, onEnd, backend } = setup({ refresh: 'refresh-0' })
    backend.state.validRefresh.clear() // the refresh token was revoked

    await expect(client.http.get('/api/admin/me')).rejects.toMatchObject({
      code: 'SESSION_EXPIRED',
      sessionEnded: true,
    })
    expect(storage.getRefreshToken()).toBeNull()
    expect(onEnd).toHaveBeenCalledWith('session')
  })

  it('ends the session with reason "inactive" on 403 ACCOUNT_INACTIVE', async () => {
    const { client, backend, onEnd } = setup({ access: 'good', validAccess: ['good'] })
    backend.state.overrides['/api/admin/me'] = (config) =>
      backend.error(config, 403, 'ACCOUNT_INACTIVE')
    await expect(client.http.get('/api/admin/me')).rejects.toMatchObject({
      code: 'ACCOUNT_INACTIVE',
    })
    expect(onEnd).toHaveBeenCalledWith('inactive')
  })

  it('does not end the session on 409 ACCOUNT_INACTIVE (about another user)', async () => {
    const { client, backend, onEnd, storage } = setup({ access: 'good', validAccess: ['good'] })
    backend.state.overrides['/api/admin/users/1/send-password-reset'] = (config) =>
      backend.error(config, 409, 'ACCOUNT_INACTIVE')
    await expect(client.http.post('/api/admin/users/1/send-password-reset')).rejects.toMatchObject({
      status: 409,
      sessionEnded: false,
    })
    expect(onEnd).not.toHaveBeenCalled()
    expect(storage.getRefreshToken()).toBe('refresh-0')
  })

  it('keeps the tokens when the refresh fails with a network error', async () => {
    const { client, backend, storage, onEnd } = setup()
    backend.state.overrides['/api/admin/auth/refresh'] = (config) => {
      throw new AxiosError('Network Error', 'ERR_NETWORK', config)
    }
    await expect(client.http.get('/api/admin/me')).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
    expect(storage.getRefreshToken()).toBe('refresh-0')
    expect(onEnd).not.toHaveBeenCalled()
  })

  it('does not refresh or log out for public requests', async () => {
    const { client, backend, onEnd } = setup()
    backend.state.overrides['/api/admin/auth/login'] = (config) =>
      backend.error(config, 401, 'INVALID_CREDENTIALS')
    await expect(
      client.http.post('/api/admin/auth/login', {}, { skipAuth: true }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' })
    expect(backend.state.refreshCalls).toBe(0)
    expect(onEnd).not.toHaveBeenCalled()
  })

  it('serialises refreshes through the Web Locks API when available', async () => {
    const request = vi.fn((_name, fn) => fn())
    const { client, backend } = setup({ locks: { request } })
    await Promise.all([client.http.get('/a'), client.http.get('/b')])
    expect(request).toHaveBeenCalledTimes(1)
    expect(request.mock.calls[0][0]).toBe('3dg-admin-token-refresh')
    expect(backend.state.refreshCalls).toBe(1)
  })

  it('logout clears tokens even if the API call fails', async () => {
    const { client, backend, storage, onEnd } = setup({ access: 'good', validAccess: ['good'] })
    backend.state.overrides['/api/admin/auth/logout'] = (config) => backend.error(config, 500, 'X')
    await client.logout()
    expect(storage.getAccessToken()).toBeNull()
    expect(storage.getRefreshToken()).toBeNull()
    expect(onEnd).not.toHaveBeenCalled()
  })

  it('restoreSession refreshes once for concurrent callers (StrictMode double mount)', async () => {
    const { client, backend, storage } = setup({ access: null })
    await Promise.all([client.restoreSession(), client.restoreSession()])
    expect(backend.state.refreshCalls).toBe(1)
    expect(storage.getAccessToken()).toBe('access-1')
  })
})
