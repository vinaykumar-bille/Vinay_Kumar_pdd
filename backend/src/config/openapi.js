export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'MediFlow AI Healthcare Management API',
    version: '1.2.2',
    description:
      'Shared REST API powering the MediFlow AI web and Android mobile applications. Protected endpoints require a Bearer JWT token.'
  },
  servers: [
    { url: '/api', description: 'Active API Base Path' }
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT'
      }
    }
  },
  paths: {
    '/health': { get: { summary: 'Service health and truthful database connectivity status' } },
    '/auth/register': { post: { summary: 'Register a new PATIENT account (role locked server-side)' } },
    '/auth/login': { post: { summary: 'Authenticate user and issue JWT token' } },
    '/auth/me': { get: { summary: 'Get authenticated user profile', security: [{ bearerAuth: [] }] } },
    '/auth/change-password': { post: { summary: 'Change authenticated user password', security: [{ bearerAuth: [] }] } },
    '/auth/verify-email': { post: { summary: 'Verify email via single-use hashed token' } },
    '/auth/forgot-password': { post: { summary: 'Request single-use expiring password reset token' } },
    '/auth/reset-password': { post: { summary: 'Reset password using valid single-use reset token' } },
    '/doctors': {
      get: { summary: 'Search and filter doctors' },
      post: { summary: 'Create doctor (ADMIN only)', security: [{ bearerAuth: [] }] }
    },
    '/doctors/specializations': { get: { summary: 'List clinical specializations' } },
    '/doctors/{id}/availability': { get: { summary: 'Get real-time slots for a doctor and date' } },
    '/appointments': {
      get: { summary: 'List role-scoped appointments', security: [{ bearerAuth: [] }] },
      post: { summary: 'Create concurrency-safe appointment', security: [{ bearerAuth: [] }] }
    },
    '/appointments/{id}/reschedule': { patch: { summary: 'Reschedule appointment', security: [{ bearerAuth: [] }] } },
    '/appointments/{id}/cancel': { patch: { summary: 'Cancel appointment', security: [{ bearerAuth: [] }] } },
    '/prescriptions': {
      get: { summary: 'List authorized prescriptions', security: [{ bearerAuth: [] }] },
      post: { summary: 'Issue prescription (DOCTOR/ADMIN only)', security: [{ bearerAuth: [] }] }
    },
    '/records/{patientId}': { get: { summary: 'Retrieve patient medical records', security: [{ bearerAuth: [] }] } },
    '/records': { post: { summary: 'Upload validated medical record metadata', security: [{ bearerAuth: [] }] } },
    '/notifications/{userId}': { get: { summary: 'List user notifications (owner or ADMIN)', security: [{ bearerAuth: [] }] } },
    '/receptionist/queue': { get: { summary: 'Front-desk queue (staff only)', security: [{ bearerAuth: [] }] } },
    '/analytics/overview': { get: { summary: 'Aggregate non-PHI hospital overview counts' } },
    '/analytics/audit-logs': { get: { summary: 'Audit logs (ADMIN only)', security: [{ bearerAuth: [] }] } },
    '/analytics/export/appointments': { get: { summary: 'CSV export (ADMIN only)', security: [{ bearerAuth: [] }] } },
    '/ai/chat': { post: { summary: 'Multilingual healthcare assistant (Ollama + safety override)', security: [{ bearerAuth: [] }] } },
    '/ai/ollama/status': { get: { summary: 'Check Ollama connectivity and model availability' } }
  }
};

export default openApiSpec;
