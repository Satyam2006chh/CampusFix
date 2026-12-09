<div align="center">

<svg width="80" height="80" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="40" height="40" rx="10" fill="#4f46e5"/>
  <path d="M20 9L11 13V19C11 24.2 15 29.1 20 30.3C25 29.1 29 24.2 29 19V13L20 9Z" fill="white" fill-opacity="0.12" stroke="white" stroke-width="1" stroke-opacity="0.3"/>
  <path d="M23.5 14.5C22.1 13.1 20.1 12.7 18.3 13.5L20.8 16L19.5 17.3L17 14.8C16.2 16.6 16.6 18.6 18 20C19.2 21.2 20.9 21.6 22.5 21.1L25.5 24.1C25.9 24.5 26.5 24.5 26.9 24.1C27.3 23.7 27.3 23.1 26.9 22.7L23.9 19.7C24.4 18.1 24 16.4 23.5 14.5Z" fill="white"/>
</svg>

# 🏫 CampusFix

### Campus Issue Management System

**A centralized, role-based campus infrastructure management platform built for Chitkara University**

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![Express](https://img.shields.io/badge/Express-4.x-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://mongodb.com)
[![Vite](https://img.shields.io/badge/Vite-5.x-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev)
[![Render](https://img.shields.io/badge/Backend-Render-46E3B7?style=for-the-badge&logo=render&logoColor=white)](https://render.com)
[![Vercel](https://img.shields.io/badge/Frontend-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com)

**[🚀 Live Demo](https://campus-fix-inky-kappa.vercel.app)** &nbsp;|&nbsp; **[🔗 Backend API](https://campusfix-q2ix.onrender.com/api)** &nbsp;|&nbsp; **[📂 GitHub](https://github.com/Satyam2006chh/CampusFix)**

</div>

---

## 🔍 What is CampusFix?

**CampusFix** is a full-stack, production-deployed campus infrastructure management platform designed to digitize and streamline the entire lifecycle of campus maintenance at Chitkara University.

It replaces the broken, informal complaint system — where students verbally report issues to wardens who forward them to unknown contacts — with a **structured, transparent, and accountable digital workflow** that connects students, employees, department heads, and administration in one unified system.

> Built with **React + Vite** on the frontend and **Node.js + Express + MongoDB Atlas** on the backend, deployed on **Vercel + Render**, and powered by **Groq AI** for intelligent admin insights.

---

## ❌ Problem Statement

Campus infrastructure management at most Indian universities — including Chitkara University — operates on a completely informal, unstructured system that consistently fails everyone involved:

- 📢 **No formal reporting channel** — Students report problems verbally to wardens or faculty. With hundreds of active issues, complaints are forgotten, misrouted, or simply ignored
- 🔍 **Zero visibility** — After filing a complaint, students have no way to track its status, know who is handling it, or when it will be resolved
- 🔀 **No clear responsibility chain** — Students don't know whether to approach the warden, electrical department, IT team, or maintenance — each issue requires guessing the right contact
- ♻️ **Duplicate complaints** — Multiple students facing the same issue each file separate complaints, flooding the system with redundant tickets
- ⏰ **No deadlines or SLAs** — A complaint can remain open for weeks with zero consequences for any party
- 📊 **No analytics for administration** — No centralized view of issue trends, underperforming departments, or location hotspots
- 🕒 **No employee management** — Attendance is untracked, leaves have no approval workflow, and salaries have no digital record
- 📍 **Attendance fraud** — Without location verification, employees can mark attendance from anywhere

---

## ✅ What We Built — Features

### 🎓 Student Portal
- **OTP-verified registration** — Only `@chitkara.edu.in` email IDs are allowed; phone OTP via Twilio SMS prevents fake registrations
- **Google Sign-In** — Students can sign in instantly using their Chitkara Google account
- **Structured complaint filing** — Select category, exact campus location (Block → Floor → Room), urgency level, and description
- **Smart duplicate detection** — If the same issue already exists at the same location, the student is prompted to upvote instead of creating a new ticket
- **Real-time status tracking** — Track every stage: Pending → In Progress → Waiting Confirmation → Closed / Reopened / Overdue
- **Student-controlled closure** — Only the reporter can close a complaint; unsatisfied students can reopen with a reason
- **Forgot password via OTP** — Phone-based password reset without email dependency

### 👷 Employee Portal
- **Task management** — View all assigned complaints with urgency, location, deadline, and status
- **GPS-verified clock in/out** — Attendance is only allowed within **500 metres of Chitkara University campus** (30.5094° N, 76.6566° E)
- **Punctuality tracking** — On Time (before 9:00 AM), Slightly Late (9:00–9:30 AM), Late (after 9:30 AM)
- **Background location monitoring** — System checks GPS every 30 minutes; off-campus detection triggers early departure flag
- **Leave management** — Apply for Sick, Casual, Annual, or Emergency leave with instant routing to department head
- **Digital payslips** — View and download monthly payslips as printable PDFs

### 🏢 Department Head Portal
- **Complaint assignment** — Assign complaints to specific employees, set deadlines, and track resolution
- **Staff management** — Add, edit, or remove employees in the department
- **Staff attendance analytics** — Full attendance log filterable by employee and date with geofence audit status
- **Own attendance** — Clock in/out with the same GPS geofence verification as employees
- **Leave approval** — Approve or reject staff leave requests in real time
- **Payroll generation** — Generate monthly payslips with basic salary, allowances, and deductions; net salary auto-calculated

### 🛡️ Admin Portal
- **Campus-wide analytics** — Total, pending, in-progress, resolved, reopened, and overdue complaints by department and location
- **AI-powered daily briefing** — Groq AI synthesizes live MongoDB data into an executive summary covering complaint trends, department performance, infrastructure hotspots, and attendance compliance
- **AI Safety Triage** — Automatically flags safety hazard complaints (sparks, smoke, water risks) and allows one-click priority escalation
- **Department management** — Create departments, assign heads, manage locations
- **Full user management** — View, activate, or deactivate any user across all roles
- **Head attendance analytics** — Monitor all department heads' attendance with AI anomaly detection
- **Head leave management** — Review and approve/reject department head leaves
- **Head payroll management** — Issue and track payslips for all department heads

---

## 🛠️ Tech Stack

### Frontend
| Technology | Purpose |
|-----------|---------|
| **React 18** | UI framework with component-based architecture |
| **Vite 5** | Lightning-fast build tool and dev server |
| **React Router v6** | Client-side routing for SPA |
| **CSS3 + Custom Properties** | Dark/light theme system, responsive design |
| **Google Identity Services** | OAuth 2.0 student sign-in |

### Backend
| Technology | Purpose |
|-----------|---------|
| **Node.js 18+** | Runtime environment |
| **Express.js 4.x** | REST API framework |
| **MongoDB Atlas** | Cloud NoSQL database |
| **Mongoose 8.x** | ODM — schema validation and querying |
| **JSON Web Token** | Stateless authentication |
| **bcryptjs** | Password hashing |
| **Twilio Verify API** | OTP SMS delivery for registration and password reset |
| **Groq AI API** | LLM-powered admin briefings and triage |
| **Google Auth Library** | Server-side Google token verification |

### Infrastructure & Deployment
| Service | Purpose |
|---------|---------|
| **Vercel** | Frontend hosting with automatic CI/CD |
| **Render** | Backend hosting |
| **MongoDB Atlas** | Cloud database hosting |
| **GitHub** | Version control and CI/CD trigger |

---

## 🗺️ System Flow

```mermaid
flowchart TD
    A([Student]) --> B[Register with chitkara.edu.in email]
    B --> C{OTP Verified?}
    C -- No --> B
    C -- Yes --> D[Student Dashboard]

    D --> E[File Complaint\nCategory + Location + Urgency]
    E --> F{Duplicate Exists?}
    F -- Yes --> G[Upvote Existing Complaint]
    F -- No --> H[Complaint Created\nStatus: Pending]

    H --> I([Department Head])
    I --> J[Reviews Complaint Queue]
    J --> K[Assigns to Employee + Sets Deadline]
    K --> L[Complaint Status: In Progress]

    K --> M([Employee])
    M --> N{GPS Check\nWithin 500m of Campus?}
    N -- No --> O[Clock-In Blocked]
    N -- Yes --> P[Clock In Recorded\nOn Time / Late]

    P --> Q[Works on Complaint]
    Q --> R{Background Location\nCheck Every 30 min}
    R -- Off Campus --> S[Early Departure Recorded]
    R -- On Campus --> Q

    Q --> T[Employee Marks Resolved]
    T --> U[Status: Waiting Confirmation]

    U --> A2([Student])
    A2 --> V{Issue Actually Fixed?}
    V -- Yes --> W[Status: Closed ✅]
    V -- No --> X[Reopen with Reason]
    X --> I

    style W fill:#059669,color:#fff
    style O fill:#dc2626,color:#fff
    style S fill:#d97706,color:#fff
    style C fill:#4f46e5,color:#fff
    style F fill:#4f46e5,color:#fff
    style V fill:#4f46e5,color:#fff
    style N fill:#4f46e5,color:#fff
    style R fill:#4f46e5,color:#fff
```

---

## 📸 Screenshots

### Homepage
![Homepage](CE-2/Screenshots/1.png)

### How It Works
![How it Works](CE-2/Screenshots/2.png)

### Features Section
![Features](CE-2/Screenshots/3.png)

### Student Dashboard
![Student Dashboard](CE-2/Screenshots/5.png)

### Department Head Dashboard
![Dept Head Dashboard](CE-2/Screenshots/6.png)

### Employee Dashboard
![Employee Dashboard](CE-2/Screenshots/7.png)

### Admin Dashboard
![Admin Dashboard](CE-2/Screenshots/8.png)

### OTP Verified Registration
![OTP Registration](CE-2/Screenshots/9.png)

---

## 🚀 Getting Started (Local)

### Prerequisites
- Node.js 18+
- npm

### 1. Clone the repo
```bash
git clone https://github.com/Satyam2006chh/CampusFix.git
cd CampusFix/FE
```

### 2. Setup Backend
```bash
cd backend
npm install
cp .env.example .env
# Fill in your MONGO_URI, JWT_SECRET, TWILIO_*, GROQ_API_KEY, GOOGLE_CLIENT_ID
npm run dev
# Runs on http://localhost:5000
```

### 3. Setup Frontend
```bash
cd ../frontend
npm install
# .env already has VITE_API_URL=/api (uses Vite proxy)
npm run dev
# Runs on http://localhost:5173
```

### 4. Seed the Database
```bash
cd ../backend
npm run seed
```

---

## 🔑 Default Login Credentials

| Role | Email | Password |
|------|-------|----------|
| **Admin** | admin@campusfix.com | admin@123 |
| **Dept Head — Electrical** | ramesh@gmail.com | password123 |
| **Dept Head — Plumbing** | suresh@gmail.com | password123 |
| **Dept Head — Civil** | vijay@gmail.com | Vijay@123 |
| **Student** | satyam@gmail.com | Satyam@123 |
| **Employee — Electrical** | vikram@campusfix.com | Employee@123 |
| **Employee — Plumbing** | krishna@gmail.com | Krishna@123 |

---

## 📡 API Reference

```
POST   /api/auth/login                   Authenticate any user role
POST   /api/auth/send-registration-otp   Send OTP to chitkara.edu.in phone
POST   /api/auth/verify-and-register     Verify OTP and create student account
POST   /api/auth/google                  Google OAuth student sign-in
POST   /api/auth/forgot-password         Send password reset OTP
POST   /api/auth/reset-password          Set new password after OTP verification

GET    /api/complaints                   List complaints with filters
POST   /api/complaints                   File a new complaint
PATCH  /api/complaints/:id              Update status, assignment, deadline
DELETE /api/complaints/:id              Delete complaint (admin only)

GET    /api/departments                  List all departments
POST   /api/departments                  Create department (admin only)
PATCH  /api/departments/:id             Update department

GET    /api/locations                    List campus locations
POST   /api/locations                    Add location (admin only)

GET    /api/users                        List users with role filter
POST   /api/users                        Create user
PATCH  /api/users/:id                   Update user details or status

GET    /api/attendance                   Get attendance records
POST   /api/attendance                   Clock in
PATCH  /api/attendance/:id              Clock out and update hours

GET    /api/leaves                       Get leave requests
POST   /api/leaves                       Submit leave application
PATCH  /api/leaves/:id                  Approve or reject leave

GET    /api/payslips                     Get payslips
POST   /api/payslips                     Generate payslip
DELETE /api/payslips/:id                Delete payslip

POST   /api/ai/admin/daily-brief         Generate AI executive briefing
GET    /api/ai/admin/triage-audit        AI safety hazard detection
POST   /api/ai/admin/escalate-complaint  Escalate complaint priority
GET    /api/ai/admin/attendance-audit    AI attendance anomaly detection
GET    /api/ai/admin/payroll-audit       AI payroll anomaly detection
```

---

## 👥 Team

> Built at the **Department of Computer Science & Engineering, Chitkara University, Rajpura — 2026**

<div align="center">

| 👨‍💻 Name | 🛠️ Contributions |
|-----------|-----------------|
| **Satyam Chhabra** | Backend Architecture · Employee Portal · OTP Integration · Twilio SMS · Render Deployment |
| **Saksham Sharma** | Student Portal · OTP Registration Flow · Forgot Password · Frontend Integration · Vercel Deployment |
| **Ramandeep Bansal** | Admin Portal · AI Features (Groq) · MongoDB Schema Design · Department Head Portal · Analytics |

</div>

---

<div align="center">

**🏫 CampusFix** — *Centralized. Transparent. Accountable.*

*Turning campus complaints into resolved issues — fast.*

</div>
