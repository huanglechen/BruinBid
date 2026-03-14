import { useEffect, useState, useCallback } from "react";

export default function useAsync(fn, deps = []) {
  const [value, setValue] = useState();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const run = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const v = await fn();
      setValue(v);
    } catch (e) {
      setError(e?.message || "Request failed");
    } finally {
      setLoading(false);
    }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    run();
  }, [run]);

  return { value, error, loading, reload: run };
}

