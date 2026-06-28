# Glossary

## Agent

The software actor asking for a paid resource.

In this repo, the agent starts the request and carries the payment flow forward.

## Payer

The wallet that authorizes the payment.

The payer signs payment intent offchain.

## Merchant

The seller or service provider.

The merchant defines the payment requirement, verifies payment, and returns the resource.

## Executor

The actor that submits the signed payment onchain.

The executor pays gas in the local integration flow.

## Signer

The actor that signs the payment authorization.

In this repo, the signer is the payer.

## ERC-3009

An Ethereum token standard for signed transfer authorization.

It allows a payer to sign payment intent offchain and lets another actor execute it onchain.

## EIP-712

The typed-data signing standard used to sign structured payment messages.

In this repo, it is used for ERC-3009 payment authorization.

## Nonce

A unique identifier used once for a signed payment authorization.

Its job is replay protection.

## Replay protection

The rule that stops the same signed payment from being executed more than once.

In this repo, replay protection is enforced through ERC-3009 authorization state.

## `validAfter`

The time after which a signed authorization becomes usable.

## `validBefore`

The time before which a signed authorization must be used.

After that point, the authorization is expired.

## `transferWithAuthorization`

An ERC-3009 function that lets a signed transfer be submitted onchain by another actor.

## `receiveWithAuthorization`

An ERC-3009 function that lets the intended receiver pull the signed transfer.

Only the receiver can execute that flow.

## `cancelAuthorization`

An ERC-3009 function that cancels a signed authorization before it is used.

## `402 Payment Required`

The HTTP response used by the merchant to say that a resource requires payment before access is granted.

## `PAYMENT-REQUIRED`

The payment requirement returned by the merchant.

In this repo, it carries the quote and execution parameters needed for payment.

## `PAYMENT-SIGNATURE`

The signed payment payload returned by the agent or payer side after receiving the payment requirement.

## `PAYMENT-RESPONSE`

The merchant-side response returned after payment is verified and the resource is fulfilled.

## x402

A payment flow model that uses HTTP-native payment negotiation around a token execution primitive.

In this repo, x402 is the payment-flow layer around ERC-3009 execution.

## Payment gateway

The system that connects:

- payment request
- payment authorization
- payment execution
- payment verification
- resource fulfillment

That full flow is the main subject of this repo.
