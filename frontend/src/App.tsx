import './App.css'
import logo from './assets/logo.png'

export default function App() {
    return (
            <>
                <header className="header">
                    <div className="brand">
                        <img src={logo} alt="" width={32} height={32} />
                            <span>CryptoFarm</span>
                    </div>
                    <button className="wallet-button">
                        Кошелек
                    </button>
                </header>
            </>
    )
}