const okEnvelope = (description: string, dataSchema?: Record<string, unknown>) => ({
  description,
  content: {
    'application/json': {
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string' },
          data: dataSchema ?? { type: 'object' }
        }
      }
    }
  }
});

const errEnvelope = (description: string) => ({
  description,
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/ErrorResponse' }
    }
  }
});

const bearerAuth = [{ BearerAuth: [] }];

const uuidParam = (name: string, description: string) => ({
  name,
  in: 'path',
  required: true,
  description,
  schema: { type: 'string', format: 'uuid' }
});

const paginationParams = [
  { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
  { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } }
];

export const openApiSpec: Record<string, unknown> = {
  openapi: '3.0.3',
  info: {
    title: 'Haven — AI-Powered Real Estate Marketplace API',
    version: '1.0.0',
    description:
      'Backend REST API and Socket.IO service for Haven connecting BUYER, SELLER, and ADMIN roles. Built with Express, TypeScript, PostgreSQL (pg), Socket.IO, Zod, and Google Gemini behind a provider-independent LLM layer.'
  },
  servers: [{ url: '/api', description: 'Haven API Gateway' }],
  tags: [
    { name: 'Health' },
    { name: 'Auth' },
    { name: 'Profile' },
    { name: 'Buyer' },
    { name: 'Seller' },
    { name: 'Properties' },
    { name: 'Listings' },
    { name: 'Media' },
    { name: 'Favorites' },
    { name: 'Reviews' },
    { name: 'Inquiries & Chat' },
    { name: 'Notifications' },
    { name: 'AI Search' },
    { name: 'AI Assistant' },
    { name: 'Admin' },
    { name: 'Moderation' },
    { name: 'Analytics & Reports' },
    { name: 'Integrations' }
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Short-lived HS256 JWT access token returned from /auth/login or /auth/register.'
      },
      RefreshCookie: {
        type: 'apiKey',
        in: 'cookie',
        name: 'haven_refresh_token',
        description: 'httpOnly refresh token cookie used by /auth/refresh and /auth/logout.'
      }
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string' },
          errors: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                field: { type: 'string' },
                message: { type: 'string' }
              }
            }
          }
        }
      },
      RegisterRequest: {
        type: 'object',
        required: ['name', 'email', 'password', 'role'],
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 120 },
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 8, maxLength: 72 },
          role: { type: 'string', enum: ['BUYER', 'SELLER'], description: 'ADMIN self-registration is blocked.' },
          phone: { type: 'string' }
        }
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string' }
        }
      },
      PropertyInput: {
        type: 'object',
        required: ['title', 'type', 'price'],
        properties: {
          title: { type: 'string', minLength: 3, maxLength: 180 },
          description: { type: 'string', nullable: true },
          type: { type: 'string', example: 'APARTMENT' },
          price: { type: 'number', example: 8000000 },
          bedrooms: { type: 'integer', nullable: true, example: 3 },
          bathrooms: { type: 'number', nullable: true, example: 3 },
          area_sqft: { type: 'number', nullable: true, example: 1800 },
          address: { type: 'string', nullable: true },
          city: { type: 'string', nullable: true, example: 'Hyderabad' },
          state: { type: 'string', nullable: true, example: 'Telangana' },
          lat: { type: 'number', nullable: true },
          lng: { type: 'number', nullable: true },
          amenities: { type: 'array', items: { type: 'string' } }
        }
      },
      AiSearchRequest: {
        type: 'object',
        required: ['query'],
        properties: {
          query: { type: 'string', example: 'Find a 3 BHK flat in Hyderabad under 80 lakhs near a metro station with a gym.' },
          page: { type: 'integer', default: 1 },
          limit: { type: 'integer', default: 20 }
        }
      },
      AssistantChatRequest: {
        type: 'object',
        required: ['message'],
        properties: {
          message: { type: 'string' },
          history: {
            type: 'array',
            items: {
              type: 'object',
              required: ['role', 'content'],
              properties: {
                role: { type: 'string', enum: ['user', 'assistant'] },
                content: { type: 'string' }
              }
            }
          }
        }
      }
    }
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Service and PostgreSQL health check',
        responses: { '200': okEnvelope('Healthy'), '503': errEnvelope('Database unavailable') }
      }
    },
    '/health/ping': {
      get: {
        tags: ['Health'],
        summary: 'Lightweight liveness ping',
        responses: { '200': okEnvelope('pong') }
      }
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register BUYER or SELLER (ADMIN prohibited)',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/RegisterRequest' } } } },
        responses: { '201': okEnvelope('Registration successful'), '400': errEnvelope('Validation failed'), '409': errEnvelope('Email exists') }
      }
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login with email and password',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } } },
        responses: { '200': okEnvelope('Login successful'), '401': errEnvelope('Invalid credentials'), '403': errEnvelope('Account inactive') }
      }
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate refresh token and issue new access token',
        security: [{ RefreshCookie: [] }],
        responses: { '200': okEnvelope('Token refreshed'), '401': errEnvelope('Invalid or revoked refresh token') }
      }
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke refresh token and clear httpOnly cookie',
        responses: { '200': okEnvelope('Logged out') }
      }
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get current authenticated user',
        security: bearerAuth,
        responses: { '200': okEnvelope('Authenticated user'), '401': errEnvelope('Unauthorized') }
      }
    },
    '/auth/change-password': {
      put: {
        tags: ['Auth'],
        summary: 'Change own password and revoke all refresh tokens',
        security: bearerAuth,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['currentPassword', 'newPassword'],
                properties: {
                  currentPassword: { type: 'string' },
                  newPassword: { type: 'string', minLength: 8 }
                }
              }
            }
          }
        },
        responses: { '200': okEnvelope('Password changed'), '401': errEnvelope('Wrong current password') }
      }
    },
    '/profile': {
      get: { tags: ['Profile'], summary: 'View own profile', security: bearerAuth, responses: { '200': okEnvelope('Profile') } },
      patch: {
        tags: ['Profile'],
        summary: 'Update name and/or phone',
        security: bearerAuth,
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { name: { type: 'string' }, phone: { type: 'string', nullable: true } }
              }
            }
          }
        },
        responses: { '200': okEnvelope('Profile updated') }
      }
    },
    '/profile/avatar': {
      post: {
        tags: ['Profile'],
        summary: 'Upload or replace profile avatar (JPEG/PNG/WebP, max 5 MB)',
        security: bearerAuth,
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: { type: 'object', properties: { avatar: { type: 'string', format: 'binary' } } }
            }
          }
        },
        responses: { '200': okEnvelope('Avatar updated'), '400': errEnvelope('Invalid file') }
      }
    },
    '/profile/password': {
      put: { tags: ['Profile'], summary: 'Change password alias', security: bearerAuth, responses: { '200': okEnvelope('Password changed') } }
    },
    '/buyer/dashboard': {
      get: { tags: ['Buyer'], summary: 'BUYER dashboard stats', security: bearerAuth, responses: { '200': okEnvelope('Dashboard'), '403': errEnvelope('BUYER only') } }
    },
    '/buyer/favorites': {
      get: { tags: ['Buyer'], summary: 'List BUYER favorites', security: bearerAuth, parameters: paginationParams, responses: { '200': okEnvelope('Favorites') } }
    },
    '/buyer/inquiries': {
      get: {
        tags: ['Buyer'],
        summary: 'List BUYER inquiries',
        security: bearerAuth,
        parameters: [...paginationParams, { name: 'status', in: 'query', schema: { type: 'string', enum: ['OPEN', 'RESOLVED'] } }],
        responses: { '200': okEnvelope('Inquiries') }
      }
    },
    '/buyer/profile': {
      get: { tags: ['Buyer'], summary: 'BUYER profile alias', security: bearerAuth, responses: { '200': okEnvelope('Profile') } }
    },
    '/seller/properties': {
      get: {
        tags: ['Seller'],
        summary: 'List SELLER own properties',
        security: bearerAuth,
        parameters: [...paginationParams, { name: 'listingStatus', in: 'query', schema: { type: 'string', enum: ['DRAFT', 'PUBLISHED', 'UNPUBLISHED', 'FLAGGED'] } }],
        responses: { '200': okEnvelope('Seller properties') }
      }
    },
    '/seller/properties/{id}': {
      get: { tags: ['Seller'], summary: 'View SELLER own property (any listing status)', security: bearerAuth, parameters: [uuidParam('id', 'Property ID')], responses: { '200': okEnvelope('Property'), '403': errEnvelope('Not owner') } }
    },
    '/seller/listings': {
      get: {
        tags: ['Seller'],
        summary: 'List SELLER own listings',
        security: bearerAuth,
        parameters: [...paginationParams, { name: 'status', in: 'query', schema: { type: 'string', enum: ['DRAFT', 'PUBLISHED', 'UNPUBLISHED', 'FLAGGED'] } }],
        responses: { '200': okEnvelope('Seller listings') }
      }
    },
    '/seller/inquiries': {
      get: {
        tags: ['Seller'],
        summary: 'List inquiries received by SELLER',
        security: bearerAuth,
        parameters: [...paginationParams, { name: 'status', in: 'query', schema: { type: 'string', enum: ['OPEN', 'RESOLVED'] } }],
        responses: { '200': okEnvelope('Seller inquiries') }
      }
    },
    '/seller/reviews': {
      get: {
        tags: ['Seller'],
        summary: 'List reviews & ratings for SELLER properties',
        security: bearerAuth,
        parameters: [...paginationParams, { name: 'propertyId', in: 'query', schema: { type: 'string', format: 'uuid' } }],
        responses: { '200': okEnvelope('Seller reviews') }
      }
    },
    '/seller/dashboard': {
      get: { tags: ['Seller'], summary: 'SELLER dashboard statistics', security: bearerAuth, responses: { '200': okEnvelope('Seller stats') } }
    },
    '/seller/analytics': {
      get: { tags: ['Seller'], summary: 'SELLER analytics alias', security: bearerAuth, responses: { '200': okEnvelope('Seller analytics') } }
    },
    '/seller/profile': {
      get: { tags: ['Seller'], summary: 'SELLER profile alias', security: bearerAuth, responses: { '200': okEnvelope('Profile') } }
    },
    '/properties': {
      get: {
        tags: ['Properties'],
        summary: 'Public search (PUBLISHED listings + ACTIVE sellers only)',
        parameters: [
          ...paginationParams,
          { name: 'city', in: 'query', schema: { type: 'string' } },
          { name: 'state', in: 'query', schema: { type: 'string' } },
          { name: 'minPrice', in: 'query', schema: { type: 'number' } },
          { name: 'maxPrice', in: 'query', schema: { type: 'number' } },
          { name: 'bedrooms', in: 'query', schema: { type: 'integer' } },
          { name: 'bathrooms', in: 'query', schema: { type: 'number' } },
          { name: 'type', in: 'query', schema: { type: 'string' } },
          { name: 'amenities', in: 'query', schema: { type: 'string' }, description: 'Comma-separated list' },
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['newest', 'price_asc', 'price_desc', 'price'] } }
        ],
        responses: { '200': okEnvelope('Properties retrieved'), '400': errEnvelope('Invalid query') }
      },
      post: {
        tags: ['Properties'],
        summary: 'Create property + auto DRAFT listing (SELLER only)',
        security: bearerAuth,
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/PropertyInput' } } } },
        responses: { '201': okEnvelope('Property created with DRAFT listing'), '403': errEnvelope('SELLER only') }
      }
    },
    '/properties/featured': {
      get: {
        tags: ['Properties'],
        summary: 'Featured published properties (engagement fallback; schemaNotice included)',
        parameters: [{ name: 'limit', in: 'query', schema: { type: 'integer', default: 10, maximum: 50 } }],
        responses: { '200': okEnvelope('Featured properties') }
      }
    },
    '/properties/{id}': {
      get: { tags: ['Properties'], summary: 'Public property detail (PUBLISHED + ACTIVE seller only)', parameters: [uuidParam('id', 'Property ID')], responses: { '200': okEnvelope('Property detail'), '404': errEnvelope('Not found') } },
      patch: { tags: ['Properties'], summary: 'Update own property (SELLER owner)', security: bearerAuth, parameters: [uuidParam('id', 'Property ID')], requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/PropertyInput' } } } }, responses: { '200': okEnvelope('Updated'), '403': errEnvelope('Not owner') } },
      delete: { tags: ['Properties'], summary: 'Delete own property (SELLER owner)', security: bearerAuth, parameters: [uuidParam('id', 'Property ID')], responses: { '200': okEnvelope('Deleted'), '403': errEnvelope('Not owner') } }
    },
    '/properties/{propertyId}/media': {
      get: { tags: ['Media'], summary: 'List ordered property media', parameters: [uuidParam('propertyId', 'Property ID')], responses: { '200': okEnvelope('Media list') } },
      post: {
        tags: ['Media'],
        summary: 'Upload multiple images/videos (field name: files, SELLER owner)',
        security: bearerAuth,
        parameters: [uuidParam('propertyId', 'Property ID')],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: { type: 'object', properties: { files: { type: 'array', items: { type: 'string', format: 'binary' } } } }
            }
          }
        },
        responses: { '201': okEnvelope('Uploaded'), '400': errEnvelope('Invalid file'), '413': errEnvelope('Too large') }
      }
    },
    '/properties/{propertyId}/media/reorder': {
      patch: {
        tags: ['Media'],
        summary: 'Bulk reorder property media (SELLER owner)',
        security: bearerAuth,
        parameters: [uuidParam('propertyId', 'Property ID')],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['items'],
                properties: {
                  items: { type: 'array', items: { type: 'object', properties: { id: { type: 'string', format: 'uuid' }, order: { type: 'integer' } } } }
                }
              }
            }
          }
        },
        responses: { '200': okEnvelope('Reordered') }
      }
    },
    '/media/{id}': {
      delete: { tags: ['Media'], summary: 'Delete media item (SELLER owner or ADMIN)', security: bearerAuth, parameters: [uuidParam('id', 'Media ID')], responses: { '200': okEnvelope('Deleted') } }
    },
    '/listings': {
      get: { tags: ['Listings'], summary: 'List SELLER own listings', security: bearerAuth, parameters: paginationParams, responses: { '200': okEnvelope('Listings') } }
    },
    '/listings/{id}': {
      get: { tags: ['Listings'], summary: 'View listing detail (owner or ADMIN)', security: bearerAuth, parameters: [uuidParam('id', 'Listing ID')], responses: { '200': okEnvelope('Listing detail') } }
    },
    '/listings/{id}/publish': {
      patch: { tags: ['Listings'], summary: 'Publish listing (requires >= 1 IMAGE, SELLER owner)', security: bearerAuth, parameters: [uuidParam('id', 'Listing ID')], responses: { '200': okEnvelope('Published'), '400': errEnvelope('Missing image') } }
    },
    '/listings/{id}/unpublish': {
      patch: { tags: ['Listings'], summary: 'Unpublish own listing (SELLER owner)', security: bearerAuth, parameters: [uuidParam('id', 'Listing ID')], responses: { '200': okEnvelope('Unpublished') } }
    },
    '/listings/{id}/flag': {
      post: { tags: ['Listings'], summary: 'Flag listing for admin moderation', security: bearerAuth, parameters: [uuidParam('id', 'Listing ID')], responses: { '200': okEnvelope('Flagged') } }
    },
    '/favorites': {
      get: { tags: ['Favorites'], summary: 'List BUYER favorites', security: bearerAuth, parameters: paginationParams, responses: { '200': okEnvelope('Favorites') } },
      post: {
        tags: ['Favorites'],
        summary: 'Add property to favorites (BUYER only)',
        security: bearerAuth,
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['propertyId'], properties: { propertyId: { type: 'string', format: 'uuid' } } } } } },
        responses: { '201': okEnvelope('Added'), '409': errEnvelope('Duplicate favorite') }
      }
    },
    '/favorites/{propertyId}': {
      delete: { tags: ['Favorites'], summary: 'Remove property from favorites (BUYER only)', security: bearerAuth, parameters: [uuidParam('propertyId', 'Property ID')], responses: { '200': okEnvelope('Removed') } }
    },
    '/properties/{propertyId}/reviews': {
      get: { tags: ['Reviews'], summary: 'List VISIBLE reviews and average rating', parameters: [uuidParam('propertyId', 'Property ID'), ...paginationParams], responses: { '200': okEnvelope('Reviews') } },
      post: {
        tags: ['Reviews'],
        summary: 'Create review (1–5, BUYER only, unique per user+property)',
        security: bearerAuth,
        parameters: [uuidParam('propertyId', 'Property ID')],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['rating'],
                properties: { rating: { type: 'integer', minimum: 1, maximum: 5 }, comment: { type: 'string', nullable: true } }
              }
            }
          }
        },
        responses: { '201': okEnvelope('Created'), '409': errEnvelope('Duplicate review') }
      }
    },
    '/reviews/{id}': {
      patch: { tags: ['Reviews'], summary: 'Edit own review (BUYER owner)', security: bearerAuth, parameters: [uuidParam('id', 'Review ID')], responses: { '200': okEnvelope('Updated') } },
      delete: { tags: ['Reviews'], summary: 'Delete own review (BUYER owner)', security: bearerAuth, parameters: [uuidParam('id', 'Review ID')], responses: { '200': okEnvelope('Deleted') } }
    },
    '/reviews/{id}/flag': {
      post: { tags: ['Reviews'], summary: 'Flag review for moderation', security: bearerAuth, parameters: [uuidParam('id', 'Review ID')], responses: { '200': okEnvelope('Flagged') } }
    },
    '/inquiries': {
      post: {
        tags: ['Inquiries & Chat'],
        summary: 'Create property inquiry (BUYER only)',
        security: bearerAuth,
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['propertyId', 'message'], properties: { propertyId: { type: 'string', format: 'uuid' }, message: { type: 'string' } } } } } },
        responses: { '201': okEnvelope('Inquiry created') }
      },
      get: {
        tags: ['Inquiries & Chat'],
        summary: 'List own inquiries (BUYER or SELLER)',
        security: bearerAuth,
        parameters: [...paginationParams, { name: 'status', in: 'query', schema: { type: 'string', enum: ['OPEN', 'RESOLVED'] } }],
        responses: { '200': okEnvelope('Inquiries') }
      }
    },
    '/inquiries/{id}': {
      get: { tags: ['Inquiries & Chat'], summary: 'Inquiry detail with property, participants & chat history', security: bearerAuth, parameters: [uuidParam('id', 'Inquiry ID')], responses: { '200': okEnvelope('Inquiry detail'), '403': errEnvelope('Forbidden') } }
    },
    '/inquiries/{id}/resolve': {
      patch: { tags: ['Inquiries & Chat'], summary: 'Mark inquiry RESOLVED (SELLER owner)', security: bearerAuth, parameters: [uuidParam('id', 'Inquiry ID')], responses: { '200': okEnvelope('Resolved') } }
    },
    '/inquiries/{inquiryId}/messages': {
      get: { tags: ['Inquiries & Chat'], summary: 'Retrieve REST chat history', security: bearerAuth, parameters: [uuidParam('inquiryId', 'Inquiry ID'), ...paginationParams], responses: { '200': okEnvelope('Chat messages') } },
      post: {
        tags: ['Inquiries & Chat'],
        summary: 'Send chat message (persists first, broadcasts via Socket.IO)',
        security: bearerAuth,
        parameters: [uuidParam('inquiryId', 'Inquiry ID')],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['body'], properties: { body: { type: 'string' } } } } } },
        responses: { '201': okEnvelope('Message sent') }
      }
    },
    '/notifications': {
      get: {
        tags: ['Notifications'],
        summary: 'List own notifications',
        security: bearerAuth,
        parameters: [...paginationParams, { name: 'isRead', in: 'query', schema: { type: 'boolean' } }],
        responses: { '200': okEnvelope('Notifications') }
      }
    },
    '/notifications/unread-count': {
      get: { tags: ['Notifications'], summary: 'Unread notification count', security: bearerAuth, responses: { '200': okEnvelope('Unread count') } }
    },
    '/notifications/read-all': {
      patch: { tags: ['Notifications'], summary: 'Mark all own notifications read', security: bearerAuth, responses: { '200': okEnvelope('Marked all read') } }
    },
    '/notifications/{id}/read': {
      patch: { tags: ['Notifications'], summary: 'Mark single notification read', security: bearerAuth, parameters: [uuidParam('id', 'Notification ID')], responses: { '200': okEnvelope('Marked read') } }
    },
    '/search/ai': {
      post: {
        tags: ['AI Search'],
        summary: 'AI natural-language property search (Gemini + Zod + whitelist + ILIKE fallback)',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/AiSearchRequest' } } } },
        responses: { '200': okEnvelope('{ summary, filters, results, pagination, usedFallback }'), '429': errEnvelope('AI rate limit exceeded') }
      }
    },
    '/assistant/chat': {
      post: {
        tags: ['AI Assistant'],
        summary: 'Conversational Haven property assistant grounded in live DB properties',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/AssistantChatRequest' } } } },
        responses: { '200': okEnvelope('{ reply, intent, suggestedProperties, usedFallback }'), '429': errEnvelope('AI rate limit exceeded') }
      }
    },
    '/admin/dashboard': {
      get: { tags: ['Analytics & Reports'], summary: 'ADMIN dashboard overview', security: bearerAuth, responses: { '200': okEnvelope('Overview'), '403': errEnvelope('ADMIN only') } }
    },
    '/admin/analytics/overview': {
      get: { tags: ['Analytics & Reports'], summary: 'ADMIN analytics overview alias', security: bearerAuth, responses: { '200': okEnvelope('Overview') } }
    },
    '/admin/analytics/reports': {
      get: {
        tags: ['Analytics & Reports'],
        summary: 'ADMIN detailed reports (includes in-memory popular search terms)',
        security: bearerAuth,
        parameters: [{ name: 'days', in: 'query', schema: { type: 'integer', default: 30, maximum: 365 } }],
        responses: { '200': okEnvelope('Reports') }
      }
    },
    '/admin/users': {
      get: {
        tags: ['Admin'],
        summary: 'List/search/filter users (ADMIN only)',
        security: bearerAuth,
        parameters: [
          ...paginationParams,
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'role', in: 'query', schema: { type: 'string', enum: ['BUYER', 'SELLER', 'ADMIN'] } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['ACTIVE', 'INACTIVE'] } }
        ],
        responses: { '200': okEnvelope('Users') }
      }
    },
    '/admin/users/{id}': {
      get: { tags: ['Admin'], summary: 'View user (ADMIN only)', security: bearerAuth, parameters: [uuidParam('id', 'User ID')], responses: { '200': okEnvelope('User') } },
      delete: { tags: ['Admin'], summary: 'Delete user (ADMIN only, blocks self-delete)', security: bearerAuth, parameters: [uuidParam('id', 'User ID')], responses: { '200': okEnvelope('Deleted') } }
    },
    '/admin/users/{id}/status': {
      patch: { tags: ['Admin'], summary: 'Activate or deactivate user (ADMIN only)', security: bearerAuth, parameters: [uuidParam('id', 'User ID')], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'] } } } } } }, responses: { '200': okEnvelope('Status updated') } }
    },
    '/admin/users/{id}/role': {
      patch: { tags: ['Admin'], summary: 'Change user role (ADMIN only)', security: bearerAuth, parameters: [uuidParam('id', 'User ID')], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['role'], properties: { role: { type: 'string', enum: ['BUYER', 'SELLER', 'ADMIN'] } } } } } }, responses: { '200': okEnvelope('Role updated') } }
    },
    '/admin/properties': {
      get: { tags: ['Admin'], summary: 'List all properties & listings (ADMIN only)', security: bearerAuth, parameters: paginationParams, responses: { '200': okEnvelope('Properties') } }
    },
    '/admin/properties/{id}': {
      delete: { tags: ['Admin'], summary: 'Remove inappropriate property (ADMIN only)', security: bearerAuth, parameters: [uuidParam('id', 'Property ID')], responses: { '200': okEnvelope('Removed') } }
    },
    '/admin/listings': {
      get: { tags: ['Admin'], summary: 'List/search/filter all listings (ADMIN only)', security: bearerAuth, parameters: paginationParams, responses: { '200': okEnvelope('Listings') } }
    },
    '/admin/listings/{id}': {
      get: { tags: ['Admin'], summary: 'View listing detail (ADMIN only)', security: bearerAuth, parameters: [uuidParam('id', 'Listing ID')], responses: { '200': okEnvelope('Listing') } }
    },
    '/admin/listings/{id}/unpublish': {
      patch: { tags: ['Admin'], summary: 'Force unpublish listing (ADMIN only)', security: bearerAuth, parameters: [uuidParam('id', 'Listing ID')], responses: { '200': okEnvelope('Unpublished') } }
    },
    '/admin/listings/{id}/status': {
      patch: { tags: ['Admin'], summary: 'Set listing moderation status (ADMIN only)', security: bearerAuth, parameters: [uuidParam('id', 'Listing ID')], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['DRAFT', 'PUBLISHED', 'UNPUBLISHED', 'FLAGGED'] } } } } } }, responses: { '200': okEnvelope('Updated') } }
    },
    '/admin/moderation/listings': {
      get: { tags: ['Moderation'], summary: 'List FLAGGED listings (ADMIN only)', security: bearerAuth, parameters: paginationParams, responses: { '200': okEnvelope('Flagged listings') } }
    },
    '/admin/moderation/listings/{id}/approve': {
      patch: { tags: ['Moderation'], summary: 'Approve flagged listing -> PUBLISHED (ADMIN only)', security: bearerAuth, parameters: [uuidParam('id', 'Listing ID')], responses: { '200': okEnvelope('Approved') } }
    },
    '/admin/moderation/reviews': {
      get: { tags: ['Moderation'], summary: 'List FLAGGED reviews (ADMIN only)', security: bearerAuth, parameters: paginationParams, responses: { '200': okEnvelope('Flagged reviews') } }
    },
    '/admin/reviews': {
      get: { tags: ['Admin'], summary: 'List/search/filter all reviews (ADMIN only)', security: bearerAuth, parameters: paginationParams, responses: { '200': okEnvelope('Reviews') } }
    },
    '/admin/reviews/{id}/status': {
      patch: { tags: ['Admin'], summary: 'Set review status (VISIBLE/HIDDEN/FLAGGED, ADMIN only)', security: bearerAuth, parameters: [uuidParam('id', 'Review ID')], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['VISIBLE', 'HIDDEN', 'FLAGGED'] } } } } } }, responses: { '200': okEnvelope('Updated') } }
    },
    '/admin/reviews/{id}': {
      delete: { tags: ['Admin'], summary: 'Delete review (ADMIN only)', security: bearerAuth, parameters: [uuidParam('id', 'Review ID')], responses: { '200': okEnvelope('Deleted') } }
    },
    '/admin/profile': {
      get: { tags: ['Admin'], summary: 'ADMIN profile alias', security: bearerAuth, responses: { '200': okEnvelope('Profile') } }
    },
    '/integrations/geocode': {
      post: {
        tags: ['Integrations'],
        summary: 'Mock geocoding address -> lat/lng (SELLER or ADMIN)',
        security: bearerAuth,
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['address'], properties: { address: { type: 'string' }, city: { type: 'string' }, state: { type: 'string' } } } } } },
        responses: { '200': okEnvelope('Geocoded result (provider: mock)') }
      }
    },
    '/integrations/payments/featured-listing': {
      post: {
        tags: ['Integrations'],
        summary: 'Mock payment checkout for featured listing (SELLER owner)',
        security: bearerAuth,
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['propertyId', 'plan'], properties: { propertyId: { type: 'string', format: 'uuid' }, plan: { type: 'string', enum: ['STANDARD_7D', 'PREMIUM_30D', 'SPOTLIGHT_90D'] } } } } } },
        responses: { '200': okEnvelope('Mock payment result with schemaNotice') }
      }
    }
  }
};
