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
        farm.setMember(alice, true);
        vm.prank(alice);
        farm.start();

        Farm.Player memory p = farm.getPlayer(alice);
        assertTrue(p.gameStarted);
        assertEq(p.balance, farm.START_BALANCE());
        assertEq(p.unlockedFields, farm.START_UNLOCKED_FIELDS());
        assertTrue(farm.unlockedSeeds(alice, 0));
    }

    function testRevert_start() public {
        vm.prank(bob);
        vm.expectRevert();
        farm.start();
    }

    function test_plant() public {
        farm.setMember(alice, true);
        vm.prank(alice);
        farm.start();

        vm.prank(alice);
        farm.plant(0, 0);
        Farm.Player memory p = farm.getPlayer(alice);
        assertEq(p.balance, 180);
        assertTrue(p.fields[0].isPlanted);
        assertEq(p.fields[0].seedId, 0);
        assertEq(p.fields[0].plantTime, block.timestamp);
    }

    function testRevert_plant_gameNotStarted() public {
        farm.setMember(alice, false);
        vm.prank(alice);
        vm.expectRevert();
        farm.plant(0, 0);
    }

    function testRevert_plant_seedDoesNotExist() public {
        farm.setMember(alice, true);
        vm.startPrank(alice);
        farm.start();
        vm.expectRevert();
        farm.plant(0,6);
    }

    function testRevert_plant_fieldIsLocked() public {
        farm.setMember(alice, true);
        vm.startPrank(alice);
        farm.start();
        vm.expectRevert();
        farm.plant(2,0);
    }

    function testRevert_plant_seedIsLocked() public {
        farm.setMember(alice, true);
        vm.startPrank(alice);
        farm.start();
        vm.expectRevert();
        farm.plant(0, 1);
    }

    function testRevert_plant_FieldIsOccupied() public {
        farm.setMember(alice, true);
        vm.startPrank(alice);
        farm.start();
        farm.plant(0, 0);
        vm.expectRevert();
        farm.plant(0, 0);
    }

    function testRevert_plant_BalanceIsTooLow() public {
        farm.setMember(alice, true);
        vm.startPrank(alice);
        farm.start();
        farm.buyField();
        farm.plant(0, 0);
        farm.plant(1, 0);
        vm.expectRevert();
        farm.plant(2, 0);
    }

    function test_harvest() public {
        farm.setMember(alice, true);
        vm.startPrank(alice);
        farm.start();
        farm.plant(0, 0);
        vm.warp(block.timestamp + 20);
        farm.harvest(0);
        vm.stopPrank();
        
        Farm.Player memory p = farm.getPlayer(alice);
        assertFalse(p.fields[0].isPlanted);
        assertEq(p.fields[0].plantTime, 0);
        assertGe(p.balance, 180 + 22);
        assertLe(p.balance, 180 + 30);
    }

    function testRevert_harvest_fieldIsLocked() public {
        farm.setMember(alice, true);
        vm.startPrank(alice);
        farm.start();
        vm.expectRevert();
        farm.harvest(2);
    }

    function testRevert_harvest_fieldIsEmpty() public {
        farm.setMember(alice, true);
        vm.startPrank(alice);
        farm.start();
        vm.expectRevert();
        farm.harvest(0);
    }

    function testRevert_harvest_harvestIsNotReadyYet() public {
        farm.setMember(alice, true);
        vm.startPrank(alice);
        farm.start();
        farm.plant(0,0);
        vm.expectRevert();
        farm.harvest(0);
    }
    
    function test_buyField() public {
        farm.setMember(alice, true);
        vm.startPrank(alice);
        farm.start();
        farm.buyField();

        Farm.Player memory p = farm.getPlayer(alice);
        assertEq(p.unlockedFields, 3);
        assertEq(p.balance, 50);
    }

    function testRevert_buyField_gameNotStarted() public {
        farm.setMember(alice, true);
        vm.prank(alice);
        vm.expectRevert();
        farm.buyField();
    }

    function testRevert_buyField_balanceIsTooLow() public {
        farm.setMember(alice, true);
        vm.startPrank(alice);
        farm.start();
        farm.buyField();
        vm.expectRevert();
        farm.buyField();
    }

    function testRevert_buyField_haveAllFields() public {

    }

    function test_unlockSeed() public {
        farm.setMember(alice, true);
        vm.startPrank(alice);
        farm.start();
        farm.unlockSeed(1);
    }

    function testRevert_unlockSeed_gameNotStarted() public {
        farm.setMember(alice, true);
        vm.prank(alice);
        vm.expectRevert();
        farm.unlockSeed(1);
    }

    function testRevert_unlockSeed_seedDoesNotExist() public {
        farm.setMember(alice, true);
        vm.startPrank(alice);
        farm.start();
        vm.expectRevert();
        farm.unlockSeed(6);
    }

    function testRevert_unlockSeed_haveThisSeed() public {
        farm.setMember(alice, true);
        vm.startPrank(alice);
        farm.start();
        vm.expectRevert();
        farm.unlockSeed(0);
    }

    function testRevert_unlockSeed_balanceItTooLow() public {
        farm.setMember(alice, true);
        vm.startPrank(alice);
        farm.start();
        vm.expectRevert();
        farm.unlockSeed(2);
    }
}
