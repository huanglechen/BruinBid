export default function Layout({ title, subtitle, children, maxWidth = 720 }) {
  return (
    <div style={{ maxWidth, margin: "40px auto", padding: 16 }}>
      {title ? <h1>{title}</h1> : null}
      {subtitle ? <p style={{ color: "#555", marginTop: -8 }}>{subtitle}</p> : null}
      {children}
    </div>
  );
}

