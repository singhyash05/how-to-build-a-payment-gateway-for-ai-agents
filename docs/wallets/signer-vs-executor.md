# Signer vs Executor

## The short version

In this repo, the signer and the executor are different actors.

That distinction is one of the main reasons ERC-3009 is useful for agent payments.

The signer says:

```text
"I authorize this payment"
```

The executor says:

```text
"I will submit this payment onchain"
```

These are different jobs.

---

## Signer

The signer is the wallet that approves the payment.

The signer controls:

- whether payment is allowed
- who gets paid
- how much is paid
- when the authorization is valid
- which nonce makes the authorization unique

In ERC-3009, the signer creates an offchain signature over typed data.

That signature is the payment approval.

The signer does **not** need to broadcast the transaction.

---

## Executor

The executor is the actor that sends the transaction onchain.

The executor controls:

- when the signed payment gets submitted
- which chain node it is sent to
- gas payment for the transaction

The executor does **not** get to change:

- the payer
- the payee
- the amount
- the nonce
- the validity window

Those were fixed by the signer.

The executor only delivers the signed instruction.

---

## Why the separation matters

If the signer and executor must always be the same actor, then every payment becomes:

```text
sign + broadcast + pay gas
```

That is just normal wallet behavior.

For agent payments, that is often too rigid.

Many systems want this instead:

```text
user or payer signs
another actor executes
```

That is what lets payment fit into software-driven flows.

---

## In this repo

The local integration flow uses this split:

- payer = signer
- executor = transaction sender
- merchant = receiver

That means:

1. the payer signs offchain
2. the executor submits onchain
3. the merchant receives funds

The executor pays gas.

That is important because it proves the payer does not need native gas for every payment interaction.

---

## What the signer actually approves

The signer is not giving a vague permission.

The signer is approving a very specific payment instruction.

That instruction includes:

- `from`
- `to`
- `value`
- `validAfter`
- `validBefore`
- `nonce`

So the signature is bounded.

That is why delegated execution can still be safe.

---

## What the executor cannot do

The executor cannot take a valid signature and change the payment details.

If the executor tries to change:

- the receiver
- the amount
- the nonce
- the time window

the signature will no longer verify.

So the executor has delivery power, not authorization power.

That is the cleanest way to think about it.

---

## Why this is useful for x402

x402-style payments want the payment flow to work well over normal software interactions.

That usually means:

- a service asks for payment
- a payer approves payment
- an execution actor submits the payment
- the service verifies and fulfills

This works much better when signer and executor are separate.

Without that separation, every payment request turns back into a manual wallet-send flow.

---

## Common mistake

A common mistake is to think:

```text
signer = sender
```

That is true for many normal token transfers.

It is not the mental model you want here.

For this repo, the better mental model is:

```text
signer = who authorizes
executor = who delivers
merchant = who receives and verifies
```

---

## Final takeaway

Signer and executor should be treated as separate roles.

The signer approves the payment.
The executor pays gas and submits it.

That separation is one of the core building blocks behind agent-to-merchant payments in this repo.

---

## Sources

- EIP-3009: https://eips.ethereum.org/EIPS/eip-3009
- EIP-712: https://eips.ethereum.org/EIPS/eip-712
- x402 docs overview: https://docs.x402.org/introduction
- x402 client/server: https://docs.x402.org/core-concepts/client-server
- x402 facilitator: https://docs.x402.org/core-concepts/facilitator
