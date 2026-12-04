"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Activity, ArrowLeftRight, Atom, BookOpen, Brain, BrainCircuit, ChartNoAxesCombined,
  ChevronDown, CircleHelp, FileText, FlaskConical, GitFork, Layers3, Menu, ScanLine, ShieldCheck, SlidersHorizontal, X,
} from "lucide-react";
import { ChoiceGroup } from "@/components/choice-group";
import { brand, refs, stages, subtypes } from "@/lib/content";
import fixtures from "@/public/demo/fixtures.json";

const MENU = [["Technology","/technology"], ["Science","/science"], ["Learn","/learn"], ["About","/about"]] as const;
const first = fixtures[0];

export function Brand({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return <Link className="brand" href={href} aria-label={brand.name}><img src="/branding/neurotrace.svg" width={36} height={36} alt="" /><img className="brand-light" src="/branding/neurotrace-light.svg" width={36} height={36} alt="" />{!compact && <span>{brand.name}<i>.</i></span>}</Link>;
}

function Header() {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  return <header className="site-header"><div className="shell site-nav">
    <Brand />
    <nav className={open ? "public-nav is-open" : "public-nav"} aria-label="Public pages">
      {MENU.map(([text, url]) => <Link key={url} href={url} onClick={() => setOpen(false)} aria-current={path === url ? "page" : undefined}>{text}</Link>)}
    </nav>
    <Link className="button button-outline header-cta" href="/workspace">Launch workspace</Link>
    <button className="icon-button site-menu" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button>
  </div></header>;
}

function Footer() {
  return <footer className="site-footer"><div className="shell">
    <div className="footer-content">
      <div><Brand/><p>Explainable neuroimaging research.<br/>Built for education and reproducibility.</p></div>
      <div><h3>Explore</h3>{MENU.map(([label,url]) => <Link key={url} href={url}>{label}</Link>)}</div>
      <div><h3>Research</h3><a href={refs.paper}>Reference publication</a><a href={refs.github}>Reference GitHub</a><a href={refs.rsna}>RSNA data</a><a href={refs.bhx}>BHX data</a></div>
      <div><h3>Workspace</h3><Link href="/workspace">Research dashboard</Link><Link href="/workspace/new">Run a demo</Link><Link href="/workspace/model">Model and evaluation</Link><Link href="/about#accessibility">Accessibility</Link></div>
    </div>
    <div className="footer-end"><span>{brand.name} · Research prototype</span><span>For research and education only. Clinical use is outside the project scope.</span></div>
  </div></footer>;
}

export function PublicFrame({children}: {children: ReactNode}) {
  return <><Header/><main id="main">{children}</main><Footer/></>;
}

function Reveal({children, className}: {children: ReactNode; className?:string}) {
  const reduce = useReducedMotion();
  return <motion.div className={className} initial={false} whileInView={reduce ? undefined : {animationName: "arrive"}}
    viewport={{once:true, amount:0.13}}>{children}</motion.div>;
}

export function Eyebrow({children}: {children: ReactNode}) {
  return <div className="eyebrow"><span className="eyebrow-mark"/>{children}</div>;
}

function Hero() {
  const reduce = useReducedMotion();
  const [view, setView] = useState<"anatomy" | "connectome">("anatomy");
  return <section className="hero">
    <div className="hero-aurora" aria-hidden="true"/>
    <div className="shell hero-in">
      <div className="hero-copy">
        <Eyebrow>Explainable neuroimaging intelligence</Eyebrow>
        <motion.h1 initial={reduce ? false : {filter:"blur(7px)", opacity:.75, y:9}}
          animate={{filter:"blur(0px)",opacity:1,y:0}} transition={{duration:reduce ? 0 : .68}}>
          See beyond<br/><span>the scan.</span>
        </motion.h1>
        <p>{brand.description}</p>
        <div className="hero-actions">
          <Link className="button button-primary" href="/workspace"><ScanLine size={18}/> Launch workspace</Link>
          <Link className="button button-outline" href="/workspace/new?demo=1"><FlaskConical size={17}/> Try a demo</Link>
        </div>
      </div>
      <figure className="hero-visual">
        <div className="hero-render" data-view={view}>
          <div className="render-grid" aria-hidden="true"/>
          <span className="render-corner render-corner-tl" aria-hidden="true"/>
          <span className="render-corner render-corner-br" aria-hidden="true"/>
          <div className="render-label"><ScanLine size={14}/> Lateral brain view</div>
          <img className="render-anatomy" src="/illustrations/brain-lateral.webp"
            alt="Stylized three-dimensional illustration of the human brain" width={1440} height={960}
            fetchPriority="high" aria-hidden={view !== "anatomy"}/>
          {view === "connectome" && <img className="render-connectome" src="/illustrations/neural-brain.svg"
            alt="Lateral brain illustration showing a network of connected points" width={650} height={510}/>}
        </div>
        <figcaption>
          <span>Concept illustration</span>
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
    </div>
  </section>;
}

function DemoPreview() {
  const [overlay, setOverlay] = useState(false);
  const [tab, setTab] = useState<"scores" | "report">("scores");
  const [fixtureId, setFixtureId] = useState(first.id);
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
          <div className="showcase-panel" key={tab}>
            {tab === "scores" ? <>
              <div className={`model-flag ${hasFlags ? "positive" : "negative"}`}>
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
            </> : <div className="preview-report">
              <FileText size={29}/><h3>Research summary</h3>
              <p>{hasFlags ? `This single-slice fixture places ${flagged.map(item => item.id).join(" and ")} above the demonstration threshold.`
                : "All five scores fall below the demonstration threshold in this fixture."}</p>
              <p className="small muted">AI-generated research summary. Requires review by a qualified clinician.</p>
            </div>}
          </div>
        </div>
      </div>
      <div className="showcase-bottom">
        <span><FlaskConical size={15}/> {fixture.name} · Synthetic illustration</span>
        <Link href={`/workspace/new?demo=${fixture.id === first.id ? "1" : "2"}`}>Open demo</Link>
      </div>
    </div>
  );
}

export function Anatomy({ index }: { index: number }) {
  const item = subtypes[index];
  return <svg viewBox="0 0 80 66" aria-label={item.location} role="img" className="anatomy">
    <path d="M40 6C23 6 12 18 12 33c0 17 13 28 28 28s28-11 28-28C68 18 57 6 40 6Z" fill="#132832" stroke="#5b8b94"/>
    <path d="M40 10c-15 0-23 10-23 23s9 24 23 24m0-47c15 0 23 10 23 23S54 57 40 57M40 11v13m0 19v14M23 24l8 3m-9 13 8-4m27-13-8 4m8 13-8-4M33 28l7 11 7-11" fill="none" stroke="#56808b" strokeWidth=".8"/>
    <path d={item.shape} fill={item.id === "SAH" ? "none" : "#74dfce"} fillOpacity=".56" stroke="#9ef8e6" strokeWidth={item.id === "SAH" ? 2 : 1.1} strokeLinecap="round"/>
  </svg>;
}

function SubtypeCards() {
  return <div className="subtype-grid">{subtypes.map((item, i) => <details key={item.id} className="subtype-card">
    <summary><Anatomy index={i}/><b>{item.id}</b><span>{item.name}</span><ChevronDown size={16}/></summary>
    <div><p>{item.location}.</p><Link href={`/learn#${item.id.toLowerCase()}`}>Read more</Link></div>
  </details>)}</div>;
}

const stageIcons = [ScanLine, ShieldCheck, SlidersHorizontal, BrainCircuit, Activity, Layers3, FileText];
export function Pipeline() {
  const [selected, setSelected] = useState(0);
  const StageIcon = stageIcons[selected];
  return <div className="pipeline">
    <div className="pipeline-buttons" aria-label="Pipeline stages">{stages.map((stage, i) => {
      const Icon = stageIcons[i]; return <button type="button" aria-pressed={i === selected} key={stage.name} onClick={() => setSelected(i)}><Icon size={20}/><span>{stage.name}</span></button>;
    })}</div>
    <AnimatePresence mode="wait" initial={false}><motion.div className="pipeline-detail" key={selected} initial={{opacity:.75}} animate={{opacity:1}} exit={{opacity:.75}} transition={{duration:.12}}>
      <StageIcon size={28}/><div><h3>{stages[selected].name}</h3><p>{stages[selected].text}</p></div><span className="mini-tag">{stages[selected].status}</span>
    </motion.div></AnimatePresence>
  </div>;
}

export function CompareOverlay() {
  const [split, setSplit] = useState(71);
  return <div className="compare-art">
    <div className="compare-photo">
      <img src={first.image} alt="Original synthetic axial slice" loading="lazy"/>
      <img src={first.overlays.IPH} alt="Demonstration overlay" className="heat-layer" style={{clipPath:`inset(0 ${100 - split}% 0 0)`}}/>
      <div className="compare-line" style={{left:`${split}%`}}><ArrowLeftRight size={16}/></div>
      <span className="compare-label left">FIXTURE OVERLAY</span><span className="compare-label right">ORIGINAL</span>
      <input type="range" aria-label="Before and after split" min={0} max={100} value={split} onChange={e => setSplit(Number(e.target.value))}/>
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
  return <div className="bento">{tiles.map(({icon:Icon,title,text,illustration,className}) => <article key={title} className={`bento-card ${className}`} onPointerMove={event => {
    const rect=event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--spot",`${event.clientX-rect.left}px ${event.clientY-rect.top}px`);
  }}><Icon size={20}/>{illustration}<h3>{title}</h3><p>{text}</p></article>)}</div>;
}

function FinalCTA() {
  return <section className="final-cta"><div className="shell"><Eyebrow>Open research workspace</Eyebrow>
    <h2>Explore intelligence<br/>through imaging.</h2><div className="hero-actions"><Link className="button button-primary" href="/workspace">Launch workspace</Link>
      <Link className="button button-outline" href="/science">View research</Link></div></div></section>;
}

export function Landing() {
  return <PublicFrame>
    <Hero/>
    <section className="shell section intro" id="workstation">
      <Reveal className="section-intro"><div><Eyebrow>The research workstation</Eyebrow><h2>Intelligence built<br/>for clarity.</h2></div>
      <p>Explore intracranial hemorrhage on non-contrast CT. Inspect a single slice, compare independent subtype scores and follow the evidence behind a research summary.</p></Reveal>
      <DemoPreview/>
    </section>
    <section className="section section-border"><div className="shell"><Reveal className="section-intro"><div><Eyebrow>Hemorrhage anatomy</Eyebrow><h2>Five subtypes. One slice.</h2></div><p>More than one anatomical compartment can be involved in the same image. Explore the five labels used by the classifier.</p></Reveal><SubtypeCards/></div></section>
    <section className="section section-border"><div className="shell"><Reveal className="section-intro"><div><Eyebrow>Platform capabilities</Eyebrow><h2>From pixels to evidence.</h2></div><Link className="text-link" href="/technology">Explore the technology</Link></Reveal><Bento/></div></section>
    <section className="section section-border"><div className="shell"><Reveal className="section-intro"><div><Eyebrow>Analysis architecture</Eyebrow><h2>Follow the pipeline.</h2></div><p>Select a stage to see the corresponding operation and artifact requirements.</p></Reveal><Pipeline/></div></section>
    <section className="section section-border"><div className="shell split-section"><Reveal><Eyebrow>Model explainability</Eyebrow><h2>Trace the regions<br/>behind a score.</h2><p>Grad-CAM highlights regions that influenced a selected model output. Localization requires separate validation. Move the slider to inspect a labeled demonstration overlay.</p><Link className="text-link" href={refs.gradcam}>Read the Grad-CAM paper</Link></Reveal><CompareOverlay/></div></section>
    <section className="section section-border"><div className="shell split-section"><Reveal><Eyebrow>Research methodology</Eyebrow><h2>Designed for<br/>reproducible study.</h2><p>Separate training, validation and testing by patient. Evaluate each subtype and analysis unit independently, with calibration and external testing documented alongside the model.</p><Link className="text-link" href="/science">Read the methodology</Link></Reveal><div className="method-list">{[["Patient-disjoint partitions",ShieldCheck],["Per-subtype evaluation",ChartNoAxesCombined],["Calibration and external testing",Atom],["Documented research limitations",BookOpen]].map(([label,Icon]) => {
      const MethodIcon = Icon as typeof ShieldCheck; return <div key={String(label)}><MethodIcon size={20}/>{String(label)}</div>;
    })}</div></div></section>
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
