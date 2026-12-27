import './App.css'
import logo from './assets/logo.png'

import wheat from './assets/пшеница.png'
import carrot from './assets/морковка.png'
import beet from './assets/свекла.png'
import corn from './assets/кукуруза.png'
import seed_wheat from './assets/семя_пшеницы.png'
import seed_carrot from './assets/семя_морковки.png'
import seed_beet from './assets/семя_свеклы.png'
import seed_corn from './assets/семя_кукурузы.png'

import lock from './assets/lock.png'

import { BrowserProvider, Contract, EventLog, formatEther, parseEther, type ContractTransactionReceipt, type Eip1193Provider } from 'ethers'
import farmAbi from './farmAbi.json'
import { useRef, useState, useEffect } from 'react'

function formatGrowTime(secondsLeft: number) {
    const hours = Math.floor(secondsLeft / 3600) % 24
    const minutes = Math.floor(secondsLeft / 60) % 60
    const seconds = secondsLeft % 60
    const clock = [hours, minutes, seconds]
        .map(value => String(value).padStart(2, '0'))
        .join(':')

    return `${clock}`
}

export default function App() {
    const welcomeDialogRef = useRef<HTMLDialogElement>(null)
    const seedDialogRef = useRef<HTMLDialogElement>(null)
    const balanceDialogRef = useRef<HTMLDialogElement>(null)
    const rulesDialogRef = useRef<HTMLDialogElement>(null)

    const [entryAddress, setEntryAddress] = useState<string | null>(null)
    const [entryFee, setEntryFee] = useState<bigint | null>(null)

    const [walletError, setWalletError] = useState('')

    const [balance, setBalance] = useState(0n)
    const [unlockedFields, setUnlockedFields] = useState(0)
    const [walletAddress, setWalletAddress] = useState('')

    const [isPayingEntry, setIsPayingEntry] = useState(false)
    const [isHarvesting, setIsHarvesting] = useState(false)
    const [burnedField, setBurnedField] = useState<number | null>(null)
    const [spoilMs, setSpoilMs] = useState(0)
    const [isBuyingField, setIsBuyingField] = useState(false)
    const [seedCatalog, setSeedCatalog] = useState<FarmSeed[]>([])
    const [unlockingSeedId, setUnlockingSeedId] = useState<number | null>(null)
    const [seedError, setSeedError] = useState('')
    const [selectedSeedId, setSelectedSeedId] = useState(0)
    const selectedSeed = seedCatalog.find(seed => seed.id === selectedSeedId)
    const seedImages = [seed_wheat, seed_carrot, seed_beet, seed_corn]
    const plantImages = [wheat, carrot, beet, corn]
    const [balanceAction, setBalanceAction] = useState<'deposit' | 'withdraw'>('deposit')
    const seedNames = ['Пшеница', 'Морковь', 'Свёкла', 'Кукуруза']
    const [selectedBedId, setSelectedBedId] = useState<number | null>(null)
    const [fields, setFields] = useState<FarmField[]>([])
    const [now, setNow] = useState(() => Date.now())
    const [nextFieldPrice, setNextFieldPrice] = useState(0n)
    const hasPlantedFields = fields.some(field => field.isPlanted)
    const [balanceAmount, setBalanceAmount] = useState('')
    const [balanceError, setBalanceError] = useState('')
    const [isBalancePending, setIsBalancePending] = useState(false)

    const farmRef = useRef<Contract | null>(null)
    const entryFarmRef = useRef<Contract | null>(null)



    type FarmField = {
        seedId: bigint
        isPlanted: boolean
        plantTime: bigint
    }

    type FarmSeed = {
        id: number
        name: string
        plantCost: bigint
        unlockPrice: bigint
        growTime: bigint
        isUnlocked: boolean
    }

    async function toUnlockSeed(seed: FarmSeed) {
        const farm = farmRef.current
        if (!farm || !walletAddress || unlockingSeedId !== null) return

        if (balance < seed.unlockPrice) {
            setSeedError('Не хватает ETH для открытия семян')
            return
        }

        setSeedError('')
        setUnlockingSeedId(seed.id)

        try {
            const transaction = await farm.unlockSeed(seed.id)
            await transaction.wait()

            const player = await farm.getPlayer(walletAddress)
            const isUnlocked = await farm.unlockedSeeds(walletAddress, seed.id)

            setBalance(player.balance)
            setSeedCatalog(current => current.map(item =>
                item.id === seed.id ? { ...item, isUnlocked } : item
            ))
        } catch {
            setSeedError('Не удалось открыть семена')
        } finally {
            setUnlockingSeedId(null)
        }
    }

    async function toBuyField() {
        const farm = farmRef.current
        if (!farm || !walletAddress || isBuyingField) return

        if (balance < nextFieldPrice) {
            setWalletError('Не хватает ETH для открытия поля')
            return
        }

        setWalletError('')
        setIsBuyingField(true)

        try {
            const transaction = await farm.buyField()
            await transaction.wait()

            const player = await farm.getPlayer(walletAddress)
            const price = await farm.fieldPrice(player.unlockedFields)

            setBalance(player.balance)
            setUnlockedFields(Number(player.unlockedFields))
            setNextFieldPrice(price)
            updateFields(player.fields)
        } catch {
            setWalletError('Не удалось открыть поле')
        } finally {
            setIsBuyingField(false)
        }
    }

    async function toPlant() {
        const farm = farmRef.current
        seedDialogRef.current?.close()

        if (!farm || !walletAddress) {
            setWalletError('Подключи кошелек перед посадкой')
            return
        }

        setWalletError('')

        try {
            if (selectedBedId === null || !selectedSeed?.isUnlocked) return

            const fieldIndex = selectedBedId - 1
            const transaction = await farm.plant(fieldIndex, selectedSeed.id)
            await transaction.wait()

            const player = await farm.getPlayer(walletAddress)
            setBalance(player.balance)
            updateFields(player.fields)
        }
        catch {
            setWalletError('Не удалось посадить растение')
        }
    }

    async function toHarvest(fieldIndex: number) {
        const farm = farmRef.current
        if (!farm || !walletAddress || isHarvesting) return

        setWalletError('')
        setBurnedField(null)
        setIsHarvesting(true)

        try {
            const transaction = await farm.harvest(fieldIndex)
            const receipt: ContractTransactionReceipt = await transaction.wait()
            if (farmRef.current !== farm) return

            const burned = receipt.logs.some(log =>
                log instanceof EventLog &&
                log.eventName === 'Harvest' &&
                log.args.fieldIndex === BigInt(fieldIndex) &&
                log.args.burned === true &&
                log.args.reward === 0n
            )
            if (burned) setBurnedField(fieldIndex + 1)

            try {
                const player = await farm.getPlayer(walletAddress)
                if (farmRef.current !== farm) return
                setBalance(player.balance)
                updateFields(player.fields)
            } catch {
                if (farmRef.current === farm) {
                    setWalletError('Урожай собран. Нажми на адрес кошелька, чтобы обновить ферму.')
                }
            }
        } catch {
            if (farmRef.current === farm) setWalletError('Не удалось собрать урожай')
        } finally {
            setIsHarvesting(false)
        }
    }

    async function payEntry() {
        const farm = entryFarmRef.current
        if (!farm || entryFee === null || isPayingEntry) return

        setWalletError('')
        setIsPayingEntry(true)

        try {
            const transaction = await farm.start({ value: entryFee })
            await transaction.wait()
            await connectWallet()
        } catch (error) {
            console.error('Ошибка оплаты входа', error)
            setWalletError('Не удалось оплатить вход')
        } finally {
            setIsPayingEntry(false)
        }
    }

    async function connectWallet() {
        const { ethereum } = window as Window & { ethereum?: Eip1193Provider }

        if (!ethereum) {
            setWalletError('Открой игру в браузере с MetaMask')
            return
        }

        setWalletError('')
        setBurnedField(null)
        setEntryAddress(null)
        entryFarmRef.current = null

        try {
            setWalletAddress('')
            farmRef.current = null
            const provider = new BrowserProvider(ethereum)

            const network = await provider.getNetwork()
            if (network.chainId !== 31337n) {
                setWalletError('Выбери сеть Anvil в MetaMask')
                return
            }

            const signer = await provider.getSigner()
            const address = await signer.getAddress()
            const farm = new Contract(import.meta.env.VITE_FARM_ADDRESS, farmAbi, signer)

            const hasAccess = await farm.isMember(address)
            const player = await farm.getPlayer(address)

            if (!player.gameStarted) {
                setEntryFee(await farm.START_FEE())
                setEntryAddress(address)
                entryFarmRef.current = farm
                return
            }

            if (!hasAccess) {
                setWalletError('У этого кошелька больше нет доступа к ферме')
                return
            }

            setBalance(player.balance)
            setUnlockedFields(Number(player.unlockedFields))

            const price = await farm.fieldPrice(player.unlockedFields)
            setNextFieldPrice(price)

            const catalog = await Promise.all(
                seedNames.map(async (name, id) => {
                    const { plantCost, unlockPrice, growTime } = await farm.seeds(id)
                    const isUnlocked = await farm.unlockedSeeds(address, id)

                    return { id, name, plantCost, unlockPrice, growTime, isUnlocked }
                }),
            )

            setSeedCatalog(catalog)

            const spoilTime = await farm.SPOIL_TIME()
            setSpoilMs(Number(spoilTime) * 1000)

            updateFields(player.fields)
            farmRef.current = farm
            setWalletAddress(address)
        } catch {
            setWalletError('Не удалось подключить кошелёк')
        }
    }

    useEffect(() => {
        if (!hasPlantedFields) return

        const timer = window.setInterval(() => setNow(Date.now()), 1000)
        return () => window.clearInterval(timer)
    }, [hasPlantedFields])


    useEffect(() => {
        const dialog = welcomeDialogRef.current
        if (!dialog) return

        if (!walletAddress && !dialog.open) {
            dialog.showModal()
        }

        if (walletAddress && dialog.open) {
            dialog.close()
        }
    }, [walletAddress])


    function updateFields(nextFields: FarmField[]) {
        setFields(nextFields)
        setNow(Date.now())
    }

    function openRulesDialog() {
        rulesDialogRef.current?.showModal()
    }

    function openBalanceDialog(action: 'deposit' | 'withdraw') {
        setBalanceAmount('')
        setBalanceError('')
        setBalanceAction(action)
        balanceDialogRef.current?.showModal()
    }

    async function submitBalanceAction() {
        const farm = farmRef.current
        if (!farm || !walletAddress || isBalancePending) return

        let amount: bigint

        try {
            amount = parseEther(balanceAmount.trim().replace(',', '.'))
        } catch {
            setBalanceError('Введи корректную сумму в ETH')
            return
        }

        if (amount <= 0n) {
            setBalanceError('Сумма должна быть больше нуля')
            return
        }

        if (balanceAction === 'withdraw' && amount > balance) {
            setBalanceError('На игровом балансе не хватает средств')
            return
        }

        setBalanceError('')
        setWalletError('')
        setIsBalancePending(true)

        try {
            const transaction = balanceAction === 'deposit'
                ? await farm.deposit({ value: amount })
                : await farm.withdraw(amount)

            await transaction.wait()
            balanceDialogRef.current?.close()

            try {
                setBalance(await farm.getBalance(walletAddress))
            } catch {
                setWalletError('Операция прошла. Нажми на адрес кошелька, чтобы обновить баланс.')
            }
        } catch (error) {
            console.error('Ошибка операции с балансом', error)
            setBalanceError('Операция не подтверждена. Проверь статус в MetaMask.')
        } finally {
            setIsBalancePending(false)
        }
    }

    return (
        <>
            <header className="header">
                <div className="brand">
                    <img src={logo} alt="" width={32} height={32} />
                    <span>CryptoFarm</span>
                </div>
                <div className="status">
                    {walletAddress && (
                        <>
                            <div className="game-balance">
                                <span>Игровой баланс</span>
                                <strong>{formatEther(balance)} ETH</strong>
                            </div>

                            <div className="balance-actions">
                                <button type="button" className="wallet-button" onClick={() => openBalanceDialog('deposit')}>
                                    Пополнить
                                </button>

                                <button type="button" className="wallet-button" onClick={() => openBalanceDialog('withdraw')}>
                                    Вывести
                                </button>
                            </div>
                        </>
                    )}

                    <button
                        type="button"
                        className="wallet-button header-wallet"
                        onClick={connectWallet}
                        title={walletAddress || undefined}
                    >
                        {walletAddress
                            ? walletAddress.slice(0, 6) + '…' + walletAddress.slice(-4)
                            : 'Кошелёк'}
                    </button>

                    {walletError && <p className="header-error" role="alert">{walletError}</p>}
                </div>
            </header>

            {burnedField !== null && (
                <div className="harvest-notice">
                    <span role="status">Урожай на поле {burnedField} сгорел. Награда не начислена (0 ETH).</span>
                    <button type="button" className="cancel" onClick={() => setBurnedField(null)}>
                        Понятно
                    </button>
                </div>
            )}

            <div className="main">
                <section className="farm">
                    <div className="heading">
                        <h2>Моя ферма</h2>
                        {walletAddress && (
                            <span className="secondary">{unlockedFields} из 6 полей открыто</span>

                        )}

                    </div>
                    <div className="map">
                        <div className="fields">
                            {[0, 1, 2, 3, 4, 5].map(fieldIndex => {
                                const fieldNumber = fieldIndex + 1
                                const field = fields[fieldIndex]

                                const isOpen = Boolean(walletAddress) && fieldIndex < unlockedFields
                                if (!isOpen) {
                                    return (
                                        <div className="field" key={fieldIndex}>
                                            <span>Поле {fieldNumber}</span>
                                            <div className='bed bed-locked'>
                                                <img className="lock-icon" src={lock} alt="Поле закрыто" width={80} height={80} />
                                            </div>
                                            {walletAddress && fieldIndex === unlockedFields && (
                                                <button
                                                    type="button"
                                                    className="unlock-label"
                                                    onClick={toBuyField}
                                                    disabled={isBuyingField}
                                                >
                                                    {isBuyingField ? 'Открываем…' : `Открыть за ${formatEther(nextFieldPrice)} ETH`}
                                                </button>
                                            )}
                                        </div>
                                    )
                                }
                                const plantedAt = field?.isPlanted ? Number(field.plantTime) * 1000 : null
                                const isPlanted = plantedAt !== null
                                const plantedSeedId = field?.isPlanted ? Number(field.seedId) : undefined
                                const plantedSeed = plantedSeedId !== undefined
                                    ? seedCatalog[plantedSeedId]
                                    : undefined
                                const growMs = Number(plantedSeed?.growTime ?? 0n) * 1000

                                const secondsLeft = plantedAt === null
                                    ? 0
                                    : Math.max(0, Math.ceil((plantedAt + growMs - now) / 1000))
                                const isReady = isPlanted && secondsLeft === 0

                                const cropImage = plantedSeedId !== undefined
                                    ? (isReady ? plantImages : seedImages)[plantedSeedId]
                                    : undefined

                                const isSpoiled = plantedAt !== null && now >= plantedAt + growMs + spoilMs

                                return (
                                    <div className="field" key={fieldIndex}>
                                        {isPlanted && !isReady ? (
                                            <span
                                                className="field-timer"
                                                role="timer"
                                                aria-label={`До созревания на поле ${fieldNumber}`}
                                            >
                                                {formatGrowTime(secondsLeft)}
                                            </span>
                                        ) : (
                                            <span>Поле {fieldNumber}</span>
                                        )}

                                        <button
                                            type="button"
                                            className={isPlanted ? 'bed bed-wet' : 'bed'}
                                            disabled={isHarvesting || (isPlanted && !isReady)}
                                            onClick={() => {
                                                if (isReady) {
                                                    toHarvest(fieldIndex)
                                                    return
                                                }

                                                setSelectedBedId(fieldNumber)
                                                seedDialogRef.current?.showModal()
                                            }}
                                        >
                                            {cropImage && (
                                                <span
                                                    className={isReady ? 'harvest-row harvest-row--ripe' : 'harvest-row harvest-row--seeds'}
                                                    data-seed-id={plantedSeedId}
                                                >
                                                    {[1, 2, 3].map(id => (
                                                        <span className="crop-slot" key={id}>
                                                            <img
                                                                className={isSpoiled ? 'harvest harvest-wilted' : 'harvest'}
                                                                src={cropImage}
                                                                alt=""
                                                            />
                                                        </span>
                                                    ))}
                                                </span>
                                            )}

                                            <span className="bed-action">
                                                {isSpoiled ? 'Убрать' : isReady ? 'Собрать' : isPlanted ? 'Занято' : 'Посадить'}
                                            </span>
                                        </button>
                                        <span className="field-status">
                                            {isSpoiled
                                                ? 'Урожай увял'
                                                : isReady
                                                    ? 'Урожай созрел'
                                                    : isPlanted
                                                        ? `Растёт ${plantedSeed?.name.toLowerCase() ?? 'культура'}`
                                                        : 'Свободно'}
                                        </span>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                </section>
            </div>

            <button type="button" className="wallet-button rules-button" aria-haspopup="dialog" onClick={openRulesDialog}>
                Правила
            </button>

            <dialog className="seed-dialog wallet-dialog" ref={welcomeDialogRef} aria-labelledby="welcome-title">
                <h2 className="seed-title" id="welcome-title">Вход в CryptoFarm</h2>

                {entryAddress && entryFee !== null ? (
                    <>
                        <p className="dialog-description">Хочешь присоединиться к проекту?</p>
                        <div className="dialog-balance">
                            <span>Стоимость входа</span>
                            <strong>{formatEther(entryFee)} ETH</strong>
                        </div>
                    </>
                ) : (
                    <p className="dialog-description">Подключи кошелёк, чтобы проверить доступ к ферме.</p>
                )}

                {walletError && <p className="dialog-error" role="alert">{walletError}</p>}

                <div className="seed-actions">
                    {entryAddress && entryFee !== null ? (
                        <>
                            <button type="button" className="cancel" onClick={connectWallet} disabled={isPayingEntry}>
                                Проверить кошелёк
                            </button>
                            <button type="button" className="to_plant" onClick={payEntry} disabled={isPayingEntry}>
                                {isPayingEntry ? 'Ждём подтверждение…' : 'Оплатить вход'}
                            </button>
                        </>
                    ) : (
                        <button type="button" className="to_plant" onClick={connectWallet} disabled={isPayingEntry}>
                            Подключить кошелёк
                        </button>
                    )}
                    <button type="button" className="cancel" aria-haspopup="dialog" onClick={openRulesDialog}>
                        Правила
                    </button>
                </div>
            </dialog>

            <dialog
                className="seed-dialog wallet-dialog"
                ref={rulesDialogRef}
                aria-labelledby="rules-title"
                aria-describedby="rules-description"
            >
                <h2 className="seed-title" id="rules-title">Правила игры</h2>
                <p className="dialog-description" id="rules-description">
                    Посади семена на свободной грядке и дождись созревания.
                    Собери урожай, пока он не увял.
                    Сгоревший или увядший урожай не даёт награды.
                    Новые поля и сорта открываются за игровой ETH.
                </p>
                <form method="dialog" className="seed-actions">
                    <button className="cancel" type="submit">Понятно</button>
                </form>
            </dialog>

            <dialog className="seed-dialog wallet-dialog" ref={balanceDialogRef} aria-labelledby="balance-title">
                <h2 className="seed-title" id="balance-title">
                    {balanceAction === 'deposit' ? 'Пополнить баланс' : 'Вывести средства'}
                </h2>

                <p className="dialog-description">
                    {balanceAction === 'deposit'
                        ? 'Тестовый ETH из кошелька зачислится на игровой баланс.'
                        : 'Средства с игрового баланса поступят на подключённый кошелёк.'}
                </p>

                <div className="dialog-balance">
                    <span>Игровой баланс</span>
                    <strong>{formatEther(balance)} ETH</strong>
                </div>

                <label className="balance-amount">
                    Сумма в ETH
                    <input
                        type="text"
                        inputMode="decimal"
                        placeholder="0.001"
                        value={balanceAmount}
                        onChange={event => setBalanceAmount(event.target.value)}
                        disabled={isBalancePending}
                    />
                </label>

                {balanceError && <p className="dialog-error" role="alert">{balanceError}</p>}

                <div className="seed-actions">
                    <button type="button" className="cancel" onClick={() => balanceDialogRef.current?.close()} disabled={isBalancePending}>
                        Закрыть
                    </button>
                    <button type="button" className="to_plant" onClick={submitBalanceAction} disabled={isBalancePending}>
                        {isBalancePending ? 'Ждём подтверждение…' : balanceAction === 'deposit' ? 'Пополнить' : 'Вывести'}
                    </button>
                </div>
            </dialog>

            <dialog className="seed-dialog" ref={seedDialogRef} aria-labelledby="seed-title">
                <h2 className="seed-title" id="seed-title">Что посадить?</h2>
                <p className="seed-subtitle">Поле {selectedBedId}</p>

                <div className="seed-catalog">
                    <ul>
                        {seedCatalog.map(seed => (
                            <li key={seed.id}>
                                <strong>{seed.name}</strong>

                                {seed.isUnlocked ? (
                                    <button
                                        type="button"
                                        className="seed-choice"
                                        aria-pressed={selectedSeedId === seed.id}
                                        onClick={() => setSelectedSeedId(seed.id)}
                                    >
                                        <span>{selectedSeedId === seed.id ? 'Выбрано' : 'Выбрать'}</span>
                                        <span className="seed-price">{formatEther(seed.plantCost)} ETH</span>
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        className="seed-choice seed-choice-locked"
                                        disabled={unlockingSeedId !== null}
                                        onClick={() => toUnlockSeed(seed)}
                                    >
                                        <span>{unlockingSeedId === seed.id ? 'Открываем…' : 'Открыть'}</span>
                                        <span className="seed-price">{formatEther(seed.unlockPrice)} ETH</span>
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>

                    {seedError && <p className="dialog-error" role="alert">{seedError}</p>}
                </div>

                <div className="seed-actions">
                    <button type="button" className="cancel" onClick={() => seedDialogRef.current?.close()}>
                        Отмена
                    </button>
                    <button
                        type="button"
                        className="to_plant"
                        disabled={!selectedSeed?.isUnlocked || unlockingSeedId !== null}
                        onClick={toPlant}
                    >
                        Посадить
                    </button>
                </div>
            </dialog>
        </>
    )
}
