package com.toowix.keycloak.addaccount;

import java.net.URI;
import java.util.Set;

import jakarta.ws.rs.core.Response;

import org.keycloak.authentication.AuthenticationFlowContext;
import org.keycloak.authentication.Authenticator;
import org.keycloak.cookie.CookieProvider;
import org.keycloak.cookie.CookieType;
import org.keycloak.models.KeycloakSession;
import org.keycloak.models.RealmModel;
import org.keycloak.models.UserModel;

/**
 * Google-style "use another account" for toowix-meet / toowix-tenant-admin only. Triggered by
 * ?toowix_add_account=1 on the authorization request.
 *
 * This never logs anyone out and never calls any session-revocation API. It only expires three
 * browser-side cookies (KEYCLOAK_IDENTITY, KEYCLOAK_SESSION, AUTH_SESSION_ID) and 302-redirects
 * back to the exact same authorization URL, forcing one real browser round trip before any
 * credentials are entered. That round trip matters: AuthenticationManager's
 * redirectAfterSuccessfulFlow (core Keycloak, not touched here) deletes whichever OTHER user
 * session the browser's identity cookie still points to once a new login finishes -- so the old
 * cookie must already be gone from the BROWSER (not just expired server-side) before the new
 * user's credentials are even collected, or the previous account's session would be deleted out
 * from under it. See CookieAuthenticator.java / AuthenticationManager.java in the Keycloak 26.7.4
 * source for both of those behaviors -- this class does not reimplement or guess at either.
 *
 * Runs as an ALTERNATIVE execution at the top level of the browser flow, with a priority lower
 * than (i.e. ordered before) the Cookie execution, so it always gets a chance to intercept before
 * Cookie can call context.setUser() on whoever the stale cookie belongs to.
 */
public class AddAccountAuthenticator implements Authenticator {

    static final String QUERY_PARAM = "toowix_add_account";

    private static final Set<String> ALLOWED_CLIENTS = Set.of("toowix-meet", "toowix-tenant-admin");

    @Override
    public void authenticate(AuthenticationFlowContext context) {
        String clientId = context.getAuthenticationSession().getClient().getClientId();
        String addAccount = context.getHttpRequest().getUri().getQueryParameters().getFirst(QUERY_PARAM);

        if (ALLOWED_CLIENTS.contains(clientId) && "1".equals(addAccount)) {
            CookieProvider cookies = context.getSession().getProvider(CookieProvider.class);
            String identity = cookies.get(CookieType.IDENTITY);
            if (identity != null && !identity.isEmpty()) {
                cookies.expire(CookieType.IDENTITY);
                cookies.expire(CookieType.SESSION);
                // Without also expiring this, the follow-up request reattaches to the OLD root
                // authentication session (still carrying the previous user on this tab/client),
                // and the next login attempt fails with "already authenticated as a different
                // user" even though the identity/session cookies above are already gone.
                cookies.expire(CookieType.AUTH_SESSION_ID);

                URI requestUri = context.getUriInfo().getRequestUri();
                context.forceChallenge(Response.status(Response.Status.FOUND).location(requestUri).build());
                return;
            }
        }

        // Never context.success() here: this execution is ALTERNATIVE, and success() on an
        // ALTERNATIVE immediately short-circuits every sibling alternative in the same subflow --
        // including Cookie -- for every single request, which breaks ordinary silent SSO entirely.
        // attempted() means "nothing to do here," and lets Cookie still run normally next.
        context.attempted();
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
