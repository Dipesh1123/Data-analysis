// Central configuration for the application

// ------------------------------------------------------------------
// CONFIGURATION INSTRUCTIONS
// ------------------------------------------------------------------
// 1. Local Development: The default is 'http://localhost:5000'
// 2. Production (Render): 
//    - If deploying Frontend separately: Set 'VITE_API_BASE_URL' env var.
//    - If serving Frontend from Backend: Leave it empty, it defaults to relative path.
// ------------------------------------------------------------------

export const API_BASE_URL = (() => {
  // SSR check
  if (typeof window === 'undefined') return '';

  const hostname = window.location.hostname;

  // 1. Force relative path if we are on Render (production)
  // This ensures we use the same protocol (https) and domain automatically.
  if (hostname.includes('onrender.com')) {
    console.log('[Config] Detected Render deployment. Using relative API path.');
    return '';
  }

  // 2. Localhost check
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    // Check if VITE_API_BASE_URL is set (e.g. from .env file)
    const env = (import.meta as any).env || {};
    if (env.VITE_API_BASE_URL) {
        return env.VITE_API_BASE_URL;
    }
    console.log('[Config] Detected localhost. Defaulting to http://localhost:5000');
    return 'http://localhost:5000';
  }

  // 3. Fallback for other environments (e.g. custom domains)
  return '';
})();

export const API_ENDPOINTS = {
  EXPORT: `${API_BASE_URL}/api/export`,
};

console.log(`[Config] API Endpoint set to: '${API_ENDPOINTS.EXPORT}'`);
