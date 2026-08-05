import { useEffect, useState, useCallback } from 'react';
import { ChromeMessaging } from '../services/chromeMessaging';

const INITIAL_STATE = {
  status: 'Idle',
  totalFound: 0,
  current: '',
  results: [],
  extractedCount: 0,
};

export function useExtractionState() {
  const [state, setState] = useState(INITIAL_STATE);
  const [notice, setNotice] = useState(null); // { type: 'success'|'error', message }

  useEffect(() => {
    ChromeMessaging.getState().then((res) => {
      if (res?.ok && res.state) setState(res.state);
    });
    const unsubscribe = ChromeMessaging.onStateUpdate((newState) => {
      setState(newState);
    });
    return unsubscribe;
  }, []);

  const showNotice = useCallback((type, message) => {
    setNotice({ type, message });
    setTimeout(() => setNotice(null), 4000);
  }, []);

  const start = useCallback(async () => {
    const res = await ChromeMessaging.start();
    if (!res.ok) showNotice('error', res.error || 'Could not start extraction.');
    else showNotice('success', 'Extraction started.');
  }, [showNotice]);

  const pause = useCallback(async () => {
    const res = await ChromeMessaging.pause();
    if (!res.ok) showNotice('error', res.error || 'Could not pause.');
  }, [showNotice]);

  const resume = useCallback(async () => {
    const res = await ChromeMessaging.resume();
    if (!res.ok) showNotice('error', res.error || 'Could not resume.');
  }, [showNotice]);

  const stop = useCallback(async () => {
    const res = await ChromeMessaging.stop();
    if (!res.ok) showNotice('error', res.error || 'Could not stop.');
    else showNotice('success', 'Extraction stopped.');
  }, [showNotice]);

  const clear = useCallback(async () => {
    await ChromeMessaging.clear();
    showNotice('success', 'Results cleared.');
  }, [showNotice]);

  return { state, notice, start, pause, resume, stop, clear };
}
