# 1StarHammock

1StarHammock is a full-stack, mobile-first accountability application. It presents a factual personal account, provides a direct voluntary link to the relevant public listing, and lets authenticated users privately document review evidence. The application contains **no payment, wallet, token, or blockchain functionality**.

## Product boundaries

The public narrative is deliberately limited to the documented pre-paid booking context, the forced move to a smaller dorm room, and the reported rude staff interaction. The application does not ask users for a particular rating. The exact action statement is: **“If you believe this was wrong, share your honest opinion.”**

Submitted evidence is private. A submitted Google profile URL is converted to a SHA-256 hash for duplicate detection; the original URL is not stored in the database. Screenshots are stored through the configured storage service, are screened server-side for visible evidence relevance, and remain available only to the owner review queue. Automated screening is a triage signal, not final adjudication.

## Local development

Install dependencies and run the development process:

```bash
pnpm install
pnpm dev
```

Run the production checks before deployment:

```bash
pnpm check
pnpm test
pnpm build
```

## Vercel deployment

The repository includes `vercel.json` and `api/[...path].ts` so Vercel can serve the Vite client from `dist/public` and route application requests to a serverless Express handler. Import the repository into Vercel and configure the required environment values before the first production deployment.

| Environment variable | Required purpose |
| --- | --- |
| `DATABASE_URL` | MySQL-compatible database used for identities, private records, and audit events. |
| `JWT_SECRET` | Server-side session signing secret. Use a strong, unique production value. |
| `OAUTH_SERVER_URL` | OAuth service base URL. |
| `VITE_OAUTH_PORTAL_URL` | Browser-visible OAuth portal URL. |
| `VITE_APP_ID` | OAuth application identifier. |
| `BUILT_IN_FORGE_API_URL` | Server-side storage and vision-validation API base URL. |
| `BUILT_IN_FORGE_API_KEY` | Server-side credential for storage and vision validation. Keep private. |
| `OWNER_OPEN_ID` | OAuth identity authorized to access `/admin`. |
| `OWNER_NAME` | Owner display name. |

> The application will deploy without wallet or payment credentials. However, the secure upload and AI screen depend on valid storage and model-service credentials. Configure production OAuth redirect URLs for the final Vercel domain before inviting users to sign in.

## Owner workflow

The authenticated OAuth identity whose `openId` matches `OWNER_OPEN_ID` receives the `admin` role. That owner can open `/admin`, inspect the private screenshot and automated screening result, then approve or reject the record with an optional note. Public counters reflect totals from verified internal records and never expose individual submissions.
