/**
 * @title DeployScript
 * @notice Deploys MockTokenUSD, mints test balance to the payer,
 * and transfers ownership to a non-Anvil address.
 */
pragma solidity ^0.8.20;

import {Script} from "forge-std/Script.sol";
import {MockTokenUSD} from "../src/MockTokenUSD.sol";

contract DeployScript is Script {
    function run() external returns (MockTokenUSD token) {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);
        address payer = vm.envAddress("PAYER_ADDRESS");
        address finalOwner = vm.envAddress("FINAL_OWNER");

        vm.startBroadcast(deployerPrivateKey);
        token = new MockTokenUSD("MOCKUSD", "MUSD", deployer);
        token.mint(payer, 1_000_000e18);
        token.transferOwnership(finalOwner);
        vm.stopBroadcast();
    }
}
