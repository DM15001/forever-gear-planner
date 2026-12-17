// ESLint: the recommended rules for JavaScript, TypeScript and React Hooks, nothing stricter (D-005).
// Every finding is a warning for now, so the code as it stands does not block a pull request.
// A rule is raised to an error once the code is clean for it. No formatting rules: see D-004.
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** The same rules, each as a warning. */
const asWarnings = rules => Object.fromEntries(Object.entries(rules ?? {}).map(([name, level]) => [name, level === 'off' || level === 0 || (Array.isArray(level) && (level[0] === 'off' || level[0] === 0)) ? level : Array.isArray(level) ? ['warn', ...level.slice(1)] : 'warn']));

const recommended = [js.configs.recommended, ...tseslint.configs.recommended, reactHooks.configs.flat.recommended].map(config => (config.rules ? { ...config, rules: asWarnings(config.rules) } : config));

export default [
	// Generated, vendored or built: not ours to lint.
	{ ignores: ['dist/**', 'dist-preview/**', 'node_modules/**', 'public/**', 'src/data/**', 'src/config/**', 'src/specs/**', 'scripts/builds/**'] },
	...recommended,
	{
		files: ['src/**/*.{ts,tsx}', 'tests/**/*.ts'],
		languageOptions: { globals: { ...globals.browser, ...globals.node } },
	},
	{
		files: ['scripts/**/*.{mjs,ts}', '*.config.{js,ts}'],
		languageOptions: { globals: { ...globals.node } },
	},
];
