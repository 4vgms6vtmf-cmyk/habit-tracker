import { NavLink } from 'react-router-dom'
import Icon from './Icon'
import type { IconName } from './Icon'

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'النهارده', icon: 'sun' },
  { to: '/tasks', label: 'المهام', icon: 'tasks' },
  { to: '/us', label: 'إحنا', icon: 'users' },
  { to: '/history', label: 'التاريخ', icon: 'chart' },
  { to: '/settings', label: 'الإعدادات', icon: 'sliders' },
]

export default function NavBar() {
  return (
    <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 px-4 pb-3">
      <nav className="mx-auto flex max-w-[430px] items-center justify-between rounded-[24px] border border-line bg-ink2/85 px-2 py-1.5 backdrop-blur-xl">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to === '/'}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-1 rounded-[18px] px-1 py-2 text-[10px] transition ${
                isActive ? 'bg-gold/12 text-gold' : 'text-muted'
              }`
            }
          >
            <Icon name={tab.icon} className="h-[19px] w-[19px]" />
            <span className="font-medium">{tab.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
