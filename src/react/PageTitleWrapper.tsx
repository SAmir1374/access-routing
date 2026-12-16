import { useEffect } from 'react';

/**
 * Props accepted by `PageTitleWrapper`.
 */
export interface PageTitleWrapperProps {
  /** Page element rendered inside the wrapper. */
  readonly children: React.ReactNode;
  /** Title written to `document.title` when non-empty in browser environments. */
  readonly pageTitle?: string;
}

/**
 * Sets `document.title` when mounted or when `pageTitle` changes in browser environments.
 *
 * @param props - Component props containing `children` and optional `pageTitle`.
 * @returns Rendered `children` fragment.
 * @example
 * ```tsx
 * <PageTitleWrapper pageTitle="Dashboard">
 *   <DashboardPage />
 * </PageTitleWrapper>
 * ```
 */
export function PageTitleWrapper({ children, pageTitle }: PageTitleWrapperProps) {
  useEffect(() => {
    if (typeof document !== 'undefined' && typeof pageTitle === 'string' && pageTitle.length > 0) {
      document.title = pageTitle;
    }
  }, [pageTitle]);

  return <>{children}</>;
}
