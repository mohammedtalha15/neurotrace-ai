"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import {
  Activity, ArrowDown, ArrowLeftRight, ArrowRight, ArrowUpRight, Atom, BookOpen, Brain, BrainCircuit, ChartNoAxesCombined,
  CircleHelp, FileText, FlaskConical, GitFork, Layers3, Menu, ScanLine, ShieldCheck, SlidersHorizontal, X,
} from "lucide-react";
import { ChoiceGroup } from "@/components/choice-group";
import { Brand } from "@/components/brand";
import { Accordion } from "@/components/ui/accordion";
import { MagneticLink } from "@/components/ui/magnetic-link";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { brand, refs, stages, subtypes } from "@/lib/content";
import fixtures from "@/public/demo/fixtures.json";
import "@/app/public.css";

const MENU = [["Technology","/technology"], ["Science","/science"], ["Learn","/learn"], ["About","/about"]] as const;
const first = fixtures[0];

function Header() {
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 761px)");
    function closeOnDesktop(event: MediaQueryListEvent) {
      if (event.matches) setOpen(false);
    }
    function closeOutside(event: globalThis.PointerEvent) {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setOpen(false);
    }
    desktop.addEventListener("change", closeOnDesktop);
    document.addEventListener("pointerdown", closeOutside);
    return () => {
      desktop.removeEventListener("change", closeOnDesktop);
      document.removeEventListener("pointerdown", closeOutside);
    };
  }, [open]);
  return <header ref={header} className="site-header" onBlur={event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={event => {
    if (event.key === "Escape" && open) {
      setOpen(false);
      menuButton.current?.focus();
    }
  }}><div className="shell site-nav">
    <Brand />
    <button ref={menuButton} className="icon-button site-menu" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} aria-controls="public-navigation" onClick={() => setOpen(!open)}>{open ? <X size={20}/> : <Menu size={20}/>}</button>
    <nav id="public-navigation" className={open ? "public-nav is-open" : "public-nav"} aria-label="Public pages">
      {MENU.map(([text, url]) => <Link key={url} href={url} onClick={() => setOpen(false)} aria-current={path === url ? "page" : undefined}>{text}</Link>)}
      <Link className="mobile-workspace-link" href="/workspace" onClick={() => setOpen(false)}>Launch workspace <ArrowUpRight size={15}/></Link>
    </nav>
    <MagneticLink className="button button-outline header-cta" href="/workspace">Launch workspace</MagneticLink>
  </div></header>;
}

function Footer() {
  return <footer className="site-footer"><div className="shell">
    <div className="footer-content">
      <div><Brand/><p>Explainable neuroimaging research.<br/>Built for education and reproducibility.</p></div>
      <div><h3>Explore</h3>{MENU.map(([label,url]) => <Link key={url} href={url}>{label}</Link>)}</div>
      <div><h3>Research</h3><a href={refs.paper}>Reference publication</a><a href={refs.github}>Reference GitHub</a><a href={refs.rsna}>RSNA data</a><a href={refs.bhx}>BHX data</a></div>
      <div><h3>Workspace</h3><Link href="/workspace">Research dashboard</Link><Link href="/demo">Try the interactive demo</Link><Link href="/workspace/model">Model and evaluation</Link><Link href="/about#accessibility">Accessibility</Link></div>
    </div>
    <div className="footer-end"><span>{brand.name} · Research prototype</span><span>For research and education only. Clinical use is outside the project scope.</span></div>
  </div></footer>;
}

export function PublicFrame({children}: {children: ReactNode}) {
  return <div className="public-site"><Header/><main id="main">{children}</main><Footer/></div>;
}

// Adapted from React Bits Animated Content. The copy is visible before JavaScript initializes.
function Reveal({children, className}: {children: ReactNode; className?:string}) {
  const [revealed, setRevealed] = useState(false);
  return <motion.div className={className} data-revealed={revealed || undefined} onViewportEnter={() => setRevealed(true)}
    viewport={{once:true, amount:0.18}}>{children}</motion.div>;
}

export function Eyebrow({children}: {children: ReactNode}) {
  return <div className="eyebrow"><span className="eyebrow-mark"/>{children}</div>;
}

function Hero() {
  const [view, setView] = useState<"anatomy" | "connectome">("anatomy");
  return <section className="hero">
    <div className="shell hero-in">
      <div className="hero-copy">
        <Eyebrow>Explainable neuroimaging research</Eyebrow>
        <h1>See beyond <span>the scan.</span></h1>
        <p>Explore intracranial hemorrhage on CT, from the original slice to the model’s scores and the regions that influenced them.</p>
        <div className="hero-actions">
          <MagneticLink className="button button-primary" href="/workspace">Launch workspace</MagneticLink>
          <Link className="button button-outline" href="#workstation">Explore technology <ArrowDown size={16}/></Link>
        </div>
      </div>
      <figure className="hero-visual">
        <div className="hero-render" data-view={view}>
          <div className="render-grid" aria-hidden="true"/>
          <div className="render-orbit" aria-hidden="true"/>
          <img className="render-anatomy" src="/illustrations/brain-lateral.webp"
            alt="Stylized three-dimensional illustration of the human brain" width={1440} height={960}
            fetchPriority="high" aria-hidden={view !== "anatomy"}/>
          {view === "connectome" && <img className="render-connectome" src="/illustrations/neural-brain.svg"
            alt="Lateral brain illustration showing a network of connected points" width={650} height={510}/>}
        </div>
        <figcaption>
          <span>Concept illustration <span className="render-caption-detail">/ Lateral view</span></span>
          <ChoiceGroup label="Brain illustration view" value={view} onChange={setView} options={[
            {value:"anatomy", label:"Anatomy", icon:<Brain size={14}/>},
            {value:"connectome", label:"Connectome", icon:<BrainCircuit size={14}/>},
          ]}/>
        </figcaption>
      </figure>
    </div>
    <div className="shell hero-strip">
      <div><ScanLine size={17}/><span>Non-contrast CT</span></div>
      <div><Layers3 size={17}/><span>Five hemorrhage subtypes</span></div>
      <div><ShieldCheck size={17}/><span>Research prototype</span></div>
      <Link href="#research-problem" className="hero-discover" aria-label="Explore the research problem"><ArrowDown size={17}/></Link>
    </div>
  </section>;
}

function ResearchProblem() {
  return <section id="research-problem" className="research-problem">
    <div className="shell research-problem-grid">
      <Reveal>
        <Eyebrow>The research problem</Eyebrow>
        <h2>One slice.<br/>More than one finding.</h2>
        <p>Different types of bleeding can appear together in a single CT image. NeuroTrace gives researchers a way to inspect five independent scores alongside the image and trace how each score was produced.</p>
        <Link className="text-link" href="/learn">Explore hemorrhage anatomy <ArrowUpRight size={16}/></Link>
      </Reveal>
      <figure className="slice-study">
        <div className="slice-study-art" aria-hidden="true">
          <span className="slice-study-axis"/>
          <span className="slice-study-plane"/>
          <span className="slice-study-plane"/>
          <span className="slice-study-plane"><img src={first.image} alt="" width={512} height={512} loading="lazy"/></span>
        </div>
        <figcaption><ScanLine size={15}/> Synthetic axial CT illustration</figcaption>
      </figure>
    </div>
  </section>;
}

function DemoPreview({initialFixtureId = first.id, workspaceConfigured = true, workspaceLabel = "Open demo"}: {
  initialFixtureId?:string; workspaceConfigured?:boolean; workspaceLabel?:string;
}) {
  const [overlay, setOverlay] = useState(false);
  const [tab, setTab] = useState<"scores" | "report">("scores");
  const [fixtureId, setFixtureId] = useState(initialFixtureId);
  const fixture = fixtures.find(item => item.id === fixtureId) ?? first;
  const flagged = subtypes.filter(item => fixture.scores[item.id] >= .5);
  const hasFlags = flagged.length > 0;
  return (
    <div className="showcase">
      <div className="showcase-top">
        <div><ScanLine size={17}/> <strong>Analysis workspace</strong><span className="mini-tag">Demonstration data</span></div>
        <ChoiceGroup label="Preview case" value={fixtureId} onChange={id => {setFixtureId(id); setOverlay(false);}}
          options={fixtures.map((item, index) => ({value:item.id, label:`Phantom ${index + 1}`}))}/>
      </div>
      <div className="showcase-main">
        <div className="showcase-view">
          <div className="scan-corner a"/><div className="scan-corner b"/><div className="scan-corner c"/><div className="scan-corner d"/>
          <div className="viewer-top-meta"><span>Single slice</span><span>512 × 512</span></div>
          <div className="scan-preview" key={fixture.id}>
            <img src={fixture.image} alt="Synthetic axial CT illustration" width={512} height={512} loading="lazy"/>
            {overlay && fixture.overlays.IPH && <img className="heat-layer" src={fixture.overlays.IPH} alt="Illustrative intraparenchymal overlay"/>}
          </div>
          <div className="viewer-bottom-meta"><span>Synthetic CT</span>
            {fixture.overlays.IPH && <button className="button button-small button-outline" aria-pressed={overlay}
              onClick={() => setOverlay(!overlay)}><Layers3 size={14}/> {overlay ? "Hide overlay" : "Show overlay"}</button>}
          </div>
        </div>
        <div className="showcase-results">
          <ChoiceGroup label="Preview panels" value={tab} onChange={setTab} options={[
            {value:"scores", label:"Predictions", icon:<Activity size={14}/>},
            {value:"report", label:"Report", icon:<FileText size={14}/>},
          ]}/>
          <div className="showcase-panels">
            <div className="showcase-panel" data-inactive={tab !== "scores"} inert={tab !== "scores"}>
              <div className={`model-flag ${hasFlags ? "positive" : "negative"}`} aria-live="polite">
                <Activity size={16}/> Model flag: ICH {hasFlags ? "positive" : "negative"}
              </div>
              {subtypes.map(item => {
                const value = fixture.scores[item.id];
                return <div className="mini-score" key={item.id}>
                  <div><b>{item.id}</b><span>{value.toFixed(2)}</span></div>
                  <div className="score-track"><i className={value >= .5 ? "flagged" : ""} style={{width:`${value * 100}%`}}/><em style={{left:"50%"}}/></div>
                </div>;
              })}
              <p className="muted small">Independent scores · Fixture threshold 0.50</p>
            </div>
            <div className="showcase-panel preview-report" data-inactive={tab !== "report"} inert={tab !== "report"}>
              <FileText size={29}/><h3>Research summary</h3>
              <p>{hasFlags ? `This single-slice fixture places ${flagged.map(item => item.id).join(" and ")} above the demonstration threshold.`
                : "All five scores fall below the demonstration threshold in this fixture."}</p>
              <p className="small muted">Template preview from a synthetic case. For research and education only.</p>
            </div>
          </div>
        </div>
      </div>
      <div className="showcase-bottom">
        <span><FlaskConical size={15}/> {fixture.name} · Synthetic illustration</span>
        {workspaceConfigured ? <Link href={`/workspace/new?demo=${fixture.id === first.id ? "1" : "2"}`}>{workspaceLabel} <ArrowUpRight size={15}/></Link>
          : <span>Cases and exports require the workspace API</span>}
      </div>
    </div>
  );
}

export function PublicDemo({fixtureId, workspaceConfigured}: {fixtureId:string; workspaceConfigured:boolean}) {
  return <PublicFrame>
    <section className="shell demo-page">
      <div className="demo-page-intro">
        <div><Eyebrow>Synthetic CT cases</Eyebrow><h1>Explore the scan.</h1></div>
        <p>Switch between two synthetic scans, inspect the example scores, and compare an illustrative overlay.</p>
      </div>
      <DemoPreview initialFixtureId={fixtureId} workspaceConfigured={workspaceConfigured} workspaceLabel="Open in workspace"/>
    </section>
  </PublicFrame>;
}

export function Anatomy({ index }: { index: number }) {
  const item = subtypes[index];
  return <svg viewBox="0 0 80 66" aria-label={item.location} role="img" className="anatomy">
    <path d="M40 6C23 6 12 18 12 33c0 17 13 28 28 28s28-11 28-28C68 18 57 6 40 6Z" fill="#132832" stroke="#5b8b94"/>
    <path d="M40 10c-15 0-23 10-23 23s9 24 23 24m0-47c15 0 23 10 23 23S54 57 40 57M40 11v13m0 19v14M23 24l8 3m-9 13 8-4m27-13-8 4m8 13-8-4M33 28l7 11 7-11" fill="none" stroke="#56808b" strokeWidth=".8"/>
    <path d={item.shape} fill={item.id === "SAH" ? "none" : "#74dfce"} fillOpacity=".56" stroke="#9ef8e6" strokeWidth={item.id === "SAH" ? 2 : 1.1} strokeLinecap="round"/>
  </svg>;
}

function SubtypeExplorer() {
  const [selected, setSelected] = useState(0);
  const item = subtypes[selected];
  return <div className="subtype-explorer">
    <div className="subtype-options" role="group" aria-label="Hemorrhage subtypes">
      {subtypes.map((subtype, index) => <button type="button" key={subtype.id} aria-pressed={index === selected} onClick={() => setSelected(index)}>
        <strong>{subtype.id}</strong><span>{subtype.name}</span><ArrowRight size={17}/>
      </button>)}
    </div>
    <div className="subtype-specimen" aria-live="polite">
      <figure><Anatomy index={selected}/><figcaption>Educational schematic</figcaption></figure>
      <div><h3>{item.name}</h3><p>{item.location}.</p><Link className="text-link" href={`/learn#${item.id.toLowerCase()}`}>Read more <ArrowUpRight size={15}/></Link></div>
    </div>
  </div>;
}

const stageIcons = [ScanLine, ShieldCheck, SlidersHorizontal, BrainCircuit, Activity, Layers3, FileText];
export function Pipeline() {
  const [selected, setSelected] = useState(0);
  const StageIcon = stageIcons[selected];
  return <div className="pipeline">
    <div className="pipeline-buttons" role="group" aria-label="Pipeline stages">{stages.map((stage, i) => {
      const Icon = stageIcons[i]; return <button type="button" aria-pressed={i === selected} key={stage.name} onClick={() => setSelected(i)}><Icon size={20}/><span>{stage.name}</span></button>;
    })}</div>
    <div aria-live="polite">
      <div className="pipeline-detail" key={selected}>
        <StageIcon size={28}/><div><h3>{stages[selected].name}</h3><p>{stages[selected].text}</p></div><span className="mini-tag">{stages[selected].status}</span>
      </div>
    </div>
  </div>;
}

export function CompareOverlay() {
  const [split, setSplit] = useState(71);
  const [dragging, setDragging] = useState(false);
  const range = useRef<HTMLInputElement>(null);

  function moveSplit(event: PointerEvent<HTMLDivElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const value = Math.round((event.clientX - left) / width * 100);
    setSplit(Math.max(0, Math.min(100, value)));
  }

  return <div className="compare-art">
    <div className="compare-photo" data-dragging={dragging} onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      range.current?.focus({preventScroll:true});
      setDragging(true);
      moveSplit(event);
    }} onPointerMove={event => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) moveSplit(event);
    }} onLostPointerCapture={() => setDragging(false)}>
      <img src={first.image} alt="Original synthetic axial slice" draggable={false} loading="lazy"/>
      <img src={first.overlays.IPH} alt="Demonstration overlay" className="heat-layer" style={{clipPath:`inset(0 ${100 - split}% 0 0)`}}/>
      <div className="compare-line" style={{left:`${split}%`}} aria-hidden="true"/>
      <div className="compare-handle" style={{left:`clamp(22px, ${split}%, 100% - 22px)`}} aria-hidden="true"><ArrowLeftRight size={17}/></div>
      <span className="compare-label left">FIXTURE OVERLAY</span><span className="compare-label right">ORIGINAL</span>
      <input ref={range} className="sr-only" type="range" aria-label="Before and after split" aria-valuetext={
        split === 0 ? "Original only" : split === 100 ? "Overlay only" : `${split}% overlay`
      } min={0} max={100} value={split} onChange={e => setSplit(Number(e.target.value))}/>
    </div>
  </div>;
}

function Bento() {
  const tiles = [
    {icon:SlidersHorizontal,title:"CT preprocessing",text:"Hounsfield-unit rescaling and manifest-defined windows for supported DICOM images.",className:"wide",illustration:<div className="window-art">{["BRAIN","SUBDURAL","SOFT TISSUE"].map((label,i) => <div key={label}><img src={first.image} style={{filter:`contrast(${.75+i*.24})`}} alt="" loading="lazy"/><span>{label}</span></div>)}</div>},
    {icon:BrainCircuit,title:"Multi-label deep learning",text:"Five outputs can represent co-occurring subtypes in one slice.",className:"",illustration:<div className="bento-bars">{[16,91,76,28,12].map((a,i)=><i key={i} style={{height:`${a}%`}} />)}</div>},
    {icon:Layers3,title:"Class-specific explanations",text:"Explore an illustrative overlay or generate Grad-CAM with a compatible model.",className:"",illustration:<div className="bento-gradient"/>},
    {icon:FileText,title:"Research reporting",text:"Export traceable, structured outputs with case provenance and limitations.",className:"",illustration:<div className="bento-lines"><i/><i/><i/><i/></div>},
    {icon:ChartNoAxesCombined,title:"Transparent evaluation",text:"Import measured artifacts and keep missing results visible.",className:"",illustration:<div className="artifact-mark"><span/>Evaluation artifacts</div>},
  ];
  return <div className="bento">{tiles.map(({icon:Icon,title,text,illustration,className}) => (
    <SpotlightCard key={title} className={`bento-card ${className}`}><Icon size={20}/>{illustration}<h3>{title}</h3><p>{text}</p></SpotlightCard>
  ))}</div>;
}

function FinalCTA() {
  return <section className="final-cta"><div className="shell closing-grid">
    <h2>See what’s<br/>in a slice.</h2><div><p>Open the workspace with a synthetic case and follow it from image to report.</p><div className="hero-actions"><MagneticLink className="button button-primary" href="/workspace">Launch workspace</MagneticLink>
      <Link className="text-link" href="/demo">Try a demo <ArrowRight size={16}/></Link></div></div></div></section>;
}

const methodology = [
  {value:"partitions",title:"Patient-disjoint partitions",icon:<ShieldCheck size={19}/>,content:"Each patient belongs to one split so slices from the same patient cannot cross between training, validation and testing."},
  {value:"subtypes",title:"Per-subtype evaluation",icon:<ChartNoAxesCombined size={19}/>,content:"Report discrimination and classification for each of the five labels. Several subtypes can be present in the same slice."},
  {value:"calibration",title:"Calibration and external testing",icon:<Atom size={19}/>,content:"Fit calibration and choose thresholds on validation data. Freeze those settings before evaluating a separate test cohort."},
  {value:"limitations",title:"Documented research limitations",icon:<BookOpen size={19}/>,content:"The bundled examples use synthetic slices and fixed scores. Measured performance depends on a trained checkpoint and a linked evaluation artifact."},
] as const;

export function Landing() {
  return <PublicFrame>
    <Hero/>
    <ResearchProblem/>
    <section className="shell section intro" id="workstation">
      <Reveal className="section-intro"><div><Eyebrow>The research workstation</Eyebrow><h2>Inspect the image.<br/>Follow the result.</h2></div>
      <p>Switch between two synthetic cases, inspect their scores, and see how each result becomes a research report.</p></Reveal>
      <DemoPreview/>
    </section>
    <section className="section section-border"><div className="shell"><Reveal className="section-intro"><div><Eyebrow>Analysis architecture</Eyebrow><h2>Follow the pipeline.</h2></div><p>Select a stage to see the corresponding operation and artifact requirements.</p></Reveal><Pipeline/></div></section>
    <section className="section section-border"><div className="shell"><Reveal className="section-intro"><div><Eyebrow>Hemorrhage anatomy</Eyebrow><h2>Five subtypes. One slice.</h2></div><p>Select a subtype to see where it occurs in an axial schematic.</p></Reveal><SubtypeExplorer/></div></section>
    <section className="section section-border"><div className="shell"><Reveal className="section-intro"><div><Eyebrow>Platform capabilities</Eyebrow><h2>From pixels to evidence.</h2></div><Link className="text-link" href="/technology">Explore the technology <ArrowUpRight size={16}/></Link></Reveal><Bento/></div></section>
    <section className="section section-border"><div className="shell split-section"><Reveal><Eyebrow>Model explainability</Eyebrow><h2>Trace the regions<br/>behind a score.</h2><p>Grad-CAM highlights regions that influenced a selected model output. Localization requires separate validation. Move the slider to inspect a labeled demonstration overlay.</p><Link className="text-link" href={refs.gradcam}>Read the Grad-CAM paper</Link></Reveal><CompareOverlay/></div></section>
    <section className="section methodology"><div className="shell split-section"><Reveal><Eyebrow>Research methodology</Eyebrow><h2>Designed for<br/>reproducible study.</h2><p>Follow how the pipeline partitions patients, evaluates subtypes and records its limitations.</p><Link className="text-link" href="/science">Read the methodology <ArrowUpRight size={16}/></Link></Reveal><Accordion items={methodology} label="Research methods"/></div></section>
    <FinalCTA/>
  </PublicFrame>;
}

export function EditorialPage({page}: {page:"technology"|"science"|"learn"|"about"}) {
  const headings = {
    technology:["Platform architecture","From scan to structured evidence.","A deterministic sequence of CT validation, image preprocessing, classification and research reporting."],
    science:["Research methodology","How we evaluate a classifier.","Five independent labels, patient-disjoint evaluation and explicit artifact provenance."],
    learn:["Educational reference","The five hemorrhage subtypes.","An intracranial hemorrhage involves bleeding inside the cranial cavity. These diagrams show the anatomical compartments represented by the classifier labels."],
    about:["About the project",brand.name,"An experimental computer science research project for explainable intracranial hemorrhage analysis on non-contrast brain CT."],
  } as const;
  const [label,title,description] = headings[page];
  return <PublicFrame><section className="editorial-hero"><div className="shell"><Eyebrow>{label}</Eyebrow><h1>{title}</h1><p>{description}</p></div></section>
    {page === "technology" && <><section className="shell section section-compact"><Pipeline/></section><section className="section section-border"><div className="shell"><Bento/></div></section></>}
    {page === "science" && <section className="shell section section-compact">
      <div className="editorial-grid">
        <article><ShieldCheck/><h2>Patient-disjoint splits</h2><p>Group images by pseudonymized patient before creating training, validation and internal test sets. Keep examination identity consistent across sources.</p></article>
        <article><BrainCircuit/><h2>Independent subtype scores</h2><p>Train five logits with a masked binary cross-entropy objective. Select thresholds on validation data, then freeze them before internal or external testing.</p></article>
        <article><ChartNoAxesCombined/><h2>Measured evaluation</h2><p>Report per-subtype discrimination, classification and calibration metrics with patient-level bootstrap intervals. Slice-level evaluation is separate from study-level evaluation.</p></article>
        <article><CircleHelp/><h2>Research status</h2><p>Training and external validation require eligible datasets and a vetted manifest. The bundled demonstration uses synthetic illustrations and fixed scores.</p><Link className="text-link" href="/workspace/model">View evaluation status</Link></article>
      </div>
      <div className="reference-list"><h2>References</h2><a href={refs.paper}>Punneshetty et al. · Explainable ICH framework</a><a href={refs.claim}>CLAIM 2024 · Medical imaging AI reporting</a><a href={refs.decide}>DECIDE-AI · Early-stage clinical evaluation</a></div>
    </section>}
    {page === "learn" && <section className="shell section section-compact"><div className="learn-list">{subtypes.map((item,i) => <article key={item.id} id={item.id.toLowerCase()}><Anatomy index={i}/><div><div className="eyebrow">{item.id}</div><h2>{item.name}</h2><p><strong>{item.location}.</strong> {item.text}</p></div></article>)}</div><p className="muted">These original anatomical diagrams are educational illustrations.</p></section>}
    {page === "about" && <section className="shell section section-compact"><div className="editorial-grid">
      <article><ScanLine/><h2>Project scope</h2><p>Our focus is a transparent single-slice software workflow. The candidate model requires training and independent validation before any clinical research evaluation.</p></article>
      <article><GitFork/><h2>Research inspiration</h2><p>The published ICH framework informed the sequence of vision operations. This project implements its own pipeline and synthetic assets.</p><a className="text-link" href={refs.github}>Reference repository</a></article>
      <article id="accessibility"><CircleHelp/><h2>Accessibility</h2><p>Use Tab to reach controls and Enter or Space to activate them. The viewer supports plus, minus, arrow keys and zero for reset. Animation follows your reduced-motion preference.</p></article>
      <article><BookOpen/><h2>Contributors</h2><p>Project contributor names can be added once authorship is verified. Publication authors are credited in the research references.</p></article>
    </div></section>}
    <FinalCTA/>
  </PublicFrame>;
}
