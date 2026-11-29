import { useEffect, useRef } from "react";
import { BookOpen, LifeBuoy, X } from "lucide-react";
import { Playbook } from "../api";

type Props = {
  book: Playbook | null;
  error: string;
  checked: string[];
  toggle: (id: string) => void;
  close: () => void;
  retry: () => void;
};
export function Recovery({
  book,
  error,
  checked,
  toggle,
  close,
  retry,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="drawer"
      aria-labelledby="recovery-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="drawer-body">
        <div className="drawer-head">
          <span className="tile green">
            <LifeBuoy />
          </span>
          <button
            className="icon-button"
            onClick={close}
            aria-label="Close recovery guide"
          >
            <X />
          </button>
        </div>
        <p className="overline">Guided recovery</p>
        <h2 id="recovery-title">{book?.title || "Recovery checklist"}</h2>
        <p className="muted">
          Confirm each step yourself. Progress stays in this session and appears
          in your report.
        </p>
        {error ? (
          <p role="alert">
            {error}{" "}
            <button className="link-button" onClick={retry}>
              Retry
            </button>
          </p>
        ) : !book ? (
          <p role="status">Loading playbook…</p>
        ) : (
          <>
            <div className="progress-label">
              <span>Checklist progress</span>
              <code>
                {checked.length} / {book.steps.length}
              </code>
            </div>
            <progress value={checked.length} max={book.steps.length} />
            <div className="steps">
              {book.steps.map((step) => (
                <label className="step" key={step.id}>
                  <input
                    type="checkbox"
                    checked={checked.includes(step.id)}
                    onChange={() => toggle(step.id)}
                  />
                  <span>
                    <strong>{step.title}</strong>
                    <span>{step.text}</span>
                  </span>
                </label>
              ))}
            </div>
            <p className="notice">{book.escalate}</p>
            <details className="sources">
              <summary>
                <BookOpen size={15} /> Playbook sources and review
              </summary>
              <p>
                Version {book.version} · {book.review_status}
              </p>
              {book.sources.map((source) => (
                <a
                  key={source.url}
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {source.title}
                </a>
              ))}
            </details>
          </>
        )}
      </div>
    </dialog>
  );
}
