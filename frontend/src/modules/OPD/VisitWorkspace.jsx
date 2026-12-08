import { useLayoutEffect, useRef } from "react";
import { ArrowLeft } from "lucide-react";
import "./outpatient.css";

export default function VisitWorkspace({ title, backLabel, onBack, children }) {
  const heading = useRef(null);
  useLayoutEffect(() => {
    const trigger = document.activeElement;
    const scroll = window.scrollY;
    heading.current.focus();
    window.scrollTo(0, 0);
    return () => {
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      window.scrollTo(0, scroll);
    };
  }, []);
  return <section className="opd-task" aria-label={title}>
    <header className="opd-task-heading">
      <button type="button" onClick={onBack}><ArrowLeft size={15}/>{backLabel}</button>
      <h1 tabIndex={-1} ref={heading}>{title}</h1>
    </header>
    <div className="opd-task-content">{children}</div>
  </section>;
}
