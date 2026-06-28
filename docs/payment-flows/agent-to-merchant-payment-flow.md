# Agent-to-Merchant Payment Flow

## What this document does

This document explains the full payment flow in this repo from the moment an agent asks for a resource to the moment the merchant releases it.

It connects three layers:

- the HTTP payment interaction used by x402
- the signed payment primitive used by ERC-3009
- the local integration flow implemented in this repo

This is the main operational flow for understanding how an agent can pay a merchant.

---

## Actors

This flow has four actors.

### 1. Agent

The agent wants access to a paid resource.

Examples:

- a research report
- an API response
- a premium tool result

### 2. Payer

The payer is the wallet that authorizes payment.

In some systems, the agent and payer are the same actor.
In other systems, the agent acts on behalf of a payer.

### 3. Merchant

The merchant owns the paid resource and defines the payment requirement.

The merchant decides:

- what resource is being sold
- how much must be paid
- which token is accepted
- where payment should go
- how long the payment request stays valid

### 4. Executor

The executor submits the signed payment onchain.

This matters because the signer and the transaction sender do not need to be the same actor.

In this repo, the executor pays gas and broadcasts the transaction.

---

## End-to-end flow

The full shape looks like this:

```text
+--------+         +----------+         +----------+         +----------------+
| Agent  | ----->  | Merchant | ----->  | Executor | ----->  | Token Contract |
+--------+         +----------+         +----------+         +----------------+
    |                   |                    |                       |
    | request resource  |                    |                       |
    |------------------>|                    |                       |
    |                   | 402 Payment Req.   |                       |
    |<------------------|                    |                       |
    |                   |                    |                       |
    | signed payment    |                    |                       |
    |------------------>|                    |                       |
    |                   | send for execute   |                       |
    |                   |------------------->|                       |
    |                   |                    | submit tx + gas       |
    |                   |                    |---------------------->|
    |                   |                    |                       |
    |                   | verify payment     |                       |
    |                   |<-------------------------------------------|
    |                   |                    |                       |
    | paid resource     |                    |                       |
    |<------------------|                    |                       |
```

The same flow in plain words:

1. the agent asks for a paid resource
2. the merchant returns `402 Payment Required`
3. the agent or payer signs payment intent
4. the executor submits the signed payment onchain
5. the merchant verifies that payment matches the request
6. the merchant returns the paid resource

---

## Step 1: agent requests the resource

The flow starts with a normal application request.

Example:

```text
GET /premium/research-report
```

At this point, no payment has happened yet.

The agent is only asking for access.

---

## Step 2: merchant returns `402 Payment Required`

If the resource is paid, the merchant does not return the content immediately.

The merchant returns:

- HTTP status `402 Payment Required`
- a `PAYMENT-REQUIRED` header

The header tells the client what payment is needed.

In this repo, the local integration flow builds a payment requirement with:

- payment scheme
- network
- token symbol
- token address
- amount
- payee address
- `validAfter`
- `validBefore`
- nonce
- resource

Conceptually, the merchant is saying:

```text
"You can access this resource if you pay this amount
to this address using this token within this time window."
```

### Example shape

```json
{
  "scheme": "exact",
  "network": "anvil",
  "tokenSymbol": "MUSD",
  "tokenAddress": "0x...",
  "amount": "250000000000000000000",
  "payee": "0x...",
  "validAfter": "1782668658",
  "validBefore": "1782672259",
  "nonce": "0x...",
  "resource": "/premium/research-report"
}
```

This is the key bridge between x402 and token execution.

The merchant does not just say "pay me".
The merchant gives a structured payment requirement.

---

## Step 3: agent builds `PAYMENT-SIGNATURE`

After receiving the payment requirement, the agent prepares a signed payment payload.

This is where ERC-3009 becomes useful.

The payer signs a transfer authorization offchain using EIP-712 typed data.

That signed message includes:

- payer address
- payee address
- amount
- time window
- nonce

The result is then sent back as `PAYMENT-SIGNATURE`.

### What this means

The payer is not sending a token transfer directly.

The payer is saying:

```text
"I authorize this exact payment under these exact conditions."
```

That is why the flow is better for agent payments.

The agent can prepare payment intent first, while onchain execution can happen later.

---

## Step 4: executor submits the signed payment onchain

Now the signed payment leaves the HTTP layer and enters the token layer.

The executor takes the signed authorization and calls:

- `transferWithAuthorization(...)`

In this repo, the executor is a separate actor from the payer.

That means:

- the payer signs
- the executor sends the transaction
- the executor pays gas

This is one of the most important parts of the flow.

It proves that the payer does not need to be the one who broadcasts the onchain transaction.

### Why this matters

This is the main reason ERC-3009 is useful for x402-style systems.

It separates:

- payment authorization
- payment execution

Without that separation, many agent payment flows collapse back into manual wallet behavior.

---

## Step 5: token contract verifies the payment

When the executor submits the transaction, the token contract checks:

- signer
- nonce
- `validAfter`
- `validBefore`
- transfer data

In this repo, those checks live inside `MockTokenUSD`.

The payment succeeds only if:

- the signature matches the payer
- the nonce was not already used
- the payment is inside the allowed time window

This is where replay protection and expiry become real, not theoretical.

### Contract-level flow

```text
signed payment
      |
      v
+----------------+
| MockTokenUSD   |
+----------------+
| check signer   |
| check nonce    |
| check timing   |
| mark nonce     |
| move funds     |
+----------------+
```

If any check fails, the transaction reverts.

---

## Step 6: merchant verifies the payment at the application layer

Onchain success is not enough by itself.

The merchant still needs to verify that the payment matches the original request.

In this repo, the vendor-side verification checks:

- the authorization nonce was consumed
- the merchant balance increased
- the amount matches the quoted payment
- the payer matches the signed payment object

This is the step where "token transfer happened" becomes "merchant accepts this as payment for this request".

That distinction matters.

A payment gateway is not just a contract call.

It is a contract call plus merchant-side verification.

---

## Step 7: merchant fulfills the resource

After verification, the merchant marks the payment as settled and returns the resource.

In the local integration flow, that produces a `PAYMENT-RESPONSE` object and returns:

- payment id
- resource
- content

Conceptually:

```text
payment verified
     ->
resource unlocked
```

This is the end of the flow.

The merchant now has proof of payment and can safely return the paid result.

---

## Why this is a payment gateway flow

This repo is not only testing a token transfer.

It is testing the actual gateway shape:

1. request starts at the application layer
2. payment requirement is returned
3. payment intent is signed
4. execution happens onchain
5. merchant verifies
6. merchant fulfills

That is a gateway flow.

The token transfer is only one part of it.

---

## Failure paths

A good payment flow must also define failure cases.

This repo already tests several important ones.

### Reused nonce

If the same signed authorization is submitted twice, the second call must fail.

Why:

- prevents replay
- prevents duplicate payment execution

### Wrong signer

If a different wallet signs the message, the token contract must reject it.

Why:

- proves payer identity matters
- stops forged payment intent

### Expired authorization

If the signed payment is too old, execution must fail.

Why:

- prevents stale payment use
- keeps payment intent time-bounded

### Too early authorization

If the payment is not yet valid, execution must fail.

Why:

- supports scheduled or bounded execution windows

### Wrong caller for pull-style flow

If `receiveWithAuthorization` is used, only the intended payee should be able to execute it.

Why:

- protects pull-style payment flow
- reduces front-running risk

### Merchant-side verification failure

Even if a token transfer exists, the merchant should reject it if:

- the amount does not match
- the payee is wrong
- the payment does not map to the resource request

That is why the application layer still matters.

---

## What this repo currently proves

The current local flow proves:

- a merchant can define a payment requirement
- a payer can sign a payment offchain
- an executor can submit the payment onchain
- the executor can pay gas instead of the payer
- the merchant can verify and fulfill after payment

This is enough to demonstrate a serious agent-to-merchant payment flow.

---

## What this repo does not yet prove

This repo does not yet prove every production concern.

It does not yet cover:

- real HTTP server implementation
- persistent merchant state storage
- retries across distributed services
- production key management
- full facilitator integration
- multi-token routing
- multi-chain execution

So this document should be read as:

```text
real gateway flow shape
shown in a local integration environment
```

That is still useful, because the architecture is the important part.

---

## Minimal mental model

If you remember only one thing, remember this:

```text
Agent asks for resource
Merchant returns 402 + payment requirement
Payer signs payment intent
Executor submits payment onchain
Merchant verifies payment
Merchant returns resource
```

That is the full flow this repo is teaching.

---

## Sources

- EIP-3009: https://eips.ethereum.org/EIPS/eip-3009
- EIP-712: https://eips.ethereum.org/EIPS/eip-712
- x402 docs overview: https://docs.x402.org/introduction
- x402 HTTP 402: https://docs.x402.org/core-concepts/http-402
- x402 client/server: https://docs.x402.org/core-concepts/client-server
- x402 facilitator: https://docs.x402.org/core-concepts/facilitator
- x402 payment schemes: https://docs.x402.org/schemes/payment-schemes
- x402 batch settlement: https://docs.x402.org/schemes/batch-settlement
- x402 payment-identifier extension: https://docs.x402.org/extensions/payment-identifier
- Coinbase x402 overview: https://docs.cdp.coinbase.com/x402/welcome
- x402 main site: https://www.x402.org/
