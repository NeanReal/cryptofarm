# Crypto Farm

## 1. Бизнес-логика приложения

Проект является симулятор фермы, в котором внутриигровая валюта привязана к ETH через условный расчетный юнит CENT (6 440 000 000 000 wei, эквивалентно ~$0.01 при курсе ETH = $1552).

### Пользователь и внутриигровая экономика
  * Вход и стартовый бонус: Для начала игры пользователь оплачивает вступительный взнос START_FEE (1000 CENT). После оплаты игрок автоматически добавляется в реестр участников (isMember) и получает приветственный игровой баланс 200 CENT.
  * Управление балансом: Игрок может в любой момент пополнить свой внутренний игровой баланс реальным ETH через функцию пополнения (deposit) или вывести заработанные средства на внешний кошелек (withdraw). Со своей стороны администратор пополняет контракт (fund), обеспечивая необходимый резерв средств для выплат.

### Игровой цикл и правила
1. **Инициализация:** Игроку выдается ферма с 6 полями. По умолчанию разблокированы 2 поля (остальные требуют разблокировки за валюту).
2. **Посадка:** Игрок покупает и сажает семена на свободное разблокированное поле. Всего предусмотрено 4 типа семян (на старте доступен 1 базовый тип, остальные требуют разблокировки за валюту).
3. **Таймер и увядание:** 
  * Базовое время созревания — 1 час (более дорогие семена растут дольше).
  * Если игрок не собирает урожай в отведенное после созревания окно времени (3600 сек = 1 час), растение погибает, а затраченные на семена средства сгорают.
4. **Сбор урожая и экономика:**
  * Если урожай собран в окно свежести и не сгорел при посадке, игрок получает назад стоимость семян + **от 5% до 10% чистой прибыли**.
  * Если урожай сгорел (из-за 10% шанса при посадке) или перестоял окно свежести, поле очищается с нулевой наградой (reward = 0).
  * Заработанные токены можно вывести на внешний кошелек или потратить на улучшение фермы (покупка новых полей, разблокировка дорогих семян).

## 2. Основные функциональные блоки и их взаимодействие.

### Клиентское веб-приложение (frontend)
Написан на React, TypeScript и Vite. В интерфейс входит:
  * **Подключение кошелька**: связывается с браузером, проверяет сеть, верифицирует наличие адреса в isMember и при первом входе автоматически инициирует транзакцию start().
  * **Панель игрока**: отображает текущий баланс 200 CENT, сокращённый адрес подключённого кошелька.
  * **Карта фермы**: отображает сетку грядок, их визуальное состояние (заблокировано, свободно, растёт, созрело, увяло, сгорело), кнопку покупки следующей грядки с актуальной ценой и локальный секундный таймер (setInterval), рассчитывающий обратный отсчёт до созревания на основе plantTime, growTime и SPOIL_TIME.
  * **Каталог семян**: отображает список культур, статус разблокировки для игрока и позволяет купить доступ к семенам (unlockSeed) или выбрать культуру для посадки (plant).

### Смарт-контракт (Farm.sol)
Написан на языке Solidity с использованием фреймворка Foundry. В его функции входят:
  * **Whitelist и Администрирование**: хранит адрес администратора (admin) и реестр допущенных участников (isMember). Только адреса из белого списка могут начать игру. Администратор управляет составом участников (setMember), передачей прав (transferAdmin), а также со своей стороны обеспечивает ликвидность контракта — пополняет его ETH-баланс (fund) для гарантированных выплат игрокам.
  * **Хранение состояния игроков**: для каждого адреса хранит флаг инициализации (gameStarted), внутренний баланс wei (balance), количество открытых грядок (unlockedFields) и массив состояний каждого поля (fields: ID культуры, статус посадки, время посадки plantTime, флаг гибели burned и множитель награды rewardMult).
  * **Каталог культур**: инициализирует 4 типа семян (Пшеница, Морковь, Свёкла, Кукуруза) с индивидуальной ценой разблокировки (unlockPrice), стоимостью посадки (plantCost) и временем созревания (growTime).
  * **Игровая механика и экономика**:
    * Старт игры (start): платный вход в игру за 1000 CENT, начисляет стартовый баланс 200 CENT, открывает первые 2 поля и разблокирует первое семя.
    * Пополнение баланса игры (deposit): зачисляет отправленный игроком ETH (msg.value) на его внутренний игровой баланс.
    * Вывод из игры (withdraw): списывает указанную сумму с внутреннего баланса игрока и переводит ETH на его кошелек.
    * Расширение фермы (buyField, fieldPrice): позволяет открывать новые грядки (базовая цена 50 CENT с коэффициентом удорожания ×1.5 за каждое следующее поле).
    * Разблокировка семян (unlockSeed): позволяет открывать новые семена (цена фиксированная).
    * Посадка (plant): проверяет доступность поля и семени, списывает стоимость посадки и фиксирует метку времени блока (block.timestamp).
    * Сбор урожая (harvest): проверяет созревание (block.timestamp >= plantTime + growTime) и окно свежести (SPOIL_TIME = 3600 сек). Если урожай собран вовремя, начисляет награду со случайным множителем доходности от 105% до 110% (чистая прибыль 5%–10%). Если урожай перестоял или сгорел — поле очищается с нулевой наградой (reward = 0).

### Скрипт для Whitelist (Deploy.s.sol)
Написан с использованием стандартной библиотеки forge-std и отвечает за публикацию смарт-контракта Farm.sol в выбранную блокчейн-сеть.

### Блокчейн
Используем локальный блокчейн-симулятор Anvil из набора инструментов Foundry. Выполняет следующие задачи:
  * **Локальная среда**: разворачивает и исполняет смарт-контракт Farm.sol
  * **Тестирование**: сразу выдаёт 10 готовых тестовых аккаунтов с балансом по 10 000 ETH.

## 3. Внутреннюю структуру компонентов.
**Устройство контракта Farm**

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

### 4. Порядок сборки, запуска и тестирования.
# Backend
### Что установить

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

### Сборка, тесты и запуск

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

# Frontend

## Установка

Установите [MetaMask](https://metamask.com/download). Затем установите Node.js с npm.

### Windows · PowerShell

```powershell
winget install --id OpenJS.NodeJS.LTS --exact
```

После установки откройте новый PowerShell.

### macOS · Homebrew

```bash
brew install node@24
export PATH="$(brew --prefix node@24)/bin:$PATH"
```

Выполните команду `export` в терминале, из которого будите запускать фронтенд. Без Homebrew можно скачать [установщик Node.js LTS](https://nodejs.org/en/download).

## Запуск

### Терминал 1 · Anvil

Оставьте Anvil запущенным.

### Терминал 2 · Деплой контракта

```bash
cd contracts
forge script script/Deploy.s.sol:Deploy --rpc-url http://127.0.0.1:8545 --sender 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 --unlocked --broadcast
```

Создайте `frontend/.env` и подставьте полный адрес из строки `Deployed at` вместо `0x...`.

```dotenv
VITE_FARM_ADDRESS=0x...
```

### Терминал 3 · Фронтенд

```bash
cd frontend
npm ci
npm run dev
```

Откройте адрес из терминала. Обычно это [http://localhost:5173](http://localhost:5173). В MetaMask добавьте сеть `Anvil` с RPC `http://127.0.0.1:8545`, Chain ID `31337` и валютой `ETH`. Импортируйте тестовый аккаунт из вывода Anvil и нажмите «Подключить кошелёк» в игре.

