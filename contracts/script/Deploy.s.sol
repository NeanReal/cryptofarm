// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

import {Script, console} from "forge-std/Script.sol";
import {Farm} from "../src/Farm.sol";

contract Deploy is Script {
    function run() public {
        vm.startBroadcast();

        Farm farm = new Farm();

        farm.setMember(0x70997970C51812dc3A010C7d01b50e0d17dc79C8, true);
        farm.setMember(0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC, true);
        farm.setMember(0x90F79bf6EB2c4f870365E785982E1f101E93b906, true);
        farm.setMember(0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65, true);
        farm.setMember(0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc, true);
        farm.setMember(0xE47Bbe2a45318b9A92ca85149B5E25daE3abd6fE, true);


        console.log("Deployed at: ", address(farm));
        vm.stopBroadcast();
    }
}
