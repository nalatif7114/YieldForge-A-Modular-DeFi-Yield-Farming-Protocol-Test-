# YieldForge Frontend (React + Vite + TypeScript)

## Getting Started

Install dependencies and start the Vite dev server:

```bash
npm install
npm run dev
```

The app runs on [http://localhost:5173](http://localhost:5173) by default.

Copy `.env.example` to `.env.local` and configure:

- `VITE_CHAIN_ID` — target chain ID (31337 local Hardhat, 11155111 Sepolia)
- `VITE_RPC_URL` — JSON-RPC endpoint
- `VITE_TOKEN_ADDRESS` — YieldForgeToken address
- `VITE_STAKING_ADDRESS` — YieldForgeStaking address
- `VITE_API_URL` — YieldForge backend API base URL (default `http://127.0.0.1:8000/api/v1`)

## Scripts

- `npm run dev` — start the Vite development server
- `npm run build` — type-check with `tsc` and build for production
- `npm run preview` — preview the production build

## Routes

- `/` — landing page
- `/dashboard` and `/app` — YFT staking dashboard
