package com.toowix.keycloak.onetimelogin;

import java.util.List;
import org.keycloak.Config;
import org.keycloak.authentication.Authenticator;
import org.keycloak.authentication.AuthenticatorFactory;
import org.keycloak.models.AuthenticationExecutionModel;
import org.keycloak.models.KeycloakSession;
import org.keycloak.models.KeycloakSessionFactory;
import org.keycloak.provider.ProviderConfigProperty;

/** Registers the Toowix "one-time login" step so it appears in the Authentication flow editor. */
public class OneTimeLoginAuthenticatorFactory implements AuthenticatorFactory {

    public static final String PROVIDER_ID = "toowix-one-time-login";

    private static final OneTimeLoginAuthenticator SINGLETON = new OneTimeLoginAuthenticator();

    // ALTERNATIVE only -- this must never be REQUIRED (a required execution's success()/attempted()
    // path participates differently and would not sit correctly beside Cookie, also ALTERNATIVE).
    private static final AuthenticationExecutionModel.Requirement[] REQUIREMENTS = {
        AuthenticationExecutionModel.Requirement.ALTERNATIVE,
        AuthenticationExecutionModel.Requirement.DISABLED
    };

    @Override
    public String getId() {
        return PROVIDER_ID;
    }

    @Override
    public Authenticator create(KeycloakSession session) {
        return SINGLETON;
    }

    @Override
    public void init(Config.Scope config) {
        // Configured per realm, on the flow execution.
    }

    @Override
    public void postInit(KeycloakSessionFactory factory) {
        // Nothing to initialise.
    }

    @Override
    public void close() {
        // Stateless.
    }

    @Override
    public String getDisplayType() {
        return "Toowix One-Time Login";
    }

    @Override
    public String getReferenceCategory() {
        return "";
    }

    @Override
    public boolean isConfigurable() {
        return true;
    }

    @Override
    public AuthenticationExecutionModel.Requirement[] getRequirementChoices() {
        return REQUIREMENTS;
    }

    @Override
    public boolean isUserSetupAllowed() {
        return false;
    }

    @Override
    public String getHelpText() {
        return "Signs a newly registered Toowix admin in with a single-use ticket from the Mail "
            + "backend, without showing the login page.";
    }

    @Override
    public List<ProviderConfigProperty> getConfigProperties() {
        ProviderConfigProperty secret = new ProviderConfigProperty(OneTimeLoginAuthenticator.SECRET_CONFIG,
            "Ticket secret", "Same value as KEYCLOAK_LOGIN_TICKET_SECRET on the Mail backend (32+ characters).",
            ProviderConfigProperty.PASSWORD, null);
        secret.setSecret(true);
        ProviderConfigProperty age = new ProviderConfigProperty(OneTimeLoginAuthenticator.MAX_AGE_CONFIG,
            "Maximum account age (minutes)", "Tickets work only for accounts created this recently.",
            ProviderConfigProperty.STRING_TYPE, String.valueOf(OneTimeLoginAuthenticator.DEFAULT_MAX_AGE_MINUTES));
        return List.of(secret, age);
    }
}
