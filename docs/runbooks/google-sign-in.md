# Google sign-in

How to get a Google OAuth client and use it. Without one, the dev and e2e stacks sign in with the fake provider (`OAUTH_PROVIDER=fake`): `/api/auth/google?as=player1` signs in as `player1@test.meridian.local`, and `?as=unverified-…` gives an account without a verified email. The fake provider is refused when `NODE_ENV=production`.

## Google Cloud Console (once)

1. Create a project (for example `meridian`) at https://console.cloud.google.com/.
2. **Google Auth Platform → Branding** (the OAuth consent screen): app name `Meridian`, your support email, developer contact email.
3. **Audience**: user type **External**. While the app is in **Testing**, only the listed **test users** can sign in (up to 100): add yourself and the players. Publishing the app removes the list; with only the `openid email profile` scopes Google does not require verification.
4. **Data access**: scopes `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`. Nothing else.
5. **Clients → Create client**, type **Web application**:
   - Authorized JavaScript origins: `http://localhost:8080` (and the production origin, `https://<domain>`).
   - Authorized redirect URIs: `http://localhost:8080/api/auth/google/callback` (and `https://<domain>/api/auth/google/callback`).
   - One client can hold both; a separate client per environment is tidier.
6. Copy the client ID and the client secret. The secret is shown in full only once.

## Local stack with real Google

Put these in `infra/compose/.env` (git-ignored; never commit it, never paste the secret anywhere else):

```
OAUTH_PROVIDER=google
GOOGLE_CLIENT_ID=<client id>.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=<client secret>
ADMIN_EMAIL=<your Google email>
```

`ADMIN_EMAIL` makes you the admin (ADR-019): your next sign-in gives your account every permission, including `identity.permission.manage`, so the Users screen (`/admin/users`) appears in the account menu. Without it the stack uses `admin@test.meridian.local`, the fake provider's `admin` user.

Then `pnpm stack --profile full up -d --build` and open http://localhost:8080. The redirect URI is fixed to `http://localhost:8080/api/auth/google/callback`, so keep `EDGE_HOST_PORT` at 8080 when using Google. `pnpm test:system` needs the fake provider: remove `OAUTH_PROVIDER` (or set it to `fake`) before running it.

Vite dev (`pnpm --filter @meridian/web dev`, http://localhost:5173) works with either provider: the proxy sends `/api` to edge, and the sign-in callback lands on http://localhost:8080.

## Production (TrueNAS app env)

`OAUTH_PROVIDER=google`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `OAUTH_REDIRECT_URL=https://<domain>/api/auth/google/callback` and `ADMIN_EMAIL=<the GM's Google email>` on identity; `PUBLIC_ORIGIN=https://<domain>` on gateway, with `SESSION_COOKIE_SECURE` left at its default (`true`). All variables are listed in [`../env.md`](../env.md).

### The first admin

No seed, shell command or second deploy is needed, even on an empty database:

1. Set `ADMIN_EMAIL` to the GM's Google email in the app env, then deploy.
2. The GM signs in once. That sign-in creates the account with every permission.
3. The GM grants permissions to players on the Users screen (account menu → Users).

Changing `ADMIN_EMAIL` takes effect when identity restarts (any redeploy): the new admin gets every permission at their next sign-in, and the old one loses `identity.permission.manage` but keeps their other permissions until someone revokes them.

## Troubleshooting

- No Users item in the account menu for the admin: check `ADMIN_EMAIL` on identity matches the Google account's email (case doesn't matter), then sign out and in again. identity logs `admin setup done` with `adminFound` at startup.
- Still signed in as `Player1` with no Google screen: the stack didn't get `OAUTH_PROVIDER=google`. Compose reads `.env` only from `infra/compose/` (next to `compose.dev.yml`) of the checkout you run `pnpm stack` from, not from the repo root or another worktree. Check with `docker inspect meridian-identity-1 --format '{{range .Config.Env}}{{println .}}{{end}}' | grep OAUTH_PROVIDER`.
- `redirect_uri_mismatch`: the redirect URI in the Console must match `OAUTH_REDIRECT_URL` exactly (scheme, host, port, path).
- `access_denied` / "app not verified" for a player: add them as a test user, or publish the app.
- identity does not start: its log lists the missing variable (`GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are required when `OAUTH_PROVIDER=google`).
