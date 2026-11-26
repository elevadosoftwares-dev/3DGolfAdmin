import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { queryKeys } from '@/api/queryKeys'
import { AuthContext } from './authContext'
import { Can } from './Can'
import { usePermission } from './usePermission'

/** Render with a logged-in user whose /me is already cached. */
function renderAs(permissions, ui, status = 'authenticated') {
  const queryClient = new QueryClient()
  queryClient.setQueryData(queryKeys.me, { id: 'u1', role: 'instructor', permissions })
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={{ status, endReason: null, bootError: null }}>
        {ui}
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

function HookProbe({ permission }) {
  return <span>{usePermission(permission) ? 'yes' : 'no'}</span>
}

describe('<Can> and usePermission', () => {
  it('renders children when the user has the permission', () => {
    renderAs(['users.manage'], <Can permission="users.manage">Invite user</Can>)
    expect(screen.getByText('Invite user')).toBeInTheDocument()
  })

  it('renders the fallback without the permission', () => {
    renderAs(
      ['users.read'],
      <Can permission="users.manage" fallback={<span>read only</span>}>
        Invite user
      </Can>,
    )
    expect(screen.queryByText('Invite user')).not.toBeInTheDocument()
    expect(screen.getByText('read only')).toBeInTheDocument()
  })

  it('usePermission reflects the cached /me permissions', () => {
    renderAs(['audit.read'], <HookProbe permission="audit.read" />)
    expect(screen.getByText('yes')).toBeInTheDocument()
  })

  it('denies everything while logged out', () => {
    renderAs(['audit.read'], <HookProbe permission="audit.read" />, 'anonymous')
    expect(screen.getByText('no')).toBeInTheDocument()
  })
})
