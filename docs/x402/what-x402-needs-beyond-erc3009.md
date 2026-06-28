# What x402 Needs Beyond ERC-3009

## Short answer

ERC-3009 is a token authorization primitive.

x402 is a full HTTP payment flow.

ERC-3009 answers:

- how a payer signs token movement
- how another actor can execute it
- how to prevent replay with a nonce
- how to limit validity with time windows

x402 still needs:

- a request format
- a payment challenge over HTTP
- a client payment payload
- verification rules
- settlement flow
- a response format
- retry and idempotency handling
- optional facilitator infrastructure

---

## What ERC-3009 actually gives

The ERC-3009 spec defines signed token transfer functions such as:

- `transferWithAuthorization`
- `receiveWithAuthorization`
- `cancelAuthorization`
- `authorizationState`

It is built on EIP-712 typed-data signing.

Its purpose is to let users:

- delegate gas payment to someone else
- let the recipient submit the transaction
- use unique nonces for replay protection
- use `validAfter` and `validBefore` time bounds

That is powerful, but narrow.

It solves signed token execution.

It does not define the payment protocol around that execution.

---

## What x402 adds on top

x402 turns payment into an HTTP-native request/response flow.

The official x402 docs describe this high-level flow:

1. client requests a resource
2. server responds with `402 Payment Required`
3. server includes payment instructions
4. client sends a payment payload
5. server verifies and settles payment
6. server returns the resource if payment is valid

So x402 is not only about signing a token transfer.

It also defines how the buyer and seller talk to each other before and after payment.

---

## x402 adds a request layer

ERC-3009 starts at authorization.

x402 starts earlier.

The server first tells the client that payment is needed.

In x402 V2, the server uses the `PAYMENT-REQUIRED` header to send payment requirements.

That means x402 adds a proper payment challenge layer:

```text
Client --------------------> Server
         request resource

Client <-------------------- Server
     402 Payment Required
     PAYMENT-REQUIRED header
```

This is an important difference.

ERC-3009 does not tell a service how to ask for payment.
x402 does.

---

## x402 adds a response payload layer

After receiving the payment requirement, the client sends a payment payload back in the `PAYMENT-SIGNATURE` header.

```text
Client --------------------> Server
 request + PAYMENT-SIGNATURE
```

This is bigger than raw token authorization.

The protocol now has a standard place for:

- payment requirements
- payment payloads
- payment results

The x402 docs define three V2 headers:

- `PAYMENT-REQUIRED`
- `PAYMENT-SIGNATURE`
- `PAYMENT-RESPONSE`

ERC-3009 alone does not define any HTTP headers or request/response format.

---

## x402 adds verification rules at the server layer

ERC-3009 tells the token contract how to verify a signed authorization.

x402 also needs the server to verify that the payment matches the service request.

The official docs describe the server role as:

- define payment requirements
- verify payment payloads
- settle transactions
- provide the resource

So x402 has an application-layer verification step, not only a token-layer verification step.

That matters because a payment system needs to answer questions like:

- is this payment for this request?
- does it match the required amount?
- does it match the accepted network and scheme?
- should this request now be fulfilled?

That logic lives above ERC-3009.

---

## x402 adds settlement flow

ERC-3009 focuses on signed transfer execution.

x402 also defines settlement as part of the protocol flow.

The official facilitator docs describe separate `/verify` and `/settle` endpoints.

That means x402 can split payment handling into:

- verification
- settlement
- resource fulfillment

```text
Client -> Server -> verify
               -> settle
               -> return resource
```

This is a protocol workflow.

Not just a token function call.

---

## x402 adds facilitator support

x402 docs define a facilitator as infrastructure that can:

- verify payments
- settle payments
- return responses to the server

The server can do this itself or use a facilitator.

This matters because a real payment gateway often does not want every seller to run full blockchain payment infra on their own.

ERC-3009 does not define facilitators.

x402 does.

---

## x402 adds payment schemes

The official docs do not reduce x402 to only ERC-3009.

They explicitly support multiple schemes.

Coinbase’s docs say:

- all ERC-20 tokens can be used via Permit2
- EIP-3009 tokens like USDC are the smoothest experience

The neutral x402 docs also document multiple schemes, including:

- exact
- upto
- batch settlement

So ERC-3009 is important, but x402 is wider than ERC-3009.

That is one of the biggest points beginners should understand.

---

## x402 adds idempotency and retry handling

ERC-3009 gives nonce-based replay protection for token authorization.

x402 still needs request-level retry safety.

The x402 `payment-identifier` extension exists for this reason.

Its docs say it enables idempotency so clients can safely retry requests without duplicate payment processing.

That means x402 cares about a different layer of duplication:

- ERC-3009: do not reuse the same signed token authorization
- x402 idempotency: do not process the same payment request multiple times at the application layer

Those are related, but not the same problem.

---

## x402 adds protocol-level payment state

A real x402 flow has more states than a token transfer.

At minimum, the official docs imply states like:

- request made
- payment required
- payment payload submitted
- verified
- settled
- resource returned
- failed / retry needed

ERC-3009 does not define this lifecycle.

It only defines signed transfer behavior.

So if you are building a payment gateway, ERC-3009 is a building block inside the bigger state machine.

---

## Diagram: ERC-3009 alone vs x402

### ERC-3009 alone

```text
Payer
  |
  | sign token authorization
  v
Executor
  |
  | submit onchain transaction
  v
Token contract
  |
  v
Funds move
```

### x402 flow

```text
Client ----------------------> Server
          request resource

Client <---------------------- Server
     402 Payment Required
     PAYMENT-REQUIRED

Client ----------------------> Server
      PAYMENT-SIGNATURE

Server ----------------------> Facilitator or local verifier
          verify / settle

Server <---------------------- Facilitator or local verifier
          result

Client <---------------------- Server
     resource or error
     PAYMENT-RESPONSE
```

This is the cleanest way to see the difference.

ERC-3009 is the payment primitive.

x402 is the payment protocol.

---

## Where ERC-3009 fits inside x402

ERC-3009 is still very useful inside x402.

Official docs specifically call out EIP-3009 tokens like USDC as a smooth path.

Why?

Because ERC-3009 already gives x402-friendly properties:

- offchain signed authorization
- delegated execution
- replay protection
- time-bounded validity
- receiver-pull support through `receiveWithAuthorization`

So the right mental model is:

```text
ERC-3009 helps x402 execute payment
x402 helps systems request, verify, settle, and respond to payment
```

---

## Final takeaway

Do not think:

`x402 = ERC-3009`

Think:

`ERC-3009 = one strong token primitive used inside some x402 flows`

x402 needs more than signed token movement.

It also needs:

- HTTP payment negotiation
- structured headers
- verification and settlement flow
- retry safety
- protocol-level seller/client behavior

That is what sits beyond ERC-3009.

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
