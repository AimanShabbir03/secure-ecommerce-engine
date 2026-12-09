export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <p>© {new Date().getFullYear()} ShopSphere. Demo store - payments run in Stripe <strong>test mode</strong>, no real money is charged.</p>
      </div>
    </footer>
  );
}
