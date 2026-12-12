import type { ReactNode } from 'react';
import { ApiContext, type Apis } from './api-context';

export type { Apis } from './api-context';

/** Makes the APIs available to every screen, so screens never build their own clients. */
export function ApiProvider({ apis, children }: { apis: Apis; children: ReactNode }) {
  return <ApiContext.Provider value={apis}>{children}</ApiContext.Provider>;
}
