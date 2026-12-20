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
    test/Farm.t.sol       # тесты (26 штук)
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
        +plant(fieldIndex, seedId)
        +harvest(fieldIndex)
        +buyField()
        +unlockSeed(seedId)
        +transferAdmin(newOwner)
        +setMember(user, value)
        +fieldPrice(unlockedFields)
        +getPlayer(player)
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
- `isMember` — вайтлист игроков.
- `unlockedSeeds[player][seedId]` — открытые игроку семена.
- `admin` — админ контракта (после деплоя это аккаунт #0 Anvil).

### Константы

- `MAX_UNLOCKED_FIELDS = 10`
- `START_BALANCE = 200`
- `SPOIL_TIME = 30` (секунд)
- `START_UNLOCKED_FIELDS = 2`
- `FIELD_BASE_COST = 150`

### Семена

Задаются в конструкторе:

| id | Название | unlockPrice | plantCost | growTime (сек) |
|---|---|---|---|---|
| 0 | Пшеница | 0 | 20 | 20 |
| 1 | Морковь | 100 | 50 | 60 |
| 2 | Свёкла | 1000 | 100 | 100 |
| 3 | Кукуруза | 10000 | 1000 | 600 |

### Модификаторы доступа

- `onlyAdmin` — только `admin`.
- `onlyMember` — только адрес из `isMember`.
- `onlyStartedGame` — адрес из `isMember` и у него `gameStarted == true`.

### Функции

- `transferAdmin(newOwner)` — только админ, меняет `admin` (нельзя нулевой адрес). Событие `OwnershipTransferred`.
- `setMember(user, value)` — только админ, добавляет/удаляет адрес из вайтлиста. Событие `MembershipChanged`.
- `start()` — только для адреса из вайтлиста. Ставит `gameStarted = true`, `balance = 200`, `unlockedFields = 2`, открывает семя 0. Повторно вызвать нельзя. Событие `GameStarted`.
- `plant(fieldIndex, seedId)` — только после старта игры. Проверяет, что семя существует, поле открыто, семя открыто, поле свободно и хватает баланса. Списывает `plantCost`, записывает `seedId`, `isPlanted = true`, `plantTime = block.timestamp`. Событие `Planted`.
- `harvest(fieldIndex)` — только после старта игры. Собрать можно, когда прошло `growTime` с момента посадки. Если уложиться в `SPOIL_TIME` после созревания, начисляется `plantCost * (110..150)%` (прибыль 10–50%), иначе награда 0. Поле очищается. Событие `Harvest`.
- `buyField()` — только после старта игры. Цена следующего поля `fieldPrice(unlockedFields)`, списывает баланс и увеличивает `unlockedFields` на 1. Событие `FieldUnlocked`.
- `unlockSeed(seedId)` — только после старта игры. Проверяет, что семя существует, ещё не открыто и хватает баланса. Списывает `unlockPrice`, открывает семя. Событие `SeedUnlocked`.
- `fieldPrice(unlockedFields)` — цена поля: `150 * 1.5^(unlockedFields - 2)`.
- `getPlayer(player)` — возвращает структуру `Player`.

Награда в `harvest` считается псевдослучайно:
`keccak256(block.prevrandao, block.timestamp, msg.sender) % 41 + 110` (от 110 до 150).

Жизненный цикл поля: свободно -> посажено (растёт `growTime`) -> созрело (окно сбора `SPOIL_TIME`) -> собрано или увяло (награда 0).

### Скрипт деплоя

`script/Deploy.s.sol` деплоит `Farm` и добавляет в вайтлист аккаунты Anvil #1–#5.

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

Должно быть `26 passed, 0 failed`.

3. Задеплоить контракт от аккаунта #0:

```bash
forge script script/Deploy.s.sol:Deploy --rpc-url http://127.0.0.1:8545 --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 --broadcast
```

На чистом Anvil адрес контракта будет `0x5FbDB2315678afecb367f032d93F642f64180aa3`. Если Anvil не перезапускался, адрес будет другой — его печатает скрипт.

4. Проверить деплой:

```bash
cast call 0x5FbDB2315678afecb367f032d93F642f64180aa3 "admin()(address)" --rpc-url http://127.0.0.1:8545
cast call 0x5FbDB2315678afecb367f032d93F642f64180aa3 "isMember(address)(bool)" 0x70997970C51812dc3A010C7d01b50e0d17dc79C8 --rpc-url http://127.0.0.1:8545
```

`admin` должен быть `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`, `isMember` для аккаунта #1 — `true`.

5. Остановить Anvil: `Ctrl+C`. После перезапуска состояние сбрасывается, контракт нужно деплоить заново.

В CI (`.github/workflows/CI.yml`) для контрактов запускаются `forge build`, `forge test` и проверка покрытия (`forge coverage`, больше 75%).