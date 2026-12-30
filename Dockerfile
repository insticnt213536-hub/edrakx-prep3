# بناء مَعْرِفَة | MA3REFA على Railway: الواجهة بتتبني وقت بناء الصورة،
# وسيرفر Bun بيقدّم الواجهة وأكشنات JSON وملفات الطلاب وقاعدة SQLite.
FROM oven/bun:1 AS build
WORKDIR /app

COPY package.json ./
RUN bun install

COPY . .
RUN bun run build

FROM oven/bun:1 AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV DATA_DIR=/data

COPY package.json ./
RUN bun install --production

COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
COPY --from=build /app/drizzle ./drizzle

# Railway بيحقن PORT. وصّل Railway Volume على /data عشان قاعدة البيانات
# وملفات الطلاب يعيشوا بعد كل إعادة نشر.
CMD ["bun", "run", "start"]
