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
import { expectRevert } from "./src/utils/asserts.js";
import {
  signReceiveWithAuthorization,
  signTransferWithAuthorization,
} from "./src/utils/signatures.js";

/**
 * Minimal integration flow for local Anvil testing.
 * The payer signs offchain and a different actor executes onchain.
 */

if (!TOKEN_ADDRESS) {
  throw new Error("TOKEN_ADDRESS is required");
}

if (!FINAL_OWNER) {
  throw new Error("FINAL_OWNER is required");
}

const provider = new ethers.JsonRpcProvider(RPC_URL);

function walletAt(index: number) {
  const path = `m/44'/60'/0'/0/${index}`;
  return ethers.HDNodeWallet.fromPhrase(ANVIL_MNEMONIC, undefined, path).connect(
    provider,
  );
}

const payer = walletAt(1);
const payeeWallet = walletAt(2);
const payee = new NonceManager(payeeWallet);
const executor = new NonceManager(walletAt(3));
const stranger = new NonceManager(walletAt(4));

const token = new ethers.Contract(TOKEN_ADDRESS, mockTokenUSDAbi, provider);
const blue = "\x1b[34m";
const green = "\x1b[32m";
const yellow = "\x1b[33m";
const reset = "\x1b[0m";

function nowSeconds(): bigint {
  return BigInt(Math.floor(Date.now() / 1000));
}

async function sendAndWait(txPromise: Promise<any>) {
  const tx = await txPromise;
  await tx.wait();
}

function logStep(label: string) {
  console.log(`\n${blue}==>${reset} ${label}`);
}

function logPass(label: string) {
  console.log(`${green}PASS${reset} ${label}`);
}

function logInfo(label: string, value: string) {
  console.log(`${yellow}${label}:${reset} ${value}`);
}

async function testTransferWithAuthorization() {
  logStep("ERC-3009 transferWithAuthorization");
  const value = ethers.parseUnits("250", 18);
  const validAfter = nowSeconds() - 1n;
  const validBefore = nowSeconds() + 3600n;
  const nonce = ethers.id("ts-transfer-1");

  const beforePayer = await token.balanceOf(payer.address);
  const payeeAddress = payeeWallet.address;
  const beforePayee = await token.balanceOf(payeeAddress);

  const signature = await signTransferWithAuthorization({
    provider,
    verifyingContract: TOKEN_ADDRESS,
    signer: payer,
    from: payer.address,
    to: payeeAddress,
    value,
    validAfter,
    validBefore,
    nonce,
  });

  await sendAndWait(
    token
      .connect(executor)
      .transferWithAuthorization(
        payer.address,
        payeeAddress,
        value,
        validAfter,
        validBefore,
        nonce,
        signature,
      ),
  );

  const afterPayer = await token.balanceOf(payer.address);
  const afterPayee = await token.balanceOf(payeeAddress);
  const used = await token.authorizationState(payer.address, nonce);

  assert.equal(afterPayer, beforePayer - value);
  assert.equal(afterPayee, beforePayee + value);
  assert.equal(used, true);
  logPass("executor submitted signed transfer and balances updated");
}

async function testReceiveWithAuthorization() {
  logStep("ERC-3009 receiveWithAuthorization");
  const value = ethers.parseUnits("100", 18);
  const validAfter = nowSeconds() - 1n;
  const validBefore = nowSeconds() + 3600n;
  const nonce = ethers.id("ts-receive-1");
  const payeeAddress = payeeWallet.address;

  const signature = await signReceiveWithAuthorization({
    provider,
    verifyingContract: TOKEN_ADDRESS,
    signer: payer,
    from: payer.address,
    to: payeeAddress,
    value,
    validAfter,
    validBefore,
    nonce,
  });

  await sendAndWait(
    token
      .connect(payee)
      .receiveWithAuthorization(
        payer.address,
        payeeAddress,
        value,
        validAfter,
        validBefore,
        nonce,
        signature,
      ),
  );

  const used = await token.authorizationState(payer.address, nonce);
  assert.equal(used, true);
  logPass("payee pulled signed transfer successfully");
}

async function testReusedNonceBreaks() {
  logStep("Replay protection check");
  const value = ethers.parseUnits("10", 18);
  const validAfter = nowSeconds() - 1n;
  const validBefore = nowSeconds() + 3600n;
  const nonce = ethers.id("ts-reuse-1");
  const payeeAddress = payeeWallet.address;

  const signature = await signTransferWithAuthorization({
    provider,
    verifyingContract: TOKEN_ADDRESS,
    signer: payer,
    from: payer.address,
    to: payeeAddress,
    value,
    validAfter,
    validBefore,
    nonce,
  });

  await sendAndWait(
    token
      .connect(executor)
      .transferWithAuthorization(
        payer.address,
        payeeAddress,
        value,
        validAfter,
        validBefore,
        nonce,
        signature,
      ),
  );

  await expectRevert(
    () =>
      token
        .connect(executor)
        .transferWithAuthorization(
          payer.address,
          payeeAddress,
          value,
          validAfter,
          validBefore,
          nonce,
          signature,
        ),
    "reused nonce",
  );
  logPass("reused nonce reverted");
}

async function testWrongSignerBreaks() {
  logStep("Wrong signer check");
  const value = ethers.parseUnits("10", 18);
  const validAfter = nowSeconds() - 1n;
  const validBefore = nowSeconds() + 3600n;
  const nonce = ethers.id("ts-wrong-signer");
  const payeeAddress = payeeWallet.address;

  const signature = await signTransferWithAuthorization({
    provider,
    verifyingContract: TOKEN_ADDRESS,
    signer: stranger,
    from: payer.address,
    to: payeeAddress,
    value,
    validAfter,
    validBefore,
    nonce,
  });

  await expectRevert(
    () =>
      token
        .connect(executor)
        .transferWithAuthorization(
          payer.address,
          payeeAddress,
          value,
          validAfter,
          validBefore,
          nonce,
          signature,
        ),
    "wrong signer",
  );
  logPass("invalid signer reverted");
}

async function testExpiredAuthBreaks() {
  logStep("Expired authorization check");
  const value = ethers.parseUnits("10", 18);
  const nonce = ethers.id("ts-expired");
  const validAfter = 0n;
  const validBefore = 1n;
  const payeeAddress = payeeWallet.address;

  const signature = await signTransferWithAuthorization({
    provider,
    verifyingContract: TOKEN_ADDRESS,
    signer: payer,
    from: payer.address,
    to: payeeAddress,
    value,
    validAfter,
    validBefore,
    nonce,
  });

  await expectRevert(
    () =>
      token
        .connect(executor)
        .transferWithAuthorization(
          payer.address,
          payeeAddress,
          value,
          validAfter,
          validBefore,
          nonce,
          signature,
        ),
    "expired authorization",
  );
  logPass("expired authorization reverted");
}

async function testWrongCallerForReceiveBreaks() {
  logStep("Receive caller restriction check");
  const value = ethers.parseUnits("10", 18);
  const validAfter = nowSeconds() - 1n;
  const validBefore = nowSeconds() + 3600n;
  const nonce = ethers.id("ts-wrong-caller");
  const payeeAddress = payeeWallet.address;

  const signature = await signReceiveWithAuthorization({
    provider,
    verifyingContract: TOKEN_ADDRESS,
    signer: payer,
    from: payer.address,
    to: payeeAddress,
    value,
    validAfter,
    validBefore,
    nonce,
  });

  await expectRevert(
    () =>
      token
        .connect(stranger)
        .receiveWithAuthorization(
          payer.address,
          payeeAddress,
          value,
          validAfter,
          validBefore,
          nonce,
          signature,
        ),
    "wrong caller for receive",
  );
  logPass("wrong caller reverted");
}

async function main() {
  logStep("Verifying deployment");
  assert.equal(await token.name(), "MOCKUSD");
  assert.equal(await token.symbol(), "MUSD");
  assert.equal((await token.owner()).toLowerCase(), FINAL_OWNER.toLowerCase());
  assert.equal(await token.balanceOf(payer.address), ethers.parseUnits("1000000", 18));
  logInfo("Token", TOKEN_ADDRESS);
  logInfo("Payer", payer.address);
  logInfo("Payee", payeeWallet.address);
  logInfo("Executor", await executor.getAddress());
  logInfo("Final owner", FINAL_OWNER);
  logPass("deployment state looks correct");

  await testTransferWithAuthorization();
  await testReceiveWithAuthorization();
  await testReusedNonceBreaks();
  await testWrongSignerBreaks();
  await testExpiredAuthBreaks();
  await testWrongCallerForReceiveBreaks();

  console.log(`${green}PASS${reset} all integration tests passed`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
