export const brand = {
  name: process.env.NEXT_PUBLIC_PRODUCT_NAME || "NeuroTrace AI",
  tagline: "See beyond the scan.",
  description: "An AI research platform for exploring intracranial hemorrhage through deep learning, interpretable imaging and transparent model outputs.",
};

export const refs = {
  paper: "https://doi.org/10.1007/978-3-032-06004-4_1",
  github: "https://github.com/Shashwathp/Explainable-ICH-Detection-with-LLM-Agents",
  rsna: "https://registry.opendata.aws/rsna-intracranial-hemorrhage-detection/",
  bhx: "https://physionet.org/content/bhx-brain-bounding-box/1.1/",
  gradcam: "https://arxiv.org/abs/1610.02391",
  claim: "https://doi.org/10.1148/ryai.240300",
  decide: "https://doi.org/10.1038/s41591-022-01772-9",
};

export const subtypes = [
  { id: "EDH", name: "Epidural hemorrhage", location: "Between the skull and the dura", text: "An extra-axial collection in the epidural space, the compartment between the inner skull and the dura mater.", shape: "M29 16Q18 25 19 40Q36 32 29 16" },
  { id: "IPH", name: "Intraparenchymal hemorrhage", location: "Within the brain tissue", text: "Bleeding within the brain parenchyma. Research slice labels identify whether this compartment is involved in the supplied image.", shape: "M43 26Q54 20 57 30Q61 38 51 41Q39 39 43 26" },
  { id: "IVH", name: "Intraventricular hemorrhage", location: "Within the ventricular system", text: "Blood within cerebrospinal-fluid spaces called ventricles. IVH can occur with intraparenchymal and other subtypes.", shape: "M35 26L40 34L45 26L47 30L41 42L33 30Z" },
  { id: "SAH", name: "Subarachnoid hemorrhage", location: "Between the arachnoid and pia", text: "Bleeding in the subarachnoid space, including the sulci and cisterns through which cerebrospinal fluid circulates.", shape: "M35 27L40 36L48 31M29 26L34 24L33 19M50 45L58 41L60 35" },
  { id: "SDH", name: "Subdural hemorrhage", location: "Between the dura and arachnoid", text: "An extra-axial collection in the subdural compartment. Its anatomical location differs from an epidural collection.", shape: "M54 13Q70 24 65 45Q64 50 57 54Q76 42 68 23Q63 16 54 13" },
] as const;

export const stages = [
  { name: "CT input", status: "Available", text: "Select a single uncompressed CT DICOM slice, preview a PNG or JPEG, or open an original synthetic case." },
  { name: "Validation", status: "Available", text: "The server checks content signatures, dimensions, CT metadata and transfer syntax before preparing an image." },
  { name: "Preprocessing", status: "Available", text: "Apply the modality rescale to DICOM and use the exact windows, dimensions and normalization defined by the model manifest." },
  { name: "Classifier", status: "Requires checkpoint", text: "The candidate ResNet-18 produces five independent logits. A verified trained checkpoint is required to enable live scoring." },
  { name: "Decision engine", status: "Available", text: "Compare each independent score to its corresponding threshold. Any above-threshold subtype can trigger a model flag." },
  { name: "Explanation", status: "Requires checkpoint", text: "Class-specific Grad-CAM uses gradients from the final convolutional block. The demo offers separately labeled illustrative overlays." },
  { name: "Report", status: "Available", text: "Render a structured research summary using validated scores, decision states and analysis scope. Download its PDF or JSON representation." },
];
