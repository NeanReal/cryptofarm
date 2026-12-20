import './App.css'
import logo from './assets/logo.png'
import lock from './assets/lock.png'
import seed_wheat from './assets/семя_пшеницы.png'
import seed_carrot from './assets/семя_морковки.png'
import seed_beet from './assets/семя_свеклы.png'
import seed_corn from './assets/семя_кукурузы.png'
import { BrowserProvider, Contract, type Eip1193Provider } from 'ethers'
import farmAbi from './farmAbi.json'
import { useRef, useState, useEffect } from 'react'

export default function App() {
    const [balance, setBalance] = useState(0n)
    const [unlockedFields, setUnlockedFields] = useState(0)
    const [walletAddress, setWalletAddress] = useState('')
    const [walletError, setWalletError] = useState('')
    const [isHarvesting, setIsHarvesting] = useState(false)
    const [spoilMs, setSpoilMs] = useState(0)
    const [isBuyingField, setIsBuyingField] = useState(false)
    const [seedCatalog, setSeedCatalog] = useState<FarmSeed[]>([])
    const [unlockingSeedId, setUnlockingSeedId] = useState<number | null>(null)
    const [seedError, setSeedError] = useState('')
    const [selectedSeedId, setSelectedSeedId] = useState(0)
    const selectedSeed = seedCatalog.find(seed => seed.id === selectedSeedId)
    const seedImages = [seed_wheat, seed_carrot, seed_beet, seed_corn]

    type FarmField = {
        seedId: bigint
        isPlanted: boolean
        plantTime: bigint
    }

    const seedNames = ['Пшеница', 'Морковь', 'Свёкла', 'Кукуруза']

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
            setSeedError('Не хватает $SEED для открытия семян')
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
            setWalletError('Не хватает $SEED для открытия поля')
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
        setIsHarvesting(true)

        try {
            const transaction = await farm.harvest(fieldIndex)
            await transaction.wait()

            const player = await farm.getPlayer(walletAddress)
            setBalance(player.balance)
            updateFields(player.fields)
        } catch {
            setWalletError('Не удалось собрать урожай')
        } finally {
            setIsHarvesting(false)
        }
    }


    async function connectWallet() {
        const { ethereum } = window as Window & { ethereum?: Eip1193Provider }

        if (!ethereum) {
            setWalletError('Открой игру в браузере с MetaMask')
            return
        }

        setWalletError('')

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
            if (!hasAccess) {
                setWalletError('У этого кошелька нет доступа к ферме')
                return
            }

            let player = await farm.getPlayer(address)

            if (!player.gameStarted) {
                const transaction = await farm.start()
                await transaction.wait()
                player = await farm.getPlayer(address)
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

    const seedDialogRef = useRef<HTMLDialogElement>(null)
    const [selectedBedId, setSelectedBedId] = useState<number | null>(null)
    const [fields, setFields] = useState<FarmField[]>([])

    const [now, setNow] = useState(() => Date.now())
    const farmRef = useRef<Contract | null>(null)
    const [nextFieldPrice, setNextFieldPrice] = useState(0n)

    function updateFields(nextFields: FarmField[]) {
        setFields(nextFields)
        setNow(Date.now())
    }


    const hasPlantedFields = fields.some(field => field.isPlanted)

    useEffect(() => {
        if (!hasPlantedFields) return

        const timer = window.setInterval(() => setNow(Date.now()), 1000)
        return () => window.clearInterval(timer)
    }, [hasPlantedFields])


    return (
        <>
            <header className="header">
                <div className="brand">
                    <img src={logo} alt="" width={32} height={32} />
                    <span>CryptoFarm</span>
                </div>
                <div className="status">
                    <strong>{walletAddress ? balance.toString() : '0'} $SEED</strong>
                    <button type="button" className="wallet-button" onClick={connectWallet}>
                        {walletAddress
                            ? `${walletAddress.slice(0, 6)}…${walletAddress.slice(-4)}`
                            : 'Кошелёк'}
                    </button>

                    {walletError && <span role="alert">{walletError}</span>}
                </div>
            </header>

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
                                                    {isBuyingField ? 'Открываем…' : `Открыть за ${nextFieldPrice} $SEED`}
                                                </button>
                                            )}
                                        </div>
                                    )
                                }
                                const plantedAt = field?.isPlanted ? Number(field.plantTime) * 1000 : null
                                const isPlanted = plantedAt !== null
                                const plantedSeed = field?.isPlanted
                                    ? seedCatalog[Number(field.seedId)]
                                    : undefined
                                const growMs = Number(plantedSeed?.growTime ?? 0n) * 1000

                                const secondsLeft = plantedAt === null
                                    ? 0
                                    : Math.max(0, Math.ceil((plantedAt + growMs - now) / 1000))
                                const isReady = isPlanted && secondsLeft === 0

                                const cropImage = isReady
                                    ? logo
                                    : field && seedImages[Number(field.seedId)]

                                const isSpoiled = plantedAt !== null && now >= plantedAt + growMs + spoilMs

                                return (
                                    <div className="field" key={fieldIndex}>
                                        <div className="field-top">
                                            <span>Поле {fieldNumber}</span>
                                            {isPlanted && !isReady && (
                                                <span className="field-timer">{secondsLeft} сек</span>
                                            )}
                                        </div>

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
                                            {isPlanted && cropImage && (
                                                <span className="harvest-row">
                                                    {[1, 2, 3].map(id => (
                                                        <img key={id} className="harvest" src={cropImage} alt="" />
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
                                                        : 'Свободно'}                                        </span>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                </section>
            </div>

            <dialog className='seed-dialog' ref={seedDialogRef} >
                <h2 className="seed-title">Что посадить?</h2>
                <p className="seed-subtitle">Поле {selectedBedId}</p>
                <aside className="seed-catalog">
                    <ul>
                        {seedCatalog.map(seed => (
                            <li key={seed.id}>
                                <strong>{seed.name}</strong>

                                {seed.isUnlocked ? (
                                    <button
                                        type="button"
                                        aria-pressed={selectedSeedId === seed.id}
                                        onClick={() => setSelectedSeedId(seed.id)}
                                    >
                                        {selectedSeedId === seed.id ? 'Выбрано' : 'Выбрать'}
                                        {' · '}{seed.plantCost.toString()} $SEED
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        className="unlock-label"
                                        disabled={unlockingSeedId !== null}
                                        onClick={() => toUnlockSeed(seed)}
                                    >
                                        {unlockingSeedId === seed.id
                                            ? 'Открываем…'
                                            : `Открыть за ${seed.unlockPrice} $SEED`}
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                    {seedError && <p role="alert">{seedError}</p>}
                </aside>
                <div className="seed-actions">
                    <button className='to_plant'
                        disabled={!selectedSeed?.isUnlocked || unlockingSeedId !== null}
                        type='button'
                        onClick={toPlant}
                    >
                        Посадить</button>

                    <button
                        className="cancel"
                        type="button"
                        onClick={() => seedDialogRef.current?.close()}
                    >
                        0тмена</button>

                </div>
            </dialog>
        </>
    )
}