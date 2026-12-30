# KalaiConnect

> **Your Talent, Your Opportunity**

KalaiConnect is a full-stack talent and collaboration platform where people with **any talent** (art, music, cooking, craft, sports, tech, film, writing, and more) upload their skills and ideas with real proof, get verified by admins, discover each other, collaborate with built-in team chat, and rate each other after completing projects.

---

## Tech Stack

- **Frontend:** React 18 + Vite, JavaScript, HTML, CSS, React Router v6, Lucide Icons
- **Backend:** Node.js + Express REST API
- **Database:** SQLite via built-in `node:sqlite` (auto-created and auto-seeded on first run under `server/data/kalaiconnect.db`)
- **Auth:** JWT (`jsonwebtoken`) + salted password hashing (`bcryptjs`) with an auto-generated secret persisted in `server/data/.jwt_secret`
- **File Uploads:** `multer` supporting images (JPG, PNG, WebP, GIF up to **5 MB**), PDFs (up to **10 MB**), and videos (MP4, WebM, MOV up to **25 MB**), or external `http(s)` links
- **Zero external services:** No Firebase, no paid APIs, no API keys required

---

## Prerequisites

- **Node.js 22.5+** (recommended: Node.js 24/26, which includes `node:sqlite` built in)
- **npm**

---

## Quick Start (2 Commands Total)

```bash
# 1. Install all frontend & backend dependencies
npm install

# 2. Start both the Express API (:4000) and Vite React frontend (:5173)
npm run dev
```

Open **http://localhost:5173** in your browser.

The SQLite database and demo seed data (plus local sample proof artwork) are created **automatically** on first startup.

### Production Build & Single-Server Run

```bash
npm run build
npm start
```

Open **http://localhost:4000** (Express serves both `/api/*`, `/uploads/*`, and the built React app from `client/dist`).

---

## Demo Login Details

All demo accounts are auto-seeded on first run (and can be restored anytime via **Admin Dashboard → Reset Demo Data**):

| Role | Name | Email | Password | Specialty |
| --- | --- | --- | --- | --- |
| **Admin** | Arjun Nair | `admin@kalaiconnect.local` | `Admin@123` | Platform Curator & Verifier |
| **Main User 1** | Maya Raman | `maya@kalaiconnect.local` | `Demo@123` | Visual Artist & Muralist (Chennai) |
| **Main User 2** | Karthik Subramanian | `karthik@kalaiconnect.local` | `Demo@123` | Fusion Chef & Food Photographer (Bengaluru) |
| Sample User | Ananya Iyer | `ananya@kalaiconnect.local` | `Demo@123` | Music Producer & Carnatic Flute (Mumbai) |
| Sample User | Rohan Deshmukh | `rohan@kalaiconnect.local` | `Demo@123` | Ceramicist & Stoneware Maker (Pune) |
| Sample User | Zoya Khan | `zoya@kalaiconnect.local` | `Demo@123` | Movement Coach & Parkour Creator (Hyderabad) |
| Sample User | Vikram Patel | `vikram@kalaiconnect.local` | `Demo@123` | Creative Technologist & WebGL Builder (Ahmedabad) |

---

## 3-Minute Demo Script

Use this flow to showcase every core feature live:

1. **0:00 – 0:25 | Landing & Discovery**
   - Open `http://localhost:5173` — highlight the purple & black theme, tagline *"Your Talent, Your Opportunity"*, proof showcase cards, and live stats.
   - Click **Explore Talent** → search `"mural"` or toggle **Verified** → open **Maya Raman**'s profile to show her verified badges, portfolio proof, and availability.
2. **0:25 – 0:55 | Creator Sign-In & Proof Post**
   - Click **Log in** → click quick-fill **Maya (Creator)** → sign in.
   - Open **Explore → New Post** → publish an **Idea Post** or **Wanted Post** with an uploaded proof image/PDF/video or link.
   - Briefly show **Opportunities** tab where creators apply with a cover note and owners shortlist/accept applicants.
3. **0:55 – 1:40 | Two-User Collaboration & Team Chat**
   - Navigate to **Discover** → open **Karthik Subramanian**'s profile → click **Request Collaboration**, enter a title & pitch, and submit.
   - Log out and log in as **Karthik (Creator)** (quick-fill button).
   - Notice the **Notifications** badge incremented! Open **Collabs** → click **Accept** on Maya's new request.
   - Send a message inside **Team Chat** (note chat only unlocks after acceptance).
4. **1:40 – 2:20 | Complete & Rate Each Other**
   - Inside the collaboration workspace, click **Mark Completed**.
   - Leave a **5-star rating & review** for Maya (note ratings are blocked before completion and restricted to once per person).
   - Switch back to **Maya**, reply/view the notification, and leave a **5-star rating & review** for Karthik. Visit Karthik's profile to show the updated average rating!
5. **2:20 – 3:00 | Admin Verification & Controls**
   - Log in as **Admin** (`admin@kalaiconnect.local` / `Admin@123`).
   - On **Admin Dashboard**, click **Verify** on a pending skill (e.g., *Poster Typography* or *Menu Curation*) → show it grants the green verified badge and notifies the creator.
   - Preview the **Users** and **Posts** tabs (suspend/restore/delete) and point out **Reset Demo Data** for clean repeated demos.

---

## Features Checklist

1. Sign up, login, logout, change password (JWT + bcrypt)
2. Profile with photo upload, bio, location, availability, skills, and portfolio proof
3. Admin skill verification workflow with public verified badges
4. Discover people with live search and category/location/availability/verified filters
5. Idea posts with image/PDF/video upload or URL proof
6. Opportunities: post, browse, apply, shortlist/accept/decline applicants
7. "Wanted" posts for specific skills
8. Collaboration requests: send, accept, reject, track, mark complete
9. Team chat inside accepted collaborations (with automatic polling)
10. Ratings (1–5) and reviews — strictly after completion, once per person per collaboration
11. Notifications with unread navbar counter, mark read & mark all read
12. Admin dashboard: verify/reject/revoke skills, manage users & posts, reset demo data

---

## Security Highlights

- Parameterized SQLite queries (`?` placeholders) everywhere
- Server-side ownership and role checks on every mutating endpoint
- `bcryptjs` password hashing (10 salt rounds) + auto-generated 64-byte hex JWT secret
- Strict MIME type, extension, and size validation for uploaded images/PDFs/videos
- `http://` / `https://` protocol validation on external proof links
- Prevents self-collaboration, duplicate applications, pre-completion reviews, and duplicate ratings

---

## Project Structure

```
KalaiConnect/
├── package.json              # Single install & single dev/start commands
├── README.md
├── server/
│   ├── server.js             # Express app, routes, static uploads & SPA fallback
│   ├── db.js                 # SQLite schema, parameterized helpers, auto-seed
│   ├── auth.js               # Auto-generated JWT secret, auth/admin middleware
│   ├── upload.js             # Multer file validation & cleanup helpers
│   ├── seedAssets.js         # Local SVG proof & avatar generators (offline-ready)
│   └── routes/               # auth, users, posts, collaborations, reviews, notifications, admin
└── client/
    ├── index.html
    ├── vite.config.js        # Dev proxy to localhost:4000
    └── src/
        ├── index.css         # Purple & black theme design system
        ├── api.js            # Fetch wrapper with JWT & FormData support
        ├── context/          # AuthContext & ToastContext
        ├── components/       # Layout, Avatar, Badge, ProofViewer, RatingStars, Modal, StateViews
        └── pages/            # Landing, Auth, Dashboard, Discover, Profile, Posts, Collabs, Chat, Notifications, Settings, Admin
```
