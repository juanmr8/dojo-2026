// The lab rules for a dojo-2026 piece, written at birth by the vault's
// project-tooling script (--lab). A piece is an experiment that may become
// the base of a production build, so it is held to two things the machine
// can check: clean (types, hooks, semantic HTML, honest disables) and
// performant (nothing per frame in React state, nothing animated that
// reflows, no DOM reached outside the component). The tree rules of a
// site (boundaries, knip, size limits) are not here: a piece is one idea
// in one folder.
//
// Plugins Next already registers (react, react-hooks, import, jsx-a11y,
// @next/next, @typescript-eslint) are configured by rule name only:
// registering them a second time breaks flat config.
import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import js from '@eslint/js';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import betterTailwind from 'eslint-plugin-better-tailwindcss';
import perfectionist from 'eslint-plugin-perfectionist';
import unicorn from 'eslint-plugin-unicorn';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

// A React state setter: setX(...). Per-frame values belong in a ref or a
// MotionValue; a setter inside a hot callback re-renders every frame.
const SET_STATE = 'CallExpression[callee.name=/^set[A-Z]/]';
// What reflows when animated. transform, opacity, filter and clip-path are
// the properties that stay on the compositor.
const LAYOUT_PROPS =
	'/^(width|height|top|left|right|bottom|inset|margin|marginTop|marginRight|marginBottom|marginLeft|padding|paddingTop|paddingRight|paddingBottom|paddingLeft|fontSize|lineHeight|letterSpacing|borderWidth|gap)$/';

export default defineConfig([
	globalIgnores([
		'.next/**',
		'out/**',
		'build/**',
		'next-env.d.ts',
		'.claude/**',
		'docs/**',
		// Written by tweakit's installer and rewired by its script, never by hand.
		'app/_tweakit*.tsx',
		'tweakit.next.ts',
	]),

	...nextVitals,
	...nextTs,
	js.configs.recommended,
	// Type-aware linting: pays for itself with no-floating-promises alone.
	...tseslint.configs.recommendedTypeChecked,
	...tseslint.configs.stylisticTypeChecked,
	comments.recommended,

	{
		languageOptions: {
			parserOptions: {
				projectService: true,
				tsconfigRootDir: import.meta.dirname,
			},
		},
		plugins: { unicorn, perfectionist, 'better-tailwindcss': betterTailwind },
		settings: { 'better-tailwindcss': { entryPoint: 'app/globals.css' } },
		rules: {
			// ---- performance: 60 fps is a rule, not a polish ----
			'no-restricted-syntax': [
				'error',
				// A value that changes every frame (scroll, pointer, a tween's progress)
				// is written to a ref or a MotionValue and applied to the DOM directly.
				// setState in these callbacks re-renders the tree sixty times a second.
				{
					selector: `CallExpression[callee.name='requestAnimationFrame'] ${SET_STATE}`,
					message:
						'Per-frame value in state: use a ref or a MotionValue, setState here re-renders every frame.',
				},
				{
					selector: `Property[key.name=/^(onUpdate|onProgress)$/] ${SET_STATE}`,
					message:
						'Per-frame value in state: write the tween progress to a ref, not to setState.',
				},
				{
					selector: `CallExpression[callee.property.name='addEventListener'][arguments.0.value=/^(scroll|wheel|mousemove|pointermove|touchmove|resize)$/] ${SET_STATE}`,
					message:
						'Per-frame value in state: scroll, pointer and resize handlers write to a ref or a MotionValue.',
				},
				{
					selector: `JSXAttribute[name.name=/^on(PointerMove|MouseMove|TouchMove|Scroll|Wheel)$/] ${SET_STATE}`,
					message:
						'Per-frame value in state: a move or scroll handler writes to a ref or a MotionValue.',
				},
				{
					selector: `CallExpression[callee.name=/^(useFrame|useAnimationFrame|useMotionValueEvent)$/] ${SET_STATE}`,
					message:
						'Per-frame value in state: inside a frame loop, mutate a ref or a MotionValue.',
				},
				{
					selector: `CallExpression[callee.object.property.name='ticker'][callee.property.name='add'] ${SET_STATE}`,
					message:
						'Per-frame value in state: a ticker callback mutates a ref, never state.',
				},
				// Animating a layout property reflows the page on every frame.
				{
					selector: `CallExpression[callee.property.name=/^(to|from|fromTo)$/] > ObjectExpression > Property[key.name=${LAYOUT_PROPS}]`,
					message:
						'Layout property in a tween: animate transform, opacity, filter or clip-path (scaleX for width, y for top).',
				},
				{
					selector: `JSXAttribute[name.name=/^(animate|initial|exit|whileHover|whileTap|whileInView|whileFocus|whileDrag)$/] ObjectExpression > Property[key.name=${LAYOUT_PROPS}]`,
					message:
						'Layout property in a Motion prop: animate transform, opacity, filter or clip-path.',
				},
				{
					selector: `CallExpression[callee.name='animate'] > ObjectExpression > Property[key.name=${LAYOUT_PROPS}]`,
					message:
						'Layout property in animate(): animate transform, opacity, filter or clip-path.',
				},
				// The DOM is reached through refs scoped to the component's root (or
				// gsap.context); a global query breaks the moment two pieces share a page.
				{
					selector:
						"MemberExpression[object.name='document'][property.name=/^(querySelector|querySelectorAll|getElementById|getElementsByClassName|getElementsByTagName)$/]",
					message:
						'Global DOM query: reach elements through a ref on the component root (ref.current.querySelectorAll) or gsap.context.',
				},
			],
			// Keys from the index re-mount on reorder: lists that animate flicker.
			'react/no-array-index-key': 'warn',
			// The React Compiler rules (set-state-in-effect, purity, refs,
			// immutability) are already errors in eslint-config-next 16.

			// ---- semantic HTML: the right element, reachable ----
			// Errors for content and for a div doing a button's job; a deliberate
			// custom control is one described disable away.
			'jsx-a11y/anchor-has-content': 'error',
			'jsx-a11y/anchor-is-valid': 'error',
			'jsx-a11y/heading-has-content': 'error',
			'jsx-a11y/html-has-lang': 'error',
			'jsx-a11y/iframe-has-title': 'error',
			'jsx-a11y/no-static-element-interactions': 'error',
			'jsx-a11y/click-events-have-key-events': 'error',
			'jsx-a11y/no-noninteractive-element-interactions': 'warn',
			'jsx-a11y/prefer-tag-over-role': 'error',
			'jsx-a11y/media-has-caption': 'warn',
			'jsx-a11y/no-autofocus': 'warn',
			'react/self-closing-comp': 'warn',

			// ---- shape: flat code, nothing else ----
			'max-depth': ['warn', 3],
			'no-nested-ternary': 'warn',
			'no-else-return': ['warn', { allowElseIf: false }],

			// ---- names ----
			'unicorn/filename-case': [
				'error',
				{ case: 'kebabCase', ignore: [/^_/, /^\[/] },
			],
			'@typescript-eslint/naming-convention': [
				'error',
				{
					selector: 'default',
					format: ['camelCase'],
					leadingUnderscore: 'allow',
				},
				{
					selector: 'variable',
					format: ['camelCase', 'PascalCase', 'UPPER_CASE'],
				},
				{ selector: 'function', format: ['camelCase', 'PascalCase'] },
				{
					selector: 'parameter',
					format: ['camelCase'],
					leadingUnderscore: 'allow',
				},
				{ selector: 'typeLike', format: ['PascalCase'] },
				{
					selector: 'import',
					format: ['camelCase', 'PascalCase'],
					filter: { regex: '_', match: false },
				},
				{ selector: 'objectLiteralProperty', format: null },
				{
					selector: 'objectLiteralMethod',
					format: ['camelCase', 'PascalCase'],
				},
				{ selector: 'typeProperty', format: null },
			],

			// ---- imports: one order, one stack ----
			'perfectionist/sort-imports': [
				'error',
				{
					type: 'natural',
					order: 'asc',
					groups: [
						'side-effect',
						'builtin',
						'external',
						['internal', 'parent', 'sibling', 'index'],
						'type',
					],
					newlinesBetween: 1,
				},
			],
			'@typescript-eslint/consistent-type-imports': [
				'error',
				{ prefer: 'type-imports', fixStyle: 'inline-type-imports' },
			],
			'unicorn/prefer-node-protocol': 'error',
			'import/no-cycle': 'error',
			'no-restricted-imports': [
				'error',
				{
					paths: [
						{
							name: 'framer-motion',
							message: 'The package is `motion` now: import from motion/react.',
						},
						{ name: 'lodash', message: 'Native JS or a focused utility.' },
						{ name: 'styled-components', message: 'Tailwind only.' },
						{ name: 'classnames', message: 'Use clsx.' },
					],
					patterns: [{ group: ['@emotion/*'], message: 'Tailwind only.' }],
				},
			],

			// ---- types: no escape hatches ----
			'@typescript-eslint/no-explicit-any': 'error',
			'@typescript-eslint/no-non-null-assertion': 'warn',
			'@typescript-eslint/no-floating-promises': 'error',
			'@typescript-eslint/no-misused-promises': [
				'error',
				{ checksVoidReturn: { attributes: false } },
			],
			'@typescript-eslint/switch-exhaustiveness-check': 'error',
			'@typescript-eslint/consistent-type-definitions': ['error', 'type'],
			'@typescript-eslint/no-unused-vars': [
				'error',
				{
					argsIgnorePattern: '^_',
					varsIgnorePattern: '^_',
					caughtErrorsIgnorePattern: '^_',
				},
			],

			// ---- Tailwind v4: the class exists, nothing contradicts ----
			'better-tailwindcss/no-unknown-classes': 'error',
			'better-tailwindcss/no-conflicting-classes': 'error',
			'better-tailwindcss/no-duplicate-classes': 'error',
			'better-tailwindcss/no-deprecated-classes': 'warn',

			// ---- the rules that keep the other rules honest ----
			'no-console': ['warn', { allow: ['warn', 'error'] }],
			'no-warning-comments': [
				'warn',
				{ terms: ['todo', 'fixme', 'hack'], location: 'start' },
			],
			'unicorn/no-abusive-eslint-disable': 'error',
			'@eslint-community/eslint-comments/require-description': 'error',
			'@eslint-community/eslint-comments/no-unused-disable': 'error',
			'@typescript-eslint/ban-ts-comment': [
				'error',
				{
					'ts-expect-error': 'allow-with-description',
					'ts-ignore': true,
					'ts-nocheck': true,
				},
			],
		},
	},

	// Tests may be long and reach the DOM however they like.
	{
		files: ['**/*.test.ts', '**/*.test.tsx'],
		rules: { 'no-restricted-syntax': 'off' },
	},

	// Scripts and config talk to a terminal and are not type-checked.
	{
		files: ['scripts/**', '*.config.*', '*.setup.*'],
		...tseslint.configs.disableTypeChecked,
		rules: {
			...tseslint.configs.disableTypeChecked.rules,
			'no-console': 'off',
			// The dojo's postcss.config.mjs exports a literal, as the Tailwind docs do.
			'import/no-anonymous-default-export': 'off',
		},
	},
]);
