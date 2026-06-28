# Contributing

Thanks for contributing.

## What this repo is for

This repo is for learning and building around:

- x402-style payment flows
- ERC-3009 signed token execution
- agent-to-merchant payment architecture

Keep contributions close to that scope.

## Before you contribute

Read:

- `README.md`
- `SKILL.md`
- `docs/payment-flows/agent-to-merchant-payment-flow.md`

If your change touches signing or execution logic, also read:

- `docs/x402/erc3009-and-x402.md`
- `docs/ethereum/eip712-nonces-and-time-windows.md`

## Repo structure

- `src/` Solidity contracts
- `test/` Foundry tests
- `integration/` TypeScript integration flows
- `docs/` explanation and reference docs

## Contribution rules

1. Keep changes small and focused.
2. Add or update tests when behavior changes.
3. Update docs when the payment flow changes.
4. Keep actor names consistent: agent, payer, merchant, executor.
5. Do not add claims that are not supported by code or sources.

## Local checks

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

## Good contributions

- clearer payment-flow docs
- stronger replay / expiry / verification tests
- better integration structure
- realistic x402 request / response handling

## Avoid

- unrelated protocol experiments
- unnecessary abstractions
- large refactors without a clear reason
- mixing docs, contract logic, and integration changes without need
