# Chain 138 Atomic x402 Variant

## What this document does

This document shows how the payment flow in this repo can be extended into an
**Atomic x402** style architecture, using:

- Chain 138 (`eip155:138`) as the buyer-origin network
- ERC-3009 signed authorization as the buyer approval primitive
- x402 as the merchant-facing HTTP payment handshake
- a separate filler or executor for downstream fulfillment

This is still the same conceptual gateway. The difference is that fulfillment
and settlement no longer need to be one direct local action.

---

## Chain 138 example values

| Field | Value |
|---|---|
| Chain name | DeFi Oracle Meta Mainnet |
| CAIP-2 | `eip155:138` |
| RPC | `https://rpc-http-pub.d-bis.org` |
| Explorer | `https://explorer.d-bis.org` |
| x402 origin | `https://x402.d-bis.org` |
| Example source asset | `cUSDC_V2` |

---

## Why this is still the same flow

The basic flow from this repo does not change:

1. buyer requests a paid resource
2. merchant returns `402 Payment Required`
3. buyer signs a payment authorization
4. another actor executes settlement
5. merchant verifies the result
6. merchant fulfills the resource

What changes is the shape of step 4.

Instead of "executor submits one direct token transfer and the story ends",
the executor may:

- reserve liquidity,
- pay an invoice on another network,
- or replenish itself later through a settlement corridor.

That is the main idea behind an Atomic x402 style system.

---

## Actor model

Compared with the simpler flow, there is one extra operational role:

- **Buyer / payer**: signs the authorization
- **Merchant**: defines the paid resource
- **Executor / filler**: accepts the obligation, completes payment, and fronts gas or liquidity
- **Settlement layer**: restores the filler after fulfillment

The buyer still only needs to sign a structured authorization.

---

## Flow shape

```text
Buyer on Chain 138
  -> requests resource
Merchant
  -> returns 402 Payment Required
Buyer
  -> signs ERC-3009 authorization
Filler / executor
  -> accepts the payment obligation
  -> completes destination settlement or invoice purchase
Merchant
  -> verifies proof and fulfills the paid resource
Settlement layer
  -> replenishes the filler asynchronously
```

---

## Why ERC-3009 still matters here

ERC-3009 is useful in this model because the payer does not need to broadcast
the transaction directly.

That means a gateway can separate:

- user approval,
- execution,
- destination fulfillment,
- and final replenishment.

This is exactly the sort of separation that machine-payable APIs often need.

---

## What a builder should take from this repo

If you are adapting this repository toward an Atomic x402 system, the main
lesson is:

**keep the x402 negotiation and the payment authorization simple, even if the
settlement layer behind it becomes multi-step**

That preserves the best property of the flow:

- the buyer gets a normal HTTP payment handshake,
- the merchant gets machine-verifiable authorization,
- and the executor layer can evolve without changing the buyer UX.
