# Security and privacy

The launcher binds the frontend and API to loopback. Authentication, authorization, TLS termination, and an approved privacy architecture are required before broader exposure. No regulatory compliance claims are made.

Uploads use strict signatures, supported encodings, pixel bounds, an incremental 12 MiB limit and an upload timeout. The server rejects archives before parsing and never extracts them. It uses UUID-based paths and a private local storage directory. No source filename or patient-identifying DICOM metadata is recorded. The consent step covers de-identification, including burned-in text. De-identification must be performed and verified by the data owner.

Default image storage lasts one hour. Set `NEUROTRACE_RETAIN_IMAGES=1` for the longer default of one day and set `NEUROTRACE_IMAGE_TTL_SECONDS` for an explicit interval. The example environment pins the interval to one hour. Cleanup runs at startup and periodically during operation. Case metadata, results and reports persist until deleted. Expired images produce an unavailable preview and remain independent of stored structured results. Browser localStorage contains theme and sidebar preferences only.

The API uses a bounded single-process worker, restricted origins for writes and non-cacheable responses. It loads trusted state dictionaries using `weights_only=True`, strict architecture matching and SHA-256 verification on the same open file. Application logging uses fixed error codes or exception types, with Uvicorn access logging disabled by the launcher.

Optional report assistance uses one fixed HTTPS provider route and a strict output schema. The user chooses whether to enable it on a report. Scope, subtype codes, scores and decision states are the only transmitted fields. No uploaded pixels, source metadata, filenames or user-entered case names leave the local pipeline through this adapter.
