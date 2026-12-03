"use client";

import Link from "next/link";
import { usePathname,useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { z } from "zod";
import {
 Activity, ArrowLeftRight, ArrowRight, ArrowUpRight, BookOpen, ChartNoAxesCombined, ChevronRight, CircleAlert,
 CircleCheck, Cpu, Database, FileText, FlaskConical, FolderOpen, LayoutDashboard, Menu, Moon, PanelLeftClose,
 PanelLeftOpen, Plus, ScanLine, Search, Settings2, Sun, X,
} from "lucide-react";
import { Brand } from "@/components/public";
import { AnalysisPage, NewAnalysis } from "@/components/analysis";
import { EvaluationPage } from "@/components/evaluation";
import {
  api, casePath, Cases, Capabilities, dateLabel, errorText, isRunning, overallText, request, statusText,
  type CaseRecord, type Result,
} from "@/lib/api";
import { brand } from "@/lib/content";

const nav = [
  ["Overview","/workspace",LayoutDashboard],["New analysis","/workspace/new",Plus],
  ["Case library","/workspace/cases",FolderOpen],["Compare","/workspace/compare",ArrowLeftRight],
  ["Reports","/workspace/reports",FileText],["Model and evaluation","/workspace/model",ChartNoAxesCombined],
  ["Learning resources","/learn",BookOpen],["Settings","/workspace/settings",Settings2],
] as const;

export function useResource<T>(path:string, schema:z.ZodType<T>) {
  const [data,setData] = useState<T>();
  const [error,setError] = useState("");
  const [loading,setLoading] = useState(true);
  const id=useRef(0);
  const refresh=useCallback(async (signal?:AbortSignal) => {
    const ticket=++id.current;
    setLoading(true);
    setError("");
    try {
      const next = await request(path,schema,signal ? {signal} : undefined);
      if (ticket === id.current && !signal?.aborted) setData(next);
    } catch (err) {
      if (ticket === id.current && !signal?.aborted) setError(errorText(err));
    } finally {
      if (ticket === id.current && !signal?.aborted) setLoading(false);
    }
  },[path,schema]);
  useEffect(() => {
    const ctrl=new AbortController();
    setData(undefined);
    void refresh(ctrl.signal);
    return () => ctrl.abort();
  },[refresh]);
  return {data,error,loading,refresh,setData};
}

const WorkspaceContext = createContext<{
  caps:ReturnType<typeof useResource<Capabilities>>;
  cases:ReturnType<typeof useResource<CaseRecord[]>>;
  theme:"dark"|"light"; setTheme:(value:"dark"|"light")=>void;
} | null>(null);

export function useWorkspace() {
  const state=useContext(WorkspaceContext);
  if (!state) throw new Error("Workspace context is required.");
  return state;
}

export function WorkspaceFrame({children}:{children:ReactNode}) {
  const path=usePathname();
  const router=useRouter();
  const caps=useResource("/capabilities",Capabilities);
  const cases=useResource("/cases",Cases);
  const [collapsed,setCollapsed]=useState(false);
  const [menu,setMenu]=useState(false);
  const [theme,setThemeState]=useState<"dark"|"light">("dark");
  const [query,setQuery]=useState("");
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(() => {
    setThemeState(localStorage.getItem("neurotrace-theme") === "light" ? "light" : "dark");
    setCollapsed(localStorage.getItem("neurotrace-sidebar") === "collapsed");
  },[]);
  const setTheme=(value:"dark"|"light")=>{setThemeState(value); localStorage.setItem("neurotrace-theme",value);};
  const toggleSidebar=()=>{setCollapsed(!collapsed); localStorage.setItem("neurotrace-sidebar",collapsed ? "expanded" : "collapsed");};
  const openSearch=useCallback(()=>{setQuery(""); if(!dialog.current?.open) dialog.current?.showModal();},[]);
  useEffect(()=>{
    const handler=(event:KeyboardEvent)=>{if((event.metaKey || event.ctrlKey) && event.key.toLowerCase()==="k"){event.preventDefault(); openSearch();}};
    window.addEventListener("keydown",handler);
    return ()=>window.removeEventListener("keydown",handler);
  },[openSearch]);
  const selected = nav.find(([,url])=>path===url || (url==="/workspace/cases" && path.startsWith(url+"/")));
  const isCase=path.startsWith("/workspace/cases/");
  return <WorkspaceContext.Provider value={{caps,cases,theme,setTheme}}>
    <div className={`workspace ${collapsed ? "collapsed" : ""} ${menu ? "menu-visible" : ""}`} data-theme={theme}>
      <aside className="work-sidebar">
        <div className="sidebar-brand"><Brand compact={collapsed}/><button className="icon-button sidebar-close" onClick={()=>setMenu(false)} aria-label="Close workspace navigation"><X size={17}/></button></div>
        <span className="nav-label">Research workspace</span>
        <nav aria-label="Workspace pages">{nav.map(([label,url,Icon])=><Link href={url} title={collapsed ? label : undefined} key={url}
            aria-current={selected?.[1]===url ? "page" : undefined} onClick={()=>setMenu(false)}><Icon size={17}/><span>{label}</span></Link>)}</nav>
        <div className="sidebar-foot">
          <div title={caps.data?.classifier ? "Classifier ready" : "Classifier unavailable"}><Cpu size={16}/><span>{caps.data?.classifier ? "Classifier ready" : caps.data ? "Classifier unavailable" : "Classifier status unknown"}</span></div>
          <button className="icon-button sidebar-toggle" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={toggleSidebar}>{collapsed ? <PanelLeftOpen size={16}/> : <PanelLeftClose size={16}/>}</button>
        </div>
      </aside>
      <div className="work-main">
        <header className="work-top"><div className="crumbs"><button className="icon-button workspace-menu" onClick={()=>setMenu(!menu)} aria-label="Open workspace navigation" aria-expanded={menu}><Menu size={17}/></button>
          <Link href="/workspace">Workspace</Link><ChevronRight size={13}/><span>{selected?.[0] || "Overview"}</span>{isCase && <><ChevronRight size={13}/><span>Case</span></>}
        </div>
        <div className="work-tools"><button className="command-search" onClick={openSearch}><Search size={16}/><span>Search workspace</span><kbd>⌘ K</kbd></button>
          <span className="mini-tag research-mode"><FlaskConical size={13}/> Research mode</span>
          <span className={`connectivity ${caps.data ? "connected" : ""}`} title={caps.data ? "Backend connected" : caps.error ? "Backend offline" : "Checking backend"}><i/>{caps.data ? "Connected" : caps.error ? "Offline" : "Connecting"}</span>
          <button className="icon-button theme-switch" aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} onClick={()=>setTheme(theme==="dark" ? "light" : "dark")}>{theme==="dark" ? <Sun size={16}/> : <Moon size={16}/>}</button>
        </div></header>
        <main id="main" className="work-content">{children}</main>
        <footer className="work-footer"><span>{brand.name} · Experimental research prototype</span><Link href="/about">Project information <ArrowUpRight size={13}/></Link></footer>
      </div>
      <dialog ref={dialog} className="command-dialog" aria-label="Search workspace" onClick={event=>{if(event.target===dialog.current)dialog.current?.close();}}>
        <div className="command-content"><div className="command-input"><Search size={18}/><input autoFocus aria-label="Search routes and cases" placeholder="Search routes and research cases…" value={query} onChange={event=>setQuery(event.target.value)}/><button className="icon-button" aria-label="Close search" onClick={()=>dialog.current?.close()}><X size={16}/></button></div>
          <div className="command-results">{[...nav.map(([name,url])=>({name,url})),...(cases.data || []).map(item=>({name:item.name,url:`/workspace/cases/${item.id}`}))].filter(item=>item.name.toLowerCase().includes(query.toLowerCase())).slice(0,12).map(item=><button key={item.url} onClick={()=>{dialog.current?.close();router.push(item.url);}}>{item.name}<ChevronRight size={14}/></button>)}</div>
        </div>
      </dialog>
    </div>
  </WorkspaceContext.Provider>;
}

export function PageTitle({title,subtitle,action}:{title:string;subtitle:string;action?:ReactNode}) {
  return <div className="work-pagehead"><div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>;
}

export function Notice({children,kind="info"}:{children:ReactNode;kind?:"info"|"error"|"warning"}) {
  return <div className={`notice ${kind}`} role={kind==="error" ? "alert" : "status"}><CircleAlert size={17}/><div>{children}</div></div>;
}

export function Empty({title,detail,action}:{title:string;detail:string;action?:ReactNode}) {
  return <div className="empty"><div className="empty-icon"><ScanLine size={23}/></div><h3>{title}</h3><p>{detail}</p>{action}</div>;
}

export function Loading() {
  return <div className="loading-panel" role="status"><span className="loading-marker"/> Loading research data…</div>;
}

function NewButton() {
  return <Link href="/workspace/new" className="button button-primary"><Plus size={16}/> New analysis</Link>;
}

function CaseStatus({record}:{record:CaseRecord}) {
  return <span className={`case-status ${record.status}`}><i/>{statusText[record.status]}</span>;
}

function CaseTable({items,selecting,selected=[],toggle}:{items:CaseRecord[];selecting?:boolean;selected?:string[];toggle?:(id:string)=>void}) {
  return <div className="table-scroll"><table className="work-table"><thead><tr>{selecting && <th scope="col"><span className="sr-only">Select</span></th>}<th scope="col">Research case</th><th scope="col">Source</th><th scope="col">Status</th><th scope="col">Model output</th><th scope="col">Created</th><th scope="col"><span className="sr-only">View</span></th></tr></thead>
    <tbody>{items.map(item=><tr key={item.id}>
      {selecting && <td><input type="checkbox" aria-label={`Select ${item.name}`} checked={selected.includes(item.id)} onChange={()=>toggle?.(item.id)}/></td>}
      <td><Link className="case-name" href={`/workspace/cases/${item.id}`}><span className="table-icon"><ScanLine size={15}/></span><span><strong>{item.name}</strong><small>{item.id.slice(0,8).toUpperCase()}</small></span></Link></td>
      <td>{item.mode==="demo" ? <span className="mini-tag">Demonstration data</span> : "Research upload"}</td>
      <td><CaseStatus record={item}/></td><td>{item.result ? overallText[item.result.overall_status] : "—"}</td>
      <td>{dateLabel(item.created_at)}</td><td><Link className="icon-button" href={`/workspace/cases/${item.id}`} aria-label={`Open ${item.name}`}><ChevronRight size={16}/></Link></td>
    </tr>)}</tbody></table></div>;
}

function Overview() {
  const {cases,caps}=useWorkspace();
  const records=cases.data || [];
  const completed=records.filter(item=>item.status==="completed").length;
  const flagged=records.filter(item=>item.result?.overall_status==="positive").length;
  const failures=records.filter(item=>item.status==="failed" || item.result?.overall_status==="unable_to_assess").length;
  const stats=[
    ["Research cases",cases.data ? records.length : "—",Database],
    ["Completed runs",cases.data ? completed : "—",CircleCheck],
    ["Flagged cases",cases.data ? flagged : "—",Activity],
    ["Failed / unable",cases.data ? failures : "—",CircleAlert],
    ["Available models",caps.data ? (caps.data.classifier ? 1 : 0) : "—",Cpu],
  ] as const;
  return <>
    <PageTitle title="Research dashboard" subtitle="Inspect CT slices, review model scores and manage your local research cases." action={<NewButton/>}/>
    <section className="work-banner"><div><span className="mini-tag"><FlaskConical size={12}/> Single-slice research</span><h2>Explore an axial CT case.</h2><p>Start with an original synthetic slice or validate a de-identified research image against the current model configuration.</p>
      <div className="work-actions"><Link className="button button-primary" href="/workspace/new?demo=1">Browse demo cases <ArrowRight size={16}/></Link><Link className="button button-outline" href="/workspace/model">Model readiness</Link></div></div>
      <div className="work-banner-image" aria-hidden="true"><img src="/illustrations/neural-brain.svg" alt=""/></div>
    </section>
    {caps.error && <Notice kind="error">{caps.error} <button className="inline-button" onClick={()=>void caps.refresh()}>Retry connection</button></Notice>}
    <div className="stats-grid">{stats.map(([label,value,Icon])=><div className="stat" key={label}><Icon size={17}/><strong>{value}</strong><span>{label}</span></div>)}</div>
    <section className="work-panel"><div className="panel-heading"><div><h2>Recent activity</h2><p>Saved research cases in this workspace.</p></div><Link className="text-link" href="/workspace/cases">Case library <ArrowRight size={15}/></Link></div>
      {cases.loading && !cases.data ? <Loading/> : cases.error ? <Notice kind="error">{cases.error}</Notice> : records.length ? <CaseTable items={records.slice(0,5)}/> :
        <Empty title="No research cases yet" detail="Choose a synthetic demo case or upload a permitted single-slice image to get started." action={<Link className="button button-outline" href="/workspace/new">Start an analysis</Link>}/>}</section>
    <div className="work-grid-two"><section className="work-panel feature-info"><Cpu size={19}/><h3>Classifier readiness</h3><p>{caps.data?.classifier ? "A manifest-matched classifier is available." : caps.data?.model_reason || "Waiting for the research backend."}</p><Link className="text-link" href="/workspace/model">Model and evaluation <ArrowRight size={14}/></Link></section>
      <section className="work-panel feature-info"><FileText size={19}/><h3>Research summaries</h3><p>Review structured results and export a PDF or JSON summary for a completed analysis.</p><Link className="text-link" href="/workspace/reports">View reports <ArrowRight size={14}/></Link></section></div>
  </>;
}

function Library() {
  const {cases}=useWorkspace();
  const [query,setQuery]=useState("");
  const [mode,setMode]=useState("all");
  const [status,setStatus]=useState("all");
  const [sort,setSort]=useState("newest");
  const [selected,setSelected]=useState<string[]>([]);
  const visible=(cases.data || []).filter(item=>
    (mode==="all" || item.mode===mode) && (status==="all" || item.status===status) &&
    (item.name+" "+item.id).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b)=>sort==="name" ? a.name.localeCompare(b.name) : sort==="oldest" ? a.created_at.localeCompare(b.created_at) : b.created_at.localeCompare(a.created_at));
  const compareIds=selected.filter(id=>cases.data?.some(item=>item.id===id && item.result));
  return <>
    <PageTitle title="Case library" subtitle="Search, filter and compare saved single-slice research cases." action={<NewButton/>}/>
    <section className="work-panel"><div className="table-toolbar">
      <label className="field-with-icon"><Search size={16}/><input placeholder="Search by name or ID" aria-label="Search research cases" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <select aria-label="Filter by source" value={mode} onChange={e=>setMode(e.target.value)}><option value="all">All sources</option><option value="demo">Demo fixtures</option><option value="inference">Research uploads</option></select>
      <select aria-label="Filter by status" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option><option value="completed">Completed</option><option value="validated">Validated</option><option value="failed">Failed</option></select>
      <select aria-label="Sort cases" value={sort} onChange={e=>setSort(e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name</option></select>
      {compareIds.length>=2 && <Link className="button button-primary button-small" href={`/workspace/compare?ids=${compareIds.slice(0,2).join(",")}`}>Compare selected</Link>}
    </div>
      {cases.loading && !cases.data ? <Loading/> : cases.error ? <Notice kind="error">{cases.error}</Notice> :
        visible.length ? <CaseTable items={visible} selecting selected={selected} toggle={id=>setSelected(selected.includes(id) ? selected.filter(x=>x!==id) : [...selected,id].slice(-2))}/> :
        <Empty title={cases.data?.length ? "No matching cases" : "Your case library is empty"} detail={cases.data?.length ? "Adjust the search or filters to see more cases." : "Saved cases appear after starting a demonstration or validating an upload."} action={!cases.data?.length && <NewButton/>}/>}
    </section>
  </>;
}

export function ScoreRows({result}:{result:Result}) {
  return <div className="result-rows">{result.subtype_predictions.map(row=><div className="result-row" key={row.label}>
    <div className="result-row-heading"><div><b>{row.label}</b><span>{row.name}</span></div><strong>{row.score===null ? "—" : row.score.toFixed(3)}</strong></div>
    <div className="score-track">{row.score!==null && <i className={row.decision==="above_threshold" ? "flagged" : ""} style={{width:`${row.score * 100}%`}}/>}{row.threshold!==null && <em style={{left:`${row.threshold*100}%`}}/>}</div>
    <div className="score-note"><span>{row.decision==="above_threshold" ? "Above threshold" : row.decision==="below_threshold" ? "Below threshold" : "Threshold unavailable"}</span><span>{row.threshold===null ? "—" : `Threshold ${row.threshold.toFixed(2)}`}</span></div>
  </div>)}</div>;
}

function Comparison({initial}:{initial?:string}) {
  const {cases}=useWorkspace();
  const [a,setA]=useState(initial?.split(",")[0] || "");
  const [b,setB]=useState(initial?.split(",")[1] || "");
  const entries=(cases.data || []).filter(item=>item.result);
  const pair=[entries.find(item=>item.id===a),entries.find(item=>item.id===b)];
  return <>
    <PageTitle title="Compare analyses" subtitle="Review two saved model outputs side by side at the single-slice level."/>
    {cases.error && <Notice kind="error">{cases.error}</Notice>}
    <div className="work-grid-two compare-work">{pair.map((item,i)=><section key={i} className="work-panel compare-case">
      <label className="form-label">Research case {i+1}<select aria-label={`Research case ${i+1}`} value={(i===0 ? a : b)} onChange={e=>(i===0 ? setA : setB)(e.target.value)}><option value="">Select a completed case</option>{entries.map(option=><option key={option.id} disabled={option.id===(i===0 ? b : a)} value={option.id}>{option.name} · {option.id.slice(0,6)}</option>)}</select></label>
      {item?.result ? <>{item.mode==="demo" && <span className="mini-tag">Demonstration data</span>}
        {item.preview_available && <div className="compare-scan"><img src={api+casePath(item.id)+"/preview"} alt={`${item.name} scan preview`}/></div>}
        <div className={`model-flag ${item.result.overall_status}`}><Activity size={16}/>{overallText[item.result.overall_status]}</div><ScoreRows result={item.result}/>
        <p className="small muted">{item.result.model.version} · {item.result.calibration_status}</p><Link className="text-link" href={`/workspace/cases/${item.id}`}>Open analysis <ArrowRight size={15}/></Link>
      </> : <Empty title="Select an analysis" detail={entries.length ? "Choose a saved case to display its subtype scores." : "Run a demo analysis to add a case."}/>}
    </section>)}</div>
    <Notice>Differences reflect separate research outputs. Clinical progression requires dedicated study-level methods.</Notice>
  </>;
}

function Reports() {
  const {cases}=useWorkspace();
  const reports=(cases.data || []).filter(item=>item.report);
  return <>
    <PageTitle title="Research reports" subtitle="Open and export structured summaries from completed analyses."/>
    <section className="work-panel">
      {cases.loading && !cases.data ? <Loading/> : cases.error ? <Notice kind="error">{cases.error}</Notice> :
        reports.length ? <div className="report-library">{reports.map(item=><article key={item.id}><div className="table-icon"><FileText size={18}/></div><div><Link className="case-name" href={`/workspace/cases/${item.id}#report`}><strong>{item.name}</strong></Link><p className="small">{dateLabel(item.report!.created_at)} · {item.report!.review_status}</p>{item.mode==="demo" && <span className="mini-tag">Demonstration data</span>}</div><div className="work-actions"><a className="button button-outline button-small" href={api+casePath(item.id)+"/report/pdf"} download>PDF</a><a className="button button-outline button-small" href={api+casePath(item.id)+"/report/json"} download>JSON</a></div></article>)}</div> :
        <Empty title="No research reports yet" detail="Open a completed case and generate a summary in its report tab." action={<Link className="button button-outline" href="/workspace/cases">Open case library</Link>}/>}
    </section>
  </>;
}

function Settings() {
  const {caps,theme,setTheme}=useWorkspace();
  return <>
    <PageTitle title="Settings" subtitle="Workspace appearance and server-side privacy configuration."/>
    <section className="work-panel settings-panel"><h2>Appearance</h2><label className="form-label">Interface theme<select value={theme} onChange={e=>setTheme(e.target.value==="light" ? "light" : "dark")}><option value="dark">Dark</option><option value="light">Light</option></select></label></section>
    <section className="work-panel settings-panel"><h2>Data and privacy</h2>
      <dl className="metadata"><div><dt>Image retention</dt><dd>{caps.data ? (caps.data.retention ? "Retention configured" : "Temporary storage") : "Backend unavailable"}</dd></div>
        <div><dt>Image expiry</dt><dd>{caps.data ? `${caps.data.image_ttl_seconds} seconds of file retention` : "—"}</dd></div>
        <div><dt>External report assistance</dt><dd>{caps.data?.llm_report ? "Configured, opt in per report" : "Unavailable"}</dd></div>
        <div><dt>Case records</dt><dd>Persist locally until deleted</dd></div></dl>
      <p>Images are stored on the research server. Use the case library to delete case records and their associated files.</p></section>
    <section className="work-panel settings-panel"><h2>Keyboard controls</h2><p>Press Ctrl or Command + K to search workspace routes and saved research cases. In the image viewer use +, −, arrow keys and 0.</p></section>
  </>;
}

export function WorkspacePage({page,id,initialDemo,ids}:{page:string;id?:string;initialDemo?:boolean;ids?:string}) {
  switch(page) {
    case "new": return <NewAnalysis initialDemo={initialDemo}/>;
    case "cases": return <Library/>;
    case "case": return <AnalysisPage id={id!}/>;
    case "compare": return <Comparison initial={ids}/>;
    case "reports": return <Reports/>;
    case "model": return <EvaluationPage/>;
    case "settings": return <Settings/>;
    default: return <Overview/>;
  }
}
