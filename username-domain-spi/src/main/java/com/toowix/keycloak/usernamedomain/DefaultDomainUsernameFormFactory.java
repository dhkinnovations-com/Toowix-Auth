package com.toowix.keycloak.usernamedomain;

import org.keycloak.authentication.Authenticator;
import org.keycloak.authentication.authenticators.browser.UsernameFormFactory;
import org.keycloak.models.KeycloakSession;

/**
 * Takes the place of the built-in "Username Form" (same provider id, higher order), so existing
 * login flows need no changes.
 */
public class DefaultDomainUsernameFormFactory extends UsernameFormFactory {

    @Override
    public Authenticator create(KeycloakSession session) {
        return new DefaultDomainUsernameForm(super.create(session));
    }

    @Override
    public int order() {
        return 10;
    }
}
