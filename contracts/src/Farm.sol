// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;
contract Farm {
    uint256 public constant CENT = 6440000000000 wei; //для ETH = $1552 это примерно = 1 центу
    uint256 public constant START_FEE = 1000 * CENT;
    uint256 public constant START_BALANCE = 200 * CENT;
    uint256 public constant SPOIL_TIME = 3600;
    uint256 public constant BURN_CHANCE_PERCENT = 10;
    uint256 public constant START_UNLOCKED_FIELDS = 2;
    uint256 public constant MAX_UNLOCKED_FIELDS = 10;
    uint256 public constant FIELD_BASE_COST = 50 * CENT;

    struct Seed {
        uint256 unlockPrice;
        uint256 plantCost;
        uint256 growTime;
    }

    struct Field {
        uint256 seedId;
        bool isPlanted;
        uint256 plantTime;
        bool burned;
        uint256 rewardMult;
    }

    struct Player {
        bool gameStarted;
        uint256 balance;
        uint256 unlockedFields;
        Field[MAX_UNLOCKED_FIELDS] fields;
    }

    address public admin;
    Seed[] public seeds;

    mapping(address => mapping(uint256 => bool)) public unlockedSeeds;
    mapping(address => bool) public isMember;
    mapping(address => Player) private playerMap;

    event Planted(
        address indexed player,
        uint256 fieldIndex,
        uint256 seedId,
        uint256 plantTime
    );
    event Harvest(
        address indexed player,
        uint256 fieldIndex,
        uint256 seedId,
        bool burned,
        uint256 reward
    );
    event MembershipChanged(
        address indexed admin,
        address indexed newMember,
        bool status
    );
    event OwnershipTransferred(
        address indexed oldOwner,
        address indexed newOwner
    );
    event FieldUnlocked(
        address indexed player,
        uint256 unlockedFields,
        uint256 price
    );
    event Deposited(
        address indexed player,
        uint256 depositAmount,
        uint256 newBalance
    );
    event Withdrawn(
        address indexed player,
        uint256 withdrawAmount,
        uint256 newBalance
    );
    event Funded(address indexed player, uint256 amount, uint256 newBalance);
    event SeedUnlocked(address indexed player, uint256 seedId, uint256 price);
    event GameStarted(address indexed player, uint256 feeAmount);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin");
        _;
    }

    modifier onlyStartedGameWithMembership() {
        require(isMember[msg.sender], "You are not in whitelist");
        require(
            playerMap[msg.sender].gameStarted,
            "Game is not started for this Player"
        );
        _;
    }

    constructor() {
        admin = msg.sender;

        seeds.push(Seed(0 * CENT, 10 * CENT, 3600));
        seeds.push(Seed(50 * CENT, 30 * CENT, 14400));
        seeds.push(Seed(150 * CENT, 80 * CENT, 43200));
        seeds.push(Seed(400 * CENT, 200 * CENT, 86400));
    }

    function transferAdmin(address newOwner) external onlyAdmin {
        require(newOwner != address(0), "Zero address");

        address oldOwner = admin;
        admin = newOwner;

        emit OwnershipTransferred(oldOwner, newOwner);
    }

    function setMember(address user, bool value) external onlyAdmin {
        require(user != address(0), "Zero address");

        isMember[user] = value;

        emit MembershipChanged(msg.sender, user, isMember[user]);
    }

    function start() external payable {
        Player storage p = playerMap[msg.sender];

        require(!p.gameStarted, "Game already started for this Player");
        require(msg.value == START_FEE, "Incorrect START_FEE amount");

        isMember[msg.sender] = true;
        p.gameStarted = true;
        p.balance = START_BALANCE;
        p.unlockedFields = START_UNLOCKED_FIELDS;
        unlockedSeeds[msg.sender][0] = true;

        emit MembershipChanged(admin, msg.sender, isMember[msg.sender]);
        emit GameStarted(msg.sender, msg.value);
    }

    function deposit() external payable onlyStartedGameWithMembership {
        require(msg.value > 0, "Deposit amount must be > 0");

        Player storage p = playerMap[msg.sender];
        p.balance += msg.value;

        emit Deposited(msg.sender, msg.value, p.balance);
    }

    function withdraw(uint256 amount) external onlyStartedGameWithMembership {
        Player storage p = playerMap[msg.sender];

        require(amount > 0, "Withdraw amount must be > 0");
        require(amount <= p.balance, "Withdraw amount must be <= your balance");
        require(
            address(this).balance >= amount,
            "Our contract has no money for withdraw"
        );

        p.balance -= amount;
        (bool success, ) = payable(msg.sender).call{value: amount}("");
        require(success, "ETH transfer failed");

        emit Withdrawn(msg.sender, amount, p.balance);
    }

    function fund() external payable onlyAdmin {
        require(msg.value > 0, "Amount must be > 0");

        emit Funded(msg.sender, msg.value, address(this).balance);
    }

    function plant(
        uint256 fieldIndex,
        uint256 seedId
    ) external onlyStartedGameWithMembership {
        Player storage p = playerMap[msg.sender];

        require(seedId < seeds.length, "This seed does not exist");
        require(fieldIndex < p.unlockedFields, "This field is locked");
        require(unlockedSeeds[msg.sender][seedId], "This seed is locked");

        Field storage f = p.fields[fieldIndex];
        Seed storage s = seeds[seedId];

        require(!f.isPlanted, "Field is occupied");
        require(p.balance >= seeds[seedId].plantCost, "Balance is too low");

        p.balance -= s.plantCost;
        // при деплое в рил проекты нужно будет юзать оракул без псевдорандома
        uint256 burn = uint256(
            keccak256(
                abi.encodePacked(
                    block.prevrandao,
                    block.timestamp,
                    msg.sender,
                    fieldIndex,
                    seedId,
                    "burn"
                )
            )
        );
        // при деплое в рил проекты нужно будет юзать оракул без псевдорандома
        uint256 reward = uint256(
            keccak256(
                abi.encodePacked(
                    block.prevrandao,
                    block.timestamp,
                    msg.sender,
                    fieldIndex,
                    seedId,
                    "reward"
                )
            )
        );
        f.burned = burn % 100 < BURN_CHANCE_PERCENT;
        f.rewardMult = 105 + (reward % 6);

        f.seedId = seedId;
        f.isPlanted = true;
        f.plantTime = block.timestamp;

        emit Planted(msg.sender, fieldIndex, seedId, f.plantTime);
    }

    function harvest(
        uint256 fieldIndex
    ) external onlyStartedGameWithMembership {
        Player storage p = playerMap[msg.sender];

        require(fieldIndex < p.unlockedFields, "This field is locked");

        Field storage f = p.fields[fieldIndex];
        require(f.isPlanted, "Field is empty");

        uint256 harvestedSeedId = f.seedId;
        Seed storage s = seeds[f.seedId];
        uint256 completeAt = f.plantTime + s.growTime;
        uint256 spoilAt = completeAt + SPOIL_TIME;

        require(block.timestamp >= completeAt, "Harvest is not ready yet");

        bool burned = f.burned;
        uint256 reward = 0;

        if (block.timestamp < spoilAt && f.burned == false) {
            reward = (s.plantCost * f.rewardMult) / 100;
        }

        f.isPlanted = false;
        f.plantTime = 0;
        f.seedId = 0;
        f.burned = false;
        f.rewardMult = 0;
        p.balance += reward;

        emit Harvest(msg.sender, fieldIndex, harvestedSeedId, burned, reward);
    }

    function buyField() external onlyStartedGameWithMembership {
        Player storage p = playerMap[msg.sender];
        require(
            p.unlockedFields < MAX_UNLOCKED_FIELDS,
            "You already have all fields"
        );

        uint256 price = fieldPrice(p.unlockedFields);
        require(p.balance >= price, "Balance is too low");

        p.balance -= price;
        p.unlockedFields++;

        emit FieldUnlocked(msg.sender, p.unlockedFields, price);
    }

    function unlockSeed(uint256 seedId) external onlyStartedGameWithMembership {
        Player storage p = playerMap[msg.sender];

        require(seedId < seeds.length, "This seed does not exist");
        require(
            !unlockedSeeds[msg.sender][seedId],
            "You already have this seed"
        );
        require(p.balance >= seeds[seedId].unlockPrice, "Balance is too low");

        uint256 price = seeds[seedId].unlockPrice;
        p.balance -= price;
        unlockedSeeds[msg.sender][seedId] = true;

        emit SeedUnlocked(msg.sender, seedId, price);
    }

    function fieldPrice(
        uint256 unlockedFields
    ) public pure returns (uint256 price) {
        price = FIELD_BASE_COST;

        for (uint256 i = START_UNLOCKED_FIELDS; i < unlockedFields; ++i) {
            price = (price * 3) / 2; // *1.5
        }
    }

    // function getSeeds() external view returns (Seed[] memory) {
    //     return seeds;
    // }

    // function getUnlockedSeeds(
    //     address player
    // ) external view returns (bool[] memory) {
    //     uint256 count = seeds.length;
    //     bool[] memory result = new bool[](count);

    //     for (uint256 i = 0; i < count; ++i) {
    //         result[i] = unlockedSeeds[player][i];
    //     }

    //     return result;
    // }

    function getPlayer(address player) external view returns (Player memory) {
        return playerMap[player];
    }

    function getBalance(
        address player
    ) external view returns (uint256 balance) {
        return playerMap[player].balance;
    }
}
