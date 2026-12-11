const apiBaseUrl = import.meta.env.VITE_API_URL || "/";
const socketUrl =
  import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL || undefined;

export { apiBaseUrl, socketUrl };
