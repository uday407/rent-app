# Multi-stage Production Dockerfile for Roommate Match Backend (Spring Boot 3.2 + Java 17)
FROM gradle:8.9-jdk17-alpine AS build
WORKDIR /app
COPY build.gradle settings.gradle* ./
COPY src ./src
RUN gradle clean bootJar --no-daemon -x test

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
RUN addgroup -S appgroup && adduser -S appuser -G appgroup \
    && mkdir -p /app/uploads && chown -R appuser:appgroup /app
USER appuser

COPY --from=build /app/build/libs/*.jar app.jar
EXPOSE 8080

ENV SPRING_PROFILES_ACTIVE=prod
ENV UPLOAD_DIR=/app/uploads

HEALTHCHECK --interval=20s --timeout=5s --start-period=35s --retries=3 \
  CMD sh -c 'wget -qO- "http://localhost:${PORT:-8080}/api/health" || exit 1'

ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
