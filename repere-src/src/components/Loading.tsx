export function Loading({ text }: { text: string }) {
  return (
    <div className="center-screen" role="status">
      <div>
        <div className="spinner" />
        <p className="muted">{text}</p>
      </div>
    </div>
  );
}
