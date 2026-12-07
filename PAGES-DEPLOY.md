## GH Pages deploy setup

Used deploy script: [.github/workflows/build_and_deploy.yml](.github/workflows/build_and_deploy.yml).

The workflow is triggered manually — go to `Repository` > `Actions` > `Build and Deploy` > `Run workflow`.

### Repository variables (NEXT_PUBLIC_*)

The build reads runtime config from `NEXT_PUBLIC_*` environment variables. In CI they are injected from GitHub Actions **repository variables** (not from `env/.env.*` files, which are only for local dev).

`Repository` > `Settings` > `Secrets and variables` > `Actions` > `Variables` > `New repository variable`:

| Variable | Example value |
| --- | --- |
| `NEXT_PUBLIC_ENV` | `production` |
| `NEXT_PUBLIC_ORIGIN` | `https://kirtan.site/` |
| `NEXT_PUBLIC_G_ID` | Google Analytics measurement ID |
| `NEXT_PUBLIC_SEARCH_ACCOUNT_ID` | Search provider account ID |
| `NEXT_PUBLIC_SEARCH_API_KEY` | Search provider API key |

### Deploy token

No token to set up. `JamesIves/github-pages-deploy-action@v4` pushes the built site to the `gh-pages` branch with the workflow's built-in `GITHUB_TOKEN`, which GitHub creates for each run and which does not expire. The job grants it `contents: write` in `.github/workflows/build_and_deploy.yml`.

If the deploy step fails with a 403, check `Repository` > `Settings` > `Actions` > `General` > `Workflow permissions`: an organization policy can cap the token at read-only.

### Pages setup

Setup GitHub Pages for the repository.

`Repository` > `Settings` > `Pages` > `Build and deployment`:

**Source**: `Deploy from a branch`.

**Branch**: `gh-pages` `/root` > Click `Save`.

> The `gh-pages` branch is created automatically on the first successful workflow run.

### Custom domain (optional)

If serving from a custom domain (e.g. `kirtan.site`), also add it under `Repository` > `Settings` > `Pages` > `Custom domain`. Make sure `NEXT_PUBLIC_ORIGIN` above matches the deployed URL (including trailing slash) so sitemap / metadata / share URLs point to the right place.




