<p align="center">
  <img src="assets/banner.svg" alt="Payment Gateway for AI Agents banner" width="100%">
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-1f1f22?style=flat-square&labelColor=f5f1e8&color=e85d04" alt="Apache 2.0 License"></a>
  <a href="docs/index.md"><img src="https://img.shields.io/badge/docs-start%20here-e85d04?style=flat-square&labelColor=f5f1e8" alt="Docs start here"></a>
  <a href="glossary/terms.md"><img src="https://img.shields.io/badge/glossary-key%20terms-e85d04?style=flat-square&labelColor=f5f1e8" alt="Glossary"></a>
  <a href="integration/Makefile"><img src="https://img.shields.io/badge/integration-run%20flows-e85d04?style=flat-square&labelColor=f5f1e8" alt="Run integration flows"></a>
</p>

# How to Build a Payment Gateway for AI Agents from Scratch

## Why the answer is x402

This repo is for builders who want to understand and build agent payments properly.

It focuses on one concrete problem:

**how an agent requests a paid resource, how payment gets approved, how another actor executes it onchain, and how the merchant verifies and fulfills it**

This is not a generic AI repo.  
This is not a generic crypto repo.  
This is not a wallet tutorial.

It is an open-source repo for learning and building **agent-to-merchant payments**.

---

## What this repo does

This repo connects three layers:

1. x402-style payment negotiation
2. ERC-3009 signed token execution
3. merchant-side verification and fulfillment

That means it does not stop at token transfer.

It shows the full flow:

- agent requests a resource
- merchant returns `402 Payment Required`
- payer signs payment intent
- executor submits onchain
- merchant verifies payment
- merchant returns the paid resource

---

## Why this matters

AI agents can already:

- call tools
- use APIs
- browse
- coordinate workflows

But payment is still awkward.

Most payment systems assume:

- a human is present
- a human sees the checkout flow
- a human confirms the transaction
- a human resolves failures

That does not map cleanly to agent workflows.

Agent payments need:

- machine-readable payment requests
- explicit authorization
- signed payment intent
- delegated execution
- replay protection
- time-bounded validity
- merchant-side verification

This repo is built around those requirements.

---

## What is inside

### Solidity

- `src/MockTokenUSD.sol`

This is the token-side execution primitive used in the repo.

It includes:

- `transferWithAuthorization`
- `receiveWithAuthorization`
- `cancelAuthorization`
- `permit`

### Foundry tests

- `test/MockTokenUSDTransferWithAuthorization.t.sol`

These prove the ERC-3009 behavior at the contract level.

### TypeScript integration

- `integration/erc3009-flow.test.ts`
- `integration/agent-to-merchant.test.ts`

These show the flow from the outside:

- raw ERC-3009 execution
- full agent-to-merchant payment flow

### Docs

- `docs/payment-flows/agent-to-merchant-payment-flow.md`
- `docs/payment-flows/chain138-atomic-x402.md`
- `docs/x402/erc3009-and-x402.md`
- `docs/x402/what-x402-needs-beyond-erc3009.md`
- `docs/wallets/signer-vs-executor.md`
- `docs/ethereum/eip712-nonces-and-time-windows.md`
- `docs/index.md`

These explain the flow, the actor model, and the signing rules behind the code.

---

## How to read this repo

Start here:

1. `docs/payment-flows/agent-to-merchant-payment-flow.md`
2. `docs/payment-flows/chain138-atomic-x402.md`
3. `docs/x402/erc3009-and-x402.md`
4. `docs/x402/what-x402-needs-beyond-erc3009.md`

Then move to code:

1. `src/MockTokenUSD.sol`
2. `test/MockTokenUSDTransferWithAuthorization.t.sol`
3. `integration/erc3009-flow.test.ts`
4. `integration/agent-to-merchant.test.ts`

If you want terms first:

- `glossary/terms.md`

---

## Run the flows

Contract tests:

```bash
forge test
```

ERC-3009 TypeScript flow:

```bash
cd integration
make run-erc3009
```

Agent-to-merchant TypeScript flow:

```bash
cd integration
make run-agent
```

---

## What the repo proves right now

Right now this repo proves that:

- a merchant can define a payment requirement
- a payer can sign payment intent offchain
- an executor can submit payment onchain
- the executor can pay gas instead of the payer
- the merchant can verify the payment against the original requirement
- the merchant can fulfill the paid resource

That is already enough to show a real local payment gateway flow.

---

## What this repo does not claim yet

This repo does not claim to be a full production gateway.

It does not yet cover:

- a persistent HTTP server implementation
- production key management
- production settlement infrastructure
- multi-chain support
- facilitator infrastructure end to end

So the right way to read this repo is:

**real payment flow shape, shown through a local buildable implementation**

---

## Repo structure

```text
payment-gateway-for-ai-agents-x402/
├── README.md
├── ROADMAP.md
├── LICENSE
├── CONTRIBUTING.md
├── SKILL.md
├── src/
├── test/
├── script/
├── integration/
├── docs/
├── glossary/
└── assets/
```

---

## Core idea

The core idea of this repo is simple:

ERC-3009 helps with signed token execution.  
x402 helps with the payment flow around it.  
The payment gateway sits across both.

That is what this repo is building toward.

---

## Chain 138 Atomic x402 variant

If you want a multi-step version of the same architecture, see:

- `docs/payment-flows/chain138-atomic-x402.md`

That document shows how the exact same gateway shape can be extended into a
Chain 138 buyer-origin flow where:

- the buyer signs on Chain 138,
- a separate filler or executor completes downstream settlement,
- and the merchant fulfills only after proof is accepted.
