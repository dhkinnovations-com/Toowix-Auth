package com.toowix.keycloak.onetimelogin;

import org.jboss.logging.Logger;
import org.keycloak.authentication.AuthenticationFlowContext;
import org.keycloak.authentication.Authenticator;
import org.keycloak.models.AuthenticatorConfigModel;
import org.keycloak.models.KeycloakSession;
import org.keycloak.models.RealmModel;
import org.keycloak.models.UserModel;

/**
 * Signs a person in straight after they register in the Mail admin app, without showing the
 * Keycloak login page, so every Toowix app (Meet included) shares that login.
 *
 * This is a sign-in without a password, so it is deliberately narrow. All of these must hold:
 *  - the request is for the toowix-tenant-admin client and carries ?toowix_login_ticket=...
 *  - the ticket is signed with the secret configured on this execution, unexpired and unused
 *  - it was made for this browser's PKCE code_challenge
 *  - the account is enabled and was created only a few minutes ago, so even a leaked secret
 *    cannot open an existing account
 * Anything else falls through (attempted()) to the normal login steps.
 *
 * Runs as an ALTERNATIVE execution at the top level of the browser flow, before Cookie.
 */
public class OneTimeLoginAuthenticator implements Authenticator {

    static final String QUERY_PARAM = "toowix_login_ticket";
    static final String SECRET_CONFIG = "secret";
    static final String MAX_AGE_CONFIG = "maxAccountAgeMinutes";
    static final int DEFAULT_MAX_AGE_MINUTES = 10;
    private static final String CLIENT_ID = "toowix-tenant-admin";
    private static final Logger LOG = Logger.getLogger(OneTimeLoginAuthenticator.class);

    @Override
    public void authenticate(AuthenticationFlowContext context) {
        String presented = context.getHttpRequest().getUri().getQueryParameters().getFirst(QUERY_PARAM);
        UserModel user = presented == null ? null : redeem(context, presented);
        if (user == null) {
            context.attempted();
            return;
        }
        context.setUser(user);
        context.success();
    }

    private UserModel redeem(AuthenticationFlowContext context, String presented) {
        if (!CLIENT_ID.equals(context.getAuthenticationSession().getClient().getClientId())) {
            return null;
        }
        AuthenticatorConfigModel config = context.getAuthenticatorConfig();
        if (config == null || config.getConfig() == null) {
            return null;
        }
        long now = System.currentTimeMillis();
        LoginTicket ticket = LoginTicket.verify(presented, config.getConfig().get(SECRET_CONFIG), now / 1000);
        if (ticket == null) {
            LOG.warn("Rejected a one-time login ticket: bad signature or expired");
            return null;
        }
        if (!ticket.codeChallenge.equals(context.getAuthenticationSession().getClientNote("code_challenge"))) {
            LOG.warn("Rejected a one-time login ticket made for a different browser");
            return null;
        }
        UserModel user = context.getSession().users().getUserById(context.getRealm(), ticket.userId);
        if (user == null || !user.isEnabled()) {
            return null;
        }
        Long created = user.getCreatedTimestamp();
        long maxAgeMillis = maxAgeMinutes(config) * 60_000L;
        if (created == null || now - created > maxAgeMillis) {
            LOG.warn("Rejected a one-time login ticket for an account that is not new");
            return null;
        }
        // Last, so that only a ticket that would work is used up.
        if (!context.getSession().singleUseObjects().putIfAbsent(CLIENT_ID + ".ticket." + ticket.id, ticket.secondsLeft)) {
            LOG.warn("Rejected a one-time login ticket that was already used");
            return null;
        }
        return user;
    }

    private static int maxAgeMinutes(AuthenticatorConfigModel config) {
        try {
            return Integer.parseInt(config.getConfig().getOrDefault(MAX_AGE_CONFIG, "").trim());
        } catch (NumberFormatException e) {
            return DEFAULT_MAX_AGE_MINUTES;
        }
    }

    @Override
    public void action(AuthenticationFlowContext context) {
        context.attempted();
    }

    @Override
    public boolean requiresUser() {
        return false;
    }

    @Override
    public boolean configuredFor(KeycloakSession session, RealmModel realm, UserModel user) {
        return true;
    }

    @Override
    public void setRequiredActions(KeycloakSession session, RealmModel realm, UserModel user) {
    }

    @Override
    public void close() {
    }
}
