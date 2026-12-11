# PulseWorks

Run the frontend and backend locally without Docker.

## Requirements

- Node.js 22.12 or newer
- MongoDB Community Server installed and running on `127.0.0.1:27017`

## Install and run

From this directory, install each app's dependencies:

```powershell
npm install
npm install --prefix backend
npm install --prefix frontend
npm run dev
```

If a frontend dev server is already running on port 5173, stop it before
starting both apps with this command.

Open <http://localhost:5173>. The Vite development server proxies API and
Socket.IO requests to the backend on port 3000. Check the backend at
<http://localhost:3000/api/health>.

The default `npm run dev` uses the local MongoDB database
`PulseWorksAI`. The local development settings in
`backend/local.env.example` override only the database URL and development JWT
secret; optional API keys in `backend/.env` remain available. These defaults
are for local development only, not production.
The Users page stores contacts in MongoDB, scoped to the signed-in account.

The root `.env` and `compose.yaml` are for Docker Compose; local npm commands
read backend settings from `backend/.env`.

To use the existing MongoDB Atlas settings in `backend/.env` instead, allow
your current public IP address in Atlas and run:

```powershell
npm run dev:cloud
```

## Checks

```powershell
npm run build
npm test
```

## Deploy to Vercel and Render

The repository includes `frontend/vercel.json` for client-side routes and
`render.yaml` for the Node API. Keep the existing `.env` files local; they are
ignored by Git. If a real secret was ever committed, rotate it even after
removing it from the current files.

1. Push the repository to your Git provider.
2. In Render, create a Blueprint from the repository root. Set `MONGO_URI` to
   your production MongoDB connection string and `CORS_ORIGIN` to the exact
   Vercel site origin, such as `https://your-project.vercel.app`. Render
   generates `JWT_SECRET`. Add `GEMINI_API_KEY` and the `CLOUDINARY_*` values
   in Render only if those features are enabled.
3. Configure the MongoDB provider to allow connections from the Render
   service's outbound IP addresses. Avoid allowing all IPs for production.
4. In Vercel, import the same repository and set its Root Directory to
   `frontend`. Use the Vite framework preset and set `VITE_API_URL` to the
   Render service URL, for example `https://pulseworks-api.onrender.com`.
   `VITE_SOCKET_URL` is optional when Socket.IO uses that same URL.
5. Redeploy the frontend after setting its environment variables. Check the
   Render health endpoint at `/api/health`.

`VITE_*` values are included in browser code, so only put public URLs there;
never put database credentials, JWT secrets, or provider API keys in Vercel
frontend variables. If you use a custom Vercel domain, update `CORS_ORIGIN` in
Render to that exact origin and redeploy the API.
