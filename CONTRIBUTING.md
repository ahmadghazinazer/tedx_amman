# Development workflow

Use Node.js 22.12 or later and `npm ci` to install the committed lockfile. Create a branch for changes and open a pull request against `main`.

Before submitting changes, run:

```sh
npm run lint
npm run test:security
npm run build
npm run check:performance
npm audit --omit=dev --audit-level=high
```

For browser checks, run `npx playwright install chromium`, start `npm run preview -- --host 127.0.0.1 --port 4174 --strictPort`, then run `AUDIT_BROWSER_CHANNEL=chromium npm run test:browser` in another terminal. These tests use fixtures and block external traffic. Results are generated under the ignored `outputs/website-audit/` folder.

Keep database changes in reviewed migration files. Do not apply migrations, deploy production, send real messages, or run recipient-specific maintenance scripts as part of an automated test. Use controlled test accounts for integration verification.

Include frontend and Netlify Functions changes together when behavior crosses the API boundary. Document required migration order and environment variable names, without their values. Preserve the proprietary copyright notice and third-party asset rights.
