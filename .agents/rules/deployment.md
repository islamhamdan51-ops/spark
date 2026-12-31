# Git & Deployment Rule

- **Always Commit and Push**: after a set of edits, run `npm run typecheck`, `npm test` and `npm run build`. When all pass, commit with a descriptive message and push to `origin main`. GitHub Actions (`.github/workflows/deploy.yml`) verifies again and deploys to Netlify.
