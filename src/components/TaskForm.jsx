import { useState } from "react";
import { z } from "zod";
import { CalendarDays, Paperclip, Sparkles, X } from "lucide-react";

const maxAttachmentSize = 5 * 1024 * 1024;
const maxAttachments = 5;
const allowedAttachmentTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);
const apiUrl = import.meta.env.VITE_API_URL ?? "";
const taskSchema = z.object({
  title: z.string().trim().min(3, "Add at least 3 characters to the title.").max(80, "Keep the title under 80 characters."),
  description: z.string().trim().max(240, "Description must be 240 characters or fewer."),
  priority: z.enum(["low", "medium", "high"]),
  project: z.string().min(1, "Choose a project."),
  assignee: z.string().min(1, "Choose a teammate."),
  dueDate: z.string().min(1, "Choose a due date.").refine((value) => {
    const date = new Date(`${value}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return !Number.isNaN(date.getTime()) && date >= today;
  }, "Due date must be today or later."),
}).strict();

const initialForm = {
  title: "",
  description: "",
  priority: "medium",
  project: "Website redesign",
  assignee: "Jordan Davis",
  dueDate: "",
};

export default function TaskForm({ onClose, onCreate }) {
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [attachmentError, setAttachmentError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [summaryError, setSummaryError] = useState("");

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setSubmitError("");
    setSummaryError("");
  };

  const summarizeTask = async () => {
    try {
      setIsSummarizing(true);
      setSummaryError("");
      const response = await fetch(`${apiUrl}/api/ai/summarize`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: form.title, description: form.description }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? "The task couldn't be summarized.");
      if (typeof body.data?.summary !== "string") throw new Error("The AI summary service returned an invalid response.");
      setForm((current) => ({ ...current, description: body.data.summary }));
    } catch (error) {
      setSummaryError(error instanceof Error ? error.message : "The task couldn't be summarized.");
    } finally {
      setIsSummarizing(false);
    }
  };

  const updateAttachments = (event) => {
    const files = Array.from(event.target.files ?? []);
    setAttachmentError("");
    if (files.some((file) => !allowedAttachmentTypes.has(file.type))) {
      setAttachmentError("Choose JPEG, PNG, WebP, GIF, or AVIF images.");
      event.target.value = "";
      return;
    }
    if (files.some((file) => file.size > maxAttachmentSize)) {
      setAttachmentError("Each image must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }
    if (files.length + attachments.length > maxAttachments) {
      setAttachmentError(`You can attach up to ${maxAttachments} images.`);
      event.target.value = "";
      return;
    }
    setAttachments((current) => [...current, ...files]);
    event.target.value = "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || isSummarizing) return;
    const result = taskSchema.safeParse(form);
    if (!result.success) {
      const nextErrors = {};
      result.error.issues.forEach((issue) => {
        nextErrors[issue.path[0]] = issue.message;
      });
      setErrors(nextErrors);
      return;
    }

    try {
      setIsSubmitting(true);
      await onCreate({ ...result.data, attachmentFiles: attachments });
      setForm(initialForm);
      setAttachments([]);
      setErrors({});
      onClose();
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "The task couldn't be created.");
    } finally {
      setIsSubmitting(false);
    }
  };
  const closeForm = () => {
    if (!isSubmitting && !isSummarizing) onClose();
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeForm()}>
      <section className="task-modal" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
        <div className="modal-heading">
          <div><span className="eyebrow">YOUR WORKSPACE</span><h2 id="task-modal-title">Create a task</h2></div>
          <button className="icon-button modal-close" onClick={closeForm} disabled={isSubmitting || isSummarizing} aria-label="Close form"><X size={19} /></button>
        </div>
        <p className="modal-intro">Capture the next thing your team needs to get done.</p>
        <form onSubmit={handleSubmit} noValidate>
          <label className="form-field">
            <span>Task name <b>*</b></span>
            <input name="title" value={form.title} onChange={updateField} placeholder="e.g. Review homepage wireframes" maxLength={80} autoFocus disabled={isSummarizing} aria-invalid={Boolean(errors.title)} />
            {errors.title && <small className="field-error">{errors.title}</small>}
          </label>
          <div className="form-field">
            <div className="form-field-heading">
              <label className="form-field-label" htmlFor="task-description">Description <em>Optional</em></label>
              <button
                type="button"
                className="summary-button"
                onClick={summarizeTask}
                disabled={isSubmitting || isSummarizing || (!form.title.trim() && !form.description.trim())}
              >
                <Sparkles size={12} /> {isSummarizing ? "Summarizing..." : "Summarize with AI"}
              </button>
            </div>
            <textarea id="task-description" name="description" value={form.description} onChange={updateField} placeholder="Add a little more context..." rows="3" maxLength={240} disabled={isSummarizing} aria-invalid={Boolean(errors.description)} />
            <div className="field-foot"><small>{errors.description && <span className="field-error">{errors.description}</span>}{summaryError && <span className="field-error" role="alert">{summaryError}</span>}</small><small>{form.description.length}/240</small></div>
          </div>
          <div className="form-row">
            <label className="form-field">
              <span>Priority <b>*</b></span>
              <select name="priority" value={form.priority} onChange={updateField}>
                <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
              </select>
            </label>
            <label className="form-field">
              <span>Due date <b>*</b></span>
              <div className="date-input-wrap"><input name="dueDate" type="date" value={form.dueDate} onChange={updateField} aria-invalid={Boolean(errors.dueDate)} /><CalendarDays size={15} /></div>
              {errors.dueDate && <small className="field-error">{errors.dueDate}</small>}
            </label>
          </div>
          <div className="form-row">
            <label className="form-field">
              <span>Project <b>*</b></span>
              <select name="project" value={form.project} onChange={updateField}>
                <option>Website redesign</option><option>Mobile app</option><option>Brand refresh</option>
              </select>
              {errors.project && <small className="field-error">{errors.project}</small>}
            </label>
            <label className="form-field">
              <span>Assignee <b>*</b></span>
              <select name="assignee" value={form.assignee} onChange={updateField}>
                <option>Jordan Davis</option><option>Sam Rivera</option><option>Morgan Lee</option><option>Alex Chen</option>
              </select>
              {errors.assignee && <small className="field-error">{errors.assignee}</small>}
            </label>
          </div>
          <label className="form-field">
            <span>Image attachments <em>Up to 5 images, 5 MB each</em></span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
              multiple
              onChange={updateAttachments}
              disabled={isSubmitting || isSummarizing || attachments.length >= maxAttachments}
              aria-invalid={Boolean(attachmentError)}
            />
            {attachments.length > 0 && (
              <small className="attachment-file-list">
                <Paperclip size={12} /> {attachments.map((file) => file.name).join(", ")}
              </small>
            )}
            {attachmentError && <small className="field-error" role="alert">{attachmentError}</small>}
          </label>
          {submitError && <p className="submit-error" role="alert">{submitError}</p>}
          <div className="form-actions">
            <button type="button" className="button button--secondary" onClick={closeForm} disabled={isSubmitting || isSummarizing}>Cancel</button>
            <button type="submit" className="button button--primary" disabled={isSubmitting || isSummarizing}>
              {isSubmitting ? "Saving..." : <>Create task <span>↗</span></>}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
