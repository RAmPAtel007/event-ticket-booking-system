import { useContext } from 'react';
import { ApiContext, type Apis } from './api-context';

export function useApi(): Apis {
  const apis = useContext(ApiContext);
  if (!apis) throw new Error('useApi must be used inside <ApiProvider>.');
  return apis;
}
