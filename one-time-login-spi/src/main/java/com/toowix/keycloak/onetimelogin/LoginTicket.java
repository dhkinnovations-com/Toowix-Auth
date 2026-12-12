package com.toowix.keycloak.onetimelogin;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.Base64;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import com.fasterxml.jackson.databind.JsonNode;
import org.keycloak.util.JsonSerialization;

/** The HS256 ticket the Mail backend signs right after a registration. */
final class LoginTicket {

    static final String AUDIENCE = "toowix-one-time-login";
    static final int MIN_SECRET_LENGTH = 32;
    static final long MAX_LIFETIME_SECONDS = 120;

    final String userId;
    final String codeChallenge;
    final String id;
    final long secondsLeft;

    private LoginTicket(String userId, String codeChallenge, String id, long secondsLeft) {
        this.userId = userId;
        this.codeChallenge = codeChallenge;
        this.id = id;
        this.secondsLeft = secondsLeft;
    }

    /** Returns null unless the ticket is correctly signed, for this purpose and not expired. */
    static LoginTicket verify(String ticket, String secret, long nowSeconds) {
        if (ticket == null || secret == null || secret.length() < MIN_SECRET_LENGTH || ticket.length() > 2000) {
            return null;
        }
        String[] parts = ticket.split("\\.");
        if (parts.length != 3) {
            return null;
        }
        try {
            // Always HMAC-SHA256: the algorithm named in the ticket's header is never consulted.
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] expected = mac.doFinal((parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII));
            if (!MessageDigest.isEqual(expected, Base64.getUrlDecoder().decode(parts[2]))) {
                return null;
            }
            JsonNode claims = JsonSerialization.mapper.readTree(Base64.getUrlDecoder().decode(parts[1]));
            long issuedAt = claims.path("iat").asLong(0);
            long expiresAt = claims.path("exp").asLong(0);
            String userId = claims.path("sub").asText("");
            String codeChallenge = claims.path("cc").asText("");
            String id = claims.path("jti").asText("");
            if (!AUDIENCE.equals(claims.path("aud").asText("")) || userId.isEmpty() || codeChallenge.isEmpty()
                    || id.isEmpty() || expiresAt <= nowSeconds || expiresAt - issuedAt > MAX_LIFETIME_SECONDS) {
                return null;
            }
            return new LoginTicket(userId, codeChallenge, id, expiresAt - nowSeconds);
        } catch (GeneralSecurityException | java.io.IOException | IllegalArgumentException e) {
            return null;
        }
    }
}
