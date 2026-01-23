// Central configuration for the application

// ------------------------------------------------------------------
// CONFIGURATION INSTRUCTIONS
// ------------------------------------------------------------------
// 1. Local Development: The default is 'http://localhost:5000'
// 2. Production (Render): 
//    - If deploying Frontend separately: Set 'VITE_API_BASE_URL' env var.
//    - If serving Frontend from Backend: Leave it empty, it defaults to relative path.
// ------------------------------------------------------------------

// Helper to determine if we are running on localhost
const isLocalhost = () => {
  if (typeof window === 'undefined') return false;
  const hostname = window.location.hostname;
  return hostname === 'localhost' || hostname === '127.0.0.1';
};

// Ensure env object exists
const env = (import.meta as any).env || {};

// LOGIC:
// 1. If VITE_API_BASE_URL is explicitly set, use it.
// 2. If we are NOT on localhost (i.e. we are on Render/Production), use '' (relative path).
//    This allows the request to go to https://my-app.onrender.com/api/export
// 3. If we ARE on localhost, default to http://localhost:5000.
export const API_BASE_URL = env.VITE_API_BASE_URL 
  ? env.VITE_API_BASE_URL 
  : (isLocalhost() ? 'http://localhost:5000' : '');

export const API_ENDPOINTS = {
  EXPORT: `${API_BASE_URL}/api/export`,
};

console.log(`[Config] API Base URL determined as: '${API_BASE_URL}' (Hostname: ${typeof window !== 'undefined' ? window.location.hostname : 'SSR'})`);
