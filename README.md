# Setey Brhaney Haftie - Professional Portfolio

A responsive React portfolio with a private CV-management dashboard and an email-enabled contact form. Vercel serverless API routes handle administrator sign-in, CV uploads, and contact form delivery. Contact messages are sent to the email address shown on the portfolio through Resend. No database is used.

## What visitors can do

- View the portfolio, education, skills, internship, training, project areas, and contact details.
- Download the public CV PDF.
- Send a message through the contact form. The message is delivered to the portfolio email address, and the visitor's email is set as the reply-to address.

Visitors do not receive an upload control. The `/admin` page is not linked in the public navigation. Someone who types `/admin` can reach the sign-in screen, but cannot see the authenticated dashboard or upload anything without the administrator password.

## Public CV download

The portfolio's Download CV links serve `public/images/seteysetey22 (1).pdf` directly. This is the original provided PDF; the build copies it unchanged. Public downloads do not use the CV API or modify the PDF.

The private `/admin` dashboard and Blob upload API remain separate from the public download links. Uploading a PDF there does not replace the public static CV.

## One-time Vercel setup

### 1. Deploy the project

1. Push this folder to a GitHub repository.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Use the standard Vite settings:
   - Build command: `npm run build`
   - Output directory: `dist`
   - Install command: `npm install`

### 2. Create public CV storage

1. Open the Vercel project's **Storage** tab and create a **Blob** store.
2. Choose **Public** access because visitors need to download the CV.
3. During setup, enable **Add a read-write token env var to this connection**. `handleUpload` needs this server-side token to create restricted upload tokens. The token stays in Vercel environment variables and is never included in the website bundle.
4. Connect the store to this Vercel project for Production and Preview. Vercel also supplies the store connection credentials used by the server API.

### 3. Add administrator secrets

In Vercel **Project Settings → Environment Variables**, add:

- `ADMIN_PASSWORD`: a unique password with at least 20 characters. Use a password manager to create and store it.
- `SESSION_SECRET`: a randomly generated secret with at least 32 characters. Generate one with:

  ```bash
  node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
  ```

Apply these secrets to the environments you will use (Production and, if needed, Preview). Never use `VITE_` in these variable names: `VITE_` values are exposed to the browser. Do not commit real credentials or `.env.local`.
Changing `SESSION_SECRET` invalidates existing admin sessions.

### 4. Redeploy and test

After connecting Blob and adding secrets, redeploy so the serverless functions receive the configuration. Then:

1. Visit `/admin` and sign in with `ADMIN_PASSWORD`.
2. Upload a PDF up to 50 MB.
3. Open the public portfolio and click **Download CV** to confirm the new file is served.
4. Sign out. Without the password, upload requests are rejected.

The login route is not linked from the public site and is marked `noindex`, but do not rely on an obscure URL as security. The password and API authorization are the access controls. Use a strong unique password; consider enabling Vercel Firewall rate limiting for `POST /api/admin/login` where available.

## Configure automatic contact email

The contact form sends messages to the email address in `src/data/content.js` using Resend. The API key and sender address stay on the server and must never use a `VITE_` prefix.

1. Create a Resend account and verify a domain you control. Add the DNS records Resend provides at your domain registrar.
2. Create a Resend API key.
3. In Vercel **Project Settings → Environment Variables**, add:
   - `RESEND_API_KEY`: the private API key from Resend.
   - `RESEND_FROM_EMAIL`: a sender on the verified domain, such as `Portfolio Contact <contact@your-domain.com>`.
4. Apply the values to Production (and Preview if needed), then redeploy.
5. Submit a test message from the public contact form and confirm it arrives at the portfolio email address.

Do not commit the Resend API key or put it in a `VITE_` variable. The API checks same-origin requests, validates and size-limits fields, and includes a honeypot. Consider enabling Vercel Firewall rate limiting for `POST /api/contact` to reduce spam.

## Run and test locally

Requirements: Node.js 20.19+ or 22.12+, and npm.

```bash
npm install
npm run dev
```

`npm run dev` starts the Vite website. Vercel API routes require the Vercel development server. To test the complete admin/upload flow locally:

1. Sign in to Vercel and link this folder:

   ```bash
   npx vercel login
   npx vercel link
   ```

2. Connect a Blob store to the project's Development environment and configure the admin secrets in Vercel.
3. Pull Development environment values and start the full app:

   ```bash
   npx vercel env pull .env.local
   npm run dev:vercel
   ```

4. Open the local URL printed by Vercel (typically `http://localhost:3000`) and add `/admin`.

Keep `.env.local` private; it is ignored by Git. The `npm run dev` Vite preview on port 5173 does not serve the serverless API routes, so admin sign-in and uploads cannot work from that preview.

Run the code checks with:

```bash
npm test
npm run lint
npm run build
```

## Project structure

- `src/App.jsx` - Public portfolio page and visitor CV download links.
- `src/AdminDashboard.jsx` - Unlinked administrator login and upload interface.
- `src/data/content.js` - Portfolio content.
- `api/admin/` - Password login, session check, logout, and protected upload endpoints.
- `api/contact.js` - Validates contact messages and sends them using Resend.
- `api/cv.js` - CV storage metadata endpoint used by the private dashboard.
- `server/adminAuth.js` - Signed session and origin-validation helpers.
- `public/images/setey.jpg` - Provided portrait.
- `public/images/seteysetey22 (1).pdf` - Public CV PDF served by the portfolio download links.
- `.env.example` - Names and minimum requirements for administrator secrets; it contains no real credentials.
- `tests/adminAuth.test.js` - Authentication, origin, and invalid-upload tests.
- `vercel.json` - Rewrites `/admin` to the React app and prevents indexing that path.

The project does not use a database. Vercel Blob stores the public CV; server-side Vercel environment variables hold the administrator and Blob credentials.
