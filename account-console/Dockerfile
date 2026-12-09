# Multi-stage production Dockerfile for the Toowix Account console.
#
# Build: docker build -t toowix-account-console -f account-console/Dockerfile account-console \
#          --build-arg VITE_API_URL=https://admin.toowix.com
# Run:   docker run -d --name toowix-account-console -p 5175:80 toowix-account-console

# ---- Stage 1: build static assets ----
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .

# VITE_* values are baked in at BUILD time (Vite has no runtime env) -- override with
# --build-arg for a different backend/Keycloak host. These are all public, non-secret values;
# this is a PKCE-only browser client, never a client secret.
ARG VITE_API_URL=https://admin.toowix.com
ARG VITE_KEYCLOAK_URL=https://account.toowix.com
ARG VITE_KEYCLOAK_REALM=toowix
ARG VITE_KEYCLOAK_CLIENT_ID=toowix-tenant-admin
ARG VITE_KEYCLOAK_REDIRECT_URI=https://account.toowix.com/auth/callback

ENV VITE_API_URL=$VITE_API_URL \
    VITE_KEYCLOAK_URL=$VITE_KEYCLOAK_URL \
    VITE_KEYCLOAK_REALM=$VITE_KEYCLOAK_REALM \
    VITE_KEYCLOAK_CLIENT_ID=$VITE_KEYCLOAK_CLIENT_ID \
    VITE_KEYCLOAK_REDIRECT_URI=$VITE_KEYCLOAK_REDIRECT_URI

RUN npm run build

# ---- Stage 2: Nginx serving the built SPA ----
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
