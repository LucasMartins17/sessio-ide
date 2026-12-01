# Authentication

The Guest workspace works without Auth configuration. GitHub sign-in is available from the account icon in workspace setup and the editor when a Supabase project is configured. Sign-in opens another tab so the original workspace and its in-memory files stay open. The callback exchanges a PKCE code on the server and returns to a fixed completion page. The original tab refreshes its account state on return and when it receives a same-origin notification.

The Next.js Route Handlers use the official Supabase SSR and JavaScript clients. They store the app session in host-only, HttpOnly, SameSite=Lax cookies with Secure on HTTPS and the `__Host-` prefix in deployed environments. PKCE verifiers expire after 10 minutes. App session cookies expire after eight hours from the last cookie write. Access JWTs also expire and rotate through Supabase Auth. The production admission database independently requires an Auth session created within the last eight hours, checks its expiration and revocation, and verifies its owner. Protected routes verify the user with Auth, then read the verified access token's `session_id`. Sign-out clears app cookies, revokes the current Supabase session, and requests revocation of all workspaces attached to it.

GitHub provider tokens are stripped from the token response before the SDK can store the app session. The browser receives only the authenticated account's UUID, display name, allowlisted public avatar URL, and remote execution availability. Display fields have no role in authorization. Signed-in users outside the allowlist can keep using their local workspaces. [Supabase SSR guide](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs) · [Supabase session model](https://supabase.com/docs/guides/auth/sessions)

## Set up the dedicated Supabase project

1. When a Free project slot becomes available, create a dedicated project named `sessio-ide` in **South America (São Paulo)**, `sa-east-1`. Store the generated database password securely. [Supabase regions](https://supabase.com/docs/guides/platform/regions)
2. In **Authentication → URL Configuration**, set **Site URL** to `https://sessio-ide.vercel.app`. Add exactly `https://sessio-ide.vercel.app/auth/callback` to **Redirect URLs**. For an authorized local test, add either `http://127.0.0.1:3000/auth/callback` or `http://localhost:3000/auth/callback` to match the origin actually used. For Preview Auth use a dedicated test project and add the exact stable HTTPS preview URL and callback to that project's configuration. [Redirect URL configuration](https://supabase.com/docs/guides/auth/redirect-urls)
3. Apply and verify the [versioned migrations](DATABASE.md). Keep `public` exposed in the Data API for the service-role RPCs. Keep the `sessio` schema private.
4. From the project's **Connect** dialog or **Settings → API Keys**, take the project URL and its `sb_publishable_` key for `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Create a named `sb_secret_` key for the Production backend and set it as `SUPABASE_SECRET_KEY` in Vercel Production. OAuth itself uses the publishable key. Keep the secret key and database password in privileged environments. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
5. In **Authentication → Sign In / Providers**, enable GitHub using the OAuth App values below. Use GitHub as the only enabled provider for this beta and disable anonymous sign-ins. Leave the default Auth JWT expiry of 3,600 seconds unless the project already has a shorter supported policy.

## Register the GitHub OAuth App

In GitHub **Settings → Developer settings → OAuth Apps → New OAuth App**, use these values.

| Field | Value |
| --- | --- |
| Application name | `Sessio IDE` |
| Homepage URL | `https://sessio-ide.vercel.app` |
| Authorization callback URL | `https://<project-ref>.supabase.co/auth/v1/callback` |
| Device Flow | Leave disabled |

Use the callback shown by Supabase's GitHub provider panel. Copy the GitHub **Client ID** and generate a **Client Secret**. Enter them in the dedicated Supabase project's GitHub provider settings. The GitHub callback goes to Supabase. Supabase then redirects to Sessio's allowlisted `/auth/callback`. Sessio requests no extra scopes. Supabase's GitHub provider requests its default `user:email` scope so it can read the account's verified email for identity. Repository permissions are outside this phase. [GitHub OAuth App setup](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app) · [Supabase GitHub setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-github) · [Supabase GitHub provider source](https://github.com/supabase/auth/blob/master/internal/api/provider/github.go)

## Verify Auth before enabling execution

With the execution flags still off, open the deployed workspace as a guest. Confirm editing, ZIP export, and preview. Open the account dialog, sign in, and confirm the GitHub name and avatar. Sign out and confirm the editor retains the local files. Try a cancelled OAuth consent and a callback without a code. The original workspace should stay open and show a sign-in error when it receives the completion notification. Check that unauthorized and expired sessions cannot create an execution workspace. [Production rollout](PRODUCTION-EXECUTION.md)
