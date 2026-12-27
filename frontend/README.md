# Запуск фронтенда CryptoFarm

## Установка

Установить [MetaMask](https://metamask.com/download). Затем установить Node.js с npm.

### Windows · PowerShell

```powershell
winget install --id OpenJS.NodeJS.LTS --exact
```

После установки открыть новый PowerShell.

### macOS · Homebrew

```bash
brew install node@24
export PATH="$(brew --prefix node@24)/bin:$PATH"
```

Выполнить команду `export` в терминале, из которого будет запуск фронтенда. Без Homebrew можно скачать [установщик Node.js LTS](https://nodejs.org/en/download).

## Запуск

### Терминал 1 · Anvil

Anvil должен быть запущенным.

### Терминал 2 · Деплой контракта

Контракт уже с деплоем. В терминале найти `Deployed at`, скопировать вывод.

Создать `frontend/.env` и скопированный адрес вставить вместо `0x...`.

```dotenv
VITE_FARM_ADDRESS=0x...
```

### Терминал 3 · Фронтенд

```bash
cd frontend
npm ci
npm run dev
```

Открыть адрес из терминала – [http://localhost:5173](http://localhost:5173). В MetaMask добавить сеть `Anvil` с RPC `http://127.0.0.1:8545`, Chain ID `31337` и валютой `ETH`. Импортировать тестовый аккаунт из вывода Anvil и нажать «Подключить кошелёк» в игре.
