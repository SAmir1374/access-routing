import { useParams } from 'react-router';

/**
 * Typed wrapper around React Router v7's `useParams`.
 *
 * @typeParam T - Record describing expected URL parameter keys.
 * @returns Dynamic route parameters cast to `T`.
 * @throws {Error} Throws when called outside a React Router context.
 * @example
 * ```tsx
 * const { id } = useAccessParams<{ id: string }>();
 * ```
 */
export function useAccessParams<
  T extends Record<string, string | undefined> = Record<string, string | undefined>,
>(): T {
  return useParams() as T;
}
