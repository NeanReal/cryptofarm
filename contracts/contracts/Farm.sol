// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;
contract Farm {
    uint256 public constant StartBalance = 100;
    uint256 public constant SemenCost = 20;
    uint256 public constant HarvestBaseReward = 24;
    uint256 public constant HarvestGrowTime = 20;
    uint256 public constant HarvestCollectionWindow = 40;

    struct Field {
        bool IsPlanted;
        uint256 PlantTime;
    }

    struct Player {
        bool GameStarted;
        uint256 Balance;
        Field[2] Fields;
    }
    mapping(address => Player) private PlayerMap;

    function get(address _addr) public view returns (Player memory) {
        return PlayerMap[_addr];
    }

    function start() public {
        require(
            PlayerMap[msg.sender].GameStarted == false,
            "Game already started for this Player"
        );
        PlayerMap[msg.sender].GameStarted = true;
        PlayerMap[msg.sender].Balance = StartBalance;
    }
}
