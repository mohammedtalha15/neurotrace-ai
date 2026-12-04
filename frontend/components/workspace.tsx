"use client";

import Link from "next/link";
import { usePathname,useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import type { z } from "zod";
import {
 Activity, ArrowLeftRight, BookOpen, ChartNoAxesCombined, ChevronDown, ChevronRight, CircleAlert,
 CircleCheck, Cpu, Database, Download, FileImage, FileText, FlaskConical, FolderOpen, LayoutDashboard, LayoutGrid, List, Menu, Moon, PanelLeftClose,
 PanelLeftOpen, Plus, ScanLine, Search, Settings2, Sun, Upload, X,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { ChoiceGroup } from "@/components/choice-group";
import { Skeleton } from "@/components/ui/skeleton";
import fixtures from "@/public/demo/fixtures.json";
import { AnalysisPage, NewAnalysis } from "@/components/analysis";
import { EvaluationPage } from "@/components/evaluation";
import {
  api, casePath, Cases, Capabilities, dateLabel, errorText, isRunning, labels, overallText, request, statusText,
  type CaseRecord, type Result,
} from "@/lib/api";
import { brand, subtypes } from "@/lib/content";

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
    try {
      const next = await request(path,schema,signal ? {signal} : undefined);
      if (ticket === id.current && !signal?.aborted) {
        setData(next);
        setError("");
      }
    } catch (err) {
      if (ticket === id.current && !signal?.aborted) setError(errorText(err));
    } finally {
      if (ticket === id.current && !signal?.aborted) setLoading(false);
    }
  },[path,schema]);
  useEffect(() => {
    const ctrl=new AbortController();
    setData(undefined);
    setError("");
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
  const menuTrigger=useRef<HTMLButtonElement>(null);
  const menuClose=useRef<HTMLButtonElement>(null);
  const [theme,setThemeState]=useState<"dark"|"light">("dark");
  const [query,setQuery]=useState("");
  const dialog=useRef<HTMLDialogElement>(null);
  const searchInput=useRef<HTMLInputElement>(null);
  const normalizedQuery = query.trim().toLowerCase();
  const commandItems = [
    ...nav.map(([name,url,icon]) => ({name,url,icon,detail:"Page",search:name})),
    ...(cases.data || []).map(item => ({
      name:item.name, url:`/workspace/cases/${item.id}`,
      icon:ScanLine, detail:"Case", search:`${item.name} ${item.id}`,
    })),
  ].filter(item => item.search.toLowerCase().includes(normalizedQuery)).slice(0,12);

  function navigateCommand(url:string) {
    dialog.current?.close();
    router.push(url);
  }

  function handleCommandKeys(event:ReactKeyboardEvent<HTMLDialogElement>) {
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    if (event.target === searchInput.current && event.key === "Enter" && commandItems.length) {
      event.preventDefault();
      navigateCommand(commandItems[0].url);
    }
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && commandItems.length) {
      event.preventDefault();
      const buttons = Array.from(dialog.current?.querySelectorAll<HTMLButtonElement>(".command-results button") ?? []);
      const index = buttons.findIndex(button => button === event.target);
      if (event.key === "ArrowUp" && index === 0) searchInput.current?.focus();
      else buttons[index < 0 ? (event.key === "ArrowDown" ? 0 : buttons.length - 1) :
        (index + (event.key === "ArrowDown" ? 1 : -1)) % buttons.length]?.focus();
    }
  }
  useEffect(() => {
    setThemeState(localStorage.getItem("neurotrace-theme") === "light" ? "light" : "dark");
    setCollapsed(localStorage.getItem("neurotrace-sidebar") === "collapsed");
  },[]);
  useEffect(()=>{if(menu)menuClose.current?.focus();},[menu]);
  function dismissMenu() {
    setMenu(false);
    menuTrigger.current?.focus();
  }
  function handleMenuKeys(event:ReactKeyboardEvent<HTMLElement>) {
    if (!menu) return;
    if (event.key === "Escape") {
      event.preventDefault();
      dismissMenu();
    }
    if (event.key === "Tab") {
      const first = event.currentTarget.querySelector<HTMLAnchorElement>(".sidebar-brand .brand");
      const links = event.currentTarget.querySelectorAll("nav a");
      const last = links[links.length - 1];
      if (event.shiftKey && event.target === first && last instanceof HTMLElement) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && event.target === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  }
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
  const backdrop=menu && <button className="workspace-backdrop" onClick={dismissMenu} aria-label="Dismiss workspace navigation"/>;
  return <WorkspaceContext.Provider value={{caps,cases,theme,setTheme}}>
    <div className={`workspace ${collapsed ? "collapsed" : ""} ${menu ? "menu-visible" : ""}`} data-theme={theme}>
      {backdrop}
      <aside className="work-sidebar" id="workspace-navigation" onKeyDown={handleMenuKeys}>
        <div className="sidebar-brand"><Brand compact={collapsed && !menu}/><button ref={menuClose} className="icon-button sidebar-close" onClick={dismissMenu} aria-label="Close workspace navigation"><X size={17}/></button></div>
        <span className="nav-label">Research workspace</span>
        <nav aria-label="Workspace pages">{nav.map(([label,url,Icon])=><Link href={url} title={collapsed ? label : undefined} key={url}
            aria-current={selected?.[1]===url ? "page" : undefined} onClick={()=>setMenu(false)}><Icon size={17}/><span>{label}</span></Link>)}</nav>
        <div className="sidebar-foot">
          <div title={caps.data?.classifier ? "Classifier ready" : "Classifier unavailable"}><Cpu size={16}/><span>{caps.data?.classifier ? "Classifier ready" : caps.data ? "Classifier unavailable" : "Classifier status unknown"}</span></div>
          <button className="icon-button sidebar-toggle" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={toggleSidebar}>{collapsed ? <PanelLeftOpen size={16}/> : <PanelLeftClose size={16}/>}</button>
        </div>
      </aside>
      <div className="work-main">
        <header className="work-top"><div className="crumbs"><button ref={menuTrigger} className="icon-button workspace-menu" onClick={()=>setMenu(!menu)} aria-label="Open workspace navigation" aria-expanded={menu} aria-controls="workspace-navigation"><Menu size={17}/></button>
          <Link href="/workspace">Workspace</Link><ChevronRight size={13}/><span>{selected?.[0] || "Overview"}</span>{isCase && <><ChevronRight size={13}/><span>Case</span></>}
        </div>
        <div className="work-tools"><button className="command-search" aria-label="Search workspace" aria-keyshortcuts="Control+K Meta+K" onClick={openSearch}><Search size={16}/><span>Search workspace</span><kbd aria-hidden="true">Ctrl / ⌘ K</kbd></button>
          <span className="mini-tag research-mode"><FlaskConical size={13}/> Research mode</span>
          <span className={`connectivity ${caps.data && !caps.error ? "connected" : ""}`} title={caps.error ? "Backend offline" : caps.data ? "Backend connected" : "Checking backend"}><i/>{caps.error ? "Offline" : caps.data ? "Connected" : "Connecting"}</span>
          <button className="icon-button theme-switch" aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} onClick={()=>setTheme(theme==="dark" ? "light" : "dark")}>{theme==="dark" ? <Sun size={16}/> : <Moon size={16}/>}</button>
        </div></header>
        <main id="main" className="work-content">
          {caps.error && <section className="workspace-recovery" aria-label="Workspace connection" aria-live="polite">
            <CircleAlert size={21}/><div><h2>{caps.loading ? "Checking connection…" : "Workspace API is offline"}</h2>
              <p>Case creation and saved reports need the research API. You can still inspect the bundled synthetic cases in the interactive demo.</p></div>
            <div className="work-actions">
              <Link className="button button-primary" href="/demo">Open interactive demo</Link>
              <button type="button" className="button button-outline" disabled={caps.loading} onClick={()=>{void caps.refresh();void cases.refresh();}}>Retry connection</button>
            </div>
          </section>}
          {children}
        </main>
        <footer className="work-footer"><span>{brand.name} · Experimental research prototype</span><Link href="/about">Project information </Link></footer>
      </div>
      <dialog ref={dialog} className="command-dialog" aria-label="Search workspace" onKeyDown={handleCommandKeys}
        onClick={event=>{if(event.target===dialog.current)dialog.current?.close();}}>
        <div className="command-content">
          <div className="command-input">
            <Search size={20}/>
            <input ref={searchInput} autoFocus aria-label="Search routes and cases"
              placeholder="Search routes and research cases…" value={query} onChange={event=>setQuery(event.target.value)}/>
            <button className="icon-button" aria-label="Close search" onClick={()=>dialog.current?.close()}><X size={16}/></button>
          </div>
          <div className="command-results">
            {commandItems.map(({name,url,icon:Icon,detail}) => (
              <button key={url} onClick={()=>navigateCommand(url)}>
                <Icon size={17}/><span>{name}</span><small aria-hidden="true">{detail}</small>
              </button>
            ))}
            {!commandItems.length && <p className="command-empty" role="status">No matching pages or cases.</p>}
          </div>
          <div className="command-hints" aria-hidden="true">
            <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span><span><kbd>Enter</kbd> Open</span><span><kbd>Esc</kbd> Close</span>
          </div>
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
  return <div className="loading-panel" role="status">
    <span className="sr-only">Loading research data…</span>
    <div className="loading-skeleton" aria-hidden="true">
      <Skeleton className="skeleton-icon"/>
      <div><Skeleton className="skeleton-heading"/><Skeleton className="skeleton-line"/></div>
    </div>
  </div>;
}

function NewButton() {
  return <Link href="/workspace/new" className="button button-primary"><Plus size={16}/> New analysis</Link>;
}

function CaseStatus({record}:{record:CaseRecord}) {
  return <span className={`case-status ${record.status}`}><i/>{statusText[record.status]}</span>;
}

function CaseTable({items,selecting,selected=[],toggle,compact=false}:{items:CaseRecord[];selecting?:boolean;selected?:string[];toggle?:(id:string)=>void;compact?:boolean}) {
  return <div className="table-scroll"><table className="work-table"><thead><tr>{selecting && <th scope="col"><span className="sr-only">Select</span></th>}<th scope="col">Research case</th><th scope="col">Source</th><th scope="col">Status</th>{!compact && <th scope="col">Model output</th>}<th scope="col">Created</th><th scope="col"><span className="sr-only">View</span></th></tr></thead>
    <tbody>{items.map(item=><tr key={item.id}>
      {selecting && <td><CaseSelection record={item} selected={selected} onToggle={toggle}/></td>}
      <td><Link className="case-name" href={`/workspace/cases/${item.id}`}><span className="table-icon"><ScanLine size={15}/></span><span><strong>{item.name}</strong><small>{item.id.slice(0,8).toUpperCase()}</small></span></Link></td>
      <td>{item.mode==="demo" ? <span className="mini-tag">Demonstration data</span> : "Research upload"}</td>
      <td><CaseStatus record={item}/></td>{!compact && <td>{item.result ? overallText[item.result.overall_status] : "—"}</td>}
      <td>{dateLabel(item.created_at)}</td><td><Link className="icon-button" href={`/workspace/cases/${item.id}`} aria-label={`Open ${item.name}`}><ChevronRight size={16}/></Link></td>
    </tr>)}</tbody></table></div>;
}

function CaseBreakdown({records}:{records:CaseRecord[]}) {
  const counts = {completed:0, running:0, awaiting:0, failed:0};
  for (const item of records) {
    if (item.status === "completed") counts.completed++;
    else if (item.status === "failed") counts.failed++;
    else if (isRunning(item.status)) counts.running++;
    else counts.awaiting++;
  }
  const states = [
    ["completed", "Completed"],
    ["running", "In progress"],
    ["awaiting", "Awaiting analysis"],
    ["failed", "Failed"],
  ] as const;
  return (
    <section className="work-panel case-breakdown">
      <div className="panel-heading">
        <div><h2>Case status</h2><p>All saved research cases</p></div>
        <Activity size={20}/>
      </div>
      <div className="breakdown-body">
        <div className="breakdown-track" aria-hidden="true">
          {records.length > 0 && states.map(([key]) => counts[key] > 0 &&
            <span key={key} data-state={key} style={{flexGrow:counts[key]}}/>)}
        </div>
        <dl>
          {states.map(([key,label]) => <div key={key}>
            <dt><span data-state={key}/>{label}</dt><dd>{counts[key]}</dd>
          </div>)}
        </dl>
      </div>
    </section>
  );
}

function Overview() {
  const {cases,caps}=useWorkspace();
  const [source, setSource] = useState<"all" | "demo" | "inference">("all");
  const records=cases.data || [];
  const recent=(source === "all" ? records : records.filter(item=>item.mode===source)).slice(0,5);
  const completed=records.filter(item=>item.status==="completed").length;
  const flagged=records.filter(item=>item.result?.overall_status==="positive").length;
  const failures=records.filter(item=>item.status==="failed" || item.result?.overall_status==="unable_to_assess").length;
  const stats=[
    ["Research cases",cases.data ? records.length : "—",Database, "total"],
    ["Completed runs",cases.data ? completed : "—",CircleCheck, "completed"],
    ["Flagged cases",cases.data ? flagged : "—",Activity, "flagged"],
    ["Failed / unable",cases.data ? failures : "—",CircleAlert, "issue"],
    ["Available models",caps.data ? (caps.data.classifier ? 1 : 0) : "—",Cpu, "model"],
  ] as const;
  return <>
    <PageTitle title="Research dashboard" subtitle="Review your CT analyses and start a new research case."/>
    <section className="work-banner">
      <div className="work-banner-copy">
        <span className="mini-tag"><FlaskConical size={13}/> Single-slice research</span>
        <h2>Explore an axial CT case.</h2>
        <p>Start with a synthetic scan to try the viewer, examine subtype scores, and build a research report.</p>
        <div className="work-actions"><Link className="button button-primary" href={caps.error ? "/demo" : "/workspace/new?demo=1"}><FlaskConical size={16}/>{caps.error ? "Explore synthetic cases" : "Browse demo cases"}</Link></div>
      </div>
      <figure className="work-banner-scan">
        <div className="banner-scan-frame">
          <img src={fixtures[0].image} width={512} height={512} alt="Axial CT phantom"/>
          <span className="banner-scan-corner" aria-hidden="true"/>
        </div>
        <figcaption><ScanLine size={14}/> Synthetic CT illustration</figcaption>
      </figure>
    </section>
    <nav aria-label="Quick actions" className="workspace-quick-actions">
      <Link href="/workspace/new"><Upload size={20}/><span><strong>Upload CT image</strong><small>Validate a permitted single slice</small></span><ChevronRight size={17}/></Link>
      <Link href="/workspace/cases"><FolderOpen size={20}/><span><strong>Case library</strong><small>Find and compare saved analyses</small></span><ChevronRight size={17}/></Link>
      <Link href="/workspace/reports"><FileText size={20}/><span><strong>Research reports</strong><small>Review results and exports</small></span><ChevronRight size={17}/></Link>
    </nav>
    <div className="stats-grid">{stats.map(([label,value,Icon,tone])=>(
      <div className="stat" data-tone={tone} key={label}>
        <span className="stat-icon"><Icon size={17}/></span><strong>{value}</strong><span>{label}</span>
      </div>
    ))}</div>
    <div className="dashboard-grid">
      <section className="work-panel recent-panel">
        <div className="panel-heading">
          <div><h2>Recent activity</h2><p>Latest saved research cases</p></div>
          <Link className="text-link" href="/workspace/cases">Case library</Link>
        </div>
        {!!records.length && <div className="recent-filter">
          <ChoiceGroup label="Recent case source" value={source} onChange={setSource} options={[
            {value:"all", label:"All"}, {value:"demo", label:"Demos"}, {value:"inference", label:"Uploads"},
          ]}/>
        </div>}
        {cases.loading && !cases.data ? <Loading/> : cases.error ? <Notice kind="error">{cases.error}</Notice> : recent.length ? <CaseTable items={recent} compact/> :
          <Empty title={records.length ? "No cases from this source" : "No research cases yet"}
            detail={records.length ? "Choose another source to see more activity." : "Run a demo or upload a permitted single-slice image."}
            action={!records.length && <Link className="button button-outline" href="/workspace/new">Start an analysis</Link>}/>}
      </section>
      {cases.data && <CaseBreakdown records={records}/>}
    </div>
    <div className="work-grid-two">
      <section className="work-panel feature-info"><Cpu size={19}/><h3>Classifier readiness</h3>
        <p>{caps.data?.classifier ? "A manifest-matched classifier is available." : caps.data?.model_reason || "Waiting for the research backend."}</p>
        <Link className="text-link" href="/workspace/model">Model and evaluation</Link>
      </section>
      <section className="work-panel feature-info"><FileText size={19}/><h3>Research summaries</h3>
        <p>Review structured results and export a PDF or JSON summary for a completed analysis.</p>
        <Link className="text-link" href="/workspace/reports">View reports</Link>
      </section>
    </div>
  </>;
}

function CaseSelection({record, selected, onToggle}:{
  record:CaseRecord; selected:string[]; onToggle?:(id:string)=>void;
}) {
  const checked=selected.includes(record.id);
  return (
    <input type="checkbox" aria-label={`Select ${record.name}`} checked={checked}
      disabled={!record.result || (!checked && selected.length>=2)} onChange={()=>onToggle?.(record.id)}/>
  );
}

function ScanPreview({record}:{record:CaseRecord}) {
  const [unavailable,setUnavailable]=useState(false);
  return (
    <div className="case-scan">
      {record.preview_available && !unavailable ? (
        <img src={api+casePath(record.id)+"/preview"} alt={`${record.name} scan preview`} loading="lazy"
          onError={()=>setUnavailable(true)}/>
      ) : (
        <div className="scan-placeholder"><FileImage size={23}/><span>Preview unavailable</span></div>
      )}
    </div>
  );
}

function CaseGallery({records, selected, onToggle}:{
  records:CaseRecord[]; selected:string[]; onToggle:(id:string)=>void;
}) {
  return (
    <div className="case-gallery">
      {records.map(record=>(
        <article className="case-tile" data-selected={selected.includes(record.id)} key={record.id}>
          <ScanPreview record={record}/>
          <div className="tile-body">
            <div className="tile-header">
              <Link className="case-name" href={`/workspace/cases/${record.id}`}><strong>{record.name}</strong></Link>
              <CaseSelection record={record} selected={selected} onToggle={onToggle}/>
            </div>
            <div className="tile-metadata">
              <CaseStatus record={record}/>
              {record.mode==="demo" && <span className="mini-tag">Demonstration data</span>}
            </div>
            <div className="tile-footer"><span>{dateLabel(record.created_at)}</span><code>{record.id.slice(0,8).toUpperCase()}</code></div>
          </div>
        </article>
      ))}
    </div>
  );
}

function Library() {
  const {cases}=useWorkspace();
  const [query,setQuery]=useState("");
  const [mode,setMode]=useState("all");
  const [status,setStatus]=useState("all");
  const [sort,setSort]=useState("newest");
  const [selected,setSelected]=useState<string[]>([]);
  const [view,setView]=useState<"table"|"gallery">("table");
  const records=cases.data || [];
  const term=query.trim().toLowerCase();
  const filtering=!!term || mode!=="all" || status!=="all";
  const visible=records.filter(item=>
    (mode==="all" || item.mode===mode) && (status==="all" || item.status===status) &&
    `${item.name} ${item.id}`.toLowerCase().includes(term))
    .sort((a,b)=>sort==="name" ? a.name.localeCompare(b.name) : sort==="oldest" ? a.created_at.localeCompare(b.created_at) : b.created_at.localeCompare(a.created_at));
  const eligible=records.filter(record=>record.result);
  const picked=selected.flatMap(id=>eligible.filter(record=>record.id===id));
  const pickedIds=picked.map(record=>record.id);

  function selectCase(id:string) {
    setSelected(current=>{
      const valid=current.filter(value=>eligible.some(record=>record.id===value));
      if (valid.includes(id)) return valid.filter(value=>value!==id);
      return valid.length<2 && eligible.some(record=>record.id===id) ? [...valid,id] : valid;
    });
  }
  function clearFilters() {
    setQuery("");
    setMode("all");
    setStatus("all");
  }
  return <>
    <PageTitle title="Case library" subtitle="Search, filter and compare saved single-slice research cases." action={<NewButton/>}/>
    <section className="work-panel library-panel">
      <div className="table-toolbar library-toolbar">
        <label className="field-with-icon">
          <Search size={16}/><input placeholder="Search by name or ID" aria-label="Search research cases" value={query} onChange={event=>setQuery(event.target.value)}/>
        </label>
        <select aria-label="Filter by source" value={mode} onChange={event=>setMode(event.target.value)}>
          <option value="all">All sources</option><option value="demo">Demo fixtures</option><option value="inference">Research uploads</option>
        </select>
        <select aria-label="Filter by status" value={status} onChange={event=>setStatus(event.target.value)}>
          <option value="all">All statuses</option><option value="completed">Completed</option><option value="validated">Validated</option><option value="failed">Failed</option>
        </select>
        <select aria-label="Sort cases" value={sort} onChange={event=>setSort(event.target.value)}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name</option>
        </select>
        <ChoiceGroup label="Case library view" value={view} onChange={setView} options={[
          {value:"table",label:"List",icon:<List size={15}/>}, {value:"gallery",label:"Gallery",icon:<LayoutGrid size={15}/>},
        ]}/>
      </div>
      {cases.data && <div className="library-info">
        <p role="status">{filtering ? `${visible.length} of ${records.length}` : records.length} {records.length===1 ? "case" : "cases"}</p>
        {filtering ? <button type="button" className="text-button" onClick={clearFilters}>Clear filters</button> :
          !!records.length && <span>Select two completed cases to compare.</span>}
      </div>}
      {cases.loading && !cases.data ? <Loading/> : cases.error ? <Notice kind="error">{cases.error}</Notice> :
        visible.length ? view==="table" ? <CaseTable items={visible} selecting selected={pickedIds} toggle={selectCase}/> :
          <CaseGallery records={visible} selected={pickedIds} onToggle={selectCase}/> :
        <Empty title={records.length ? "No matching cases" : "Your case library is empty"}
          detail={records.length ? "Adjust the search or filters to see more cases." : "Saved cases appear after starting a demonstration or validating an upload."}
          action={!records.length && <NewButton/>}/>}
    </section>
    {picked.length>0 && (
      <section className="compare-tray" aria-label="Selected cases">
        <div className="tray-title"><ArrowLeftRight size={18}/><strong>Compare cases</strong><span>{picked.length} of 2 selected</span></div>
        <div className="tray-items">{picked.map(record=>(
          <button type="button" key={record.id} title={`Remove ${record.name}`} aria-label={`Remove ${record.name} from comparison`}
            onClick={()=>selectCase(record.id)}><span>{record.name}</span><X size={14}/></button>
        ))}</div>
        {picked.length===2 && <Link className="button button-primary button-small" href={`/workspace/compare?ids=${picked.map(record=>record.id).join(",")}`}>Compare selected</Link>}
      </section>
    )}
  </>;
}

export function ScoreRows({result}:{result:Result}) {
  return <div className="result-rows">{result.subtype_predictions.map(row=><div className="result-row" key={row.label}>
    <div className="result-row-heading"><div><b>{row.label}</b><span>{row.name}</span></div><strong>{row.score===null ? "—" : row.score.toFixed(3)}</strong></div>
    <div className="score-track">{row.score!==null && <i className={row.decision==="above_threshold" ? "flagged" : ""} style={{width:`${row.score * 100}%`}}/>}{row.threshold!==null && <em style={{left:`${row.threshold*100}%`}}/>}</div>
    <div className="score-note"><span>{row.decision==="above_threshold" ? "Above threshold" : row.decision==="below_threshold" ? "Below threshold" : "Threshold unavailable"}</span><span>{row.threshold===null ? "—" : `Threshold ${row.threshold.toFixed(2)}`}</span></div>
  </div>)}</div>;
}

function ScoreMatrix({pair}:{pair:[CaseRecord, CaseRecord]}) {
  return (
    <section className="work-panel score-matrix" aria-labelledby="matrix-title">
      <div className="panel-heading"><div><h2 id="matrix-title">Subtype scores</h2><p>Scores and thresholds reported by each analysis</p></div><ChartNoAxesCombined size={20}/></div>
      <div className="table-scroll">
        <table className="work-table">
          <thead><tr><th scope="col">Subtype</th>{pair.map(record=><th scope="col" key={record.id}>{record.name}</th>)}</tr></thead>
          <tbody>{labels.map(label=>(
            <tr key={label}>
              <th scope="row"><strong>{label}</strong><span>{subtypes.find(item=>item.id===label)?.name}</span></th>
              {pair.map(record=>{
                const row=record.result?.subtype_predictions.find(item=>item.label===label);
                return <td key={record.id} data-decision={row?.decision}>
                  <strong>{row?.score?.toFixed(3) ?? "—"}</strong>
                  <span>{row?.threshold==null ? "Threshold unavailable" : `Threshold ${row.threshold.toFixed(2)}`}</span>
                  <span>{row?.decision==="above_threshold" ? "Above threshold" : row?.decision==="below_threshold" ? "Below threshold" : "Decision unavailable"}</span>
                </td>;
              })}
            </tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}

function Comparison({initial}:{initial?:string}) {
  const {cases}=useWorkspace();
  const [ids,setIds]=useState<[string,string]>(()=>{
    const [first,second]=(initial ?? "").split(",");
    return [first || "", second && second!==first ? second : ""];
  });
  const [view,setView]=useState<"images"|"scores">("images");
  const entries=(cases.data || []).filter(item=>item.result);
  const first=entries.find(item=>item.id===ids[0]);
  const second=entries.find(item=>item.id===ids[1]);
  const both=!!first && !!second;
  const showMatrix=view==="scores" && both;
  return <>
    <PageTitle title="Compare analyses" subtitle="Review two saved model outputs side by side at the single-slice level."/>
    {cases.error && <Notice kind="error">{cases.error}</Notice>}
    <div className="work-panel comparison-toolbar">
      <ChoiceGroup label="Comparison view" value={showMatrix ? "scores" : "images"} onChange={setView} disabled={!both}
        options={[{value:"images",label:"Scan previews",icon:<ScanLine size={15}/>},{value:"scores",label:"Score matrix",icon:<ChartNoAxesCombined size={15}/>}]}/>
      <button type="button" className="button button-outline button-small" disabled={!both}
        onClick={()=>setIds(([left,right])=>[right,left])}><ArrowLeftRight size={15}/> Swap cases</button>
    </div>
    <div className="work-grid-two compare-work">
      {[first,second].map((item,i)=>(
        <section key={i} className="work-panel compare-case">
          <label className="form-label compare-picker">
            <span>Research case {i+1}</span>
            <select aria-label={`Research case ${i+1}`} value={ids[i]}
              onChange={event=>setIds(i===0 ? [event.target.value,ids[1]] : [ids[0],event.target.value])}>
              <option value="">Select a completed case</option>
              {entries.map(option=>(
                <option key={option.id} disabled={option.id===ids[1-i]} value={option.id}>{option.name} · {option.id.slice(0,6)}</option>
              ))}
            </select>
          </label>
          {item?.result ? <>
            {item.mode==="demo" && <span className="mini-tag">Demonstration data</span>}
            {!showMatrix && <ScanPreview record={item} key={item.id}/>}
            <div className={`model-flag ${item.result.overall_status}`}><Activity size={16}/>{overallText[item.result.overall_status]}</div>
            {!showMatrix && <ScoreRows result={item.result}/>}
            <div className="comparison-provenance">
              <p>{item.result.model.version} · {item.result.calibration_status}</p>
              <Link className="text-link" href={`/workspace/cases/${item.id}`}>Open analysis</Link>
            </div>
          </> : <Empty title="Select an analysis" detail={entries.length ? "Choose a saved case to display its subtype scores." : "Run a demo analysis to add a case."}/>}
        </section>
      ))}
    </div>
    {showMatrix && <ScoreMatrix pair={[first,second]}/>}
    <Notice>Differences reflect separate research outputs. Clinical progression requires dedicated study-level methods.</Notice>
  </>;
}

function Reports() {
  const {cases}=useWorkspace();
  const [query,setQuery]=useState("");
  const [review,setReview]=useState("all");
  const term=query.trim().toLowerCase();
  const reports=(cases.data || []).flatMap(record=>record.report ? [{record,report:record.report}] : [])
    .sort((left,right)=>right.report.created_at.localeCompare(left.report.created_at));
  const visible=reports.filter(({record,report})=>
    `${record.name} ${record.id}`.toLowerCase().includes(term) && (review==="all" || review===report.review_status));
  return <>
    <PageTitle title="Research reports" subtitle="Open and export structured summaries from completed analyses."/>
    {cases.loading && !cases.data ? <Loading/> : cases.error ? <Notice kind="error">{cases.error}</Notice> : reports.length ? <>
      <div className="work-panel table-toolbar report-toolbar">
        <label className="field-with-icon"><Search size={16}/><input aria-label="Search reports" placeholder="Search by case name or ID"
          value={query} onChange={event=>setQuery(event.target.value)}/></label>
        <select aria-label="Filter by review status" value={review} onChange={event=>setReview(event.target.value)}>
          <option value="all">All review statuses</option>
          <option value="Pending review">Pending review</option>
          <option value="Marked reviewed">Marked reviewed</option>
        </select>
        <p role="status">{visible.length} {visible.length===1 ? "report" : "reports"}</p>
      </div>
      {visible.length ? <div className="report-cards">{visible.map(({record,report})=>(
        <article className="work-panel report-card" key={record.id}>
          <div className="report-card-heading">
            <span className="report-card-icon"><FileText size={22}/></span>
            <div>
              <h2><Link className="case-name" href={`/workspace/cases/${record.id}#report`}>{record.name}</Link></h2>
              <p>{dateLabel(report.created_at)}</p>
            </div>
          </div>
          <div className="report-card-meta">
            <span className="review-status" data-reviewed={report.review_status==="Marked reviewed"}>{report.review_status}</span>
            {report.mode==="demo" && <span className="mini-tag">Demonstration data</span>}
          </div>
          <details className="report-excerpt">
            <summary>Preview summary <ChevronDown size={15}/></summary>
            <p>{report.summary}</p>
          </details>
          <div className="report-card-actions">
            <a className="button button-outline button-small" href={api+casePath(record.id)+"/report/pdf"} download><Download size={14}/> PDF</a>
            <a className="button button-outline button-small" href={api+casePath(record.id)+"/report/json"} download><Download size={14}/> JSON</a>
          </div>
        </article>
      ))}</div> : <section className="work-panel"><Empty title="No matching reports" detail="Change your search or review status filter."/></section>}
    </> : <section className="work-panel"><Empty title="No research reports yet"
      detail="Open a completed case and generate a summary in its report tab." action={<Link className="button button-outline" href="/workspace/cases">Open case library</Link>}/></section>}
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

export function WorkspacePage({page,id,initialDemo,ids}:{page:string;id?:string;initialDemo?:string;ids?:string}) {
  switch(page) {
    case "new": return <NewAnalysis key={initialDemo ?? "upload"} initialDemo={initialDemo}/>;
    case "cases": return <Library/>;
    case "case": return <AnalysisPage key={id} id={id!}/>;
    case "compare": return <Comparison key={ids ?? "empty"} initial={ids}/>;
    case "reports": return <Reports/>;
    case "model": return <EvaluationPage/>;
    case "settings": return <Settings/>;
    default: return <Overview/>;
  }
}
