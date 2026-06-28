---
name: payment-gateway-for-ai-agents-x402
description: Use when working inside this repo to explain, test, document, or extend the agent-to-merchant payment flow built with x402 concepts and ERC-3009 token execution.
---

# Repo Skill

## Purpose

This repo explains and tests how an agent can pay a merchant.

The repo is built around two connected layers:

- x402-style payment negotiation
- ERC-3009 signed token execution

## Main areas

- `src/` for Solidity token-side logic
- `test/` for Foundry contract tests
- `integration/` for TypeScript payment-flow tests
- `docs/x402/` for x402 concepts
- `docs/payment-flows/` for end-to-end operational flow
- `docs/wallets/` and `docs/ethereum/` for supporting concepts

## Key files

- `src/MockTokenUSD.sol`
- `test/MockTokenUSDTransferWithAuthorization.t.sol`
- `integration/erc3009-flow.test.ts`
- `integration/agent-to-merchant.test.ts`
- `integration/src/x402/vendorFlow.ts`
- `docs/payment-flows/agent-to-merchant-payment-flow.md`

## Working rules

1. Keep Solidity focused on token execution rules.
2. Keep TypeScript focused on request, quote, execution, verification, and fulfillment flow.
3. Keep docs aligned with the code that already exists in the repo.
4. Use the actor names consistently:
   - agent
   - payer
   - merchant
   - executor
5. Do not blur signer and executor unless the change is explicitly about that.

## When adding code

- Add Solidity changes under `src/`
- Add Foundry tests under `test/`
- Add payment-flow integration changes under `integration/`
- Prefer small helpers over one oversized integration file

## When adding docs

- Put x402 protocol explanation under `docs/x402/`
- Put flow explanation under `docs/payment-flows/`
- Put wallet-role explanation under `docs/wallets/`
- Put signing, nonce, and timing explanation under `docs/ethereum/`

## Avoid

- unsupported protocol claims
- vague marketing language
- unrelated Web3 topics
- mixing payment negotiation logic into Solidity when it belongs in TypeScript/docs
