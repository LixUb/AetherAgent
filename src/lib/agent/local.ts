const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/** True for same-origin requests addressed to this machine (blocks cross-site and DNS rebinding). */
export function isLocal(request: Request) {
  const host = request.headers.get("host") ?? "";
  const origin = request.headers.get("origin");
  return LOCAL.test(host) && (!origin || URL.parse(origin)?.host === host);
}
