// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Votes.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
contract ShareToken is ERC20, ERC20Permit, ERC20Votes, Ownable {
    constructor(
        address initialOwner
    )
        ERC20("Company Share", "CSH")
        ERC20Permit("Company Share")
        Ownable(initialOwner)
    {}
    function decimals() public pure override returns (uint8) {
        return 0;
    }
    function issue(address to, uint256 amount) external onlyOwner {
        require(amount > 0, "Zero amount");
        _mint(to, amount);
    }
    function _delegate(address account, address delegatee) internal override {
        require(account == delegatee, "Self delegation only");
        super._delegate(account, delegatee);
    }
    function _update(
        address from,
        address to,
        uint256 value
    ) internal override(ERC20, ERC20Votes) {
        super._update(from, to, value);
    }
    function nonces(
        address owner_
    ) public view override(ERC20Permit, Nonces) returns (uint256) {
        return super.nonces(owner_);
    }
}
