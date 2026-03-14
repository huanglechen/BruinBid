export default function Loading({ text = "Loading…" }) {
  return <div aria-busy="true">{text}</div>;
}

