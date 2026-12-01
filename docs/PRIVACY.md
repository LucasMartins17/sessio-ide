# Sessio IDE privacy notice

Sessio IDE is a public alpha for temporary workspaces. Vercel serves the website. You can edit, preview, validate JSON, and export files as a guest. The app keeps workspace files, preferences, and local output in the current tab’s memory. After the deadline, eligible files remain available for export for up to two minutes while the app can run. Closing or reloading the tab can discard your work. Export what you want to keep. Downloads and text copied to the clipboard can remain on a shared device.

## Optional GitHub sign-in

GitHub authenticates you and Supabase Auth manages the account and session. Supabase can receive account identity data, including the verified email requested by its GitHub integration. Sessio displays a name and may load a public avatar directly from GitHub, which receives that image request. The app stores its Supabase session in protected browser cookies. Sign out on a shared device. The Supabase account record remains after sign-out.

## Private execution beta

Run is currently restricted to the project owner. A Run request sends the selected file’s path and contents to the Sessio Vercel Function. The Function sends the file contents to Vercel Sandbox for execution. The browser displays the returned output. The app stores operational metadata in Supabase PostgreSQL, including user, workspace and request identifiers, runtime, timestamps, outcome, and cleanup state. Source and output stay out of the app database.

The daily maintenance job removes expired remote workspace records and revocation markers after one day and execution records after 32 days. Failed or missed jobs can delay removal. Profiles and allowlist entries remain until removed or until the corresponding Auth account is deleted. Cloud providers may retain service logs and backups under their own terms. Closing the editor clears application state. See the provider policies for their handling of data. [Vercel](https://vercel.com/legal/privacy-policy) · [Supabase](https://supabase.com/privacy) · [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)

For privacy or account deletion requests, contact the maintainer privately through the repository’s [security reporting channel](../SECURITY.md). Keep code, account data, and credentials out of public issues.
