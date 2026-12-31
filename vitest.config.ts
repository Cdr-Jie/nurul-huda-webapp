import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Production files in the union of CR-001 and CR-002 vs v1.0, including entry points.
const scoped = [
  'api/index.ts', 'server.ts', 'src/App.tsx', 'src/pages/admin/AdminPage.tsx',
  'src/pages/EventsPage.tsx', 'src/components/AdminDashboard.tsx',
  'src/components/EventCalendar.tsx', 'src/components/EventsManager.tsx',
  'src/components/EventsSection.tsx', 'src/components/NewSettingsManagement.tsx',
  'src/components/UserRow.tsx', 'src/lib/apiOrigin.ts', 'src/lib/auth.ts',
  'src/lib/eventRouter.ts', 'src/lib/permissions.ts',
]
const all = process.argv.includes('--mode=all')
export default defineConfig({
  plugins: [react()],
  envDir: false,
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    maxWorkers: 2,
    testTimeout: 15000,
    restoreMocks: true,
    unstubGlobals: true,
    coverage: {
      provider: 'v8',
      reportsDirectory: all ? 'coverage/all' : 'coverage/scoped',
      include: all ? ['src/**/*.{ts,tsx,js,jsx}', 'api/**/*.ts', 'server.ts'] : scoped,
      exclude: ['**/*.d.ts'],
      reporter: ['text', 'html', 'json-summary'],
      thresholds: all ? {} : { lines: 90, functions: 90, statements: 90, branches: 80 },
    },
  },
})
