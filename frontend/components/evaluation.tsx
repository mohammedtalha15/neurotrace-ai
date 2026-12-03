"use client";

import Link from "next/link";
import { useState } from "react";
import { ChartNoAxesCombined, Cpu, Layers3, ShieldCheck } from "lucide-react";
import { Evaluation, labels, Models, type Label } from "@/lib/api";
import { Empty, Loading, Notice, PageTitle, useResource, useWorkspace } from "@/components/workspace";

function Curve({title,series,extent=1}:{title:string;series:{points:[number,number][];color:string}[];extent?:number}) {
  const points=series.filter(line=>line.points.length>0);
  return <div className="chart-panel"><h3>{title}</h3>{points.length ? <svg viewBox="0 0 305 142" className="metric-chart" role="img" aria-label={`${title} plotted from the configured evaluation artifact`}>
    <path d="M31 12V115H295 M31 63H295 M162 12V115" fill="none" stroke="var(--border)"/>
    {points.map((line,i)=><polyline key={i} fill="none" stroke={line.color} strokeWidth="2.2" points={line.points.map(([x,y])=>`${31+264*x},${115-103*y/extent}`).join(" ")}/>)}
    <text x="27" y="133" className="chart-text">0</text><text x="284" y="133" className="chart-text">1.0</text><text x="1" y="20" className="chart-text">{extent.toFixed(1)}</text>
  </svg> : <p className="small muted">Metric unavailable for this partition.</p>}</div>;
}

export function EvaluationPage() {
  const models=useResource("/models",Models);
  const evaluation=useResource("/models/resnet18/evaluation",Evaluation);
  const {caps}=useWorkspace();
  const [label,setLabel]=useState<Label>("IPH");
  const model=models.data?.[0];
  const artifact=evaluation.data?.available ? evaluation.data.artifact : undefined;
  const selected=artifact?.classes[label];
  const metricKeys=["sensitivity","specificity","precision","f1","accuracy","roc_auc","pr_auc","brier","ece"] as const;
  const names=["Sensitivity","Specificity","Precision","F1","Accuracy","ROC-AUC","PR-AUC","Brier","ECE"];
  const readiness=[
    ["DICOM decoding",caps.data?.dicom],["Classifier",caps.data?.classifier],["Thresholds",caps.data?.thresholds],
    ["Grad-CAM",caps.data?.grad_cam],["YOLO",caps.data?.yolo],["SAM2",caps.data?.sam2],
    ["Template reports",caps.data?.template_report],["LLM assistance",caps.data?.llm_report],
  ] as const;
  const history=artifact?.history || [];
  const lossExtent=Math.max(1,...history.flatMap(row=>[row.train_loss,row.val_loss]));
  return <>
    <PageTitle title="Model and evaluation" subtitle="Inspect artifact readiness, provenance and measured research performance."/>
    <div className="work-grid-two"><section className="work-panel settings-panel"><Cpu size={23}/><h2>ResNet-18 baseline</h2>
      <dl className="metadata"><div><dt>Architecture</dt><dd>{model?.manifest?.architecture || "Candidate ResNet-18"}</dd></div><div><dt>Prediction scope</dt><dd>Single slice</dd></div>
        <div><dt>Output</dt><dd>Five independent logits</dd></div><div><dt>Version</dt><dd>{model?.manifest?.version || "Unconfigured"}</dd></div>
        <div><dt>Checkpoint</dt><dd>{model?.state==="ready" ? "Verified" : "Unavailable"}</dd></div>
        {model?.manifest?.sha256 && <div><dt>SHA-256</dt><dd className="checksum">{model.manifest.sha256}</dd></div>}</dl>
      {models.error ? <Notice kind="error">{models.error}</Notice> : <p>{model?.reason || (model?.state==="ready" ? "Loaded from the configured manifest." : "Checking model artifacts…")}</p>}</section>
      <section className="work-panel settings-panel"><ShieldCheck size={23}/><h2>Backend capabilities</h2><dl className="metadata">
        {readiness.map(([name,on])=><div key={name}><dt>{name}</dt><dd>{on===undefined ? "Unknown" : on ? "Available" : "Unavailable"}</dd></div>)}</dl>
      </section>
    </div>
    <section className="work-panel evaluation-card"><div className="panel-heading"><div><h2>Evaluation artifacts</h2><p>Measured results for a verified single-slice checkpoint.</p></div>{artifact && <select aria-label="Evaluation subtype" value={label} onChange={e=>setLabel(e.target.value as Label)}>{labels.map(item=><option key={item}>{item}</option>)}</select>}</div>
      {evaluation.loading && !evaluation.data ? <Loading/> : evaluation.error ? <Notice kind="error">{evaluation.error}</Notice> :
        artifact ? <div className="evaluation-content">
          <Notice>{artifact.split} partition · {artifact.slices} slices from {artifact.studies} studies and {artifact.patients} patients · {artifact.sources.join(", ")}</Notice>
          {artifact.partitions && <div className="table-scroll"><table className="work-table"><thead><tr><th>Partition</th><th>Patients</th><th>Studies</th><th>Slices</th></tr></thead><tbody>
            {Object.entries(artifact.partitions).map(([key,row])=><tr key={key}><td>{key}</td><td>{row.patients}</td><td>{row.studies}</td><td>{row.slices}</td></tr>)}</tbody></table></div>}
          <div className="table-scroll"><table className="work-table"><thead><tr><th>Subtype</th><th>Positive / Negative</th>{names.map(name=><th key={name}>{name}</th>)}</tr></thead>
            <tbody>{labels.map(key=>{const row=artifact.classes[key];return row && <tr key={key}><th>{key}</th><td>{row.positive} / {row.negative}</td>{metricKeys.map(metric=><td key={metric}>{row[metric]?.toFixed(3) ?? "—"}{row.intervals[metric] && <small className="metric-ci">{row.intervals[metric][0].toFixed(2)}–{row.intervals[metric][1].toFixed(2)}</small>}</td>)}</tr>;})}</tbody></table></div>
          <div className="work-grid-two">
            <Curve title={`${label} ROC curve`} series={[{points:selected?.roc || [],color:"var(--accent)"}]}/>
            <Curve title={`${label} precision–recall`} series={[{points:selected?.pr || [],color:"var(--accent)"}]}/>
            <Curve title={`${label} reliability`} series={[{points:selected?.reliability || [],color:"var(--accent)"}]}/>
            <Curve title="Training and validation loss" extent={lossExtent} series={[
              {points:history.map((row,i)=>[i/Math.max(1,history.length-1),row.train_loss]),color:"var(--accent)"},
              {points:history.map((row,i)=>[i/Math.max(1,history.length-1),row.val_loss]),color:"var(--blue)"},
            ]}/>
          </div>
          {selected?.confusion && <div className="table-scroll"><table className="work-table"><caption>{label} binary confusion matrix</caption><thead><tr><th>Observed</th><th>Model negative</th><th>Model positive</th></tr></thead>
            <tbody><tr><th>Negative</th><td>{selected.confusion[0]}</td><td>{selected.confusion[1]}</td></tr><tr><th>Positive</th><td>{selected.confusion[2]}</td><td>{selected.confusion[3]}</td></tr></tbody></table></div>}
        </div> : <Empty title="Evaluation results are not yet available." detail="An evaluation artifact tied to the configured checkpoint will appear here after a measured run." action={<Link className="button button-outline" href="/science">Read the methodology</Link>}/>}
    </section>
    <section className="work-panel feature-info"><Layers3 size={20}/><h3>Scope and evidence</h3><p>Windows and thresholds are defined by the model manifest. Clinical validation, study-level inference and external testing require separate evidence.</p>
      <Link className="text-link" href="/technology">Review the architecture</Link></section>
  </>;
}
