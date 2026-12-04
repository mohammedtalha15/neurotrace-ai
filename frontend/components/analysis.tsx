"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect,useRef,useState,type CSSProperties,type KeyboardEvent,type PointerEvent } from "react";
import { z } from "zod";
import {
  Activity, CircleCheck, Contrast, Copy, Cpu, Crosshair, Download, FileImage, FileText, FlaskConical, Keyboard,
  Layers3, Maximize, Minus, Plus, RotateCcw, ScanLine, SlidersHorizontal, Terminal, Trash2, Upload, X,
} from "lucide-react";
import {
  api, Case, casePath, DemoCases, errorText, isRunning, Job, JobStatus, json, labels, overallText, Report,
  request, statusText, dateLabel, type CaseRecord, type Label, type Result,
} from "@/lib/api";
import { Loading, Notice, PageTitle, ScoreRows, useResource, useWorkspace } from "@/components/workspace";
import { ChoiceGroup } from "@/components/choice-group";
import { Tooltip, TooltipProvider } from "@/components/ui/tooltip";

const accepted = ".dcm,.dicom,.png,.jpg,.jpeg,application/dicom,image/png,image/jpeg";
const sizeLimit = 12*1024*1024;
const uploadText=["Select input","Validate and preview","Confirm scope","Run analysis","Inspect results"];

async function start(id:string) {
  return request(casePath(id)+"/analyse",Job,{method:"POST"});
}

export function NewAnalysis({initialDemo}:{initialDemo?:string}) {
  const {caps,cases}=useWorkspace();
  const demo=useResource("/demo/cases",DemoCases);
  const router=useRouter();
  const [mode,setMode]=useState<"upload"|"demo">(initialDemo ? "demo" : "upload");
  const [file,setFile]=useState<File>();
  const [acceptedPolicy,setAcceptedPolicy]=useState(false);
  const [busy,setBusy]=useState("");
  const [error,setError]=useState("");
  const [validated,setValidated]=useState<CaseRecord>();
  const [drag,setDrag]=useState(false);
  const [demoSelected,setDemoSelected]=useState(initialDemo ?? "");
  const input=useRef<HTMLInputElement>(null);
  const newId=useRef<string | undefined>(undefined);
  const uploadReady=!!caps.data && !caps.error;

  function selectAnother() {
    newId.current = undefined;
    setValidated(undefined);
    setFile(undefined);
    setError("");
  }

  function select(candidate?:File) {
    if (!candidate || busy) return;
    setError("");
    setFile(undefined);
    setValidated(undefined);
    if(candidate.size>sizeLimit || !candidate.size) return setError("Select a non-empty file no larger than 12 MiB.");
    if(!/\.(dcm|dicom|png|jpe?g)$/i.test(candidate.name) && !["application/dicom","image/png","image/jpeg"].includes(candidate.type)){
      return setError("Select a single DICOM, PNG or JPEG image.");
    }
    setFile(candidate);
  }
  async function validate() {
    if(!file || !acceptedPolicy || !uploadReady || busy) return;
    setBusy("Uploading and validating input");
    setError("");
    try {
      if (!newId.current) {
        newId.current=(await request("/cases",Case,json("POST",{research_consent:true}))).id;
      }
      const result=await request(casePath(newId.current)+"/upload",Case,{
        method:"POST",headers:{"Content-Type":"application/octet-stream"},body:file,
      });
      setValidated(result);
      void cases.refresh();
    } catch(err) {setError(errorText(err));}
    finally {setBusy("");}
  }
  async function run() {
    setError("");
    setBusy("Starting analysis");
    try {
      const id=mode==="demo" ? (await request("/cases",Case,json("POST",{demo_id:demoSelected}))).id : validated!.id;
      await start(id);
      void cases.refresh();
      router.push(`/workspace/cases/${id}`);
    } catch(err) {setError(errorText(err));}
    finally {setBusy("");}
  }
  const steps = mode === "demo" ? ["Select a phantom", "Run analysis", "Inspect results"] : uploadText;
  const current = busy === "Starting analysis" ? (mode === "demo" ? 1 : 3)
    : mode === "demo" ? 0 : validated ? 2 : file ? 1 : 0;

  function selectMode(next:"upload" | "demo") {
    setMode(next);
    setError("");
  }
  const actualSupported=!!(validated?.input_metadata && caps.data?.formats.includes(validated.input_metadata.format));
  return <>
    <PageTitle title="New CT analysis" subtitle="Validate a research image or explore a labeled synthetic case."/>
    <div className="analysis-stepper" data-mode={mode} aria-label="Analysis workflow">
      {steps.map((step,i)=><div key={step} aria-current={i===current ? "step" : undefined}
        className={i===current ? "active" : i<current ? "done" : ""}><span>{i<current ? <CircleCheck size={16}/> : i+1}</span>{step}</div>)}
    </div>
    <div className="analysis-new-grid">
      <section className="work-panel upload-panel">
        <ChoiceGroup label="Input mode" value={mode} onChange={selectMode} disabled={!!busy} options={[
          {value:"upload", label:"Upload image", icon:<Upload size={15}/>},
          {value:"demo", label:"Demo cases", icon:<FlaskConical size={15}/>},
        ]}/>
        {mode==="upload" ? <>
          {!validated ? <>
            <div className={`drop-zone ${drag ? "dragover" : ""}`}
              onDragOver={e=>{e.preventDefault();setDrag(true);}}
              onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);if(e.dataTransfer.files.length!==1){setError("Select exactly one image.");return;}select(e.dataTransfer.files[0]);}}>
              <div className="empty-icon"><Upload size={23}/></div><h2>Drop a CT image here</h2><p>Single-slice DICOM, PNG or JPEG · up to 12 MiB</p>
              <input className="sr-only" aria-label="Upload CT image" tabIndex={-1} ref={input} type="file" accept={accepted} onChange={e=>{select(e.target.files?.[0]);e.target.value="";}}/>
              <button className="button button-outline" disabled={!!busy} onClick={()=>input.current?.click()}>Browse files</button>
            </div>
            {file && <div className="selected-file"><FileImage size={18}/><div><strong>{file.name}</strong><p className="small">{(file.size/1024).toFixed(1)} KiB</p></div><button className="icon-button" disabled={!!busy} aria-label="Remove selected file" onClick={()=>setFile(undefined)}><X size={16}/></button></div>}
            <label className="check-label"><input type="checkbox" checked={acceptedPolicy} disabled={!!busy} onChange={e=>setAcceptedPolicy(e.target.checked)}/> I have permission to use this research image and have removed identifying information, including burned-in text.</label>
            <button className="button button-primary" onClick={()=>void validate()} disabled={!file || !acceptedPolicy || !uploadReady || !!busy}>Validate and preview</button>
          </> : <>
            <div className="upload-preview"><img src={api+casePath(validated.id)+"/preview"} alt="Validated image preview"/></div>
            <div className="validation-info"><div><h2>{validated.input_metadata?.format} image validated</h2><p>{validated.input_metadata?.width} × {validated.input_metadata?.height} px · {file?.name}</p></div><button className="button button-outline button-small" disabled={!!busy} onClick={selectAnother}>Select another</button></div>
            {validated.quality_flags.map(flag=><p className="small validation-note" key={flag}>{flag}</p>)}
            <div className="work-actions"><Link className="button button-outline" href={`/workspace/cases/${validated.id}`}>Open image in viewer</Link>
              <button className="button button-primary" disabled={!!busy || !uploadReady || !caps.data?.classifier || !actualSupported} onClick={()=>void run()}>Run analysis</button></div>
            {!caps.data?.classifier ? <Notice>{caps.data?.model_reason || "Classifier availability could not be confirmed."}</Notice> :
              !actualSupported && <Notice>This format is available for preview. Select a format supported by the loaded model to run inference.</Notice>}
          </>}
        </> : <>
          <h2>Choose an axial phantom</h2><p className="demo-intro">Explore fixed subtype scores on an original synthetic CT illustration.</p>
          {demo.loading && !demo.data ? <Loading/> : demo.error ? <Notice kind="warning">Saved demo cases need the research API. <Link className="text-link" href={{pathname:"/demo",query:demoSelected ? {case:demoSelected} : {}}}>Preview the synthetic case</Link> <button className="inline-button" onClick={()=>void demo.refresh()}>Retry loading cases</button></Notice> :
            <div className="fixture-list">{demo.data?.map(item=><button className="fixture" key={item.id} aria-pressed={demoSelected===item.id} disabled={!!busy} onClick={()=>setDemoSelected(item.id)}>
              <img src={item.image} alt=""/><span><strong>{item.name}</strong><small>{item.description}</small></span>{demoSelected===item.id && <CircleCheck size={19}/>}
            </button>)}</div>}
          <button className="button button-primary" disabled={!demoSelected || !demo.data || !!demo.error || !!busy} onClick={()=>void run()}>Run demo analysis</button>
        </>}
        {busy && <div className="working-text" role="status"><span className="loading-marker"/>{busy}…</div>}
        {error && <Notice kind="error">{error}</Notice>}
      </section>
      <aside className="work-panel new-spec"><ScanLine size={23}/><h2>Analysis scope</h2>
        <dl className="metadata"><div><dt>Prediction unit</dt><dd>Single slice</dd></div><div><dt>Mode</dt><dd>{mode==="demo" ? "Demonstration data" : "Research input"}</dd></div>
          <div><dt>Classifier</dt><dd>{mode==="demo" ? "Fixture v1" : caps.data?.classifier ? "ResNet-18 ready" : "Unavailable"}</dd></div>
          <div><dt>Output labels</dt><dd>EDH · IPH · IVH · SAH · SDH</dd></div></dl>
        <p>{mode==="demo" ? "This demo uses predefined scores. The analysis includes a research summary export and, where available, an illustrative overlay." : "The server previews validated images. Inference requires an eligible input and a SHA-256 verified research checkpoint."}</p>
        <Link href="/workspace/model" className="text-link">Model and evaluation</Link>
      </aside>
    </div>
  </>;
}

function DisplayRange({label, value, min, max, onChange}:{
  label:string; value:number; min:number; max:number; onChange:(value:number)=>void;
}) {
  return (
    <label className="display-range">
      <span>{label}</span>
      <input type="range" min={min} max={max} value={value} aria-valuetext={`${value}%`}
        onChange={event=>onChange(Number(event.target.value))}
        style={{"--filled":`${100 * (value - min) / (max - min)}%`} as CSSProperties}/>
      <span className="range-reading" aria-hidden="true">{value}%</span>
    </label>
  );
}

const windows = {
  Brain:[40,80],
  Subdural:[80,200],
  "Soft tissue":[40,380],
} as const;

function Viewer({record,label,layer,setLayer}:{record:CaseRecord;label:Label;layer:"original"|"overlay"|"split";setLayer:(value:"original"|"overlay"|"split")=>void}) {
  const [zoom,setZoom]=useState(1);
  const [offset,setOffset]=useState([0,0] as [number,number]);
  const [brightness,setBrightness]=useState(100);
  const [contrast,setContrast]=useState(100);
  const [invert,setInvert]=useState(false);
  const [centerGuide,setCenterGuide]=useState(false);
  const [panning,setPanning]=useState(false);
  const [opacity,setOpacity]=useState(75);
  const [split,setSplit]=useState(53);
  const [preset,setPreset]=useState<keyof typeof windows>("Brain");
  const [imageFailed,setImageFailed]=useState(false);
  const [overlayFailed,setOverlayFailed]=useState(false);
  const dragging=useRef<[number,number,number,number] | null>(null);
  const panFrame=useRef<number | null>(null);
  const nextOffset=useRef<[number,number] | null>(null);
  const fullscreen=useRef<HTMLDivElement>(null);
  const [fullError,setFullError]=useState("");
  const path=api+casePath(record.id);
  const meta=record.input_metadata;
  const available=!!record.result?.explanations.includes(label);
  const orientation=meta?.orientation;
  const aligned=meta?.format==="DICOM" && orientation && orientation.length===6 &&
    Math.abs(orientation[0])>=.99 && Math.abs(orientation[1])<=.05 && Math.abs(orientation[2])<=.05 &&
    Math.abs(orientation[3])<=.05 && Math.abs(orientation[4])>=.99 && Math.abs(orientation[5])<=.05;
  const source=path+"/preview"+(meta?.hu_available ? `?center=${windows[preset][0]}&width=${windows[preset][1]}` : "");
  useEffect(()=>{setImageFailed(false);},[source]);
  useEffect(()=>{setOverlayFailed(false);},[label,available]);
  function magnify(delta:number) {setZoom(value=>Math.min(4,Math.max(.5,Math.round((value+delta)*100)/100)));}
  function fit() {setZoom(1);setOffset([0,0]);}
  useEffect(()=>()=>{if(panFrame.current!==null)cancelAnimationFrame(panFrame.current);},[]);
  function reset() {
    fit();
    setBrightness(100);setContrast(100);setInvert(false);setPreset("Brain");
    setOpacity(75);setSplit(53);setCenterGuide(false);
  }
  function keyboard(e:KeyboardEvent<HTMLDivElement>) {
    const move:Record<string,[number,number]>={ArrowUp:[0,-12],ArrowDown:[0,12],ArrowLeft:[-12,0],ArrowRight:[12,0]};
    if (e.key in move) {e.preventDefault();setOffset(([x,y])=>[x+move[e.key][0],y+move[e.key][1]]);}
    if (e.key==="+" || e.key==="=") {e.preventDefault();magnify(.2);}
    if (e.key==="-") {e.preventDefault();magnify(-.2);}
    if (e.key==="0") {e.preventDefault();reset();}
  }
  function panStart(e:PointerEvent<HTMLDivElement>) {
    if(!record.preview_available || imageFailed || e.button!==0 || (e.pointerType==="touch" && zoom<=1)) return;
    dragging.current=[e.clientX,e.clientY,...offset];
    setPanning(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function pan(e:PointerEvent<HTMLDivElement>) {
    if(!dragging.current) return;
    const [x,y,ox,oy]=dragging.current;
    nextOffset.current=[ox+e.clientX-x,oy+e.clientY-y];
    if(panFrame.current === null) {
      panFrame.current=requestAnimationFrame(()=>{
        if(nextOffset.current) setOffset(nextOffset.current);
        panFrame.current=null;
        nextOffset.current=null;
      });
    }
  }
  function panEnd() {
    if(!dragging.current) return;
    if(panFrame.current!==null) cancelAnimationFrame(panFrame.current);
    if(nextOffset.current) setOffset(nextOffset.current);
    panFrame.current=null;
    nextOffset.current=null;
    dragging.current=null;
    setPanning(false);
  }
  async function toggleFullscreen() {
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else await fullscreen.current?.requestFullscreen();
    } catch {setFullError("Fullscreen is unavailable in this browser.");}
  }
  return <div className="case-viewer" ref={fullscreen}>
    <div className="viewport-toolbar"><div><ScanLine size={17}/><strong>CT viewer</strong></div>
      <div className="viewer-controls"><TooltipProvider delayDuration={280}>
        <Tooltip label="Zoom out"><button className="icon-button" aria-label="Zoom out" onClick={()=>magnify(-.2)}><Minus size={15}/></button></Tooltip>
        <output aria-label="Zoom level">{Math.round(zoom*100)}%</output>
        <Tooltip label="Zoom in"><button className="icon-button" aria-label="Zoom in" onClick={()=>magnify(.2)}><Plus size={15}/></button></Tooltip>
        <Tooltip label="Fit to viewport"><button className="icon-button" aria-label="Fit to viewport" onClick={fit}><ScanLine size={15}/></button></Tooltip>
        <Tooltip label="Invert display"><button className="icon-button" aria-label="Invert display" aria-pressed={invert} onClick={()=>setInvert(!invert)}><Contrast size={15}/></button></Tooltip>
        <Tooltip label="Toggle center guide"><button className="icon-button" aria-label="Toggle center guide" aria-pressed={centerGuide}
          onClick={()=>setCenterGuide(!centerGuide)}><Crosshair size={15}/></button></Tooltip>
        <Tooltip label="Reset view"><button className="icon-button" aria-label="Reset view" onClick={reset}><RotateCcw size={15}/></button></Tooltip>
        <Tooltip label="Toggle fullscreen"><button className="icon-button" aria-label="Toggle fullscreen" onClick={()=>void toggleFullscreen()}><Maximize size={15}/></button></Tooltip>
      </TooltipProvider></div></div>
    <div className="viewport-screen" data-panning={panning} data-preview={record.preview_available && !imageFailed} role="region" aria-label="CT image viewport, use plus and minus to zoom, arrow keys to pan" tabIndex={0}
      style={{touchAction:zoom>1 ? "none" : "pan-y"}} onKeyDown={keyboard} onPointerDown={panStart} onPointerMove={pan} onPointerUp={panEnd} onPointerCancel={panEnd} onLostPointerCapture={panEnd}>
      <div className="viewer-top-meta"><span>SINGLE SLICE · {meta?.format || "INPUT PENDING"}</span><span>{meta ? `${meta.width} × ${meta.height}` : ""}</span></div>
      <div className="scan-corner a"/><div className="scan-corner b"/><div className="scan-corner c"/><div className="scan-corner d"/>
      {aligned && orientation && <div className="orientation-markers" aria-label="Orientation derived from DICOM metadata"><span>{orientation[0]>0 ? "R" : "L"}</span><span>{orientation[0]>0 ? "L" : "R"}</span></div>}
      {record.preview_available && !imageFailed && meta ? <div className="viewport-image" style={{
        "--image-ratio":meta.width/meta.height,
        aspectRatio:`${meta.width} / ${meta.height}`,
        transform:`translate(${offset[0]}px,${offset[1]}px) scale(${zoom})`,
      } as CSSProperties}>
        <img src={source} alt={record.mode==="demo" ? "Synthetic axial CT illustration" : "Validated CT image preview"} draggable={false} onError={()=>setImageFailed(true)}
          style={{filter:`brightness(${brightness}%) contrast(${contrast}%) invert(${invert ? 100 : 0}%)`}}/>
        {layer!=="original" && available && !overlayFailed && <img className="heat-layer" src={path+`/explanations/${label}`} alt={record.mode==="demo" ? "Illustrative heatmap" : "Class-specific Grad-CAM overlay"}
          draggable={false} onError={()=>setOverlayFailed(true)} style={{opacity:opacity/100,clipPath:layer==="split" ? `inset(0 ${100-split}% 0 0)` : undefined}}/>}
        {layer==="split" && available && !overlayFailed && <i className="compare-line" style={{left:`${split}%`}}/>}
      </div> : <div className="viewer-missing"><FileImage size={31}/><p>{record.status==="created" ? "Waiting for the selected input" : "Image preview unavailable"}</p></div>}
      {centerGuide && record.preview_available && !imageFailed && <div className="viewer-center-guide" aria-hidden="true"/>}
      <div className="viewer-bottom-meta"><span>{record.mode==="demo" ? "SYNTHETIC ILLUSTRATION" : meta?.hu_available ? `${preset.toUpperCase()} · C ${windows[preset][0]} / W ${windows[preset][1]}` : "EXPORTED IMAGE"}</span><span>{meta?.slice_position ? `Z ${meta.slice_position[2].toFixed(1)} mm` : "SLICE 1 / 1"}</span></div>
    </div>
    <div className="viewport-settings">
      <div className="view-settings-heading">
        <span><SlidersHorizontal size={15}/> Display adjustments</span>
        <details className="viewer-shortcuts">
          <summary title="Viewer shortcuts" aria-label="Viewer shortcuts"><Keyboard size={16}/></summary>
          <div className="shortcut-list">
            <span><kbd>+</kbd><kbd>−</kbd> Zoom</span>
            <span><kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> Pan</span>
            <span><kbd>0</kbd> Reset view</span>
          </div>
        </details>
      </div>
      <DisplayRange label="Brightness" value={brightness} min={50} max={160} onChange={setBrightness}/>
      <DisplayRange label="Contrast" value={contrast} min={55} max={175} onChange={setContrast}/>
      {meta?.hu_available && <label className="view-window">Window <select value={preset} onChange={e=>setPreset(e.target.value as keyof typeof windows)}>{Object.keys(windows).map(name=><option key={name}>{name}</option>)}</select></label>}
      {available && (
        <div className="overlay-adjustments">
          <button className="button button-outline button-small" aria-pressed={layer!=="original"}
            onClick={()=>setLayer(layer==="original" ? "overlay" : "original")}><Layers3 size={14}/> {layer==="original" ? "Show overlay" : "Hide overlay"}</button>
          {layer!=="original" && <DisplayRange label="Opacity" value={opacity} min={0} max={100} onChange={setOpacity}/>}
          {layer==="split" && <DisplayRange label="Split" value={split} min={0} max={100} onChange={setSplit}/>}
        </div>
      )}
    </div>
    {(overlayFailed || fullError) && <Notice kind="warning">{overlayFailed ? "The overlay image is unavailable." : fullError}</Notice>}
  </div>;
}

function ResultsPanel({result}:{result:Result}) {
  return <aside className="work-panel results-panel">
    <div className="results-heading"><div><h2>Analysis results</h2><p>{result.subtype_predictions.length} independent subtype scores</p></div><Activity size={20}/></div>
    <div className={`model-flag ${result.overall_status}`}><Activity size={17}/>{overallText[result.overall_status]}</div>
    <ScoreRows result={result}/>
    <details className="result-provenance" open>
      <summary>Model and provenance</summary>
      <dl className="metadata">
      <div><dt>Model</dt><dd>{result.model.version}</dd></div><div><dt>Scope</dt><dd>Single slice</dd></div>
      <div><dt>Calibration</dt><dd>{result.calibration_status}</dd></div><div><dt>Thresholds</dt><dd>{result.model.threshold_status.replaceAll("_"," ")}</dd></div>
      <div><dt>Device</dt><dd>{result.model.device || "Fixture playback"}</dd></div>
      <div><dt>Preprocessing</dt><dd>{result.preprocessing}</dd></div><div><dt>Processing</dt><dd>{result.processing_duration_ms.toFixed(2)} ms</dd></div>
      </dl>
    </details>
  </aside>;
}

export function AnalysisPage({id}:{id:string}) {
  const resource=useResource(casePath(id),Case);
  const {caps,cases}=useWorkspace();
  const router=useRouter();
  const record=resource.data;
  const [tab,setTab]=useState("explanation");
  const [label,setLabel]=useState<Label>("IPH");
  const [layer,setLayer]=useState<"original"|"overlay"|"split">("original");
  const [busy,setBusy]=useState("");
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const [assisted,setAssisted]=useState(false);
  const [reviewed,setReviewed]=useState<boolean>();
  const [renaming,setRenaming]=useState(false);
  const [name,setName]=useState("");
  const deleteDialog=useRef<HTMLDialogElement>(null);
  const running=!!record && isRunning(record.status);
  const currentJob=record?.job_id;
  const refresh=resource.refresh;
  const refreshCases=cases.refresh;

  useEffect(()=>{if(window.location.hash==="#report")setTab("report");},[]);
  useEffect(() => {
    if (record?.id && tab === "report" && window.location.hash === "#report") {
      document.getElementById("report")?.scrollIntoView({ block: "start" });
    }
  }, [record?.id, tab]);
  useEffect(()=>{
    if(!running || !currentJob)return;
    const controller=new AbortController();
    let timer:ReturnType<typeof setTimeout>;
    const poll=async()=>{
      try{
        const job=await request(`/jobs/${currentJob}`,JobStatus,{signal:controller.signal});
        if(!isRunning(job.status)){await refresh(controller.signal);void refreshCases();return;}
        resource.setData(old=>old ? {...old,status:job.status,trace:job.trace} : old);
      }catch(err){if(!controller.signal.aborted)setError(errorText(err));}
      if(!controller.signal.aborted)timer=setTimeout(poll,550);
    };
    void poll();
    return ()=>{controller.abort();clearTimeout(timer);};
  },[running,currentJob,refresh,refreshCases,resource.setData]);

  async function operation(title:string,callback:()=>Promise<void>) {
    setError("");setMessage("");setBusy(title);
    try{await callback();}catch(err){setError(errorText(err));}finally{setBusy("");}
  }

  if(!record) return <><PageTitle title="Research case" subtitle="Single-slice analysis workspace."/>
    {resource.error ? <Notice kind="error">{resource.error} <Link href="/workspace/cases" className="text-link">Back to case library</Link></Notice> : <Loading/>}</>;
  const analysis=record.result;
  const canRun=record.mode==="demo" || (record.preview_available && !!record.input_metadata && caps.data?.formats.includes(record.input_metadata.format));
  const explained=analysis?.explanations.includes(label);

  const report=record.report;
  const markedReviewed=reviewed ?? (report?.review_status === "Marked reviewed");

  return <div className="case-detail" data-print-report={tab==="report" && !!report}>
    <div className="case-back"><Link href="/workspace/cases" className="text-link">Case library</Link>{record.mode==="demo" && <span className="mini-tag"><FlaskConical size={12}/> Demonstration data</span>}</div>
    <PageTitle title={record.name} subtitle={`Single-slice analysis · Case ${id.slice(0,8).toUpperCase()} · ${dateLabel(record.created_at)}`} action={<div className="work-actions">
      <button className="button button-outline button-small" disabled={!!busy || running} onClick={()=>{setName(record.name);setRenaming(!renaming);}}>Rename</button>
      <button className="icon-button delete-case" disabled={!!busy || running} aria-label="Delete case" title="Delete case" onClick={()=>deleteDialog.current?.showModal()}><Trash2 size={16}/></button>
    </div>}/>
    {renaming && <form className="rename-case" onSubmit={e=>{e.preventDefault();void operation("Saving name",async()=>{
      const updated=await request(casePath(id),Case,json("PATCH",{name}));resource.setData(updated);setRenaming(false);void cases.refresh();
    });}}><label className="form-label">Research case name<input maxLength={100} required value={name} onChange={e=>setName(e.target.value)}/></label><button className="button button-primary button-small" disabled={!!busy}>Save name</button></form>}
    {error && <Notice kind="error">{error}</Notice>}
    {busy && <div className="working-text" role="status"><span className="loading-marker"/>{busy}…</div>}
    {record.error && <Notice kind="error">{record.error}</Notice>}
    {message && <div className="working-text" role="status"><CircleCheck size={16}/>{message}</div>}
    {running && <div className="processing-panel" role="status"><span className="loading-marker"/><div><strong>{statusText[record.status]}</strong><p>{record.trace.at(-1)?.detail || "Starting analysis"}</p></div></div>}
    {record.quality_flags.length>0 && <Notice kind="warning">{record.quality_flags.join(" ")}</Notice>}
    <div className="case-grid">
      <aside className="slice-nav work-panel"><h2>Slice</h2><div className="slice-thumb">{record.preview_available ? <img src={api+casePath(id)+"/preview"} alt="Selected single slice"/> : <FileImage size={18}/>}</div><span>1 / 1</span><span>{record.input_metadata?.format || "Pending"}</span></aside>
      <Viewer record={record} label={label} layer={layer} setLayer={setLayer}/>
      {analysis ? <ResultsPanel result={analysis}/> : <aside className="work-panel results-panel"><h2>Analysis results</h2><div className="model-flag"><Cpu size={16}/>{running ? statusText[record.status] : record.mode==="inference" && !caps.data?.classifier ? "Model unavailable" : "Awaiting analysis"}</div>
        <p>{record.mode==="inference" && !caps.data?.classifier ? caps.data?.model_reason : "Scores are available after processing the selected input."}</p>
        {!running && <button className="button button-primary" disabled={!canRun || !!busy} onClick={()=>void operation("Starting analysis",async()=>{await start(id);await resource.refresh();})}>{record.status==="failed" ? "Retry analysis" : "Run analysis"}</button>}</aside>}
    </div>
    <section className="work-panel case-extra">
      <div className="tabs" aria-label="Analysis details">
        <button aria-pressed={tab==="explanation"} onClick={()=>setTab("explanation")}><Layers3 size={15}/> Explanations</button>
        <button aria-pressed={tab==="report"} onClick={()=>setTab("report")}><FileText size={15}/> Research report</button>
        <button aria-pressed={tab==="trace"} onClick={()=>setTab("trace")}><Terminal size={15}/> Analysis trace</button>
      </div>
      {tab==="explanation" && <div className="detail-content">
        <h2>{record.mode==="demo" ? "Demonstration overlay" : "Class-specific Grad-CAM"}</h2>
        <p>{record.mode==="demo" ? "The synthetic overlay illustrates the viewer. It is independent of model execution." :
          "Highlighted regions influenced this model output. Localization and hemorrhage boundaries require separate validation."}</p>
        <div className="work-actions"><label className="form-label">Subtype <select value={label} onChange={e=>{setLabel(e.target.value as Label);setLayer("original");}}>{labels.map(key=><option key={key}>{key}</option>)}</select></label>
          <button className="button button-outline button-small" disabled={!explained} aria-pressed={layer==="original"} onClick={()=>setLayer("original")}>Original</button>
          <button className="button button-outline button-small" disabled={!explained} aria-pressed={layer==="overlay"} onClick={()=>setLayer("overlay")}>Overlay</button>
          <button className="button button-outline button-small" disabled={!explained} aria-pressed={layer==="split"} onClick={()=>setLayer("split")}>Before / after</button>
          {record.mode==="inference" && <button className="button button-primary button-small" disabled={!!busy || !analysis || !caps.data?.grad_cam || !record.preview_available}
            onClick={()=>void operation("Generating explanation",async()=>{await request(casePath(id)+`/explanations?label=${label}`,z.object({label:z.string(),method:z.string()}),{method:"POST"});await resource.refresh();setLayer("overlay");})}>Generate Grad-CAM</button>}
        </div>
        {explained ? <>
          <div className="heat-legend"><span>Lower influence</span><i/><span>Higher influence</span></div>
          {record.preview_available && <details className="explanation-pair"><summary>Side-by-side images</summary>
            <div className="work-grid-two">
              <figure><div><img src={api+casePath(id)+"/preview"} alt="Original source image" loading="lazy"/></div><figcaption>Original</figcaption></figure>
              <figure><div><img src={api+casePath(id)+"/preview"} alt="" loading="lazy"/><img className="heat-layer" src={api+casePath(id)+`/explanations/${label}`} alt={`${label} source-aligned overlay`} loading="lazy"/></div><figcaption>{label} · {record.mode==="demo" ? "Demonstration overlay" : "Grad-CAM"}</figcaption></figure>
            </div></details>}
        </> : <p className="small muted">An explanation is unavailable for this subtype.</p>}
      </div>}
      {tab==="report" && <div className="detail-content" id="report">
        <h2>Research summary</h2>
        {!report ? <p>Generate a structured summary from the completed analysis.</p> :
          <article className="report-document" aria-label="Saved research summary">
            <div className="report-document-header">
              <div><p>{record.mode === "demo" ? "Demonstration data" : "Experimental model output"} · Single slice</p>
                <h3>{record.name}</h3><p>{report.overall_label}</p></div>
              {record.preview_available && <img src={api+casePath(id)+"/preview"} alt="Report scan preview"/>}
            </div>
            <div className="table-scroll"><table className="report-predictions">
              <thead><tr><th scope="col">Subtype</th><th scope="col">Score</th><th scope="col">Threshold</th><th scope="col">Decision</th></tr></thead>
              <tbody>{report.predictions.map(row => <tr key={row.label}><th scope="row" title={row.name}>{row.label}</th>
                <td>{row.score?.toFixed(3) ?? "—"}</td><td>{row.threshold?.toFixed(3) ?? "—"}</td>
                <td>{row.decision === "above_threshold" ? "Above threshold" : row.decision === "below_threshold" ? "Below threshold" : "Unavailable"}</td></tr>)}</tbody>
            </table></div>
            <dl className="metadata"><div><dt>Generated</dt><dd>{dateLabel(report.created_at)}</dd></div><div><dt>Model</dt><dd>{report.model.version}</dd></div>
              <div><dt>Generator</dt><dd>{report.generator}</dd></div><div><dt>Review status</dt><dd>{report.review_status}</dd></div></dl>
            <p className="report-document-notice">{report.notice}</p>
          </article>}
        <div className="report-options">
          <label className="check-label"><input type="checkbox" disabled={!!busy} checked={markedReviewed} onChange={e=>setReviewed(e.target.checked)}/> Mark summary reviewed</label>
          {caps.data?.llm_report && <label className="check-label"><input type="checkbox" checked={assisted} onChange={e=>setAssisted(e.target.checked)}/> Send only subtype scores and decision states for optional report ordering</label>}
        </div>
        <div className="work-actions">
          <button className="button button-primary" disabled={!analysis || !!busy} onClick={()=>void operation("Generating report",async()=>{
            const report=await request(casePath(id)+"/report",Report,json("POST",{assist:assisted,reviewed:markedReviewed}));resource.setData({...record,report});await resource.refresh();void cases.refresh();
          })}>{record.report ? "Update report" : "Generate report"}</button>
          {record.report && <><a className="button button-outline" href={api+casePath(id)+"/report/pdf"} download><Download size={15}/> Export PDF</a><a className="button button-outline" href={api+casePath(id)+"/report/json"} download><Download size={15}/> Export JSON</a>
            <button className="button button-outline" onClick={()=>void operation("Copying summary",async()=>{await navigator.clipboard.writeText(record.report!.summary);setMessage("Summary copied.");})}><Copy size={15}/> Copy summary</button></>}
        </div>
      </div>}
      {tab==="trace" && <div className="detail-content"><h2>Analysis trace</h2>
        {record.trace.length ? <ol className="trace-list">{record.trace.map((item,i)=><li key={i}><span>{item.detail}</span><code>{item.duration_ms===null ? "—" : `${item.duration_ms.toFixed(2)} ms`}</code></li>)}</ol> :
          <p>Operational events appear after input validation and analysis.</p>}
      </div>}
    </section>
    <dialog ref={deleteDialog} className="delete-dialog" aria-labelledby="delete-title"><h2 id="delete-title">Delete research case?</h2><p>This removes the case, its report and associated stored files.</p>
      <div className="work-actions"><button className="button button-outline" onClick={()=>deleteDialog.current?.close()}>Cancel</button>
        <button className="button button-danger" disabled={!!busy} onClick={()=>void operation("Deleting case",async()=>{
          await request(casePath(id),z.undefined(),{method:"DELETE"});deleteDialog.current?.close();void cases.refresh();router.push("/workspace/cases");
        })}>Delete case</button></div>
    </dialog>
  </div>;
}
