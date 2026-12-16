export {
  createUnauthenticatedState,
  evaluateRouteAccess,
  filterAccessibleRoutes,
  normalizeAuthState,
  normalizeRouteRule,
  sanitizeRedirectPath,
  validateRouteConfig,
} from './core';
export type {
  AccessAuthInput,
  AccessAuthState,
  AccessEvaluationReason,
  AccessEvaluationResult,
  AccessRule,
  NavigationDecisionStatus,
  NormalizedAccessRule,
  RouteValidationIssue,
  RouteValidationResult,
} from './core';

export {
  AccessProvider,
  PageTitleWrapper,
  useAccessAuth,
  useAccessContext,
  useAccessRouting,
} from './react';
export type {
  AccessContextValue,
  AccessLegacyConfig,
  AccessProviderProps,
  AccessRoutingHookResult,
  PageTitleWrapperProps,
  RouteComponentType,
  RouteItemType,
} from './react';

export {
  AccessRoutingProvider,
  findMatchedRouteBranch,
  isPathMatching,
  resolveNavigationDecision,
  RootRouter,
  useAccessNavigate,
  useAccessParams,
} from './router';
export type {
  AccessNavigateResult,
  NavigationDecision,
  ResolveNavigationInput,
  RootRouterProps,
} from './router';
