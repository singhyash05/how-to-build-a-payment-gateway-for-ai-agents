import { ethers } from "ethers";

/**
 * Builds the EIP-712 domain used by MockTokenUSD signatures.
 */
export async function buildEip712Domain(
  provider: ethers.Provider,
  verifyingContract: string,
) {
  const network = await provider.getNetwork();

  return {
    name: "MOCKUSD",
    version: "1",
    chainId: Number(network.chainId),
    verifyingContract,
  };
}
