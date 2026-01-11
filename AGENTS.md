# AGENTS.md - Gastos.io Neo-Brutalist Finance

Gastos.io is a personal finance dashboard built with React 19/TypeScript, featuring neo-brutalist design. UI is in Brazilian Portuguese (pt-BR). Integrates Google Gemini AI.

## Tech Stack

- **Framework**: React 19.2.3, Vite 6.2.0, TypeScript 5.8.2
- **Styling**: Tailwind CSS (CDN config in `index.html`)
- **Routing**: react-router-dom 7.12.0 (HashRouter)
- **Charts**: Recharts 3.6.0 | **Icons**: Lucide React | **AI**: @google/genai

## Commands

```bash
npm install       # Install dependencies
npm run dev       # Dev server (port 3000)
npm run build     # Production build
npm run preview   # Preview build
```

**Testing**: No framework configured. If adding tests, use Vitest:
- Single test: `npx vitest run path/to/test.spec.ts`
- All tests: `npx vitest`

**Linting**: No ESLint/Prettier configured. Follow existing patterns.

## Project Structure

```
├── App.tsx                 # Main app with routing (default export)
├── index.tsx               # Entry point
├── index.html              # Tailwind config + custom theme
├── types.ts                # Shared TypeScript types
├── components/
│   ├── Layout.tsx          # Sidebar navigation layout
│   └── ui/BrutalComponents.tsx  # Reusable UI + cn() utility
├── pages/                  # Dashboard.tsx, Transactions.tsx, Reports.tsx
└── services/geminiService.ts    # Gemini AI integration
```

## Code Style

### Naming
- **Components**: PascalCase (`Dashboard.tsx`, `BrutalCard.tsx`)
- **Services**: camelCase (`geminiService.ts`)
- **UI Components**: Prefix with `Brutal` (BrutalCard, BrutalButton, etc.)

### Components

Functional components with arrow functions and **named exports**:

```typescript
export const PageName = () => {
  const [state, setState] = useState<Type>(initialValue);
  return <div className="space-y-8">{/* content */}</div>;
};

// Inline prop types for UI components
export const ComponentName = ({ prop1, prop2 = 'default' }: { 
  prop1: string; 
  prop2?: string;
}) => <div>{/* content */}</div>;
```

**Exception**: `App.tsx` uses default export.

### TypeScript

```typescript
// Enums for fixed values
export enum TransactionType { INCOME = 'INCOME', EXPENSE = 'EXPENSE' }

// Interfaces for models
export interface Transaction {
  id: string; date: string; description: string;
  category: string; amount: number; type: TransactionType;
}

// Union types for limited options
sentiment: 'positive' | 'negative' | 'neutral';
```

### Imports

Use `@/` path alias. Order: React > third-party > components > services > types

```typescript
import { BrutalCard, cn } from '@/components/ui/BrutalComponents';
import { Transaction } from '@/types';
import { analyzeSpending } from '@/services/geminiService';
```

### Styling

Use `cn()` utility for conditional classes:

```typescript
<div className={cn("base-classes", condition && "conditional", className)}>
```

**Design Tokens** (defined in `index.html`):

| Token | Usage |
|-------|-------|
| `bg-brutal-bg` / `bg-brutal-muted` | White / gray backgrounds |
| `text-brutal-positive` | Green accent (#15803d) |
| `border-brutal-border` / `border-3` | Black 3px borders |
| `shadow-hard` / `shadow-hard-lg` | Hard shadows (4px/8px) |
| `font-mono` / `font-sans` | JetBrains Mono / Space Grotesk |

**Common patterns**:
```typescript
// Cards
<div className="bg-white border-3 border-brutal-border shadow-hard p-6">

// Hover depth effect
className="hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-hard-lg"
```

### Error Handling

```typescript
try {
  const response = await ai.models.generateContent({ ... });
  return response.text || "Fallback message.";
} catch (error) {
  console.error("Service Error:", error);
  return "User-friendly error in Portuguese.";
}

// Graceful missing config
if (!API_KEY) return "Chave API ausente. Configure seu ambiente.";
```

### Language

All user-facing text in **Brazilian Portuguese (pt-BR)**:
- Buttons: "Adicionar", "Baixar", "Analisar"
- Headers: "Painel", "Transações", "Relatórios"

## Environment Variables

Store in `.env.local`:
```bash
GEMINI_API_KEY=your_api_key_here
```
Access via `process.env.API_KEY` or `process.env.GEMINI_API_KEY`.

## Common Tasks

**New Page**: Create `pages/NewPage.tsx` (named export) > add route in `App.tsx` > add sidebar link in `Layout.tsx`

**New UI Component**: Add to `BrutalComponents.tsx` with `Brutal` prefix

**New Service**: Create `services/name.ts` with async/await, return Portuguese error fallbacks
