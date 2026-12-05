# FundIt — Phase 2 Backend Starter

This is the Node.js + Express + MongoDB API starter for the existing vanilla HTML/CSS/JS FundIt frontend.

## Requirements
- Node.js 20 or newer
- MongoDB running locally, or a MongoDB Atlas connection string
- VS Code terminal

## Setup
1. Open this folder in VS Code.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Set `MONGO_URI` and replace `JWT_SECRET` with a long random secret.
5. Run `npm run dev`.
6. Visit `http://localhost:5000/api/health` — it should return `{ "status": "ok", "app": "FundIt Demo API" }`.

## API routes
All request bodies and responses use JSON.

| Method | Route | Auth | Purpose |
|---|---|---:|---|
| POST | `/api/auth/register` | No | Create user and fictional account number |
| POST | `/api/auth/login` | No | Log in and receive JWT |
| GET | `/api/auth/me` | Yes | Get current user |
| PATCH | `/api/auth/me` | Yes | Update name/phone |
| GET | `/api/wallet` | Yes | Get balance and account details |
| GET | `/api/wallet/transactions` | Yes | Get recent transactions |
| GET | `/api/wallet/recipients/:accountNumber` | Yes | Find a demo recipient |
| POST | `/api/wallet/transfer` | Yes | Transfer demo funds |
| POST | `/api/wallet/demo-bvn` | Yes | Simulate fictional BVN flow |

For protected routes, send `Authorization: Bearer YOUR_JWT_TOKEN`.

## Example registration body
```json
{
  "name": "Ada Okafor",
  "email": "ada@example.com",
  "phone": "08012345678",
  "password": "demoPassword123"
}
```

## Important MongoDB note
Transfers use MongoDB transactions so debit and credit succeed or fail together. MongoDB transactions require a replica set. MongoDB Atlas supports this. A plain standalone local MongoDB server does not; configure a local single-node replica set if you want to test transfers locally.

## Demo safety
- No real money, banking rails, or identity provider is connected.
- The BVN route accepts only an invented 11-digit demo value. Never enter a real BVN.
- Passwords are hashed; never store plain-text passwords.
- Keep `.env` private and never commit it.
- This is an educational prototype, not production banking software.
