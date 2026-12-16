// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

import {Script} from "forge-std/Script.sol";
import {Farm} from "../src/Farm.sol";

contract Deploy is Script {
    function run() public {
        vm.startBroadcast();

        Farm farm = new Farm();

        vm.stopBroadcast();
    }
}
