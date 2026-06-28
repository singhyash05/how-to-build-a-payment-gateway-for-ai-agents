import { ethers } from "ethers";
import { buildEip712Domain } from "./domain.js";

const transferTypes = {
  TransferWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" },
  ],
};

const receiveTypes = {
  ReceiveWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" },
  ],
};

type SignatureParams = {
  provider: ethers.Provider;
  verifyingContract: string;
  signer: ethers.Wallet;
  from: string;
  to: string;
  value: bigint;
  validAfter: bigint;
  validBefore: bigint;
  nonce: string;
};

/**
 * Signs the ERC-3009 transferWithAuthorization payload.
 */
export async function signTransferWithAuthorization(params: SignatureParams) {
  const domain = await buildEip712Domain(
    params.provider,
    params.verifyingContract,
  );

  return params.signer.signTypedData(domain, transferTypes, {
    from: params.from,
    to: params.to,
    value: params.value,
    validAfter: params.validAfter,
    validBefore: params.validBefore,
    nonce: params.nonce,
  });
}

/**
 * Signs the ERC-3009 receiveWithAuthorization payload.
 */
export async function signReceiveWithAuthorization(params: SignatureParams) {
  const domain = await buildEip712Domain(
    params.provider,
    params.verifyingContract,
  );

  return params.signer.signTypedData(domain, receiveTypes, {
    from: params.from,
    to: params.to,
    value: params.value,
    validAfter: params.validAfter,
    validBefore: params.validBefore,
    nonce: params.nonce,
  });
}
