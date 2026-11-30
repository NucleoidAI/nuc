import { useEffect, useRef, useState } from "react";

function useApi() {
  const Api = (apiCall, dependencies = []) => {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const hasLoadedOnce = useRef(false);

    const fetch = async (...params) => {
      if (!hasLoadedOnce.current) {
        setLoading(true);
      }
      setError(null);

      try {
        const response = await apiCall(...params);
        setData(response.data);
        setLoading(false);
        hasLoadedOnce.current = true;
        return response.data;
      } catch (err) {
        const errorMessage = err.response?.data?.message || err.message;
        setError(errorMessage);
        setLoading(false);
        hasLoadedOnce.current = true;
        return null;
      }
    };

    useEffect(() => {
      fetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, dependencies);

    return {
      data,
      loading,
      error,
      fetch,
    };
  };

  return { Api };
}

export default useApi;
