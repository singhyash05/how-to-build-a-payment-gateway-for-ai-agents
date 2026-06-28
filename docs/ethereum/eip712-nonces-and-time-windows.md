# EIP-712, Nonces, and Time Windows

## Why this matters

ERC-3009 signed payments are only useful if they are:

- understandable
- replay-safe
- time-bounded

That is where EIP-712, nonces, and time windows come in.

They are not extra details.

They are the reason signed payment execution can be safe enough to use in a payment flow.

---

## EIP-712

EIP-712 is the typed-data signing standard used for structured offchain signatures.

Instead of signing a vague blob of bytes, the signer approves a structured message with named fields.

In this repo, the ERC-3009 payload uses fields like:

- `from`
- `to`
- `value`
- `validAfter`
- `validBefore`
- `nonce`

That matters because the signer is approving exact payment data, not a loose instruction.

---

## Why EIP-712 is better than an unstructured signature

A payment signature should be clear about what is being approved.

EIP-712 helps because:

- fields are explicit
- the domain is explicit
- the message shape is fixed

That reduces ambiguity.

It also helps bind the signature to:

- this contract
- this chain
- this versioned signing domain

So the payment approval is more precise than a generic signed message.

---

## Nonce

A nonce is the unique identifier for a signed authorization.

In ERC-3009, the nonce is part of the signed payload.

Its job is simple:

```text
one nonce
one signed authorization
one valid use
```

If the same signed payment is submitted twice, the contract should reject the second attempt.

That is replay protection.

---

## Why nonces matter

Without a nonce, a valid signed payment could be reused.

That would be unacceptable for a payment system.

A signed payment should not become:

```text
"pay this forever whenever someone replays the message"
```

The nonce stops that.

Once the authorization is used or canceled, the nonce is dead.

---

## Time windows

ERC-3009 uses two time fields:

- `validAfter`
- `validBefore`

These define when the signed authorization is allowed to execute.

That creates three states:

```text
before validAfter   -> not yet valid
between both        -> valid
after validBefore   -> expired
```

This turns the signed payment into a bounded instruction rather than an open-ended permission.

---

## Why time windows matter

Time windows reduce risk.

They help if:

- a relayer delays execution
- an agent retries too late
- an old signed payment leaks
- a merchant tries to execute stale intent

Without time bounds, signed payment messages can stay usable for too long.

That is not a good default for a gateway flow.

---

## The role of the domain

EIP-712 also includes a domain separator.

In simple terms, the domain helps bind the signature to:

- the token contract
- the chain id
- the token name and version

That matters because a valid payment signature should not be reusable across unrelated contexts.

The domain helps scope where the signature belongs.

---

## How these pieces work together

The safest way to understand the model is:

- EIP-712 defines **what is being signed**
- the nonce defines **whether it was already used**
- the time window defines **when it is valid**

Together they answer three different questions:

```text
Is this the right message?
Has this message already been used?
Is this message still valid now?
```

That is the minimum safety model for signed payment execution.

---

## In this repo

The contract and tests in this repo already exercise these ideas:

### EIP-712

The payment payload is signed as typed data, not as an unstructured message.

### Nonce checks

The flow rejects reused authorizations.

### Time-window checks

The flow rejects:

- early authorization
- expired authorization

That means the repo is not only demonstrating payment movement.

It is demonstrating bounded payment intent.

---

## Why this matters for x402

x402-style flows need a payment approval that can travel through normal software systems.

That approval has to be:

- explicit
- verifiable
- one-time
- short-lived

EIP-712, nonces, and time windows are what make that possible at the token execution layer.

Without them, the payment gateway would not have enough control over authorization quality.

---

## Common mistake

A common mistake is to think the signature alone is enough.

It is not.

A useful payment signature needs:

- structured fields
- replay protection
- timing bounds

If any of those are missing, the payment model becomes weaker.

---

## Final takeaway

If you want the simplest mental model:

```text
EIP-712 makes the payment message precise
nonce makes it one-time
time window makes it short-lived
```

That is why these three pieces matter so much for ERC-3009 and for the larger payment flow in this repo.

---

## Sources

- EIP-3009: https://eips.ethereum.org/EIPS/eip-3009
- EIP-712: https://eips.ethereum.org/EIPS/eip-712
- x402 docs overview: https://docs.x402.org/introduction
- x402 HTTP 402: https://docs.x402.org/core-concepts/http-402
- x402 client/server: https://docs.x402.org/core-concepts/client-server
