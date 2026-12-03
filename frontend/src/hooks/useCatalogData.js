import { useEffect, useState } from "react";
import api from "../api";

export default function useCatalogData(url) {
  const [response, setResponse] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    api.get(url, { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setResponse({ url, attempt, data });
    }).catch((error) => {
      if (!controller.signal.aborted) {
        setResponse({ url, attempt, error: error.response?.data?.error || "Не удалось загрузить данные." });
      }
    });
    return () => controller.abort();
  }, [url, attempt]);

  const current = response?.url === url && response?.attempt === attempt ? response : {};
  return { ...current, retry: () => setAttempt(value => value + 1) };
}
