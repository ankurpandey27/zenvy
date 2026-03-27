import * as Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),
  PORT: Joi.number().default(4100),
  MONGODB_URI: Joi.string().required(),
  REDIS_HOST: Joi.string().default('127.0.0.1'),
  REDIS_PORT: Joi.number().default(6379),
  REDIS_PASSWORD: Joi.string().allow('').default(''),
  JWT_SECRET: Joi.string().min(16).required(),
  JWT_EXPIRES_IN: Joi.string().default('7d'),
  ADMIN_EMAIL: Joi.string().email().default('admin@zenvy.app'),
  ADMIN_PASSWORD: Joi.string().min(8).default('ChangeMe@123'),
  CORS_ORIGINS: Joi.string().default('*'),
  SWAGGER_ENABLED: Joi.boolean().truthy('true').falsy('false').default(true),
  API_PUBLIC_BASE_URL: Joi.string().uri().optional(),
  MATCH_UNLOCK_AMOUNT_PAISE: Joi.number().integer().min(100).default(2000),
  RAZORPAY_KEY_ID: Joi.string().allow('').optional(),
  RAZORPAY_KEY_SECRET: Joi.string().allow('').optional(),
  RAZORPAY_WEBHOOK_SECRET: Joi.string().allow('').optional(),
  RAZORPAY_CALLBACK_URL: Joi.string().uri().optional(),
  AWS_S3_REGION: Joi.string().allow('').optional(),
  AWS_S3_BUCKET: Joi.string().allow('').optional(),
  AWS_ACCESS_KEY_ID: Joi.string().allow('').optional(),
  AWS_SECRET_ACCESS_KEY: Joi.string().allow('').optional(),
  MEDIA_TEMP_DIR: Joi.string().default('./tmp/media'),
});
