// SPDX-License-Identifier: SEE LICENSE IN LICENSE
pragma solidity ^0.8.39;
import {Test} from "forge-std/Test.sol";
import {Farm} from "../src/Farm.sol";

contract FarmTest is Test {
    Farm farm;
    address alice;
    address bob;

    function setUp() public {
        farm = new Farm();
        alice = makeAddr("alice");
        bob = makeAddr("bob");
    }

    function test_setMember_addsMember() public {
        farm.setMember(alice, true);
        assertTrue(farm.isMember(alice));
    }
}
