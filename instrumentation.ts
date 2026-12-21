import type { Instrumentation } from 'next';

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { getPostHogServer } = await import('lib/posthogServer');
    getPostHogServer();
  }
}

export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context
) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    return;
  }

  const { getPostHogServer } = await import('lib/posthogServer');
  try {
    // Request headers are left out because they carry auth tokens and cookies
    await getPostHogServer()?.captureExceptionImmediate(error, {
      properties: {
        path: request.path,
        method: request.method,
        routePath: context.routePath,
        routeType: context.routeType,
        routerKind: context.routerKind,
      },
    });
  } catch {
    // Error reporting must never affect the response
  }
};
