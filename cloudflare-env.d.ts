declare namespace Cloudflare {
  interface Env {
    ADMIN_ACCOUNT_ID?: string;
    DB?: D1Database;
    BUCKET?: R2Bucket;
    APP_ORIGIN?: string;
    RESEND_API_KEY?: string;
    EMAIL_FROM?: string;
  }
}
