# Запуск фронтенда CryptoFarm

## Установка

Установи [MetaMask](https://metamask.com/download). Затем установи Node.js с npm.

### Windows · PowerShell

```powershell
winget install --id OpenJS.NodeJS.LTS --exact
```

После установки открой новый PowerShell.

### macOS · Homebrew

```bash
brew install node@24
export PATH="$(brew --prefix node@24)/bin:$PATH"
```

Выполни команду `export` в терминале, из которого будешь запускать фронтенд. Без Homebrew можно скачать [установщик Node.js LTS](https://nodejs.org/en/download).

## Запуск

### Терминал 1 · Anvil

Оставь Anvil запущенным.

### Терминал 2 · Деплой контракта

```bash
cd contracts
forge script script/Deploy.s.sol:Deploy --rpc-url http://127.0.0.1:8545 --sender 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 --unlocked --broadcast
```

Создай `frontend/.env` и подставь полный адрес из строки `Deployed at` вместо `0x...`.

```dotenv
VITE_FARM_ADDRESS=0x...
```

### Терминал 3 · Фронтенд

```bash
cd frontend
npm ci
npm run dev
```

Открой адрес из терминала. Обычно это [http://localhost:5173](http://localhost:5173). В MetaMask добавь сеть `Anvil` с RPC `http://127.0.0.1:8545`, Chain ID `31337` и валютой `ETH`. Импортируй тестовый аккаунт из вывода Anvil и нажми «Подключить кошелёк» в игре.
