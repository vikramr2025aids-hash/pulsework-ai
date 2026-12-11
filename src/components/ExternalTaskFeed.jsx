import { useEffect, useState } from "react";
import { Check, ExternalLink, RotateCw } from "lucide-react";
import { z } from "zod";

const externalTasksSchema = z.array(z.object({
  id: z.number().int().positive(),
  userId: z.number().int().positive(),
  title: z.string().min(1).max(160),
  completed: z.boolean(),
}).strict()).max(10);

const endpoint = "https://jsonplaceholder.typicode.com/todos?_limit=5";
const maxResponseBytes = 32_768;

export default function ExternalTaskFeed() {
  const [tasks, setTasks] = useState([]);
  const [status, setStatus] = useState("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);

    async function loadTasks() {
      setStatus("loading");
      try {
        const response = await fetch(endpoint, {
          method: "GET",
          headers: { Accept: "application/json" },
          credentials: "omit",
          redirect: "error",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("The external task service returned an error.");
        if (!response.headers.get("content-type")?.includes("application/json")) {
          throw new Error("The external task service returned an unsupported response.");
        }

        const body = await response.text();
        if (new TextEncoder().encode(body).byteLength > maxResponseBytes) {
          throw new Error("The external task response was too large.");
        }
        const result = externalTasksSchema.safeParse(JSON.parse(body));
        if (!result.success) throw new Error("The external task service returned invalid task data.");
        setTasks(result.data);
        setStatus("success");
      } catch (error) {
        if (controller.signal.aborted) {
          if (error?.name === "AbortError") setStatus("error");
          return;
        }
        setStatus("error");
      }
    }

    loadTasks();
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt]);

  return (
    <section className="module-panel external-task-panel" aria-labelledby="external-tasks-title">
      <div className="module-panel-heading">
        <h2 id="external-tasks-title">From the external task feed</h2>
        <a href="https://jsonplaceholder.typicode.com/" target="_blank" rel="noreferrer">
          JSONPlaceholder <ExternalLink size={12} />
        </a>
      </div>
      <p className="external-task-intro">Read-only sample tasks from a public API. They aren’t added to your workspace.</p>
      {status === "loading" && <p className="external-task-status" role="status">Loading sample tasks…</p>}
      {status === "error" && (
        <div className="external-task-error" role="alert">
          <span>Couldn’t load the external task feed. Check your connection and try again.</span>
          <button type="button" className="text-button" onClick={() => setAttempt((current) => current + 1)}>
            <RotateCw size={13} /> Retry
          </button>
        </div>
      )}
      {status === "success" && (
        <ul className="external-task-list">
          {tasks.map((task) => (
            <li key={task.id}>
              <span className={`external-task-check ${task.completed ? "external-task-check--done" : ""}`}>
                {task.completed && <Check size={12} />}
              </span>
              <span>{task.title}</span>
              <small>{task.completed ? "Completed" : "Open"}</small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
