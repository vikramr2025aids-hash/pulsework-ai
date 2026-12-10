import { useState } from "react";
import { ArrowLeft, ArrowUpRight, Check, FolderKanban, Plus, Settings2, Sparkles } from "lucide-react";
import TaskCard from "./TaskCard.jsx";
import { projects } from "./Sidebar.jsx";
import ExternalTaskFeed from "./ExternalTaskFeed.jsx";

const pageCopy = {
  "my-tasks": ["Tasks", "Keep your work organized and moving forward."],
  projects: ["Projects", "Browse the projects in your workspace."],
  "ai-workspace": ["AI workspace", "Your place to explore project knowledge with Pulse AI."],
  analytics: ["Analytics", "A live snapshot of task completion in your workspace."],
  settings: ["Workspace settings", "Manage your workspace preferences."],
  invite: ["Invite teammates", "Team invitations require a connected workspace service."],
  team: ["Design team", "Team collaboration is ready to connect to your workspace service."],
  help: ["Help center", "A few quick steps to get your workspace started."],
  billing: ["Plan & billing", "Manage your workspace plan."],
};

function EmptyState({ title, message }) {
  return <div className="module-empty"><span><FolderKanban size={18} /></span><strong>{title}</strong><p>{message}</p></div>;
}

export default function ModulePage({ page, tasks, onToggleTask, onCreateTask, onNavigate }) {
  const [workspaceName, setWorkspaceName] = useState("Acme Studio");
  const [saved, setSaved] = useState(false);
  const projectName = page.startsWith("project:") ? page.slice("project:".length) : null;
  const project = projects.find((item) => item.name === projectName);
  const [title, description] = project
    ? [project.name, "Tasks and progress for this project."]
    : pageCopy[page] ?? ["Workspace", "Explore your team workspace."];
  const visibleTasks = project ? tasks.filter((task) => task.project === project.name) : tasks;
  const completedTasks = tasks.filter((task) => task.completed).length;
  const completionRate = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0;

  return (
    <section className="module-page">
      <div className="module-heading">
        <div>
          <span className="eyebrow">PULSEWORKS WORKSPACE</span>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {page === "my-tasks" && (
          <button className="button button--primary" onClick={onCreateTask}><Plus size={16} /> New task</button>
        )}
      </div>

      {page === "my-tasks" && (
        <>
          <div className="module-panel">
            <div className="module-panel-heading"><h2>All tasks</h2><span>{tasks.length}</span></div>
            {tasks.length ? (
              <div className="task-list">{tasks.map((task) => <TaskCard task={task} onToggle={onToggleTask} key={task.id} />)}</div>
            ) : <EmptyState title="No tasks yet" message="Create your first task and it will appear here." />}
          </div>
          <ExternalTaskFeed />
        </>
      )}

      {page === "projects" && (
        <div className="module-project-grid">
          {projects.map((item) => {
            const count = tasks.filter((task) => task.project === item.name).length;
            return (
              <button className="module-project-card" key={item.name} onClick={() => onNavigate(`project:${item.name}`)}>
                <span className={`project-initials project-initials--${item.color}`}>{item.initials}</span>
                <strong>{item.name}</strong>
                <span>{count} {count === 1 ? "task" : "tasks"}</span>
                <ArrowUpRight size={16} />
              </button>
            );
          })}
        </div>
      )}

      {project && (
        <div className="module-panel">
          <div className="module-panel-heading">
            <button className="module-back" onClick={() => onNavigate("projects")}><ArrowLeft size={14} /> All projects</button>
            <span>{visibleTasks.length} {visibleTasks.length === 1 ? "task" : "tasks"}</span>
          </div>
          {visibleTasks.length ? (
            <div className="task-list">{visibleTasks.map((task) => <TaskCard task={task} onToggle={onToggleTask} key={task.id} />)}</div>
          ) : <EmptyState title="No project tasks yet" message="Tasks assigned to this project will show here." />}
        </div>
      )}

      {page === "analytics" && (
        <div className="module-stat-grid">
          <article><span>Total tasks</span><strong>{tasks.length}</strong></article>
          <article><span>Completed</span><strong>{completedTasks}</strong></article>
          <article><span>In progress</span><strong>{tasks.length - completedTasks}</strong></article>
          <article><span>Completion</span><strong>{completionRate}%</strong></article>
        </div>
      )}

      {page === "ai-workspace" && (
        <div className="module-panel module-notice">
          <span className="module-notice-icon"><Sparkles size={20} /></span>
          <div><h2>AI workspace is ready to connect</h2><p>Connect an AI provider and document search service to enable answers grounded in your project files. No AI service is configured yet.</p></div>
        </div>
      )}

      {page === "settings" && (
        <form className="module-panel settings-form" onSubmit={(event) => { event.preventDefault(); setSaved(true); }}>
          <div className="module-panel-heading"><h2><Settings2 size={16} /> General</h2></div>
          <label className="form-field"><span>Workspace name</span><input value={workspaceName} onChange={(event) => { setWorkspaceName(event.target.value); setSaved(false); }} /></label>
          <button className="button button--primary" type="submit">Save changes</button>
          {saved && <span className="settings-saved" role="status"><Check size={14} /> Saved for this session</span>}
        </form>
      )}

      {(page === "invite" || page === "team" || page === "billing") && (
        <div className="module-panel module-notice">
          <span className="module-notice-icon"><Settings2 size={20} /></span>
          <div><h2>{page === "invite" ? "Invitations aren’t connected yet" : page === "team" ? "Team service isn’t connected yet" : "Billing isn’t connected yet"}</h2>
            <p>{page === "billing" ? "Plan changes will be available when billing is configured." : "This module needs a workspace backend before it can make changes. You can continue setting up tasks locally."}</p>
            <button className="text-button" onClick={() => onNavigate("my-tasks")}>Go to my tasks <ArrowUpRight size={14} /></button>
          </div>
        </div>
      )}

      {page === "help" && (
        <div className="module-panel help-steps">
          <h2>Get started with PulseWorks</h2>
          <ol><li>Create your first task.</li><li>Choose its project, priority, assignee, and due date.</li><li>Mark tasks complete as your team makes progress.</li></ol>
          <button className="button button--primary" onClick={onCreateTask}><Plus size={16} /> Create a task</button>
        </div>
      )}
    </section>
  );
}
