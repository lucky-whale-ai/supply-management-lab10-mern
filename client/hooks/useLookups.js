import { useEffect, useState } from "react";
import { api, errorMessage } from "../api.js";

export function useLookups(resources) {
  const [lookups, setLookups] = useState({});
  const [lookupError, setLookupError] = useState("");
  const [lookupLoading, setLookupLoading] = useState(resources.length > 0);
  useEffect(() => {
    const controller = new AbortController();
    setLookupLoading(resources.length > 0);
    setLookupError("");

    async function loadOptions(resource) {
      const items = [];
      let page = 1;
      let totalPages = 1;
      do {
        const { data } = await api.get(`/${resource}`, {
          params: { page, pageSize: 100 }, signal: controller.signal,
        });
        items.push(...data.items);
        totalPages = data.totalPages;
        page += 1;
      } while (page <= totalPages);
      return items;
    }

    Promise.all(resources.map(async (resource) => [resource, await loadOptions(resource)]))
      .then((values) => { if (!controller.signal.aborted) setLookups(Object.fromEntries(values)); })
      .catch((error) => { if (!controller.signal.aborted) setLookupError(errorMessage(error)); })
      .finally(() => { if (!controller.signal.aborted) setLookupLoading(false); });
    return () => controller.abort();
  }, [resources]);
  return { lookups, lookupError, lookupLoading };
}
