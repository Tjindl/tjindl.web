import './Footer.css';

const Footer = () => {
    return (
        <footer className="footer">
            <p className="copyright">
                Designed & built by <span className="highlight">Tushar Jindal</span> · {new Date().getFullYear()}
            </p>
            <p className="colophon">
                Set in Geist Pixel, Geist & Geist Mono
                <span className="qed" title="Q.E.D.">∎</span>
            </p>
        </footer>
    );
};

export default Footer;
