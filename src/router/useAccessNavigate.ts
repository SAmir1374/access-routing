import { useCallback } from 'react';
import { useNavigate, type NavigateOptions, type To } from 'react-router';

/**
 * Return value of `useAccessNavigate`.
 */
export interface AccessNavigateResult {
  /** Navigates to a route path (`To`) with optional `NavigateOptions`, or traverses history by delta (`number`). */
  readonly go: (to: To | number, options?: NavigateOptions) => void;
}

/**
 * Convenience navigation hook wrapping React Router v7's `useNavigate`.
 *
 * @returns Object containing a memoized `go` navigation helper.
 * @throws {Error} Throws when called outside a React Router context.
 * @example
 * ```tsx
 * const { go } = useAccessNavigate();
 * go('/dashboard', { replace: true });
 * ```
 */
export function useAccessNavigate(): AccessNavigateResult {
  const navigate = useNavigate();

  const go = useCallback(
    (to: To | number, options?: NavigateOptions) => {
      if (typeof to === 'number') {
        void navigate(to);
        return;
      }
      void navigate(to, options);
    },
    [navigate]
  );

  return { go };
}
