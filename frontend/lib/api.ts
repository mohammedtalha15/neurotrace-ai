import { z } from "zod";

export const labels = ["EDH", "IPH", "IVH", "SAH", "SDH"] as const;
export type Label = typeof labels[number];
const Stage = z.enum(["created","validated","queued","decoding","preprocessing","classifying","thresholds","preparing","completed","failed"]);
export type Stage = z.infer<typeof Stage>;
const Mode = z.enum(["demo","inference"]);
const Overall = z.enum(["positive","negative","unable_to_assess"]);
const Unit = z.literal("single_slice");
const Event = z.object({stage:z.string(),detail:z.string(),duration_ms:z.number().nullable()});
const Input = z.object({
  format:z.enum(["SYNTHETIC","DICOM","PNG","JPEG"]),width:z.number(),height:z.number(),
  bytes:z.number().nullable(),hu_available:z.boolean(),photometric:z.string().nullable(),
  slice_position:z.array(z.number()).nullable(),spacing_mm:z.array(z.number()).nullable(),
  orientation:z.array(z.number()).nullable(),
});
const ModelInfo = z.object({
  name:z.string(),version:z.string(),architecture:z.string(),device:z.string().nullable(),
  sha256:z.string().nullable(),threshold_status:z.string(),
});
const Prediction = z.object({
  label:z.enum(labels),name:z.string(),score:z.number().min(0).max(1).nullable(),
  threshold:z.number().min(0).max(1).nullable(),decision:z.enum(["above_threshold","below_threshold","unavailable"]),
});
const Result = z.object({
  case_id:z.string(),analysis_id:z.string(),status:z.literal("completed"),mode:Mode,analysis_unit:Unit,
  model:ModelInfo,input_metadata:Input,preprocessing:z.string(),subtype_predictions:z.array(Prediction).length(5),
  overall_status:Overall,calibration_status:z.string(),quality_flags:z.array(z.string()),explanations:z.array(z.enum(labels)),
  processing_duration_ms:z.number(),created_at:z.string(),limitations:z.array(z.string()),trace:z.array(Event),
});
export type Result = z.infer<typeof Result>;
export const Report = z.object({
  case_id:z.string(),created_at:z.string(),analysis_id:z.string(),mode:Mode,analysis_unit:Unit,model:ModelInfo,
  calibration_status:z.string(),overall_status:Overall,overall_label:z.string(),review_status:z.string(),
  generator:z.string(),notice:z.string(),summary:z.string(),predictions:z.array(Prediction).length(5),
  input_metadata:Input,quality_flags:z.array(z.string()),methodology:z.string(),limitations:z.array(z.string()),explanations:z.array(z.enum(labels)),
});
export const Case = z.object({
  id:z.string(),name:z.string(),created_at:z.string(),mode:Mode,demo_id:z.string().nullable(),analysis_unit:Unit,
  status:Stage,input_metadata:Input.nullable(),quality_flags:z.array(z.string()),preview_available:z.boolean(),
  result:Result.nullable(),report:Report.nullable(),error:z.string().nullable(),job_id:z.string().nullable(),trace:z.array(Event),
});
export type CaseRecord = z.infer<typeof Case>;
export const Cases = z.array(Case);
export const Capabilities = z.object({
  dicom:z.boolean(),classifier:z.boolean(),thresholds:z.boolean(),grad_cam:z.boolean(),yolo:z.boolean(),sam2:z.boolean(),
  template_report:z.boolean(),llm_report:z.boolean(),demo:z.boolean(),series:z.boolean(),retention:z.boolean(),
  image_ttl_seconds:z.number(),formats:z.array(z.string()),model_reason:z.string(),
});
export type Capabilities = z.infer<typeof Capabilities>;
export const Job = z.object({ job_id:z.string(),status:Stage });
export const JobStatus = Job.extend({case_id:z.string(),error:z.string().nullable(),trace:z.array(Event)});
export const DemoCases = z.array(z.object({id:z.string(),name:z.string(),description:z.string(),image:z.string()}));
export const Models = z.array(z.object({id:z.string(),state:z.enum(["ready","unavailable"]),manifest:ModelInfo.nullable(),reason:z.string()}));
const Points = z.array(z.tuple([z.number(),z.number()]));
const Metric = z.object({
  positive:z.number(),negative:z.number(),sensitivity:z.number().nullable(),specificity:z.number().nullable(),
  precision:z.number().nullable(),f1:z.number().nullable(),accuracy:z.number().nullable(),roc_auc:z.number().nullable(),
  pr_auc:z.number().nullable(),brier:z.number().nullable(),ece:z.number().nullable(),
  confusion:z.tuple([z.number(),z.number(),z.number(),z.number()]).nullable(),
  roc:Points,pr:Points,reliability:Points,intervals:z.record(z.string(),z.tuple([z.number(),z.number()]).nullable()),
});
export const Evaluation = z.discriminatedUnion("available", [
  z.object({available:z.literal(false),message:z.string()}),
  z.object({available:z.literal(true),artifact:z.object({
    schema_version:z.literal(1),checkpoint_sha256:z.string(),analysis_unit:Unit,split:z.string(),
    sources:z.array(z.string()),patients:z.number(),studies:z.number(),slices:z.number(),
    classes:z.record(z.string(),Metric),
    history:z.array(z.object({epoch:z.number(),train_loss:z.number(),val_loss:z.number()})).optional(),
    partitions:z.record(z.string(),z.object({patients:z.number(),studies:z.number(),slices:z.number()})).optional(),
  })}),
]);

export const api = "/api/v1";
export const casePath = (id:string) => `/cases/${encodeURIComponent(id)}`;
export async function request<T>(path:string, schema:z.ZodType<T>, init?:RequestInit):Promise<T> {
  const timeout = AbortSignal.timeout(35_000);
  const signal = init?.signal ? AbortSignal.any([timeout,init.signal]) : timeout;
  const response = await fetch(api + path, {cache:"no-store", ...init, signal});
  if (!response.ok) {
    const body:unknown = await response.json().catch(() => null);
    const parsed = z.object({message:z.string()}).safeParse(body);
    throw new Error(parsed.success ? parsed.data.message : `Research service returned HTTP ${response.status}.`);
  }
  return schema.parse(response.status === 204 ? undefined : await response.json());
}
export const json = (method:string, value:unknown):RequestInit => ({
  method, headers:{"Content-Type":"application/json"}, body:JSON.stringify(value),
});
export const statusText: Record<Stage,string> = {
  created:"Awaiting input", validated:"Input validated", queued:"Queued", decoding:"Decoding input",
  preprocessing:"Preprocessing", classifying:"Running classifier", thresholds:"Applying thresholds",
  preparing:"Preparing results", completed:"Completed", failed:"Failed",
};
export const overallText: Record<z.infer<typeof Overall>,string> = {
  positive:"Model flag: ICH positive", negative:"Model flag: ICH negative", unable_to_assess:"Unable to assess",
};

export function isRunning(status:Stage) {
  return !["created","validated","completed","failed"].includes(status);
}
export const dateLabel = (value:string) => new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));
export const errorText = (error:unknown) => error instanceof Error ? error.message : "The operation could not complete.";
