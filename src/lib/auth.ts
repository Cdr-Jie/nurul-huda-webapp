import { betterAuth } from "better-auth";
import { admin as adminPlugin } from "better-auth/plugins"
import { passkey } from "@better-auth/passkey";
import { Pool } from "pg";
import { ac, admin, financeadmin, superadmin, user } from "./permissions.js";

// Log that auth is initializing
console.log("[AUTH] Initializing with DATABASE_URL:", process.env.DATABASE_URL ? "✓ Set" : "✗ Not set");
console.log("[AUTH] BETTER_AUTH_SECRET:", process.env.BETTER_AUTH_SECRET ? "✓ Set" : "✗ Not set");
console.log("[AUTH] BETTER_AUTH_URL:", process.env.BETTER_AUTH_URL || "using default");
console.log("[AUTH] NODE_ENV:", process.env.NODE_ENV);

export const database = new Pool({
    connectionString: process.env.DATABASE_URL,
    // SSL is required for Supabase in production
    ssl: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "test" ? { rejectUnauthorized: false } : false,
    // Add connection timeout for serverless
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
  });

export const auth = betterAuth({
  database,
  
  // CRITICAL: Must be the full URL to the API folder
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3001/api/auth",
  
  secret: process.env.BETTER_AUTH_SECRET,
  
  trustedOrigins: [
    'https://nurul-huda-webapp.vercel.app',
    'http://localhost:5173', // for local dev
  ],

  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
  },

  session: {
    expiresIn: 60 * 60 * 24 * 3, // 3 days
    updateAge: 60 * 60 * 24, // 1 day
    cookieCache: {
      enabled: true,
      maxAge: 60 
    }
  },

  plugins: [
    adminPlugin({
      ac,
      roles: { user, admin, financeadmin, superadmin },
      adminRoles: ["admin", "financeadmin", "superadmin"]
    }),
    passkey({
      rpID: process.env.NODE_ENV === "production" ? "nurul-huda-webapp.vercel.app" : "localhost",
      rpName: "Nurul Huda Masjid",
      origin: process.env.NODE_ENV === "production" 
          ? "https://nurul-huda-webapp.vercel.app" 
          : "http://localhost:5173",
    }),
  ],

    user: {
    additionalFields: {
      biro_id: {
        input: false,
        type: 'string',
        required: false,
        nullable: true,
      },
      position: {
        type: 'string',
        required: false,
        nullable: true,
      },
      phone: {
        type: 'string',
        required: false,
        nullable: true,
      },
    },
  },

});