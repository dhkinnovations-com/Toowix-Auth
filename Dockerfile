# Stage 1: compile the Toowix email OTP authenticator SPI into a JAR.
FROM maven:3.9-eclipse-temurin-21 AS spi-build
WORKDIR /build
COPY email-otp-spi/pom.xml ./pom.xml
COPY email-otp-spi/src ./src
RUN mvn -B -q package

FROM maven:3.9-eclipse-temurin-21 AS onetimelogin-build
WORKDIR /build-onetimelogin
COPY one-time-login-spi/pom.xml ./pom.xml
COPY one-time-login-spi/src ./src
RUN mvn -B -q package

FROM maven:3.9-eclipse-temurin-21 AS usernamedomain-build
WORKDIR /build-usernamedomain
COPY username-domain-spi/pom.xml ./pom.xml
COPY username-domain-spi/src ./src
RUN mvn -B -q package

FROM maven:3.9-eclipse-temurin-21 AS addaccount-build
WORKDIR /build-addaccount
COPY add-account-spi/pom.xml ./pom.xml
COPY add-account-spi/src ./src
RUN mvn -B -q package

# Stage 2: the official Keycloak image with the Toowix theme and the SPI.
FROM quay.io/keycloak/keycloak:26.7.4

COPY themes/toowix /opt/keycloak/themes/toowix
COPY --from=spi-build /build/target/toowix-email-otp.jar /opt/keycloak/providers/toowix-email-otp.jar
COPY --from=onetimelogin-build /build-onetimelogin/target/toowix-one-time-login.jar /opt/keycloak/providers/toowix-one-time-login.jar

# kc.db is a build-time option -- it must be baked in here to match the postgres runtime config
# in docker-compose.prod.yml, or `start --optimized` refuses to apply it and restart-loops.
ENV KC_DB=postgres

# Keycloak only loads new providers after a build step.
COPY --from=usernamedomain-build /build-usernamedomain/target/toowix-username-domain.jar /opt/keycloak/providers/toowix-username-domain.jar
COPY --from=addaccount-build /build-addaccount/target/toowix-add-account.jar /opt/keycloak/providers/toowix-add-account.jar

RUN /opt/keycloak/bin/kc.sh build
