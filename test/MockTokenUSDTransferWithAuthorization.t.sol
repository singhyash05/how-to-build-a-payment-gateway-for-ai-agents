/**
 * SPDX-License-Identifier: Apache-2.0
 *
 * @title MockTokenUSD ERC-3009 Tests
 * @notice Tests signed transfer flows used by ERC-3009.
 * @dev These tests show how a payer signs token transfer intent offchain
 * and another actor submits that signed authorization onchain.
 *
 * The main flows covered here are:
 * - transferWithAuthorization
 * - receiveWithAuthorization
 * - cancelAuthorization
 *
 * These tests also check replay protection, signer validation,
 * time-bound validity, and receiver-only execution for pull flows.
 *
 * This is useful for understanding x402-style payment execution,
 * where payment intent and onchain submission are separated.
 */

pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {console2} from "forge-std/console2.sol";
import {MockTokenUSD} from "../src/MockTokenUSD.sol";

contract MockTokenUSDERC3009Test is Test {
    MockTokenUSD internal token;

    uint256 internal ownerPk = 0xA11CE;
    uint256 internal payerPk = 0xB0B;
    uint256 internal payeePk = 0xCAFE;

    address internal owner;
    address internal payer;
    address internal payee;
    address internal stranger;

    function setUp() public {
        owner = vm.addr(ownerPk);
        payer = vm.addr(payerPk);
        payee = vm.addr(payeePk);
        stranger = makeAddr("stranger");

        token = new MockTokenUSD("MOCKUSD", "MUSD", owner);

        vm.prank(owner);
        token.mint(payer, 1_000_000e18);

        console2.log("token deployed");
        console2.log("owner", owner);
        console2.log("payer", payer);
        console2.log("payee", payee);
        console2.log("payer balance", token.balanceOf(payer));
    }

    function test_deploysWithExpectedConfig() public view {
        assertEq(token.name(), "MOCKUSD");
        assertEq(token.symbol(), "MUSD");
        assertEq(token.owner(), owner);
        assertEq(token.balanceOf(payer), 1_000_000e18);
    }

    // ERC-3009 lets a user sign a token transfer offchain.
    // Someone else can submit it onchain later.

    // This matches the x402-style idea:
    // payer signs intent, another actor can execute it.
    function test_transferWithAuthorization() public {
        bytes32 nonce = keccak256("nonce-1");
        uint256 value = 250e18;
        uint256 validAfter = block.timestamp - 1;
        uint256 validBefore = block.timestamp + 1 days;

        console2.log("---- transferWithAuthorization ----");

        bytes memory signature = _signTransferWithAuthorization(
            payerPk,
            payer,
            payee,
            value,
            validAfter,
            validBefore,
            nonce
        );

        token.transferWithAuthorization(
            payer,
            payee,
            value,
            validAfter,
            validBefore,
            nonce,
            signature
        );

        assertEq(token.balanceOf(payer), 1_000_000e18 - value);
        assertEq(token.balanceOf(payee), value);
        assertTrue(token.authorizationState(payer, nonce));
    }

    // receiveWithAuthorization adds one more check:
    // only the intended receiver can pull the signed transfer.
    function test_receiveWithAuthorization() public {
        bytes32 nonce = keccak256("nonce-2");
        uint256 value = 100e18;
        uint256 validAfter = block.timestamp - 1;
        uint256 validBefore = block.timestamp + 1 days;

        console2.log("---- receiveWithAuthorization ----");

        bytes memory signature = _signReceiveWithAuthorization(
            payerPk,
            payer,
            payee,
            value,
            validAfter,
            validBefore,
            nonce
        );

        vm.prank(payee);
        token.receiveWithAuthorization(
            payer,
            payee,
            value,
            validAfter,
            validBefore,
            nonce,
            signature
        );

        assertEq(token.balanceOf(payer), 1_000_000e18 - value);
        assertEq(token.balanceOf(payee), value);
        assertTrue(token.authorizationState(payer, nonce));
    }

    function test_cancelAuthorization() public {
        bytes32 nonce = keccak256("nonce-3");

        console2.log("---- cancelAuthorization ----");

        bytes memory cancelSig = _signCancelAuthorization(
            payerPk,
            payer,
            nonce
        );

        token.cancelAuthorization(payer, nonce, cancelSig);

        assertTrue(token.authorizationState(payer, nonce));
    }

    // A nonce makes each signed authorization one-time use.
    function test_reusedNonceReverts() public {
        bytes32 nonce = keccak256("reused-nonce");
        uint256 value = 50e18;
        uint256 validAfter = block.timestamp - 1;
        uint256 validBefore = block.timestamp + 1 days;

        bytes memory signature = _signTransferWithAuthorization(
            payerPk,
            payer,
            payee,
            value,
            validAfter,
            validBefore,
            nonce
        );

        token.transferWithAuthorization(
            payer,
            payee,
            value,
            validAfter,
            validBefore,
            nonce,
            signature
        );

        vm.expectRevert("MockTokenUSD: authorization is used or canceled");
        token.transferWithAuthorization(
            payer,
            payee,
            value,
            validAfter,
            validBefore,
            nonce,
            signature
        );
    }

    function test_wrongSignerReverts() public {
        bytes32 nonce = keccak256("wrong-signer");
        uint256 value = 75e18;
        uint256 validAfter = block.timestamp - 1;
        uint256 validBefore = block.timestamp + 1 days;

        bytes memory signature = _signTransferWithAuthorization(
            payeePk,
            payer,
            payee,
            value,
            validAfter,
            validBefore,
            nonce
        );

        vm.expectRevert("MockTokenUSD: invalid signature");
        token.transferWithAuthorization(
            payer,
            payee,
            value,
            validAfter,
            validBefore,
            nonce,
            signature
        );
    }

    // Expiry windows stop old signed messages from being used forever.
    function test_expiredAuthorizationReverts() public {
        bytes32 nonce = keccak256("expired-auth");
        uint256 value = 80e18;
        uint256 validAfter = 0;
        uint256 validBefore = 1;

        bytes memory signature = _signTransferWithAuthorization(
            payerPk,
            payer,
            payee,
            value,
            validAfter,
            validBefore,
            nonce
        );

        vm.expectRevert("MockTokenUSD: authorization is expired");
        token.transferWithAuthorization(
            payer,
            payee,
            value,
            validAfter,
            validBefore,
            nonce,
            signature
        );
    }

    function test_earlyAuthorizationReverts() public {
        bytes32 nonce = keccak256("early-auth");
        uint256 value = 90e18;
        uint256 validAfter = block.timestamp + 1 hours;
        uint256 validBefore = block.timestamp + 1 days;

        bytes memory signature = _signTransferWithAuthorization(
            payerPk,
            payer,
            payee,
            value,
            validAfter,
            validBefore,
            nonce
        );

        vm.expectRevert("MockTokenUSD: authorization is not yet valid");
        token.transferWithAuthorization(
            payer,
            payee,
            value,
            validAfter,
            validBefore,
            nonce,
            signature
        );
    }

    function test_wrongCallerForReceiveWithAuthorizationReverts() public {
        bytes32 nonce = keccak256("wrong-caller");
        uint256 value = 30e18;
        uint256 validAfter = block.timestamp - 1;
        uint256 validBefore = block.timestamp + 1 days;

        bytes memory signature = _signReceiveWithAuthorization(
            payerPk,
            payer,
            payee,
            value,
            validAfter,
            validBefore,
            nonce
        );

        vm.prank(stranger);
        vm.expectRevert("MockTokenUSD: caller must be payee");
        token.receiveWithAuthorization(
            payer,
            payee,
            value,
            validAfter,
            validBefore,
            nonce,
            signature
        );
    }

    function _signTransferWithAuthorization(
        uint256 signerPk,
        address from,
        address to,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce
    ) internal view returns (bytes memory) {
        bytes32 structHash = keccak256(
            abi.encode(
                token.TRANSFER_WITH_AUTHORIZATION_TYPEHASH(),
                from,
                to,
                value,
                validAfter,
                validBefore,
                nonce
            )
        );

        return _signTypedData(signerPk, structHash);
    }

    function _signReceiveWithAuthorization(
        uint256 signerPk,
        address from,
        address to,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce
    ) internal view returns (bytes memory) {
        bytes32 structHash = keccak256(
            abi.encode(
                token.RECEIVE_WITH_AUTHORIZATION_TYPEHASH(),
                from,
                to,
                value,
                validAfter,
                validBefore,
                nonce
            )
        );

        return _signTypedData(signerPk, structHash);
    }

    function _signCancelAuthorization(
        uint256 signerPk,
        address authorizer,
        bytes32 nonce
    ) internal view returns (bytes memory) {
        bytes32 structHash = keccak256(
            abi.encode(token.CANCEL_AUTHORIZATION_TYPEHASH(), authorizer, nonce)
        );

        return _signTypedData(signerPk, structHash);
    }

    function _signTypedData(
        uint256 signerPk,
        bytes32 structHash
    ) internal view returns (bytes memory) {
        bytes32 digest = keccak256(
            abi.encodePacked("\x19\x01", token.DOMAIN_SEPARATOR(), structHash)
        );

        (uint8 v, bytes32 r, bytes32 s) = vm.sign(signerPk, digest);
        return abi.encodePacked(r, s, v);
    }
}
