# Security Policy

Security fixes target the latest revision of the project. Report vulnerabilities privately through the repository's GitHub security advisory form when available. Include the affected revision, reproduction steps, and expected impact. Use redacted examples and remove credentials and personal data from attachments.

## Public Alpha boundaries

- Workspace contents and editor history live in tab memory. The session uses no browser storage for code, output, or tokens. Only authorized private execution sends a selected source file to the server and Vercel Sandbox.
- Closing a session clears application state. Expiry clears the live editor, output, and operator authorization. The app holds an export snapshot for up to two minutes after the deadline while the tab can run. It rechecks the deadline when the tab resumes and clears the snapshot if the recovery window has elapsed. Browser or operating system recovery, crash dumps, and physical access are outside these guarantees.
- Exported JSON, ZIP, and individual files remain on the device. They contain source in plain text.
- Preview rebuilds markup from an allowlist and renders it in an opaque-origin iframe with an empty sandbox permission set and a restrictive content security policy. Scripts, navigation links, network resources, frame embedding, and form submissions are removed or blocked. CSS may affect the preview only.
- Public responses deny cross-site framing and limit unneeded browser permissions. Keep private operator credentials out of public Vercel projects.

## Optional private execution

- The execution API rejects deployed and production requests before parsing the body. Private development requires explicit server configuration, a loopback host and matching origin, and the separate operator token.
- The backend bounds request size and body read time, validates file names and runtime eligibility, and accepts a single authorized request at a time per local server. It uses fixed commands and uploads only the active file. It avoids logging source, program output, and credentials. The development token and Vercel credentials stay out of the microVM.
- The SDK creates a nonpersistent sandbox with a fixed service-side deadline, one vCPU, and denied network access. Execution has a shorter request deadline and bounded output capture. Cleanup applies on success, cancellation, timeout, and errors. If remote cleanup cannot be confirmed, the deadline remains the fallback.
- The adapter has controlled test coverage. Live isolation, runtime binaries, and cleanup have yet to be verified with an authorized Vercel project. See [execution engine](docs/EXECUTION-ENGINE.md).
