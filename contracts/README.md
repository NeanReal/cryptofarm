# Контракты CryptoFarm

## Что установить

Для запуска нужен только Foundry (`forge`, `cast`, `anvil`, `chisel`).

Git нужен только чтобы скачать проект через `git clone`.

### Windows

1. Скачать проект: `git clone https://github.com/NeanReal/cryptofarm.git` (для этого нужен Git for Windows: https://git-scm.com/download/win) или ZIP-архивом с GitHub.
2. Установить Foundry: https://www.getfoundry.sh/introduction/installation, или выполнить в PowerShell:

```powershell
$bin = "$env:USERPROFILE\.foundry\bin"
New-Item -ItemType Directory -Force -Path $bin | Out-Null
Invoke-WebRequest https://github.com/foundry-rs/foundryup/releases/latest/download/foundryup_win32_amd64.exe -OutFile "$bin\foundryup.exe"
[Environment]::SetEnvironmentVariable('Path', "$bin;" + [Environment]::GetEnvironmentVariable('Path', 'User'), 'User')
$env:Path = "$bin;$env:Path"
foundryup
```

3. Перезапустить терминал и проверить:

```powershell
forge --version
cast --version
anvil --version
```

Если `forge` не находится, добавить `C:\Users\<пользователь>\.foundry\bin` в переменную `PATH` вручную.

### macOS

```bash
# установка foundryup и Foundry
curl -L https://foundry.paradigm.xyz | bash
# перезапустить терминал
foundryup

forge --version
cast --version
anvil --version
```

## Структура папки

```
contracts/
    src/Farm.sol          # контракт Farm
    script/Deploy.s.sol   # скрипт деплоя
    test/Farm.t.sol       # тесты (33 теста)
    foundry.toml          # настройки Foundry
    lib/forge-std/        # библиотека для тестов
```

## Устройство контракта Farm

### Сущности

```mermaid
classDiagram
    class Farm {
        +address admin
        +Seed[] seeds
        +unlockedSeeds
        +isMember
        -playerMap
        +start()
        +deposit()
        +withdraw(amount)
        +fund()
        +plant(fieldIndex, seedId)
        +harvest(fieldIndex)
        +buyField()
        +unlockSeed(seedId)
        +transferAdmin(newOwner)
        +setMember(user, value)
        +fieldPrice(unlockedFields)
        +getPlayer(player)
        +getBalance(player)
    }
    class Seed {
        +uint256 unlockPrice
        +uint256 plantCost
        +uint256 growTime
    }
    class Field {
        +uint256 seedId
        +bool isPlanted
        +uint256 plantTime
        +bool burned
        +uint256 rewardMult
    }
    class Player {
        +bool gameStarted
        +uint256 balance
        +uint256 unlockedFields
        +Field[10] fields
    }
    Farm "1" *-- "*" Seed : seeds
    Farm "1" *-- "*" Player : playerMap
    Player "1" *-- "10" Field : fields
```

- `playerMap` — приватный mapping `address => Player`, читается через `getPlayer`.
- `isMember` — вайтлист игроков: любой адрес попадает в него через `start()`, админ может менять вручную через `setMember`.
- `unlockedSeeds[player][seedId]` — открытые игроку семена.
- `admin` — админ контракта (после деплоя это аккаунт #0 Anvil).

### Константы

- `CENT = 6440000000000 wei` — примерно 1 цент при ETH = $1552.
- `START_FEE = 1000 * CENT` — плата за вход, около $10.
- `START_BALANCE = 200 * CENT` — стартовый баланс, около $2.
- `SPOIL_TIME = 3600` (секунд)
- `BURN_CHANCE_PERCENT = 10` — шанс сгорания урожая при посадке (10%).
- `START_UNLOCKED_FIELDS = 2`
- `MAX_UNLOCKED_FIELDS = 10`
- `FIELD_BASE_COST = 50 * CENT` — цена первого дополнительного поля, около $0.50.

### Семена

Задаются в конструкторе, цены — в `CENT`:

| id | Название | unlockPrice | plantCost | growTime (сек) |
|---|---|---|---|---|
| 0 | Пшеница | 0 | 10 | 3600 |
| 1 | Морковь | 50 | 30 | 14400 |
| 2 | Свёкла | 150 | 80 | 43200 |
| 3 | Кукуруза | 400 | 200 | 86400 |

### Модификаторы доступа

- `onlyAdmin` — только `admin`.
- `onlyStartedGameWithMembership` — адрес из `isMember` и у него `gameStarted == true`.

### Функции

- `transferAdmin(newOwner)` — только админ, меняет `admin` (нельзя нулевой адрес). Событие `OwnershipTransferred`.
- `setMember(user, value)` — только админ, добавляет/удаляет адрес из вайтлиста. Событие `MembershipChanged`.
- `start()` — payable, доступна любому адресу, требует ровно `START_FEE`. Добавляет адрес в `isMember`, ставит `gameStarted = true`, `balance = START_BALANCE`, `unlockedFields = START_UNLOCKED_FIELDS`, открывает семя 0. Повторно вызвать нельзя. События `MembershipChanged`, `GameStarted`.
- `deposit()` — только после старта игры, payable, требует `msg.value > 0`. Увеличивает баланс. Событие `Deposited`.
- `withdraw(amount)` — только после старта игры. Проверяет, что `amount > 0`, `amount <= balance` и в контракте хватает ETH. Списывает баланс и отправляет ETH. Событие `Withdrawn`.
- `fund()` — только админ, payable, пополняет контракт. Событие `Funded`.
- `plant(fieldIndex, seedId)` — только после старта игры. Проверяет, что семя существует, поле открыто, семя открыто, поле свободно и хватает баланса. Списывает `plantCost`, записывает `seedId`, `isPlanted = true`, `plantTime = block.timestamp`, а также псевдослучайные `burned` и `rewardMult`. Событие `Planted`.
- `harvest(fieldIndex)` — только после старта игры. Собрать можно, когда прошло `growTime` с момента посадки. Если поле не сгорело и уложиться в `SPOIL_TIME` после созревания, начисляется `plantCost * rewardMult / 100` (множитель 105–110%, прибыль 5–10%), иначе награда 0. Поле очищается. Событие `Harvest(player, fieldIndex, seedId, burned, reward)`.
- `buyField()` — только после старта игры. Цена следующего поля `fieldPrice(unlockedFields)`, списывает баланс и увеличивает `unlockedFields` на 1. Событие `FieldUnlocked`.
- `unlockSeed(seedId)` — только после старта игры. Проверяет, что семя существует, ещё не открыто и хватает баланса. Списывает `unlockPrice`, открывает семя. Событие `SeedUnlocked`.
- `fieldPrice(unlockedFields)` — цена поля: `50 * CENT * 1.5^(unlockedFields - 2)`.
- `getPlayer(player)` — возвращает структуру `Player` (в каждом `Field` есть `seedId`, `isPlanted`, `plantTime`, `burned`, `rewardMult`).
- `getBalance(player)` — возвращает внутренний баланс игрока.

Исход и множитель награды определяются в `plant` псевдослучайно:
- `burnHash = keccak256(abi.encodePacked(block.prevrandao, block.timestamp, msg.sender, fieldIndex, seedId, "burn"))`, `burned = burnHash % 100 < BURN_CHANCE_PERCENT` (шанс сгорания 10%);
- `rewardHash = keccak256(abi.encodePacked(block.prevrandao, block.timestamp, msg.sender, fieldIndex, seedId, "reward"))`, `rewardMult = 105 + rewardHash % 6` (от 105 до 110).

В `harvest` награда уже детерминирована: `plantCost * rewardMult / 100`, если поле не сгорело и сбор уложился в `SPOIL_TIME`, иначе 0. Для продакшена вместо `block.prevrandao` нужен оракул.

Жизненный цикл поля: свободно -> посажено (растёт `growTime`, сохранены `burned` и `rewardMult`) -> созрело (окно сбора `SPOIL_TIME`) -> очищено после `harvest` (награда 0 при сгорании или увядании, иначе `plantCost * rewardMult / 100`).

### Скрипт деплоя

`script/Deploy.s.sol` деплоит `Farm`. Вайтлист не заполняется — игроки добавляются сами через `start()`.

## Сборка, тесты и запуск

Anvil при старте создаёт 10 аккаунтов и печатает их адреса и приватные ключи. Для деплоя нужен аккаунт #0:

- адрес: `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`
- приватный ключ: `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80`

1. Запустить локальную сеть (терминал 1):

```bash
anvil
```

Anvil работает на `http://127.0.0.1:8545`, chain id `31337`. Терминал не закрывать.

2. Собрать и прогнать тесты (терминал 2):

```bash
cd contracts
forge build
forge test
```

Должно быть `33 passed, 0 failed`.

3. Задеплоить контракт от аккаунта #0:

```bash
forge script script/Deploy.s.sol:Deploy --rpc-url http://127.0.0.1:8545 --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 --broadcast
```

На чистом Anvil адрес контракта будет `0x5FbDB2315678afecb367f032d93F642f64180aa3`. Если Anvil не перезапускался, адрес будет другой — его печатает скрипт.

4. Проверить деплой:

```bash
cast call 0x5FbDB2315678afecb367f032d93F642f64180aa3 "admin()(address)" --rpc-url http://127.0.0.1:8545
cast call 0x5FbDB2315678afecb367f032d93F642f64180aa3 "START_FEE()(uint256)" --rpc-url http://127.0.0.1:8545
```

`admin` должен быть `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`, `START_FEE` — `6440000000000000`.

5. Остановить Anvil: `Ctrl+C`. После перезапуска состояние сбрасывается, контракт нужно деплоить заново.

В CI (`.github/workflows/CI.yml`) для контрактов запускаются `forge build`, `forge test` и проверка покрытия (`forge coverage`, больше 75%).