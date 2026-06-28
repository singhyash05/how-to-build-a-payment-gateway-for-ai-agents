import assert from "node:assert/strict";
import { ethers } from "ethers";
import { NonceManager } from "ethers";
import { mockTokenUSDAbi } from "./src/abi/mockTokenUSD.js";
import {
  ANVIL_MNEMONIC,
  FINAL_OWNER,
  RPC_URL,
  TOKEN_ADDRESS,
} from "./src/constants/index.js";
import { signTransferWithAuthorization } from "./src/utils/signatures.js";
import { VendorFlow, type SignedPayment } from "./src/x402/vendorFlow.js";

if (!TOKEN_ADDRESS) {
  throw new Error("TOKEN_ADDRESS is required");
}

if (!FINAL_OWNER) {
  throw new Error("FINAL_OWNER is required");
}

const provider = new ethers.JsonRpcProvider(RPC_URL);
const blue = "\x1b[34m";
const green = "\x1b[32m";
const yellow = "\x1b[33m";
const reset = "\x1b[0m";

function walletAt(index: number) {
  const path = `m/44'/60'/0'/0/${index}`;
  return ethers.HDNodeWallet.fromPhrase(ANVIL_MNEMONIC, undefined, path).connect(
    provider,
  );
}

const payer = walletAt(1);
const merchant = walletAt(2);
const executor = new NonceManager(walletAt(3));

const token = new ethers.Contract(TOKEN_ADDRESS, mockTokenUSDAbi, provider);
const vendorFlow = new VendorFlow(token, merchant.address);

function logStep(label: string) {
  console.log(`\n${blue}==>${reset} ${label}`);
}

function logInfo(label: string, value: string) {
  console.log(`${yellow}${label}:${reset} ${value}`);
}

function logPass(label: string) {
  console.log(`${green}PASS${reset} ${label}`);
}

async function sendAndWait(txPromise: Promise<any>) {
  const tx = await txPromise;
  const receipt = await tx.wait();
  return receipt;
}

/**
 * Full local flow:
 * merchant asks for payment,
 * agent/payer signs,
 * executor sends onchain,
 * merchant verifies,
 * merchant releases the resource.
 */
async function main() {
  logStep("Verifying deployment state");
  assert.equal(await token.name(), "MOCKUSD");
  assert.equal(await token.symbol(), "MUSD");
  assert.equal((await token.owner()).toLowerCase(), FINAL_OWNER.toLowerCase());

  const payerBalance = await token.balanceOf(payer.address);
  assert.equal(payerBalance, ethers.parseUnits("1000000", 18));

  logInfo("Token", TOKEN_ADDRESS);
  logInfo("Payer", payer.address);
  logInfo("Merchant", merchant.address);
  logInfo("Executor", await executor.getAddress());
  logPass("deployment state looks correct");

  const requestedResource = "/premium/research-report";

  logStep("Agent requests protected resource");
  logInfo("GET", requestedResource);

  logStep("Merchant responds with 402 Payment Required");
  const requirement = vendorFlow.createPaymentRequirement({
    resource: requestedResource,
    amount: ethers.parseUnits("250", 18),
    tokenAddress: TOKEN_ADDRESS,
    tokenSymbol: "MUSD",
  });

  logStep("Agent prepares PAYMENT-SIGNATURE from the payment requirement");
  const signature = await signTransferWithAuthorization({
    provider,
    verifyingContract: TOKEN_ADDRESS,
    signer: payer,
    from: payer.address,
    to: requirement.quote.payee,
    value: requirement.quote.amount,
    validAfter: requirement.quote.validAfter,
    validBefore: requirement.quote.validBefore,
    nonce: requirement.quote.nonce,
  });

  const paymentHeader: SignedPayment = {
    headerName: "PAYMENT-SIGNATURE",
    payer: payer.address,
    signature,
  };

  console.log(`\n${yellow}PAYMENT-SIGNATURE:${reset}`);
  console.log(
    JSON.stringify(
      {
        payer: paymentHeader.payer,
        signaturePreview: `${paymentHeader.signature.slice(0, 18)}...`,
        nonce: requirement.quote.nonce,
        amount: requirement.quote.amount.toString(),
      },
      null,
      2,
    ),
  );
  logPass("agent prepared signed payment payload");

  logStep("Executor submits the signed payment onchain");
  const beforeMerchantBalance = await token.balanceOf(merchant.address);

  await sendAndWait(
    token
      .connect(executor)
      .transferWithAuthorization(
        payer.address,
        merchant.address,
        requirement.quote.amount,
        requirement.quote.validAfter,
        requirement.quote.validBefore,
        requirement.quote.nonce,
        paymentHeader.signature,
      ),
  );

  const afterMerchantBalance = await token.balanceOf(merchant.address);
  assert.equal(
    afterMerchantBalance,
    beforeMerchantBalance + requirement.quote.amount,
  );
  logInfo("merchant balance before", beforeMerchantBalance.toString());
  logInfo("merchant balance after", afterMerchantBalance.toString());
  logPass("executor paid gas and submitted merchant payment");

  logStep("Merchant verifies the onchain payment against the original quote");
  await vendorFlow.verifyPayment({
    requirement,
    signedPayment: paymentHeader,
  });

  logStep("Merchant fulfills the paid resource");
  const result = vendorFlow.fulfillResource(requirement);

  assert.equal(result.ok, true);
  assert.equal(result.resource, requestedResource);
  assert.equal(result.content, `access granted for ${requestedResource}`);

  console.log(`\n${yellow}PAYMENT-RESPONSE:${reset}`);
  console.log(
    JSON.stringify(
      {
        ok: result.ok,
        paymentId: result.paymentId,
        resource: result.resource,
        content: result.content,
      },
      null,
      2,
    ),
  );
  logPass("full agent-to-merchant flow passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
