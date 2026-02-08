# GASTOS.IO - Neo-Brutalist Finance

![Dashboard Preview](screenshots/dashboard.png)

Gastos.io is a personal finance dashboard built with React 19/TypeScript, featuring neo-brutalist design. UI is in Brazilian Portuguese (pt-BR). Integrates AI features.

## Features

### Dashboard (`/`)
Overview of your financial health, including total balance, recent transactions, and quick actions.
![Dashboard](screenshots/dashboard.png)

### Transactions (`/transactions`)
Manage all your income and expenses with filtering and search capabilities.
![Transactions](screenshots/transactions.png)

### Recurrences (`/recorrencias`)
Track monthly recurring payments and subscriptions.
![Recurrences](screenshots/recorrencias.png)

### Budgets & Goals (`/orcamentos`)
Set monthly budgets for categories and track long-term savings goals.
![Budgets](screenshots/orcamentos.png)

### Reports (`/reports`)
Visual analysis of your spending habits and net worth evolution.
![Reports](screenshots/reports.png)

### Settings (`/settings`)
Customize categories and system preferences.


## Run Locally

**Prerequisites:** Node.js

1. Install dependencies:
   `npm install`
2. Set the `AI_API_KEY` in [.env.local](.env.local) to your AI API key (optional for AI features)
3. Run the app:
   `npm run dev`

## Tech Stack

- **Framework**: React 19, Vite, TypeScript
- **Styling**: Tailwind CSS
- **Routing**: react-router-dom
- **Charts**: Recharts
