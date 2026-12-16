import './App.css'
import logo from './assets/logo.png'
import { useRef } from 'react'

export default function App() {

    const seedDialogRef = useRef<HTMLDialogElement>(null)

    return (
            <>
                <header className="header">
                    <div className="brand">
                        <img src={logo} alt="" width={32} height={32} />
                            <span>CryptoFarm</span>
                    </div>
                    <div className="status">
                        <strong>0 $SEED</strong>
                        <button className="wallet-button">
                            Кошелек
                        </button>
                    </div>
                    
                </header>

                <div className="main">
                    <section className="farm">
                        <div className="heading">
                            <h2>Моя ферма</h2>
                            <span className="secondary">1 из 6 полей открыто</span>
                        </div>
                        <div className="garden">
                                <div className="plots">
                                    <div className="tile">
                                        <span>Поле 1</span>
                                        <button
                                            className="plot"
                                            type="button"
                                            onClick={() => seedDialogRef.current?.showModal()}
                                        >
                                            Посадить
                                        </button>
                                        <span>Свободно</span>
                                    </div>
                                    <div className="tile">
                                        <span>Поле 2</span>
                                        <button className="plot"> </button>
                                        <span>Закрыто</span>
                                        <span className="secondary">Открыть за $SEED</span>
                                    </div>
                                    <div className="tile">
                                        <span>Поле 3</span>
                                        <button className="plot"> </button>
                                        <span>Закрыто</span>
                                        <span className="secondary">Открыть за $SEED</span>
                                    </div>
                                    <div className="tile">
                                        <span>Поле 4</span>
                                        <button className="plot"> </button>
                                        <span>Закрыто</span>
                                        <span className="secondary">Открыть за $SEED</span>
                                    </div>
                                    <div className="tile">
                                        <span>Поле 5</span>
                                        <button className="plot"> </button>
                                        <span>Закрыто</span>
                                        <span className="secondary">Открыть за $SEED</span>
                                    </div>
                                    <div className="tile">
                                        <span>Поле 6</span>
                                        <button className="plot"> </button>
                                        <span>Закрыто</span>
                                        <span className="secondary">Открыть за $SEED</span>
                                    </div>
                                    
                                </div>
                        </div>
                    </section>
                </div>
                <dialog ref={seedDialogRef}>
                    <aside className="seed-catalog">
                        <h3>Семена</h3>
                        <p className="secondary">Выбор культуры для посадки</p>
                        <ul>
                            <li>
                                <strong>Пшеница</strong>
                                <span>Выбрано</span>
                            </li>
                            <li>
                                <strong>Морковь</strong>
                                <span>Открыть</span>
                            </li>
                            <li>
                                <strong>Свекла</strong>
                                <span>Открыть</span>
                            </li>
                            <li>
                                <strong>Кукуруза</strong>
                                <span>Открыть</span>
                            </li>
                            <li>
                                <strong>Тыква</strong>
                                <span>Открыть</span>
                            </li>
                            <li>
                                <strong>Ягоды</strong>
                                <span>Открыть</span>
                            </li>
                        </ul>
                        <button
                            className="cancel"
                            type="button"
                            onClick={() => seedDialogRef.current?.close()}
                        >
                            Отмена
                        </button>
                    </aside>
                </dialog>
            </>
    )
}