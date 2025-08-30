# Full-Stack React + Express + Supabase Boilerplate

A modern, production-ready monorepo boilerplate with React (Vite), Express, TypeScript, and Supabase authentication.

## Features

- 🚀 **Monorepo Structure** - Single command to run both frontend and backend
- ⚡ **Vite + React** - Lightning fast development with HMR
- 🔐 **Supabase Auth** - Email and Google OAuth authentication
- 🎨 **Tailwind CSS** - Utility-first CSS framework
- 📦 **TypeScript** - Type safety across the stack
- 🛡️ **Protected Routes** - Secure dashboard access
- 🗄️ **Database Migrations** - Easy schema management
- 🚢 **Production Ready** - Configured for Caddy and Dokku deployment

## Quick Start

### Prerequisites

- Node.js 18+
- npm or yarn
- Supabase account

### Setup

1. Clone the repository:
```bash
cd fullstack-app
```

2. Install dependencies:
```bash
npm run install:all
```

3. Configure environment variables:

Create `.env` files in both `backend/` and `frontend/` directories:

**backend/.env:**
```env
NODE_ENV=development
PORT=3000
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_KEY=your_supabase_service_key
FRONTEND_URL=http://localhost:3000
```

**frontend/.env:**
```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_API_URL=http://localhost:3000
```

4. Set up Supabase:
   - Create a new Supabase project
   - Enable Email and Google authentication in Authentication settings
   - Run the migration in `supabase/migrations/001_initial_schema.sql`

5. Start development:
```bash
npm run dev
```

This will start:
- Backend on http://localhost:3000
- Frontend on http://localhost:5173

## Project Structure

```
fullstack-app/
├── backend/              # Express API server
│   ├── src/
│   │   ├── routes/      # API routes
│   │   ├── middleware/  # Custom middleware
│   │   ├── lib/         # Utilities and configs
│   │   └── index.ts     # Server entry point
│   └── package.json
├── frontend/            # React application
│   ├── src/
│   │   ├── components/  # React components
│   │   ├── contexts/    # React contexts
│   │   ├── hooks/       # Custom hooks
│   │   ├── pages/       # Page components
│   │   ├── lib/         # Utilities
│   │   └── App.tsx      # App entry point
│   └── package.json
├── supabase/            # Database migrations
│   └── migrations/
└── package.json         # Root package.json
```

## Available Scripts

**Root directory:**
- `npm run dev` - Start both frontend and backend in development mode
- `npm run build` - Build both frontend and backend for production
- `npm run start` - Start the production server
- `npm run install:all` - Install all dependencies

**Backend:**
- `npm run dev` - Start backend in development mode
- `npm run build` - Build TypeScript to JavaScript
- `npm run start` - Start production server

**Frontend:**
- `npm run dev` - Start Vite dev server
- `npm run build` - Build for production
- `npm run preview` - Preview production build

## Authentication

The app supports two authentication methods:

1. **Email/Password** - Traditional email and password authentication
2. **Google OAuth** - Sign in with Google account

### Protected Routes

Routes under `/dashboard` are protected and require authentication. The `ProtectedRoute` component handles the authentication check.

## Database Migrations

Migrations are stored in `supabase/migrations/`. To apply migrations:

1. Using Supabase CLI:
```bash
supabase db push
```

2. Using Supabase Dashboard:
   - Go to SQL Editor
   - Copy and paste migration SQL
   - Execute

## Production Deployment

### Building for Production

```bash
npm run build
```

The backend serves the frontend build files in production mode. All routes except `/api/*` will serve the React app.

### Environment Variables

Set `NODE_ENV=production` and update the URLs in your environment variables for production deployment.

### Deployment with Dokku

1. Create a Dokku app:
```bash
dokku apps:create your-app-name
```

2. Set environment variables:
```bash
dokku config:set your-app-name NODE_ENV=production SUPABASE_URL=... 
```

3. Deploy:
```bash
git push dokku main
```

### Using with Caddy

Example Caddyfile:
```
yourdomain.com {
    reverse_proxy localhost:3000
}
```

## Tech Stack

- **Frontend:** React, Vite, TypeScript, Tailwind CSS, React Router, React Query
- **Backend:** Express, TypeScript, Supabase
- **Database:** PostgreSQL (via Supabase)
- **Authentication:** Supabase Auth
- **Styling:** Tailwind CSS

## License

MIT