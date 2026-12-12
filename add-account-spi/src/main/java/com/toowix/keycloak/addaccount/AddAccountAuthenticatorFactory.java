package com.toowix.keycloak.addaccount;

import java.util.Collections;
import java.util.List;
import org.keycloak.Config;
import org.keycloak.authentication.Authenticator;
import org.keycloak.authentication.AuthenticatorFactory;
import org.keycloak.models.AuthenticationExecutionModel;
import org.keycloak.models.KeycloakSession;
import org.keycloak.models.KeycloakSessionFactory;
import org.keycloak.provider.ProviderConfigProperty;

/** Registers the Toowix "add account" step so it appears in the Authentication flow editor. */
public class AddAccountAuthenticatorFactory implements AuthenticatorFactory {

    public static final String PROVIDER_ID = "toowix-add-account";

    private static final AddAccountAuthenticator SINGLETON = new AddAccountAuthenticator();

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
        // No configuration.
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
        return "Toowix Add Account";
    }

    @Override
    public String getReferenceCategory() {
        return "";
    }

    @Override
    public boolean isConfigurable() {
        return false;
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
        return "When ?toowix_add_account=1 is present for toowix-meet/toowix-tenant-admin, clears "
            + "the browser's identity cookies and restarts the request so a different user can sign "
            + "in without logging out the current one.";
    }

    @Override
    public List<ProviderConfigProperty> getConfigProperties() {
        return Collections.emptyList();
    }
}
