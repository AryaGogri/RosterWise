# Manual deployment

## Vercel demo

1. Commit the application and lockfile to your GitHub repository and push the branch you want to deploy.
2. In Vercel choose **Add New → Project** and import that branch of **AryaGogri/RosterWise**. Set the root to the directory containing package.json (the repository root).
3. Select **Next.js**, Node.js **24.x**, install command `npm ci` and build command `npm run build`. Keep the framework output default. Leave environment variables empty for the recruiter demo.
4. Deploy. Open the URL in a fresh private window and follow DEMO_GUIDE.md. Record the public URL in the submission email. Demo state belongs to that browser and origin.

## Supabase team workspace

1. Create or select a Supabase PostgreSQL project. In SQL Editor run the complete `supabase/migrations/001_workspace.sql` once on a fresh database. It installs tables, RLS, grants and an atomic save function.
2. Copy `.env.example` to `.env.local`. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to the project URL and public anon key. Set SUPABASE_SERVICE_ROLE_KEY to the server-only service role key. Store these same three values in Vercel project environment settings. Never prefix the service key with NEXT_PUBLIC.
3. From the repository root run `npm ci` and `node --env-file=.env.local --import tsx supabase/seed.ts`. The seed expects an empty workspace. A repeat invocation rejects the stale initial revision.
4. In Supabase Authentication → Users, create the required users. Use their actual UUIDs in SQL Editor. Run one insert per user with a unique membership appropriate for that person:

~~~sql
insert into public.profiles(user_id, employee_id, role)
values ('REPLACE_WITH_AUTH_USER_UUID'::uuid, 'e0', 'Operations Manager');
~~~

   Valid roles are Operations Manager, Pod Lead and Employee. For a Pod Lead, choose the employee ID stored in the appropriate pods.lead column. The five initial leads are e0 through e4. Membership administration requires a trusted database administrator.
5. Redeploy Vercel after setting variables. Open Settings → Team sign-in. Confirm a manager can save, a pod lead can review only their pod, and an employee cannot write. Signed-out visitors still receive their isolated demo.

## Optional integrations

- Set GEMINI_API_KEY on the server for Gemini 2.5 Flash conflict action selection. Requests contain validated counts, reason and action labels. Missing keys, timeouts and invalid replies use the local explanation.
- For direct Sheets export, enable Google Sheets API on your Google project. Configure an OAuth consent screen and a web client with your exact deployed origin in **Authorized JavaScript origins**. Grant test-user access if the consent screen is in testing. Set NEXT_PUBLIC_GOOGLE_CLIENT_ID and rebuild. In Reports and Exports, choose **Export to my Google Drive** and authorize drive.file. A new spreadsheet is created. CSV and Excel downloads require no Google configuration.
- Complete live provider checks on your deployment. Local tests use an embedded PostgreSQL runtime and a browser demo.
