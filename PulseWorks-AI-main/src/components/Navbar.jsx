import {
  Archive, BarChart3, Bell, Bot, ChevronDown, Command, LayoutDashboard, ListTodo, Menu, Search, Settings2,
} from "lucide-react";

const workspaceLinks = [
  { label: "Overview", icon: LayoutDashboard, id: "overview" },
  { label: "Tasks", icon: ListTodo, id: "my-tasks" },
  { label: "Projects", icon: Archive, id: "projects" },
  { label: "AI workspace", icon: Bot, id: "ai-workspace" },
  { label: "Analytics", icon: BarChart3, id: "analytics" },
  { label: "Settings", icon: Settings2, id: "settings" },
];

export default function Navbar({
  onMenuClick, onHome, activePage, onNavigate, user, onLogout, onNotificationsClick, notificationCount,
}) {
  const initials = user.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  return (
    <header className="navbar">
      <div className="navbar-main">
        <button className="icon-button mobile-menu" onClick={onMenuClick} aria-label="Open workspace sidebar">
          <Menu size={20} />
        </button>
        <a className="brand" href="#overview" onClick={(event) => { event.preventDefault(); onHome(); }} aria-label="PulseWorks AI home">
          <span className="brand-mark"><span /></span>
          <span>pulseworks<span className="brand-ai">.ai</span></span>
        </a>
        <button className="workspace-switcher">
          <span className="workspace-avatar">A</span>
          <span className="workspace-name">Acme Studio</span>
          <ChevronDown size={15} />
        </button>
        <div className="navbar-spacer" />
        <button className="search-trigger" aria-label="Search">
          <Search size={16} />
          <span>Search anything...</span>
          <kbd><Command size={11} /> K</kbd>
        </button>
        <button
          className="icon-button notification-button"
          onClick={onNotificationsClick}
          aria-label={notificationCount ? `Notifications, ${notificationCount} unread` : "Notifications"}
          title="Workspace activity and chat"
        >
          <Bell size={19} />
          {notificationCount > 0 && <span className="notification-count">{notificationCount > 9 ? "9+" : notificationCount}</span>}
        </button>
        <button className="profile-button" onClick={onLogout} aria-label={`Sign out ${user.name}`} title={`${user.name} (${user.role}) - sign out`}>
          <span className="avatar avatar--profile">{initials}</span>
          <span className="profile-name">{user.name} · {user.role}</span>
          <ChevronDown size={14} />
        </button>
      </div>
      <nav className="workspace-navigation" aria-label="Workspace navigation">
        {workspaceLinks.map(({ label, icon: Icon, id }) => {
          const isActive = activePage === id || (id === "projects" && activePage.startsWith("project:"));
          return (
            <button
              type="button"
              className={`workspace-nav-link ${isActive ? "workspace-nav-link--active" : ""}`}
              key={id}
              onClick={() => onNavigate(id)}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon size={15} strokeWidth={1.8} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
