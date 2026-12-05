import { useCallback, useEffect, useRef, useState } from "react";
import { getVisitorId, getProjectStats, recordProjectView, saveProjectRating } from "../data/projectStats";
import { IconDocument } from "./viewerIcons";

function StarRating({ value, onChange, label }) {
  const [hover, setHover] = useState(0);
  return <div className="doc-stars" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label={label}>
    {[1, 2, 3, 4, 5].map((star) => <span className="doc-star-pair" key={star}>
      {[0.5, 1].map((half) => {
        const score = star - 0.5 + half * 0.5;
        const active = (hover || value) >= score;
        return <button key={score} type="button" role="radio" aria-checked={value === score} aria-label={`${score} out of 5`} className={`doc-star ${half ? "right" : "left"} ${active ? "active" : ""}`} onMouseEnter={() => setHover(score)} onFocus={() => setHover(score)} onBlur={() => setHover(0)} onClick={() => onChange(value === score ? 0 : score)}>★</button>;
      })}
    </span>)}
    <button className="doc-clear-rating" type="button" onClick={() => onChange(0)} aria-label="Clear rating">Clear</button>
  </div>;
}

export default function ProjectDocViewer({ project, onClose }) {
  const [minimized, setMinimized] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [closing, setClosing] = useState(false);
  const [stats, setStats] = useState(null);
  const [rating, setRating] = useState(0);
  const dialogRef = useRef(null);
  const dockRef = useRef(null);
  const priorFocus = useRef(document.activeElement);
  const minimizedRef = useRef(minimized);
  const onCloseRef = useRef(onClose);
  useEffect(() => { minimizedRef.current = minimized; }, [minimized]);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  const visitorId = useRef(getVisitorId());
  const titleId = `viewer-title-${project.id}`;
  const publishStats = useCallback((next) => {
    setStats(next);
    window.dispatchEvent(new CustomEvent("project-stats-updated", { detail: { projectId: project.id, stats: next } }));
  }, [project.id]);
  const close = useCallback(() => { setClosing(true); window.setTimeout(() => onCloseRef.current(), 220); }, []);
  useEffect(() => {
    const oldOverflow = document.body.style.overflow;
    const returnFocus = priorFocus.current;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    const update = (event) => { if (event.key === "Escape") { close(); } else if (!minimizedRef.current && (event.key === "ArrowLeft" || event.key === "ArrowRight")) { document.dispatchEvent(new CustomEvent("project-doc-nav", { detail: event.key === "ArrowRight" ? 1 : -1 })); } else if (event.key === "Tab") {
      if (minimizedRef.current) { event.preventDefault(); dockRef.current?.focus(); return; }
      const nodes = dialogRef.current?.querySelectorAll("button:not(:disabled),a[href]");
      if (!nodes?.length) return;
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    } };
    window.addEventListener("keydown", update);
    const seenKey = `portfolio-project-view:${project.id}:${visitorId.current}`;
    let seenBefore = true;
    try { seenBefore = localStorage.getItem(seenKey) === "1"; localStorage.setItem(seenKey, "1"); } catch { /* server still deduplicates */ }
    const sendView = () => recordProjectView(project.id, visitorId.current).then((result) => publishStats(result)).catch(() => setStats((current) => current ? { ...current, unique_viewers: undefined } : null));
    getProjectStats(project.id, visitorId.current).then((result) => {
      publishStats({ ...result, unique_viewers: Number(result.unique_viewers || 0) + (seenBefore ? 0 : 1) });
      setRating(result.user_rating || 0);
      return sendView();
    }).catch(sendView);
    return () => { document.body.style.overflow = oldOverflow; window.removeEventListener("keydown", update); returnFocus?.focus?.(); };
  }, [close, project.id, publishStats]);
  const rate = async (value) => {
    setRating(value);
    const next = stats ? { ...stats } : { unique_viewers: 0, rating_count: 0, rating_average: 0, user_rating: 0 };
    if (!next.user_rating && value) { next.rating_count += 1; next.rating_average = ((next.rating_average || 0) * (next.rating_count - 1) + value) / next.rating_count; }
    else if (next.user_rating && value) next.rating_average += (value - next.user_rating) / Math.max(1, next.rating_count);
    else if (next.user_rating && !value) { next.rating_count = Math.max(0, next.rating_count - 1); next.rating_average = next.rating_count ? (next.rating_average * (next.rating_count + 1) - next.user_rating) / next.rating_count : 0; }
    next.user_rating = value; publishStats(next);
    try { publishStats(await saveProjectRating(project.id, visitorId.current, value)); } catch { /* optimistic local display remains */ }
  };
  const average = stats?.rating_average;
  return <div className={`doc-overlay ${closing ? "closing" : ""} ${minimized ? "is-minimized" : ""}`} onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
    <section ref={dialogRef} tabIndex={-1} className={`doc-window ${maximized ? "maximized" : ""}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <header className="doc-titlebar"><div className="doc-lights"><button className="light close" aria-label="Close viewer" onClick={close}><i /></button><button className="light minimize" aria-label="Minimize viewer" onClick={() => setMinimized(true)}><i /></button><button className="light maximize" aria-label={maximized ? "Restore window" : "Maximize window"} onClick={() => setMaximized((v) => !v)}><i /></button></div><div className="doc-title"><IconDocument /><span id={titleId}>{project.title}.docx</span></div><span className="doc-title-spacer" /></header>
      <div className="doc-toolbar"><div className="doc-page-label">PDF document</div><div className="doc-stats">{average != null && <span className="doc-average"><b>★</b> {average ? Number(average).toFixed(1) : "—"} · {stats.rating_count || 0} ratings</span>}</div><a className="doc-download" href={project.detailPdf || undefined} download aria-disabled={!project.detailPdf} onClick={(e) => { if (!project.detailPdf) e.preventDefault(); }}>↓ <span>Download</span></a></div>
      <main className="doc-canvas">{project.detailPdf ? <object className="doc-native-object" data={project.detailPdf} type="application/pdf" aria-label={`${project.title} PDF document`}><div className="doc-object-fallback"><IconDocument /><strong>This browser couldn’t display the PDF inline.</strong><span>Open it in a new tab or download a copy.</span><div><a href={project.detailPdf} target="_blank" rel="noreferrer">Open PDF</a><a href={project.detailPdf} download>Download PDF</a></div></div></object> : <div className="doc-empty"><IconDocument /><strong>{project.title}</strong><span>A project detail PDF will appear here when one is added.</span></div>}</main>
      <footer className="doc-footer"><span>Rate this project</span><StarRating value={rating} onChange={rate} label={`Rate ${project.title}`} /><span className="doc-rating-summary" aria-live="polite">{average > 0 ? `${Number(average).toFixed(1)} · ${stats.rating_count} ratings` : "No ratings yet"}</span></footer>
    </section>
    <button ref={dockRef} className="doc-dock-chip" onClick={() => setMinimized(false)} aria-label={`Restore ${project.title} viewer`}><IconDocument />{project.title}</button>
  </div>;
}
