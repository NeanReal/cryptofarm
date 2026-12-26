# Фронтенд CryptoFarm

## Что установить

- [Node.js 24 LTS](https://nodejs.org/en/download) с npm.
- Для входа в игру нужны расширение [MetaMask](https://metamask.com/download) и Foundry. Установка Foundry описана в [README контрактов](../contracts/README.md#что-установить).

## Подключение к локальной сети

Запусти Anvil и разверни контракт Farm по [инструкции](../contracts/README.md#сборка-тесты-и-запуск). Оставь Anvil запущенным. В файле `frontend/.env` укажи полный адрес из строки `Deployed at`.

```dotenv
VITE_FARM_ADDRESS=0x...
```

В MetaMask добавь сеть Anvil с RPC `http://127.0.0.1:8545` и Chain ID `31337`. Для игры используй тестовый аккаунт Anvil.

## Запуск фронтенда

Из корня репозитория выполни команды.

```bash
cd frontend
npm ci
npm run dev
```

Открой адрес, который покажет Vite. Обычно это [http://localhost:5173](http://localhost:5173). В игре нажми «Подключить кошелёк». После изменения `.env` перезапусти `npm run dev`.
