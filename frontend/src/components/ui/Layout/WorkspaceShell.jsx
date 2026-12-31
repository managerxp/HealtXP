import { WorkspacePages } from "../../../context/WorkspacePages";
import SpinnerComponent from "../Spinner/Spinner";
import React, { Component, Suspense } from "react";
import { useLocation } from "react-router-dom";
import "./workspace.css";
import { unbuiltPages } from "./unbuiltPages";
import WorkspaceNavigation from "./WorkspaceNavigation";

// One broken screen must not blank the whole app; the error clears when the path changes. Not keyed by path: that would
// remount every screen on each step and wipe a multi-step form (patient registration) between its steps.
class PageErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  // A tab left open across an update asks for page files that no longer exist: reload once to get the new ones.
  componentDidCatch(error) {
    console.error("PAGE ERROR:", error);
    if (!/dynamically imported module|module script failed|preload CSS/i.test(error?.message)) return;
    if (Date.now() - Number(sessionStorage.getItem("hx-reloaded") || 0) < 60000) return;
    sessionStorage.setItem("hx-reloaded", String(Date.now()));
    window.location.reload();
  }
  componentDidUpdate(prev) { if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null }); }
  render() {
    if (!this.state.error) return this.props.children;
    return <div role="alert" style={{ padding: 24 }}>
      <h1>This page could not be shown</h1>
      <p>Something went wrong while loading it. Other pages still work.</p>
      <p style={{ fontSize: 12, opacity: 0.6 }}>Details for support: {String(this.state.error?.message || this.state.error).slice(0, 200)}</p>
      <button type="button" onClick={() => window.location.reload()}>Try again</button>
    </div>;
  }
}

export default function WorkspaceShell({ modules, home, children }) {
  const { pathname } = useLocation();
  return <div className="ws">
    <WorkspaceNavigation modules={modules} home={home} />
    <div className="ws-body">
      <main className="ws-main">{unbuiltPages.test(pathname) && <p role="note" style={{ margin: "0 0 16px", padding: "12px 16px", borderRadius: 12, background: "#FFFBEB", color: "#7A4A00", border: "1px solid #F5D88A" }}>This screen is not connected yet: its data cannot be loaded or saved.</p>}<PageErrorBoundary resetKey={pathname}><WorkspacePages.Provider value={modules}><Suspense fallback={<SpinnerComponent text="Loading..." />}>{children}</Suspense></WorkspacePages.Provider></PageErrorBoundary></main>
    </div>
  </div>;
}
