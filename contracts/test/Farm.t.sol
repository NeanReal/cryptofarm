// SPDX-License-Identifier: SEE LICENSE IN LICENSE
pragma solidity ^0.8.39;
import {Test} from "forge-std/Test.sol";
import {Farm} from "../src/Farm.sol";

contract FarmTest is Test {
    Farm farm;
    address alice;
    address bob;
    uint256 fee;
    uint256 cent;

    function setUp() public {
        farm = new Farm();
        alice = makeAddr("alice");
        bob = makeAddr("bob");
        fee = farm.START_FEE();
        cent = farm.CENT();
    }

    function test_transferAdmin() public {
        farm.transferAdmin(alice);
        assertEq(farm.admin(), alice);
    }

    function testRevert_transferAdmin() public{
        vm.prank(bob);
        vm.expectRevert();
        farm.transferAdmin(alice);
    }

    function test_setMember_addsMember() public {
        farm.setMember(alice, true);
        assertTrue(farm.isMember(alice));

        farm.setMember(alice, false);
        assertFalse(farm.isMember(alice));
    }

    function testRevert_setMember_addsMember() public {
        vm.prank(bob);
        vm.expectRevert();
        farm.setMember(alice, true);
    }

    function test_start() public {
        vm.deal(alice, fee);
        vm.prank(alice);
        farm.start{value: fee}();

        assertTrue(farm.isMember(alice));
        Farm.Player memory p = farm.getPlayer(alice);
        assertTrue(p.gameStarted);
        assertEq(p.balance, farm.START_BALANCE());
        assertEq(p.unlockedFields, farm.START_UNLOCKED_FIELDS());
        assertTrue(farm.unlockedSeeds(alice, 0));
    }

    function testRevert_start() public {
        vm.deal(alice, fee);
        vm.prank(alice);
        vm.expectRevert();
        farm.start{value: 100}();
    }

    function test_plant() public {
        vm.deal(alice, fee);
        vm.prank(alice);
        farm.start{value: fee}();
        vm.prank(alice);
        farm.plant(0, 0);
        Farm.Player memory p = farm.getPlayer(alice);
        assertEq(p.balance, 190 * cent);
        assertTrue(p.fields[0].isPlanted);
        assertEq(p.fields[0].seedId, 0);
        assertEq(p.fields[0].plantTime, block.timestamp);
    }

    function testRevert_plant_gameNotStarted() public {
        vm.prank(alice);
        vm.expectRevert();
        farm.plant(0, 0);
    }

    function testRevert_plant_seedDoesNotExist() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        vm.expectRevert();
        farm.plant(0,6);
    }

    function testRevert_plant_fieldIsLocked() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        vm.expectRevert();
        farm.plant(2,0);
    }

    function testRevert_plant_seedIsLocked() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        vm.expectRevert();
        farm.plant(0, 1);
    }

    function testRevert_plant_FieldIsOccupied() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        farm.plant(0, 0);
        vm.expectRevert();
        farm.plant(0, 0);
    }

    function testRevert_plant_BalanceIsTooLow() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        farm.unlockSeed(2);
        vm.expectRevert();
        farm.plant(0, 2);
    }

    function test_harvest() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        farm.plant(0, 0);
        vm.warp(block.timestamp + 3600);
        farm.harvest(0);
        vm.stopPrank();
        
        Farm.Player memory p = farm.getPlayer(alice);
        assertFalse(p.fields[0].isPlanted);
        assertEq(p.fields[0].plantTime, 0);
        assertGe(p.balance, (190 + 10) * cent);
        assertLe(p.balance, (190 + 11) * cent);
    }
    function testRevert_harvest_fieldIsLocked() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        vm.expectRevert();
        farm.harvest(2);
    }

    function testRevert_harvest_fieldIsEmpty() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        vm.expectRevert();
        farm.harvest(0);
    }

    function testRevert_harvest_harvestIsNotReadyYet() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        farm.plant(0,0);
        vm.expectRevert();
        farm.harvest(0);
    }
    
    function test_buyField() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        farm.buyField();

        Farm.Player memory p = farm.getPlayer(alice);
        assertEq(p.unlockedFields, 3);
        assertEq(p.balance, 150 * cent);
    }

    function testRevert_buyField_gameNotStarted() public {
        farm.setMember(alice, true);
        vm.prank(alice);
        vm.expectRevert();
        farm.buyField();
    }

    function testRevert_buyField_balanceIsTooLow() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        farm.buyField();
        farm.buyField();
        vm.expectRevert();
        farm.buyField();
    }

    function testRevert_buyField_haveAllFields() public {

    }

    function test_unlockSeed() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        farm.unlockSeed(1);
        assertTrue(farm.unlockedSeeds(alice, 1));
    }

    function testRevert_unlockSeed_gameNotStarted() public {
        farm.setMember(alice, true);
        vm.prank(alice);
        vm.expectRevert();
        farm.unlockSeed(1);
    }

    function testRevert_unlockSeed_seedDoesNotExist() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        vm.expectRevert();
        farm.unlockSeed(6);
    }

    function testRevert_unlockSeed_haveThisSeed() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        vm.expectRevert();
        farm.unlockSeed(0);
    }

    function testRevert_unlockSeed_balanceItTooLow() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        vm.expectRevert();
        farm.unlockSeed(3);
    }

    function test_deposit() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        vm.deal(alice, 200 * cent);
        farm.deposit{value: 200 * cent}();
        assertEq(farm.getBalance(alice), 400 * cent);
    }

    function testRevert_deposit_depositAmount() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        vm.expectRevert();
        farm.deposit{value: 1 * cent}();
    }

    function test_withdraw() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        farm.withdraw(150 * cent);
        assertEq(farm.getBalance(alice),  50 * cent);
    }

    function testRevert_withdraw_withdrawAmountMustBeGreaterThan0() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        vm.expectRevert();
        farm.withdraw(0 * cent);
    }

    function testRevert_withdraw_withdrawAmountMustBeLessThanYourBalance() public {
        vm.deal(alice, fee);
        vm.startPrank(alice);
        farm.start{value: fee}();
        vm.expectRevert();
        farm.withdraw(201 * cent);
    }

    function test_fund() public {
        farm.fund{value: 1000 * cent}();
        assertEq(address(farm).balance, 1000 * cent);
    }

    function testRevert_fund_amountMustBeGreaterThan0() public {
        vm.expectRevert();
        farm.fund{value: 0}();
    }
}
