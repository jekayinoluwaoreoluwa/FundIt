# FundIt frontend prototype

A responsive HTML, CSS and vanilla JavaScript fintech UI prototype.

## Run it
1. Open this folder in VS Code.
2. Open `index.html` with the VS Code Live Server extension, or use any static local server.
3. Register a demo account. Your demo session and sample transactions are stored in your browser's localStorage.

## Demo-only behaviour
- Registration/login are frontend simulations, not secure authentication.
- Wallet balances, transfers, withdrawals and top-ups are fictional and stored locally.
- Sample recipient account: `0987654321` (Jane Doe). Another sample: `1234567890` (Sarah Ahmed).
- BVN verification is a visual simulation only. Do not enter a real BVN.
- No real bank, payment rail, identity provider or backend is connected.

## Next development step
Build the Node.js/Express API and MongoDB models, then replace the localStorage demo functions with authenticated API requests. Never store real passwords, BVNs, PINs or financial data in this frontend prototype.
