import assert from "node:assert/strict";
import { ethers } from "ethers";

export type PaymentQuote = {
  scheme: "exact";
  network: "anvil";
  tokenSymbol: "MUSD";
  tokenAddress: string;
  amount: bigint;
  payee: string;
  validAfter: bigint;
  validBefore: bigint;
  nonce: string;
  resource: string;
};

export type PaymentRequirement = {
  status: 402;
  headerName: "PAYMENT-REQUIRED";
  quote: PaymentQuote;
};

export type SignedPayment = {
  headerName: "PAYMENT-SIGNATURE";
  payer: string;
  signature: string;
};

export type FulfillmentResult = {
  ok: true;
  paymentId: string;
  resource: string;
  content: string;
};

const green = "\x1b[32m";
const blue = "\x1b[34m";
const yellow = "\x1b[33m";
const reset = "\x1b[0m";

function logStep(label: string) {
  console.log(`\n${blue}==>${reset} ${label}`);
}

function logInfo(label: string, value: string) {
  console.log(`${yellow}${label}:${reset} ${value}`);
}

function logPass(label: string) {
  console.log(`${green}PASS${reset} ${label}`);
}

/**
 * Vendor-side x402-style flow for local integration testing.
 * It creates a payment requirement, verifies what was paid, and returns the resource.
 */
export class VendorFlow {
  private readonly settledPayments = new Set<string>();

  constructor(
    private readonly token: ethers.Contract,
    private readonly vendorAddress: string,
  ) {}

  /**
   * Creates the vendor payment request returned before access is granted.
   */
  createPaymentRequirement(params: {
    resource: string;
    amount: bigint;
    tokenAddress: string;
    tokenSymbol: "MUSD";
  }): PaymentRequirement {
    const now = BigInt(Math.floor(Date.now() / 1000));
    const quote: PaymentQuote = {
      scheme: "exact",
      network: "anvil",
      tokenSymbol: params.tokenSymbol,
      tokenAddress: params.tokenAddress,
      amount: params.amount,
      payee: this.vendorAddress,
      validAfter: now - 1n,
      validBefore: now + 3600n,
      nonce: ethers.id(`${params.resource}:${now.toString()}`),
      resource: params.resource,
    };

    logStep("vendor created payment requirement");
    logInfo("resource", quote.resource);
    logInfo("amount", quote.amount.toString());
    logInfo("payee", quote.payee);
    logInfo("nonce", quote.nonce);
    console.log(`\n${yellow}PAYMENT-REQUIRED:${reset}`);
    console.log(
      JSON.stringify(
        {
          scheme: quote.scheme,
          network: quote.network,
          tokenSymbol: quote.tokenSymbol,
          tokenAddress: quote.tokenAddress,
          amount: quote.amount.toString(),
          payee: quote.payee,
          validAfter: quote.validAfter.toString(),
          validBefore: quote.validBefore.toString(),
          nonce: quote.nonce,
          resource: quote.resource,
        },
        null,
        2,
      ),
    );

    return {
      status: 402,
      headerName: "PAYMENT-REQUIRED",
      quote,
    };
  }

  /**
   * Verifies that the expected payee, amount, and nonce state match the vendor quote.
   */
  async verifyPayment(params: {
    requirement: PaymentRequirement;
    signedPayment: SignedPayment;
  }) {
    const { quote } = params.requirement;

    const used = await this.token.authorizationState(
      params.signedPayment.payer,
      quote.nonce,
    );

    const vendorBalance = await this.token.balanceOf(this.vendorAddress);

    assert.equal(used, true, "authorization should be consumed");
    assert.equal(
      vendorBalance >= quote.amount,
      true,
      "vendor should have received quoted amount",
    );

    logStep("vendor verified payment");
    logInfo("payer", params.signedPayment.payer);
    logInfo("vendor balance", vendorBalance.toString());
    logPass("payment verified against vendor requirement");
  }

  /**
   * Marks the quote as settled and returns the protected resource.
   */
  fulfillResource(requirement: PaymentRequirement): FulfillmentResult {
    const paymentId = `${requirement.quote.resource}:${requirement.quote.nonce}`;

    assert.equal(
      this.settledPayments.has(paymentId),
      false,
      "payment already fulfilled",
    );

    this.settledPayments.add(paymentId);

    logStep("vendor fulfilled resource");
    logInfo("payment id", paymentId);
    logPass("resource released after payment");

    return {
      ok: true,
      paymentId,
      resource: requirement.quote.resource,
      content: `access granted for ${requirement.quote.resource}`,
    };
  }
}
