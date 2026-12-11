import { useEffect, useRef, useState } from "react";
import { Activity as ActivityIcon, MessageCircle, Send, X } from "lucide-react";

const timeFormatter = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const dateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function formatTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const isToday = new Date().toDateString() === date.toDateString();
  return (isToday ? timeFormatter : dateFormatter).format(date);
}

function initials(name) {
  return name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

export default function WorkspacePanel({
  open, onClose, activeTab, onTabChange, activity, messages, user, connected, error, onSendMessage,
}) {
  const [text, setText] = useState("");
  const [sendError, setSendError] = useState("");
  const [sending, setSending] = useState(false);
  const messageListRef = useRef(null);

  useEffect(() => {
    if (activeTab === "chat") {
      messageListRef.current?.scrollTo({ top: messageListRef.current.scrollHeight, behavior: "smooth" });
    }
  }, [activeTab, messages]);

  useEffect(() => {
    if (!open) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open, onClose]);

  if (!open) return null;

  const submit = async (event) => {
    event.preventDefault();
    const message = text.trim();
    if (!message || sending) return;
    setSending(true);
    setSendError("");
    try {
      await onSendMessage(message);
      setText("");
    } catch (error) {
      setSendError(error instanceof Error ? error.message : "Your message could not be sent.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="workspace-panel-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="workspace-panel" role="dialog" aria-modal="true" aria-labelledby="workspace-panel-title">
        <header className="workspace-panel__header">
          <div>
            <span className="eyebrow">ACME STUDIO</span>
            <h2 id="workspace-panel-title">Workspace hub</h2>
          </div>
          <button className="icon-button workspace-panel__close" onClick={onClose} aria-label="Close workspace hub">
            <X size={19} />
          </button>
        </header>
        <div className="workspace-panel__status">
          <span className={connected ? "live-indicator live-indicator--connected" : "live-indicator"} />
          {connected ? "Live updates connected" : "Connecting to live updates…"}
        </div>
        {error && <p className="workspace-panel__error" role="alert">{error}</p>}
        <div className="workspace-panel__tabs" role="tablist" aria-label="Workspace hub">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "activity"}
            className={activeTab === "activity" ? "workspace-panel__tab workspace-panel__tab--active" : "workspace-panel__tab"}
            onClick={() => onTabChange("activity")}
          >
            <ActivityIcon size={15} /> Activity
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "chat"}
            className={activeTab === "chat" ? "workspace-panel__tab workspace-panel__tab--active" : "workspace-panel__tab"}
            onClick={() => onTabChange("chat")}
          >
            <MessageCircle size={15} /> Team chat
          </button>
        </div>

        {activeTab === "activity" ? (
          <div className="workspace-panel__feed" role="tabpanel" aria-label="Workspace activity">
            {activity.length ? activity.map((item) => (
              <article className="activity-item workspace-activity-item" key={item._id}>
                <span className={`avatar avatar--${item.actorColor ?? "profile"}`}>{initials(item.actorName)}</span>
                <div className="activity-copy">
                  <p><strong>{item.actorName}</strong> {item.message}</p>
                  <span>{formatTime(item.createdAt)}</span>
                </div>
              </article>
            )) : <p className="workspace-panel__empty">Task updates from your team will show up here.</p>}
          </div>
        ) : (
          <div className="workspace-panel__chat" role="tabpanel" aria-label="Team chat">
            <div className="workspace-panel__messages" ref={messageListRef} aria-live="polite">
              {messages.length ? messages.map((message) => (
                <article className={`chat-message${message.authorId === user._id ? " chat-message--own" : ""}`} key={message._id}>
                  <span className={`avatar avatar--${message.authorColor ?? "profile"}`}>{initials(message.authorName)}</span>
                  <div className="chat-message__body">
                    <div className="chat-message__meta">
                      <strong>{message.authorName}</strong><time>{formatTime(message.createdAt)}</time>
                    </div>
                    <p>{message.text}</p>
                  </div>
                </article>
              )) : <p className="workspace-panel__empty">Start a conversation with your team.</p>}
            </div>
            <form className="workspace-panel__composer" onSubmit={submit}>
              {sendError && <p className="submit-error" role="alert">{sendError}</p>}
              <label className="visually-hidden" htmlFor="workspace-chat-message">Write a message</label>
              <textarea
                id="workspace-chat-message"
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder="Message your team…"
                maxLength={500}
                rows={2}
                disabled={!connected || sending}
              />
              <div className="workspace-panel__composer-footer">
                <span>{text.length}/500</span>
                <button className="button button--primary" type="submit" disabled={!connected || sending || !text.trim()}>
                  <Send size={14} /> {sending ? "Sending…" : "Send"}
                </button>
              </div>
            </form>
          </div>
        )}
      </section>
    </div>
  );
}
