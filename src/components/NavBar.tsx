import { NavLink } from 'react-router-dom'
import Icon from './Icon'
import type { IconName } from './Icon'

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'النهارده', icon: 'sun' },
  { to: '/tasks', label: 'المهام', icon: 'tasks' },
  { to: '/us', label: 'إحنا', icon: 'users' },
  { to: '/history', label: 'الأرقام', icon: 'chart' },
  { to: '/settings', label: 'الإعدادات', icon: 'sliders' },
]

export default function NavBar() {
  return (
    <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 px-4 pb-3 lg:sticky lg:inset-x-auto lg:bottom-auto lg:top-8 lg:z-10 lg:px-0 lg:pb-0">
      <nav className="mx-auto flex max-w-[430px] items-center justify-between rounded-[24px] border border-line bg-ink2/85 px-2 py-1.5 backdrop-blur-xl lg:mx-0 lg:max-w-none lg:flex-col lg:items-stretch lg:gap-0.5 lg:rounded-[26px] lg:px-2 lg:py-3">
        <div className="hidden px-2 pb-3 pt-1 lg:block">
          <p className="font-display text-[19px] leading-none text-cream">عادتنا</p>
          <p className="mt-1.5 text-[9.5px] text-muted">يوم بيوم</p>
        </div>
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to === '/'}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-1 rounded-[18px] px-1 py-2 text-[10px] transition lg:flex-none lg:flex-row lg:justify-start lg:gap-2.5 lg:rounded-[16px] lg:px-3 lg:py-2.5 lg:text-[12px] ${
                isActive ? 'bg-gold/12 text-gold' : 'text-muted hover:text-cream/80'
              }`
            }
          >
            <Icon name={tab.icon} className="h-[19px] w-[19px] lg:h-[17px] lg:w-[17px]" />
            <span className="font-medium">{tab.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
