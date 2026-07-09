# Employee Leave Management System

A full-stack **MERN-adjacent** (MongoDB · Express · EJS · Node.js) web application for managing employee leave requests end to end — applying, tracking balances, and approving or rejecting requests with a clean, presentation-ready UI and a three-tier role-based access model.

<!-- Optional badges -->
![Node](https://img.shields.io/badge/Node.js-18+-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.x-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![Chart.js](https://img.shields.io/badge/Chart.js-4.x-FF6384?logo=chart.js&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue.svg)

---

## Overview

Employees apply for leave; managers and admins review it. The app enforces real-world business rules (working-day counting, per-type balances, no overlapping requests) and presents everything through a gold-and-black themed dashboard with a fixed sidebar, animated stat cards, and analytics charts.

---

## Features

### Authentication & Roles
- Register / login / logout with **bcrypt-hashed** passwords and server-side sessions.
- Three roles with distinct capabilities: **Employee**, **Manager**, **Admin**.

### Employee
- Apply for leave (Sick / Casual / Earned / Unpaid).
- View personal request history and **per-type leave balances**.
- Edit or cancel **pending** requests (full CRUD on own data).

### Manager (department-scoped)
- Review (approve / reject) leave **only for their own department**.
- Department-scoped dashboard, employee list, and analytics.

### Admin (full control)
- Review any request across all departments.
- Delete leave records (admin-only), manage the full employee roster.
- Company-wide analytics.

### Business Rules
- **Working-day counting** — weekends and configured public holidays are excluded from the day total (see `config/holidays.js`).
- **Per-type balances** — separate Sick / Casual / Earned quotas; approving deducts from the correct bucket; Unpaid never deducts.
- **Overlap prevention** — a new/edited leave cannot overlap an existing pending or approved leave.
- **Past-date guard** — leaves cannot start before today.
- Balance is checked before approval and only decremented on approval.

### Dashboard & UX
- Fixed **left sidebar** navigation with active-page highlighting.
- **Analytics** page with four Chart.js visualisations (status, type, monthly trend, department).
- Animated count-up stat cards, hover effects, auto-dismissing alerts, mobile-responsive layout.
- Light-gold + black theme.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js |
| Server | Express 4 |
| Database | MongoDB (Atlas or local) via Mongoose |
| Views | EJS (server-rendered) |
| Auth | express-session, bcryptjs |
| Charts | Chart.js (vendored locally, no CDN) |
| Misc | connect-flash, method-override, dotenv |

---

## Screenshots

> Add PNGs to `docs/screenshots/` with the filenames below and they will render here.

| Login | Admin Dashboard |
|---|---|
| ![Login](docs/screenshots/login.png) | ![Admin dashboard](docs/screenshots/admin-dashboard.png) |

| Analytics | Employee Dashboard |
|---|---|
| ![Analytics](docs/screenshots/analytics.png) | ![Employee dashboard](docs/screenshots/employee-dashboard.png) |

---

## Database Schema (ER Diagram)

```mermaid
erDiagram
    USER ||--o{ LEAVE : "submits"
    USER ||--o{ LEAVE : "reviews"

    USER {
        ObjectId _id
        string   name
        string   email "unique"
        string   password "bcrypt hash"
        string   role "employee | manager | admin"
        string   department
        object   leaveBalances "Sick, Casual, Earned"
        date     createdAt
        date     updatedAt
    }

    LEAVE {
        ObjectId _id
        ObjectId employee FK "-> USER"
        string   leaveType "Sick | Casual | Earned | Unpaid"
        date     startDate
        date     endDate
        number   days "working days"
        string   reason
        string   status "Pending | Approved | Rejected"
        ObjectId reviewedBy FK "-> USER"
        string   reviewComment
        date     reviewedAt
        date     createdAt
        date     updatedAt
    }
```

---

## Project Structure

```
employee-leave-management-system/
├── server.js                # App entry: middleware, sessions, routes
├── seed.js                  # Creates the default admin
├── seed-sample-data.js      # Populates demo employees, manager & leaves
├── config/
│   ├── db.js                # Mongo connection
│   └── holidays.js          # Public-holiday list (excluded from day count)
├── middleware/
│   └── auth.js              # isAuthenticated / isAdmin / canReview / isEmployee
├── models/
│   ├── User.js              # User schema (roles, per-type balances)
│   └── Leave.js             # Leave request schema
├── routes/
│   ├── auth.js              # Register / login / logout
│   ├── leave.js             # Employee leave CRUD + validation
│   └── admin.js             # Review, analytics, employees (role-scoped)
├── utils/
│   └── leaveDays.js         # Working-day calculation
├── views/                   # EJS templates (partials, employee, admin)
├── public/
│   ├── css/style.css        # Gold + black theme
│   └── js/chart.js          # Vendored Chart.js
└── .env                     # MONGO_URI, SESSION_SECRET, PORT
```

---

## Role-Based Access Control

| Action | Employee | Manager | Admin |
|---|:---:|:---:|:---:|
| Apply / edit / cancel own leave | ✅ | — | — |
| View own balances & history | ✅ | — | — |
| Review (approve/reject) — own department | — | ✅ | ✅ |
| Review — other departments | — | ❌ | ✅ |
| View analytics | — | ✅ (own dept) | ✅ (all) |
| Manage employee roster | — | ✅ (own dept) | ✅ (all) |
| Delete leave records | — | ❌ | ✅ |

---

## Getting Started

### Prerequisites
- Node.js 18+
- A MongoDB database — either **MongoDB Atlas** (cloud) or a local `mongod`.

### 1. Install
```bash
npm install
```

### 2. Configure environment
Create a `.env` file in the project root:
```env
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>/leave_management?retryWrites=true&w=majority
SESSION_SECRET=change_this_to_a_long_random_string
PORT=3000
```

### 3. Seed data
```bash
npm run seed         # creates the default admin only
npm run seed:data    # creates a manager, 5 employees, and sample leave requests
```

### 4. Run
```bash
npm start            # or: npm run dev  (nodemon)
```
Open **http://localhost:3000**

---

## Demo Credentials

| Role | Email | Password | Scope |
|---|---|---|---|
| Admin | admin@company.com | admin123 | All departments |
| Manager | manager.eng@company.com | manager123 | Engineering |
| Employee | priya@company.com | priya123 | Engineering |
| Employee | rahul@company.com | rahul123 | Engineering |
| Employee | anjali@company.com | anjali123 | Marketing |
| Employee | vikram@company.com | vikram123 | Sales |
| Employee | neha@company.com | neha123 | HR |

---

## Available Scripts

| Script | Description |
|---|---|
| `npm start` | Start the server |
| `npm run dev` | Start with nodemon (auto-reload) |
| `npm run seed` | Create the default admin |
| `npm run seed:data` | Populate demo employees, manager and leaves |

---

## Deployment

The app is a standard Node + Express server and deploys to any Node host. It needs two environment variables set on the host: `MONGO_URI` and `SESSION_SECRET` (and `NODE_ENV=production`).

### Render (blueprint included)
1. Push this repo to GitHub.
2. On [Render](https://render.com): **New → Blueprint** and select the repo (it reads `render.yaml`).
3. Set `MONGO_URI` in the dashboard (`SESSION_SECRET` is auto-generated).
4. Deploy — Render builds with `npm ci` and starts `node server.js`.

### Railway / Heroku
A `Procfile` is included (`web: node server.js`). Create the app, connect the repo, and set `MONGO_URI`, `SESSION_SECRET`, and `NODE_ENV=production`.

### Docker
```bash
docker build -t leave-management .
docker run -p 3000:3000 \
  -e MONGO_URI="your-mongo-uri" \
  -e SESSION_SECRET="a-long-random-string" \
  -e NODE_ENV=production \
  leave-management
```

> In production the server sets `trust proxy` and marks the session cookie `secure`, so it works correctly behind the HTTPS proxies these platforms use. After first deploy, seed data by running `npm run seed` (or `npm run seed:data`) against the same `MONGO_URI`.

## Possible Future Enhancements
- Email notifications on approve / reject (Nodemailer)
- Team leave calendar view
- CSV / PDF report export
- Half-day leave support
- Cancel an already-approved leave (with balance restore)
- Session hardening: `connect-mongo` store, `helmet`, rate-limiting, CSRF
- Automated tests (Jest + Supertest)

---

## License
Licensed under the [MIT License](LICENSE) — free to use and modify.
