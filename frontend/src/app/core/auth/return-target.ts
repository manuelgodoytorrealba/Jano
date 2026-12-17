export function returnTarget(value?: string | null) {
  const path = value?.trim();
  return path && /^\/(?![/\\])/.test(path) && !/[\r\n]/.test(path) ? path : '/my-space';
}
