export const RPC_URL = process.env.RPC_URL ?? "http://127.0.0.1:8545";
export const TOKEN_ADDRESS = process.env.TOKEN_ADDRESS as string;
export const ANVIL_MNEMONIC =
  process.env.ANVIL_MNEMONIC ??
  "test test test test test test test test test test test junk";
export const FINAL_OWNER = process.env.FINAL_OWNER as string;
