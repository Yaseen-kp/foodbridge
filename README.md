# FOOD BRIDGE — Surplus Food Redistribution Platform

Food Bridge connects surplus food donors (individuals, restaurants, caterers, and event organizers) with nearby recipients (orphanages, hostels, NGOs, and individuals) before food expires.

## Tech Stack
- **Frontend:** React.js + Vite, JavaScript, Tailwind CSS, React Router, Axios, Lucide React, Leaflet + OpenStreetMap
- **Backend:** Python Django, Django REST Framework, SimpleJWT (JWT Authentication)
- **Database:** MySQL (`food_bridge_db` via XAMPP)
- **Integrations:** Cloudinary (optional image hosting with local `/media/` fallback), Leaflet + OpenStreetMap, Firebase Cloud Messaging (optional push notifications)

## Project Structure
```
project1/
├── backend/
│   ├── config/          # Django settings, URLs, WSGI/ASGI, PyMySQL init
│   ├── apps/
│   │   ├── accounts/    # User, UserProfile, OrganizationVerification, JWT auth
│   │   ├── donations/   # FoodListing, FoodImage, Cloudinary & Haversine discovery
│   │   ├── requests/    # FoodRequest, atomic quantity transactions
│   │   ├── notifications/ # In-app notifications + optional FCM push
│   │   ├── feedback/    # DonationFeedback ratings & comments
│   │   ├── complaints/  # Complaint & ComplaintResponse moderation
│   │   └── dashboard/   # Public stats, ContactMessage, Admin analytics
│   ├── .env.example
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── components/
    │   ├── context/
    │   ├── layouts/
    │   ├── pages/
    │   ├── routes/
    │   └── services/
    └── .env.example
```

## Setup & Running Locally

### 1. MySQL (XAMPP)
Start MySQL in XAMPP and create the database:
```sql
CREATE DATABASE IF NOT EXISTS food_bridge_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. Backend (Django)
```bash
cd backend
# Copy .env.example to .env and configure DB credentials / Cloudinary / Firebase
venv\Scripts\python.exe manage.py migrate
venv\Scripts\python.exe manage.py seed_data
venv\Scripts\python.exe manage.py runserver 8000
```

### 3. Frontend (React + Vite)
```bash
cd frontend
# Copy .env.example to .env
npm install
npm run dev
```

### 4. Seeded Development Accounts (created via `seed_data` CLI)
- **Admin:** `seethal` (`seethal@gmail.com`) / `seethal123` *(public admin registration is disabled)*
- **Donor:** `donor@greenplate.org` / `Donor@12345`
- **Recipient:** `care@hopehaven.org` / `Recipient@12345`
- **Volunteer:** `volunteer@foodbridge.org` / `Volunteer@12345`

---

## Free Production Deployment (Vercel + Render + TiDB Cloud)

1. **MySQL Database (TiDB Cloud Starter — Free)**:
   - Create a free Serverless cluster on TiDB Cloud and create a database named `food_bridge_db`.
   - Note your `DB_HOST`, `DB_PORT` (`4000`), `DB_USER`, and `DB_PASSWORD`.
2. **Backend (Render — Free Web Service)**:
   - Connect this repository on Render (uses [render.yaml](render.yaml) and [backend/build.sh](backend/build.sh), with root directory `backend`).
   - Set environment variables: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL=True`, `CORS_ALLOWED_ORIGINS=https://<your-vercel-app>.vercel.app`, and Cloudinary keys.
   - Run `python manage.py seed_data` (or `createsuperuser`) once in Render's Shell if you want an initial admin account.
3. **Frontend (Vercel — Free)**:
   - Import the repository in Vercel with **Root Directory** set to `frontend` ([frontend/vercel.json](frontend/vercel.json) handles React Router SPA rewrites).
   - Set `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api` and deploy.
