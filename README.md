# Event Ticket Booking System

A full-stack event ticket booking application built test-first: a TypeScript/Express REST API backed by PostgreSQL, and a React + Tailwind single-page app.

> Status: in progress. Sections marked _TODO_ are filled in as features land.

## Live demo

_TODO_

## Tech stack

| Layer    | Technology                                                    |
| -------- | ------------------------------------------------------------- |
| Backend  | Node.js, TypeScript (strict), Express, PostgreSQL (`pg`), Zod |
| Frontend | React, TypeScript, Vite, Tailwind CSS                         |
| Testing  | Vitest, Supertest, React Testing Library                      |
| CI       | GitHub Actions                                                |

## Architecture

_TODO: layer diagram and the reasoning behind it._

## Getting started

### Prerequisites

- Node.js 22 or newer
- PostgreSQL 17 (or Docker, using the included `docker-compose.yml`)

### 1. Start PostgreSQL

```bash
docker compose up -d
```

### 2. Backend

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

### 3. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

## Running tests

```bash
cd backend && npm test
cd frontend && npm test
```

## API reference

_TODO_

## Assumptions and design decisions

_TODO_

## Screenshots

_TODO_

## Test report

_TODO_

## My AI Usage

_TODO_
