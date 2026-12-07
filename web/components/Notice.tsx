export default function Notice({ error, info }: { error?: string; info?: string }) {
  return (
    <>
      {error ? <p className="err" role="alert">{error}</p> : null}
      {info ? <p className="ok" role="status">{info}</p> : null}
    </>
  );
}
