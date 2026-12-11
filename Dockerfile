# The shop's frontend for the production-like environment: the built app,
# served by nginx, which also passes /api on to the API copies. Built from
# the backend's docker-compose.production.yml.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.29-alpine
# Where /api goes: the API's service name and port in docker compose.
ENV API_UPSTREAM=api:3000
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
