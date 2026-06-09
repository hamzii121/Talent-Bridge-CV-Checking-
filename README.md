# TalentBridge — Setup & Run Guide

## Requirements
- Python 3.8+
- pip

## Installation

```bash
pip install -r requirements.txt
```

## Run karne ka tarika

```bash
python app.py
```

Browser mein jaayein: **http://localhost:5000**

---

## Project Structure

```
talentbridge/
├── app.py              ← Flask backend (Python)
├── requirements.txt
├── database.json       ← Auto-generate hoti hai
├── static/
│   ├── css/style.css   ← Saari styling
│   ├── js/app.js       ← Frontend logic
│   └── uploads/        ← Resume PDFs store hote hain yahan
└── templates/
    └── index.html      ← Main HTML (Single Page App)
```

---

## Features

### 👤 User (Job Seeker)
- Register/Login alag account
- Apna profile aur skills set karo
- Resume PDF upload karo
- Tamam software houses browse karo unki details ke saath
- Kisi bhi job ke liye apply karo
- Apni applications aur feedback dekho

### 🏢 Software House
- Alag register/login
- Company profile complete karo (employees, founded, expertise, location, contact)
- Multiple job postings post karo
- **Sirf matching resumes receive karo** — agar aapne Web Developer manga hai toh sirf Web Developer wale resume aayenge
- Har resume pe feedback do (Shortlisted / Interview / Rejected)

---

## Smart Filtering Logic (app.py)

Jab user apply karta hai:
1. User ke skills check hotay hain
2. Job title ke saath match dhundha jaata hai
3. Agar match ho → `skill_match = True` → Software house ko dikhta hai
4. Agar match nahi → `skill_match = False` → Software house ko nahi dikhta

Software house dashboard mein sirf `skill_match = True` wale applications show hotay hain.

---

## Default Test Accounts
Koi default accounts nahi hain — pehle register karo!
