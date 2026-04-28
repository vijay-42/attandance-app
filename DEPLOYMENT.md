# Deployment Guide — Vercel + Render + Supabase

Deploy your RRH Attendance app to production in 30 minutes.

| Layer | Provider | Cost |
|-------|----------|------|
| Database | Supabase (PostgreSQL) | Free tier |
| Backend API | Render (Node.js Web Service) | Free tier |
| Frontend | Vercel (React static) | Free tier |

---

## Step 1: Set Up Supabase Database

1. Go to **https://supabase.com** → Sign up / log in
2. Click **New Project**
   - Name: `rrh-attendance`
   - Database password: pick a strong password (you'll need this)
   - Region: closest to your users
3. Wait ~2 minutes for the database to provision

### Initialize the schema

4. In Supabase dashboard → **SQL Editor** → **New query**
5. Copy the entire contents of [`backend/schema.sql`](backend/schema.sql) **EXCEPT the first 3 lines** (`CREATE DATABASE`, `\c`, and `CREATE EXTENSION` — Supabase already handles these)
6. Paste and click **Run**. You should see "Success" with all tables created.

### Get the connection string

7. Go to **Project Settings → Database**
8. Find **Connection string** → **URI** tab → copy it. Looks like:
   ```
   postgresql://postgres:[YOUR-PASSWORD]@db.abcxyz.supabase.co:5432/postgres
   ```
9. Replace `[YOUR-PASSWORD]` with your real password — save this string for Step 2.

> **Note:** Supabase's free tier pauses after 1 week of inactivity. The first request after pause takes ~10s to wake up.

---

## Step 2: Deploy Backend to Render

1. Push your code to GitHub if you haven't:
   ```
   git init
   git add .
   git commit -m "Initial commit"
   git remote add origin https://github.com/YOUR_USERNAME/attendance-app.git
   git push -u origin main
   ```

2. Go to **https://render.com** → Sign up / log in
3. Click **New → Web Service**
4. Connect your GitHub repo and select it
5. Configure:
   - **Name**: `rrh-attendance-api`
   - **Root Directory**: `backend`
   - **Runtime**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Plan**: Free

6. Click **Advanced → Add Environment Variable** and add:

| Key | Value |
|-----|-------|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Your Supabase connection string from Step 1.9 |
| `JWT_SECRET` | A long random string (e.g. paste output of `openssl rand -hex 32`) |
| `ALLOWED_ORIGINS` | (leave blank for now — fill in after Step 3) |
| `RP_ID` | (leave blank for now — fill in after Step 3) |
| `ORIGIN` | (leave blank for now — fill in after Step 3) |

7. Click **Create Web Service**. Render will build and deploy (~3 minutes).
8. Once live, you'll get a URL like `https://rrh-attendance-api.onrender.com`. Copy this — you'll need it for Step 3.

> **Note:** Render's free tier sleeps after 15 minutes idle. First request after sleep takes ~30s to wake up.

### Test the backend

```bash
curl https://YOUR-RENDER-URL.onrender.com/api/health
# Should return: {"status":"ok","env":"production","timestamp":"..."}
```

---

## Step 3: Deploy Frontend to Vercel

1. Go to **https://vercel.com** → Sign up / log in
2. Click **Add New → Project**
3. Import your GitHub repo
4. Configure:
   - **Framework Preset**: Create React App
   - **Root Directory**: `frontend`
   - **Build Command**: `npm run build` (auto-detected)
   - **Output Directory**: `build` (auto-detected)

5. **Environment Variables** → click "Add" and enter:

| Key | Value |
|-----|-------|
| `REACT_APP_API_URL` | `https://YOUR-RENDER-URL.onrender.com/api` |
| `GENERATE_SOURCEMAP` | `false` |

6. Click **Deploy**. Vercel will build (~2 minutes) and give you a URL like `https://rrh-attendance.vercel.app`.

---

## Step 4: Wire Everything Together

Now go BACK to Render and update those 3 env vars you left blank:

1. Render dashboard → your service → **Environment**
2. Set:

| Key | Value |
|-----|-------|
| `ALLOWED_ORIGINS` | `https://rrh-attendance.vercel.app` (your Vercel URL) |
| `RP_ID` | `rrh-attendance.vercel.app` (Vercel domain WITHOUT https://) |
| `ORIGIN` | `https://rrh-attendance.vercel.app` (your Vercel URL) |

3. Click **Save Changes** → Render redeploys automatically (~1 min)

### You're live! 🎉

Open your Vercel URL → register an admin → start adding employees.

---

## Important Production Notes

### Photos won't persist on Render's free tier
Render's filesystem is **ephemeral** — every restart wipes `/uploads`. Your face images & check-in photos will disappear.

**Solution options:**
- **For testing**: Ignore — face descriptors (the actual recognition data) are stored in Supabase and persist
- **For real production**: Switch to Supabase Storage or AWS S3 for photo storage (let me know if you need this)

### Cold-start delays
Both Render and Supabase free tiers go to sleep when idle. First request after sleep can take 30 seconds. This is fine for demos, not great for production. Upgrade to paid tier ($7/mo each) to avoid sleep.

### WebAuthn (Fingerprint) gotchas
The `RP_ID` MUST exactly match the domain (no `https://`, no path). If users get fingerprint errors after deploy, double-check this.

### face-api.js model files
The 7MB of model weights in `frontend/public/models/` are uploaded as static files by Vercel. They're cached aggressively (1 year) thanks to `vercel.json` headers.

---

## Update Workflow

After the initial deploy, future updates are automatic:

1. `git push` to your GitHub repo
2. **Vercel** rebuilds frontend
3. **Render** rebuilds backend

Both happen in parallel within 2-3 minutes.

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Backend `502 Bad Gateway` on Render | Check Render logs. Usually means DATABASE_URL is wrong or Supabase is paused. |
| `CORS error` in browser console | `ALLOWED_ORIGINS` on Render must exactly match Vercel URL (with https://) |
| Frontend says "Cannot reach backend" | `REACT_APP_API_URL` on Vercel must end with `/api` and be HTTPS |
| Fingerprint registration fails | `RP_ID` on Render must be the bare domain (no https://, no slash) |
| Camera works locally but not on Vercel | Vercel always serves HTTPS — camera works automatically. Check browser permission. |
| Database errors | Run schema.sql in Supabase SQL Editor (skip the CREATE DATABASE line) |
| Photos go missing | Render filesystem is ephemeral — see "Important Production Notes" above |

---

## Cost Summary (all on free tiers)

- **Supabase**: 500 MB database, 1 GB file storage, 2 GB bandwidth — free
- **Render**: 750 hours/month web service — free (sleeps after 15 min idle)
- **Vercel**: 100 GB bandwidth, unlimited static — free

Total: **$0/month** for small teams. Upgrade individual services as you grow.
