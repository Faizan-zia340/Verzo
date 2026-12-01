const REQUIRED = ['MONGODB_URI', 'JWT_SECRET', 'GEMINI_API_KEY'];

const OPTIONAL = [
  'CLIENT_URL',
  // Forgot-password email sending is disabled when these are not set.
  'BREVO_API_KEY',
  'EMAIL_FROM',
  'UNSPLASH_ACCESS_KEY',
  // Media uploads (Cloudinary) are disabled when these are not set.
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  // JazzCash (Mobile Wallet) is disabled when these are not set.
  'JAZZCASH_MERCHANT_ID',
  'JAZZCASH_PASSWORD',
  'JAZZCASH_INTEGRITY_SALT',
  'JAZZCASH_ENV',
  // Easypaisa (hosted redirect) is disabled when these are not set.
  'EASYPAISA_STORE_ID',
  'EASYPAISA_HASH_KEY',
  'EASYPAISA_ENV',
  'JWT_EXPIRES_IN',
  'PORT',
];

export const validateEnv = () => {
  const missing = REQUIRED.filter((key) => !process.env[key]);
  const missingOptional = OPTIONAL.filter((key) => !process.env[key]);

  if (missing.length) {
    console.error('\n FATAL: Missing required environment variables:');
    missing.forEach((key) => console.error(`   - ${key}`));
    console.error('\nSet these in the Secrets panel before starting the server.\n');
    process.exit(1);
  }

  if (missingOptional.length) {
    console.warn(`Optional env vars not set (related features disabled): ${missingOptional.join(', ')}`);
  }
};

export default validateEnv;
