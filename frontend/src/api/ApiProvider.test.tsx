import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ApiProvider, type Apis } from './ApiProvider';
import { useApi } from './useApi';

describe('ApiProvider', () => {
  it('hands the configured APIs to any component below it', () => {
    const apis = { eventsApi: { listUpcoming: vi.fn() } } as unknown as Apis;
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ApiProvider apis={apis}>{children}</ApiProvider>
    );

    expect(renderHook(() => useApi(), { wrapper }).result.current).toBe(apis);
  });

  it('explains the mistake when used outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderHook(() => useApi())).toThrow(/inside <ApiProvider>/);
  });
});
