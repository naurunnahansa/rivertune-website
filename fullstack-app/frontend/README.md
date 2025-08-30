# React TypeScript Boilerplate

A modern, production-ready boilerplate for React applications with TypeScript, authentication, and dark mode.

## Features

- ⚡️ **Vite** - Lightning fast build tool
- ⚛️ **React 18** - Latest React version with concurrent features
- 🔷 **TypeScript** - Type-safe development
- 🎨 **TailwindCSS** - Utility-first CSS framework
- 🌙 **Dark Mode** - Built-in theme switching with system preference detection
- 🔐 **Authentication** - Supabase auth with email/password and OAuth
- 🛣️ **React Router** - Client-side routing
- 📦 **React Query** - Powerful data fetching and caching
- 🎯 **ESLint** - Code linting and formatting
- 📱 **Responsive** - Mobile-first responsive design

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- Supabase account (for authentication)

### Installation

1. Clone the repository:
```bash
git clone <your-repo-url>
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
Create a `.env` file in the root directory:
```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

4. Start the development server:
```bash
npm run dev
```

The app will be available at `http://localhost:5173`

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint
- `npm run typecheck` - Run TypeScript type checking

## Project Structure

```
src/
├── components/      # Reusable components
│   ├── Layout.tsx
│   └── ProtectedRoute.tsx
├── contexts/        # React contexts
│   ├── AuthContext.tsx
│   └── ThemeContext.tsx
├── hooks/          # Custom React hooks
│   └── useUser.ts
├── lib/            # External libraries configuration
│   ├── api.ts
│   └── supabase.ts
├── pages/          # Page components
│   ├── Home.tsx
│   ├── Dashboard.tsx
│   ├── Profile.tsx
│   ├── Login.tsx
│   └── SignUp.tsx
├── App.tsx         # Main app component
├── main.tsx        # App entry point
└── index.css       # Global styles
```

## Customization

### Changing the Theme

The theme can be customized in `tailwind.config.js`. The dark mode colors are defined under `theme.extend.colors.dark`.

### Adding New Pages

1. Create a new component in `src/pages/`
2. Add the route in `src/App.tsx`
3. Update navigation in `src/components/Layout.tsx` if needed

### Authentication

The boilerplate uses Supabase for authentication. To add new auth providers:

1. Enable them in your Supabase dashboard
2. Update the auth methods in `src/contexts/AuthContext.tsx`

## Deployment

### Building for Production

```bash
npm run build
```

The build output will be in the `dist` directory.

### Environment Variables

Make sure to set the following environment variables in your deployment:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

## License

MIT