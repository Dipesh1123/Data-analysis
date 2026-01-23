// Central configuration for the application

// ------------------------------------------------------------------
// CONFIGURATION INSTRUCTIONS
// ------------------------------------------------------------------
// 1. Local Development: The default is 'http://localhost:5000'
// 2. Production (Render): 
//    - If deploying Frontend separately: Set 'VITE_API_BASE_URL' env var.
//    - If serving Frontend from Backend: Leave it empty, it defaults to relative path.
// ------------------------------------------------------------------

// Ensure env object exists
const env = (import.meta as any).env || {};

// If VITE_API_BASE_URL is set, use it.
// Otherwise, if in Production mode (built), use empty string '' (relative path).
// If in Development mode, use localhost:5000.
export const API_BASE_URL = env.VITE_API_BASE_URL || (env.PROD ? '' : 'http://localhost:5000');

export const API_ENDPOINTS = {
  EXPORT: `${API_BASE_URL}/api/export`,
};