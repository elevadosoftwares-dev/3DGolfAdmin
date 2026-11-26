import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/PageHeader'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PreferencesTab } from './PreferencesTab'
import { ProfileTab } from './ProfileTab'
import { SecurityTab } from './SecurityTab'
import { SessionsTab } from './SessionsTab'

const TABS = [
  { value: 'profile', label: 'Profile', Component: ProfileTab },
  { value: 'security', label: 'Security', Component: SecurityTab },
  { value: 'preferences', label: 'Preferences', Component: PreferencesTab },
  { value: 'sessions', label: 'Sessions', Component: SessionsTab },
]

/** `/account`: the logged-in user's own settings. The tab is kept in `?tab=`. */
export function AccountPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requested = searchParams.get('tab')
  const tab = TABS.some((t) => t.value === requested) ? requested : 'profile'

  return (
    <>
      <PageHeader
        title="My account"
        description="Your profile, security, preferences and devices."
      />
      <Tabs
        value={tab}
        onValueChange={(value) =>
          setSearchParams(value === 'profile' ? {} : { tab: value }, { replace: true })
        }
      >
        {/* 2×2 grid on phones, one row from `sm` up. */}
        <TabsList className="mb-4 grid w-full grid-cols-2 gap-1 group-data-[orientation=horizontal]/tabs:h-auto sm:inline-flex sm:w-fit sm:gap-0">
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="h-8">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {TABS.map(({ value, Component }) => (
          <TabsContent key={value} value={value}>
            <Component />
          </TabsContent>
        ))}
      </Tabs>
    </>
  )
}
