# Installation Guide — JANA SEVA 3.0 / GURU V3 (Team CIVICX)

## Prerequisites
- Java 21 (Eclipse Temurin / JDK 21)
- Node.js 20+ and npm
- Docker Desktop (PostgreSQL 17/18 + pgvector + Redis 7)
- Maven Wrapper (`./mvnw` / `mvnw.cmd`)

## 1. Start Local PostgreSQL & Redis
```powershell
docker compose up -d
```

## 2. Run Backend (Spring Boot)
```powershell
. .\local.ps1
cd backend
.\mvnw.cmd -B -ntp spring-boot:run
```
Backend health endpoint: `http://127.0.0.1:8080/actuator/health`

## 3. Run Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```
Frontend URL: `http://localhost:5173`

## 4. Run Automated Verification
```powershell
cd backend
.\mvnw.cmd -B -ntp clean verify
cd ..\frontend
npm run build
```
