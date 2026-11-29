# Campus IT frontend

React, Vite and TypeScript frontend for the Campus IT Loan System. The catalog uses local sample data and shadcn/ui cards styled with Tailwind CSS.

## Local development

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Run `npm run build` to type-check and build the app.

## Production container

The multi-stage Docker build uses Node.js 24 to compile the frontend and serves the static output with unprivileged NGINX on port 8080.

```sh
docker build --platform linux/amd64 -t campus-frontend:local .
docker run --rm -p 127.0.0.1:8080:8080 campus-frontend:local
```

Open http://localhost:8080 or check the probe with `curl -fsS http://localhost:8080/healthz`.

### Azure Container Apps

- Publish the Linux AMD64 image to a registry that the Container App can pull from. Promote the same image digest from QA to PROD after approval.
- Enable external HTTP ingress with target port `8080` and set `allowInsecure` to `false`. Azure terminates HTTPS at ingress.
- Configure HTTP startup, readiness, and liveness probes on port `8080` at `/healthz`.
- The sample catalog requires zero runtime environment variables.
