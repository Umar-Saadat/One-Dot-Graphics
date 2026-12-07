import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '@/utils/format';

export function usePagedList(loader, deps) {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await loader();
      setRows(response.data.data || []);
      setMeta(response.data.meta || null);
    } catch (err) {
      setError(errorMessage(err, 'Could not load records.'));
    } finally {
      setLoading(false);
    }
  }, deps);

  useEffect(() => {
    reload();
  }, [reload]);

  return { rows, meta, loading, error, reload, setRows };
}
