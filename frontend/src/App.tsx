import './App.css'
import logo from './assets/logo.png'
import lock from './assets/lock.png'
import { BrowserProvider, Contract, type Eip1193Provider } from 'ethers'
import farmAbi from './farmAbi.json'
import { useRef, useState, useEffect } from 'react'

export default function App() {
    const [balance, setBalance] = useState(0n)
    const [walletAddress, setWalletAddress] = useState('')
    const [walletError, setWalletError] = useState('')

    async function connectWallet() {
        const { ethereum } = window as Window & { ethereum?: Eip1193Provider }

        if (!ethereum) {
            setWalletError('Открой игру в браузере с MetaMask')
            return
        }

        setWalletError('')

        try {
            setWalletAddress('')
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
            setWalletAddress(address)
        } catch {
            setWalletError('Не удалось подключить кошелёк')
        }
    }


    /*Мой фронт*/
    const seedDialogRef = useRef<HTMLDialogElement>(null)
    const [selectedBedId, setSelectedBedId] = useState<number | null>(null)
    const [plantedAt, setPlantedAt] = useState<number | null>(null)
    const isPlanted = plantedAt !== null
    const [now, setNow] = useState(() => Date.now())

    useEffect(() => {
        if (plantedAt === null) return

        const timer = window.setInterval(() => setNow(Date.now()), 1000)
        return () => window.clearInterval(timer)
    }, [plantedAt])

    const secondsLeft = plantedAt === null
        ? 0
        : Math.max(0, Math.ceil((plantedAt + 5000 - now) / 1000))

    const isReady = isPlanted && secondsLeft === 0

    return (
        <>
            <header className="header">
                <div className="brand">
                    <img src={logo} alt="" width={32} height={32} />
                    <span>CryptoFarm</span>
                </div>
                <div className="status">
                    <strong>{walletAddress ? balance.toString() : '0'} $SEED</strong>                    {/*Кошель привязал*/}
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
                        <span className="secondary">1 из 6 полей открыто</span>
                    </div>
                    <div className="map">
                        <div className="fields">
                            <div className="field">
                                <div className="field-top">
                                    <span>Поле 1</span>
                                    {isPlanted && !isReady && <span className='field-timer'>{secondsLeft} сек</span>}
                                </div>

                                <button
                                    disabled={isPlanted && !isReady}
                                    className={isPlanted ? 'bed bed-wet' : 'bed'}
                                    type="button"
                                    onClick={() => {
                                        if (isReady) {
                                            setPlantedAt(null)
                                            return
                                        }
                                        setSelectedBedId(1)
                                        seedDialogRef.current?.showModal()
                                    }}

                                >
                                    {isReady && (
                                        <span className="harvest-row">
                                            {[1, 2, 3].map(id => (
                                                <img key={id} className="harvest" src={logo} alt="" />
                                            ))}
                                        </span>
                                    )}
                                    <span className='bed-action'>
                                        {isReady ? 'Собрать' : isPlanted ? 'Занято' : ' Посадить'}
                                    </span>
                                </button>
                                <span className='field-status'>
                                    {isReady
                                        ? 'Урожай созрел'
                                        : isPlanted
                                            ? 'Растёт пшеница'
                                            : 'Свободно'}
                                </span>
                            </div>
                            <div className="field">
                                <span className="field-name">Поле 2</span>
                                <div className="bed bed-locked">
                                    <img className="lock-icon" src={lock} alt="Поле закрыто" width={80} height={80} />
                                </div>
                                <span className="unlock-label">Открыть за $SEED</span>
                            </div>
                            <div className="field">
                                <span>Поле 3</span>
                                <div className="bed bed-locked">
                                    <img className="lock-icon" src={lock} alt="Поле закрыто" width={80} height={80} />
                                </div>
                                <span className="unlock-label">Открыть за $SEED</span>
                            </div>
                            <div className="field">
                                <span>Поле 4</span>
                                <div className="bed bed-locked">
                                    <img className="lock-icon" src={lock} alt="Поле закрыто" width={80} height={80} />
                                </div>
                                <span className="unlock-label">Открыть за $SEED</span>
                            </div>
                            <div className="field">
                                <span>Поле 5</span>
                                <div className="bed bed-locked">
                                    <img className="lock-icon" src={lock} alt="Поле закрыто" width={80} height={80} />
                                </div>
                                <span className="unlock-label">Открыть за $SEED</span>
                            </div>
                            <div className="field">
                                <span>Поле 6</span>
                                <div className="bed bed-locked">
                                    <img className="lock-icon" src={lock} alt="Поле закрыто" width={80} height={80} />
                                </div>
                                <span className="unlock-label">Открыть за $SEED</span>
                            </div>
                        </div>
                    </div>
                </section>
            </div>

            <dialog className='seed-dialog' ref={seedDialogRef} >
                <h2 className="seed-title">Что хочешь посадить?</h2>
                <p className="seed-subtitle">Поле {selectedBedId}</p>
                <aside className="seed-catalog">
                    <ul>
                        <li>
                            <strong>Пшеница</strong>
                            <span>Выбрано</span>
                        </li>
                        <li>
                            <strong>Морковь</strong>
                            <span>0ткрыть</span>
                        </li>
                        <li>
                            <strong>Свекла</strong>
                            <span>0ткрыть</span>
                        </li>
                        <li>
                            <strong>Кукуруза</strong>
                            <span>0ткрыть</span>
                        </li>
                        <li>
                            <strong>Тыква</strong>
                            <span>0ткрыть</span>
                        </li>
                        <li>
                            <strong>Ягоды</strong>
                            <span>0ткрыть</span>
                        </li>
                    </ul>
                </aside>
                <div className="seed-actions">
                    <button className='to_plant'
                        type='button'
                        onClick={() => {
                            const time = Date.now()
                            setPlantedAt(time)
                            setNow(time)
                            seedDialogRef.current?.close()
                        }}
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