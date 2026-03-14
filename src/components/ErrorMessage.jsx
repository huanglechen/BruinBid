export default function ErrorMessage({ children }) {
  if (!children) return null;
  return <div style={{ color: "#b00020", marginBottom: 8 }}>{children}</div>;
}

