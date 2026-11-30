# Security Policy

Security fixes target the latest revision of the project. Report vulnerabilities privately through the repository's GitHub security advisory form when available. Include the affected revision, reproduction steps, and expected impact. Use redacted examples and remove credentials and personal data from attachments.

## Local demo boundaries

- Workspace contents and editor history live in tab memory. The workspace uses no browser storage for code or credentials and sends no workspace files to a server.
- The app makes no requests to analytics, AI services, GitHub APIs, or code execution services. Links to GitHub open the public repository when selected.
- Closing a session clears the app's file state. The session timer is enforced locally. Browser or operating system recovery, crash dumps, forced tab closure, and physical access are outside the demo's guarantees.
- An exported JSON file remains on the user's device and contains the complete workspace in plain text. Verify the download and manage the file as you would any local copy of your code.
- Phase 01 has no sign-in, remote credentials, infrastructure isolation, or sandbox. Run shows the remote execution requirement in the Output panel.
