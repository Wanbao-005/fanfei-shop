FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /workspace
COPY . .
RUN mvn -B -DskipTests package

FROM eclipse-temurin:21-jre
ARG MODULE=buyer-api
WORKDIR /app
COPY --from=build /workspace/${MODULE}/target/*.jar /app/service.jar
ENTRYPOINT ["java", "-jar", "/app/service.jar"]
