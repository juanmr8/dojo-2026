import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [react()],
	resolve: {
		alias: {
			'@juan/tweakit': fileURLToPath(
				new URL('./app/_tweakit-stub.tsx', import.meta.url)
			),
			'@': fileURLToPath(new URL('.', import.meta.url)),
		},
	},
	test: {
		environment: 'jsdom',
		include: ['**/*.test.{ts,tsx}'],
		setupFiles: ['./vitest.setup.ts'],
	},
});
