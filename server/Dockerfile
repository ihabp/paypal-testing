
# setup pnpm. This shall be our base image for future images.
FROM node:26-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN npm install -g corepack && corepack enable

# our working directory throughout. stay in this one for the next steps.
WORKDIR /app

FROM base as build

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# set cache dir to stop packages from reinstalling every time.
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

# copy the rest of the files into /app
COPY . .

# build then strip dev dependencies
RUN pnpm run build && pnpm prune --prod

# runtime image
FROM base as runtime

# create non privelaged user
USER node

# enforce prod node behaviour
ENV NODE_ENV=production

WORKDIR /app

# copy built assets from above image and pass ownership to above created user
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/data ./data

# service runs on ::3000
EXPOSE 3000

# start service
CMD ["node", "dist/index.js"]
