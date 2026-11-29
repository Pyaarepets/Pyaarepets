// Full page loads (not client-side navigation) after login/logout, so Frappe renders the page
// again with the new session's CSRF token (window.csrf_token).
export function hardNavigate(url: string) {
  window.location.assign(url);
}
