# Setup

One-time checklist for the repo owner. You don't need any prior Cloudflare or Firebase experience.

The deploy workflow (`.github/workflows/deploy-web.yml`) runs on its own after CI succeeds on `main`. You can also run it by hand: GitHub repo, Actions tab, "Deploy web", "Run workflow". Until the values below are set, it skips the steps it can't do, prints a notice, and stays green.

Repository variables and secrets live in GitHub: repo, Settings, Secrets and variables, Actions. There are two tabs: **Variables** (plain values) and **Secrets** (hidden after saving). Use the one named in each step.

## Firebase

1. Go to <https://console.firebase.google.com>, click "Create a project", name it, and finish the wizard. Google Analytics is not needed. The project stays on the free Spark plan unless you upgrade it.
2. On the project home page, click the web icon (`</>`) to add a web app. Register it (no Firebase Hosting needed). Firebase shows a `firebaseConfig` block. Add these as **Variables**:
    - `VITE_FIREBASE_API_KEY`: `apiKey`
    - `VITE_FIREBASE_AUTH_DOMAIN`: `authDomain`
    - `VITE_FIREBASE_PROJECT_ID`: `projectId`
    - `VITE_FIREBASE_APP_ID`: `appId`
    - `FIREBASE_PROJECT_ID`: the same value as `projectId`

    These config values are public by design: they ship inside the web app and only identify the project. What protects the data is the Firestore security rules in `firebase/firestore.rules`, which the workflow deploys.
3. Left menu, Build, Firestore Database, "Create database". Pick a location and choose **production mode**. The workflow deploys the real rules afterwards.
4. Left menu, Build, Authentication, "Get started", then the Sign-in method tab. Enable:
    - **Anonymous**.
    - **Google**: toggle on, pick a support email, save.
    - **GitHub**: toggle on. Firebase shows a callback URL; copy it. Then on GitHub go to Settings, Developer settings, OAuth Apps, "New OAuth App". Use any name, any homepage URL, and paste the callback URL as the authorization callback URL. Create it, generate a client secret, and paste the Client ID and secret back into Firebase.
5. Authentication, Settings tab, Authorized domains, "Add domain". Add:
    - `spidrun.<account>.workers.dev`, where `<account>` is your Cloudflare workers subdomain (shown after the first deploy, and under Workers & Pages in Cloudflare).
    - `spidrun.com`.
6. Service account for deploying rules: in the Google Cloud console (<https://console.cloud.google.com>, same project), go to IAM & Admin, Service Accounts, "Create service account". Then IAM & Admin, IAM, grant that account two roles: **Firebase Rules Admin**, and **Service Usage Consumer** (the deploy checks that the Firestore API is enabled, and fails with a 403 without it). Back in Service Accounts, open it, Keys tab, Add key, Create new key, JSON. Paste the whole contents of the downloaded file into a **Secret** named `FIREBASE_SERVICE_ACCOUNT`, then delete the file from your machine.

## Cloudflare

7. Create a free account at <https://dash.cloudflare.com> and add the domain (Websites, "Add a domain"). Then My Profile, API Tokens, "Create Token", and use the **Edit Cloudflare Workers** template:
    - Account Resources: Include, your account.
    - Zone Resources: Include, Specific zone, `spidrun.com`. The deploy attaches the domain to the worker, which needs this zone. No other zone and no full access is needed.

    Save the token as a **Secret** named `CLOUDFLARE_API_TOKEN`. Find your account ID on the Workers & Pages overview page (right side) and save it as a **Secret** named `CLOUDFLARE_ACCOUNT_ID`.

## First deploy

Merge to `main` and wait for CI, or run "Deploy web" by hand. The site appears at `https://spidrun.<account>.workers.dev`. Use that for the authorized domain in step 5 if you haven't yet.

## Custom domain

`apps/web/wrangler.jsonc` routes `spidrun.com` to the worker as a custom domain, so every deploy creates its DNS record and certificate. Add `spidrun.com` to Firebase authorized domains (step 5), or sign-in will fail on it.
