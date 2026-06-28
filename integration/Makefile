.PHONY: run-erc3009 run-agent

RPC_URL=http://127.0.0.1:8545
ANVIL_PORT=8545
ANVIL_MNEMONIC=test test test test test test test test test test test junk
DEPLOYER_PK=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
PAYER_ADDRESS=0x70997970C51812dc3A010C7d01b50e0d17dc79C8
FINAL_OWNER=0x1000000000000000000000000000000000000001

run-erc3009:
	@pkill -f anvil >/dev/null 2>&1 || true
	@printf "\033[1;34m==> Starting local Anvil chain\033[0m\n" && \
	(anvil --port $(ANVIL_PORT) --mnemonic "$(ANVIL_MNEMONIC)" > /tmp/x402-anvil.log 2>&1 &) && sleep 3 && \
	printf "\033[1;34m==> Deploying MockTokenUSD\033[0m\n" && \
	cd .. && \
	PRIVATE_KEY=$(DEPLOYER_PK) PAYER_ADDRESS=$(PAYER_ADDRESS) FINAL_OWNER=$(FINAL_OWNER) forge script script/Deploy.s.sol:DeployScript --rpc-url $(RPC_URL) --broadcast > /tmp/x402-deploy.log 2>&1 && \
	TOKEN_ADDRESS=$$(grep -E "^token: contract " /tmp/x402-deploy.log | tail -n 1 | awk '{print $$NF}') && \
	test -n "$$TOKEN_ADDRESS" && \
	printf "\033[1;32m   Token deployed:\033[0m %s\n" "$$TOKEN_ADDRESS" && \
	printf "\033[1;32m   Payer funded:\033[0m %s\n" "$(PAYER_ADDRESS)" && \
	printf "\033[1;32m   Final owner:\033[0m %s\n" "$(FINAL_OWNER)" && \
	printf "\033[1;34m==> Running ERC-3009 integration flow\033[0m\n" && \
	cd integration && \
	env \
		RPC_URL=$(RPC_URL) \
		TOKEN_ADDRESS="$$TOKEN_ADDRESS" \
		ANVIL_MNEMONIC="$(ANVIL_MNEMONIC)" \
		FINAL_OWNER=$(FINAL_OWNER) \
		npx tsx erc3009-flow.test.ts && \
	printf "\033[1;32m==> ERC-3009 TS flow complete\033[0m\n"

run-agent:
	@pkill -f anvil >/dev/null 2>&1 || true
	@printf "\033[1;34m==> Starting local Anvil chain\033[0m\n" && \
	(anvil --port $(ANVIL_PORT) --mnemonic "$(ANVIL_MNEMONIC)" > /tmp/x402-anvil.log 2>&1 &) && sleep 3 && \
	printf "\033[1;34m==> Deploying MockTokenUSD\033[0m\n" && \
	cd .. && \
	PRIVATE_KEY=$(DEPLOYER_PK) PAYER_ADDRESS=$(PAYER_ADDRESS) FINAL_OWNER=$(FINAL_OWNER) forge script script/Deploy.s.sol:DeployScript --rpc-url $(RPC_URL) --broadcast > /tmp/x402-deploy.log 2>&1 && \
	TOKEN_ADDRESS=$$(grep -E "^token: contract " /tmp/x402-deploy.log | tail -n 1 | awk '{print $$NF}') && \
	test -n "$$TOKEN_ADDRESS" && \
	printf "\033[1;32m   Token deployed:\033[0m %s\n" "$$TOKEN_ADDRESS" && \
	printf "\033[1;32m   Payer funded:\033[0m %s\n" "$(PAYER_ADDRESS)" && \
	printf "\033[1;32m   Final owner:\033[0m %s\n" "$(FINAL_OWNER)" && \
	printf "\033[1;34m==> Running agent-to-merchant flow\033[0m\n" && \
	cd integration && \
	env \
		RPC_URL=$(RPC_URL) \
		TOKEN_ADDRESS="$$TOKEN_ADDRESS" \
		ANVIL_MNEMONIC="$(ANVIL_MNEMONIC)" \
		FINAL_OWNER=$(FINAL_OWNER) \
		npx tsx agent-to-merchant.test.ts && \
	printf "\033[1;32m==> Agent-to-merchant flow complete\033[0m\n"
