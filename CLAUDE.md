# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Gastos.io is a personal finance dashboard built with React 19/TypeScript featuring neo-brutalist design. All UI text is in Brazilian Portuguese (pt-BR).

## Commands

```bash
npm install       # Install dependencies
npm run dev       # Dev server on http://localhost:3000
npm run build     # Production build
npm run preview   # Preview production build
```

No testing or linting frameworks are configured.

## Architecture

**Data Flow**: SQL.js (in-browser SQLite) → databaseService → React Context → Components

- `services/databaseService.ts` - SQLite database with localStorage persistence. All CRUD operations for transactions and patrimonio. Exposes `window.__gastosDB` for debugging.
- `contexts/TransactionsContext.tsx` - React context wrapping database operations, provides `useTransactions()` hook
- `contexts/PatrimonioContext.tsx` - React context for patrimonio (net worth) tracking, provides `usePatrimonio()` hook
- `services/aiService.ts` - AI integration via local API (localhost:4141). Handles spending analysis and transaction extraction from PDFs/images using Vision AI.

**Routing**: HashRouter in `App.tsx` with routes: `/` (Dashboard), `/transactions`, `/reports`, `/settings`

**State Management**: React Context only (no Redux). Two providers wrap the app: TransactionsProvider and PatrimonioProvider.

## Key Patterns

**Imports**: Use `@/` path alias (maps to project root)
```typescript
import { BrutalCard, cn } from '@/components/ui/BrutalComponents';
import { Transaction } from '@/types';
```

**Components**: Named exports, arrow functions. UI components prefixed with `Brutal` (BrutalCard, BrutalButton). Exception: `App.tsx` uses default export.

**Styling**: Tailwind via CDN. Use `cn()` from BrutalComponents for conditional classes.
```typescript
<div className={cn("base-classes", condition && "conditional", className)}>
```

**Design tokens** (defined in `index.html`):
- Backgrounds: `bg-brutal-bg` (white), `bg-brutal-muted` (gray)
- Borders: `border-brutal-border`, `border-3`
- Shadows: `shadow-hard` (4px), `shadow-hard-lg` (8px)
- Fonts: `font-mono` (JetBrains Mono), `font-sans` (Space Grotesk)
- Accent: `text-brutal-positive` (green)

**Error handling in services**: Return Portuguese user-friendly messages as fallbacks.

## Constants

`constants.ts` centralizes category options for transactions:
- `EXPENSE_CATEGORIES` / `INCOME_CATEGORIES` - For dropdowns (label/value format)
- `EXPENSE_CATEGORY_NAMES` / `INCOME_CATEGORY_NAMES` - Plain arrays for AI prompts
- `getCategoriesForType(type)` - Get categories based on TransactionType

## Types

Core types in `types.ts`:
- `Transaction` - id, date, description, category, amount, type (TransactionType enum)
- `TransactionType` - INCOME | EXPENSE
- `Patrimonio` / `PatrimonioHistory` - Net worth tracking
- `ExtractedTransaction` - For PDF/image extraction with confidence scores

## Environment

Optional `.env.local` for AI features:
```bash
GEMINI_API_KEY=your_key_here
```

AI service currently uses local API at `localhost:4141` (configurable in `services/aiService.ts`).
