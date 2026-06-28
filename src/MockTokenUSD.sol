/**
 * @title MockTokenUSD
 * @notice Mock USD token with ERC-3009 signed transfer support.
 * @dev Built for local testing and learning.
 * Includes:
 * - transferWithAuthorization
 * - receiveWithAuthorization
 * - cancelAuthorization
 * - permit
 *
 * This contract helps explain how offchain payment intent becomes an onchain token transfer.
 *
 * Not audited.
 * Do not use in production.
 */
pragma solidity ^0.8.20;

// ERC20 gives us balances, transfers, allowances, minting hooks, and standard token behavior.
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
// EIP712 builds the typed-data domain used for offchain signatures.
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
// ECDSA recovers the signer from the signed typed-data message.
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
// Ownable keeps mint and burn restricted to the contract owner.
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract MockTokenUSD is ERC20, EIP712, Ownable {
    bytes32 public constant PERMIT_TYPEHASH =
        keccak256(
            "Permit(address owner,address spender,uint256 value,uint256 nonce,uint256 deadline)"
        );

    bytes32 public constant TRANSFER_WITH_AUTHORIZATION_TYPEHASH =
        keccak256(
            "TransferWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce)"
        );

    bytes32 public constant RECEIVE_WITH_AUTHORIZATION_TYPEHASH =
        keccak256(
            "ReceiveWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce)"
        );

    bytes32 public constant CANCEL_AUTHORIZATION_TYPEHASH =
        keccak256("CancelAuthorization(address authorizer,bytes32 nonce)");

    /// @notice Tracks permit nonces for each owner.
    /// @dev Each permit must use the next nonce so old signatures cannot be replayed.
    mapping(address => uint256) public nonces;

    /// @notice Tracks whether an ERC-3009 authorization nonce was already used or canceled.
    mapping(address => mapping(bytes32 => bool)) private _authorizationStates;

    /// @notice Emitted when a signed authorization is consumed.
    event AuthorizationUsed(address indexed authorizer, bytes32 indexed nonce);

    /// @notice Emitted when a signed authorization is canceled before use.
    event AuthorizationCanceled(address indexed authorizer, bytes32 indexed nonce);

    constructor(
        string memory name_,
        string memory symbol_,
        address owner_
    ) ERC20(name_, symbol_) EIP712(name_, "1") Ownable(owner_) {}

    /// @notice Returns the EIP-712 domain separator for this token.
    /// @dev Signatures are bound to this token contract and this chain through this domain.
    function DOMAIN_SEPARATOR() external view returns (bytes32) {
        return _domainSeparatorV4();
    }

    /// @notice Returns whether a signed authorization nonce is already used or canceled.
    /// @dev ERC-3009 uses this to stop replay of the same signed payment intent.
    function authorizationState(
        address authorizer,
        bytes32 nonce
    ) external view returns (bool) {
        return _authorizationStates[authorizer][nonce];
    }

    /// @notice Mints tokens to an address.
    /// @dev Owner-only helper for local testing.
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    /// @notice Burns tokens from an address.
    /// @dev Owner-only helper for local testing.
    function burn(address from, uint256 amount) external onlyOwner {
        _burn(from, amount);
    }

    /// @notice Sets allowance using an EIP-712 signature instead of an onchain approve call.
    /// @dev This is permit-style approval. The owner signs offchain, then anyone can submit it.
    function permit(
        address owner_,
        address spender,
        uint256 value,
        uint256 deadline,
        bytes calldata signature
    ) external {
        require(block.timestamp <= deadline, "MockTokenUSD: permit expired");

        uint256 nonce = nonces[owner_];

        bytes32 structHash = keccak256(
            abi.encode(
                PERMIT_TYPEHASH,
                owner_,
                spender,
                value,
                nonce,
                deadline
            )
        );

        _verifySignature(owner_, structHash, signature);
        nonces[owner_] = nonce + 1;
        _approve(owner_, spender, value);
    }

    /// @notice Increases allowance for a spender.
    /// @dev Standard allowance helper.
    function increaseAllowance(
        address spender,
        uint256 increment
    ) external returns (bool) {
        _approve(msg.sender, spender, allowance(msg.sender, spender) + increment);
        return true;
    }

    /// @notice Decreases allowance for a spender.
    /// @dev Reverts if the subtraction would go below zero.
    function decreaseAllowance(
        address spender,
        uint256 decrement
    ) external returns (bool) {
        uint256 currentAllowance = allowance(msg.sender, spender);
        require(currentAllowance >= decrement, "MockTokenUSD: decreased allowance below zero");

        _approve(msg.sender, spender, currentAllowance - decrement);
        return true;
    }

    /// @notice Moves tokens using an ERC-3009 signed authorization.
    /// @dev The payer signs offchain, and another actor can submit the transfer onchain.
    /// This is the core pattern behind delegated payment execution.
    function transferWithAuthorization(
        address from,
        address to,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce,
        bytes calldata signature
    ) external {
        _requireUnusedAuthorization(from, nonce);
        _requireValidAuthorization(validAfter, validBefore);

        bytes32 structHash = keccak256(
            abi.encode(
                TRANSFER_WITH_AUTHORIZATION_TYPEHASH,
                from,
                to,
                value,
                validAfter,
                validBefore,
                nonce
            )
        );

        _verifySignature(from, structHash, signature);
        _useAuthorization(from, nonce);
        _transfer(from, to, value);
    }

    /// @notice Lets the intended receiver pull tokens using the payer's signed authorization.
    /// @dev This adds a receiver check: only `to` can submit the transfer.
    /// That helps protect pull-style payment flows from front-running by other callers.
    function receiveWithAuthorization(
        address from,
        address to,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce,
        bytes calldata signature
    ) external {
        require(msg.sender == to, "MockTokenUSD: caller must be payee");

        _requireUnusedAuthorization(from, nonce);
        _requireValidAuthorization(validAfter, validBefore);

        bytes32 structHash = keccak256(
            abi.encode(
                RECEIVE_WITH_AUTHORIZATION_TYPEHASH,
                from,
                to,
                value,
                validAfter,
                validBefore,
                nonce
            )
        );

        _verifySignature(from, structHash, signature);
        _useAuthorization(from, nonce);
        _transfer(from, to, value);
    }

    /// @notice Cancels a signed authorization before it is used.
    /// @dev This lets the signer revoke a previously signed payment intent.
    function cancelAuthorization(
        address authorizer,
        bytes32 nonce,
        bytes calldata signature
    ) external {
        _requireUnusedAuthorization(authorizer, nonce);

        bytes32 structHash = keccak256(
            abi.encode(CANCEL_AUTHORIZATION_TYPEHASH, authorizer, nonce)
        );

        _verifySignature(authorizer, structHash, signature);
        _authorizationStates[authorizer][nonce] = true;

        emit AuthorizationCanceled(authorizer, nonce);
    }

    /// @dev Reverts if the authorization nonce was already used or canceled.
    function _requireUnusedAuthorization(address authorizer, bytes32 nonce) internal view {
        require(
            !_authorizationStates[authorizer][nonce],
            "MockTokenUSD: authorization is used or canceled"
        );
    }

    /// @dev Reverts unless the authorization is currently inside its valid time window.
    function _requireValidAuthorization(
        uint256 validAfter,
        uint256 validBefore
    ) internal view {
        require(block.timestamp > validAfter, "MockTokenUSD: authorization is not yet valid");
        require(block.timestamp < validBefore, "MockTokenUSD: authorization is expired");
    }

    /// @dev Marks an authorization nonce as used so it cannot be replayed.
    function _useAuthorization(address authorizer, bytes32 nonce) internal {
        _authorizationStates[authorizer][nonce] = true;
        emit AuthorizationUsed(authorizer, nonce);
    }

    /// @dev Verifies that the signature matches the expected signer for the typed-data message.
    function _verifySignature(
        address signer,
        bytes32 structHash,
        bytes calldata signature
    ) internal view {
        bytes32 digest = _hashTypedDataV4(structHash);
        address recoveredSigner = ECDSA.recover(digest, signature);

        require(recoveredSigner == signer, "MockTokenUSD: invalid signature");
    }
}
