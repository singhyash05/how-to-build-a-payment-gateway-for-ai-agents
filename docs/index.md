# Docs Index

This folder explains the payment flow from protocol concepts down to local integration behavior.

## Read in this order

### 1. Main flow

- `payment-flows/agent-to-merchant-payment-flow.md`
- `payment-flows/chain138-atomic-x402.md`

Start here if you want the full end-to-end picture.

### 2. x402 concepts

- `x402/erc3009-and-x402.md`
- `x402/what-x402-needs-beyond-erc3009.md`

These explain where ERC-3009 fits and what x402 adds around it.

### 3. Wallet roles

- `wallets/signer-vs-executor.md`

Read this to understand why the signer and executor are separate actors.

### 4. Ethereum signing details

- `ethereum/eip712-nonces-and-time-windows.md`

Read this to understand typed data, replay protection, and validity windows.

## What each section is for

- `payment-flows/` operational flow
- `x402/` protocol-level explanation
- `wallets/` actor and wallet-role explanation
- `ethereum/` signing and execution details
