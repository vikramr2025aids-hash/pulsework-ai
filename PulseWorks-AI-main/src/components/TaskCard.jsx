import { CalendarDays, MessageCircle, MoreHorizontal, Paperclip } from "lucide-react";

const priorityLabels = { high: "High", medium: "Medium", low: "Low" };

export default function TaskCard({ task, onToggle }) {
  return (
    <article className={`task-card ${task.completed ? "task-card--completed" : ""}`}>
      <button
        className={`task-checkbox ${task.completed ? "task-checkbox--checked" : ""}`}
        onClick={() => onToggle(task.id)}
        aria-label={task.completed ? `Mark ${task.title} as incomplete` : `Complete ${task.title}`}
        aria-pressed={task.completed}
      >
        {task.completed && <span>✓</span>}
      </button>
      <div className="task-card__body">
        <div className="task-card__title-row">
          <h3>{task.title}</h3>
          <button className="icon-button task-more" aria-label={`More options for ${task.title}`}><MoreHorizontal size={18} /></button>
        </div>
        {task.description && <p className="task-description">{task.description}</p>}
        <div className="task-card__meta">
          <span className={`priority priority--${task.priority}`}><i />{priorityLabels[task.priority]}</span>
          <span className="task-project"><span className="task-project-dot" />{task.project}</span>
          <span className="task-date"><CalendarDays size={13} />{task.dueDate}</span>
          {task.comments > 0 && <span className="task-attachment"><MessageCircle size={13} />{task.comments}</span>}
          {task.attachments?.map((url, index) => (
            <a className="task-attachment" href={url} target="_blank" rel="noreferrer" key={url}>
              <Paperclip size={13} />Image {index + 1}
            </a>
          ))}
          <span className="task-assignee" title={task.assignee.name}>
            <span className={`avatar avatar--${task.assignee.color}`}>{task.assignee.initials}</span>
          </span>
        </div>
      </div>
    </article>
  );
}
