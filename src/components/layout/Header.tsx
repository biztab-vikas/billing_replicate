import type { Profile, Role } from '../../app/types';
import './header.css';

function initials(name: string) {
  return name.split(' ').map(part => part[0]).slice(0, 2).join('');
}

type HeaderProps = {
  inModule: boolean;
  dashboardOnly: boolean;
  activeModuleName?: string;
  showSearch: boolean;
  sidebarOpen: boolean;
  role: Role;
  profile: Profile;
  roles: Role[];
  query: string;
  profileOpen: boolean;
  unreadNotifications: number;
  onToggleSidebar: () => void;
  onDashboard: () => void;
  onQueryChange: (value: string) => void;
  onProfileToggle: () => void;
  onRoleSelect: (code: string) => void;
  onLogout: () => void;
  onNotificationsClick: () => void;
};

export function Header({
  inModule,
  dashboardOnly,
  activeModuleName,
  showSearch,
  sidebarOpen,
  role,
  profile,
  roles,
  query,
  profileOpen,
  unreadNotifications,
  onToggleSidebar,
  onDashboard,
  onQueryChange,
  onProfileToggle,
  onRoleSelect,
  onLogout,
  onNotificationsClick,
}: HeaderProps) {
  return <header className="topbar">
    <div className="topbar-left">
      {inModule && <button className="mobile-menu" aria-label={sidebarOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={sidebarOpen} onClick={onToggleSidebar}><span/><span/><span/></button>}
      <button className="biztab" aria-label={`Go to ${role.role_name} dashboard`} onClick={onDashboard}>BIZTAB<span>.</span></button>
      <div className="top-divider"/>
      <div className="portal-name">
        {dashboardOnly
          ? <>ICFAI<span className="nav-context-separator">·</span><span className="nav-module-name">Billing Softwear </span></>
          : <>ICFAI{activeModuleName && <><span className="nav-context-separator">·</span><span className="nav-module-name" title={activeModuleName}>{activeModuleName}</span></>}</>}
      </div>
    </div>
    <div className="topbar-right">
      {showSearch && <label className="global-search"><span>⌕</span><input placeholder="Search anything..." value={query} onChange={event => onQueryChange(event.target.value)} aria-label="Search workspace"/></label>}
      <button className="icon-button notification-top" aria-label={`Notifications${unreadNotifications ? `, ${unreadNotifications} unread` : ''}`} onClick={onNotificationsClick}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>
        {unreadNotifications > 0 && <i/>}
      </button>
      <div className="profile-area">
        <button className="profile-trigger" onClick={onProfileToggle} aria-expanded={profileOpen}>
          <span className="avatar avatar-user">{initials(profile.fullName)}</span>
          <span className="profile-copy"><b>{profile.fullName.split(' ')[0]}</b><small>{role.role_name}</small></span>
          <span className="chevron" aria-hidden="true"/>
        </button>
        {profileOpen && <div className="profile-menu">
          <div className="profile-menu-heading">SWITCH ROLE</div>
          {roles.map(item => <button key={item.role_code} onClick={() => onRoleSelect(item.role_code)}>
            <span className="role-dot">{initials(item.role_name)}</span>
            <span>{item.role_name}</span>
            {item.role_code === role.role_code && <b>✓</b>}
          </button>)}
          <div className="profile-menu-divider"/>
          <button className="profile-logout" onClick={onLogout}>Sign out</button>
        </div>}
      </div>
    </div>
  </header>;
}
