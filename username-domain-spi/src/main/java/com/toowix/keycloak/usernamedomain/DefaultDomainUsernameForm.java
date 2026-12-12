package com.toowix.keycloak.usernamedomain;

import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Proxy;

import jakarta.ws.rs.core.MultivaluedHashMap;
import jakarta.ws.rs.core.MultivaluedMap;

import org.keycloak.authentication.AuthenticationFlowContext;
import org.keycloak.authentication.Authenticator;
import org.keycloak.http.HttpRequest;
import org.keycloak.models.KeycloakSession;
import org.keycloak.models.RealmModel;
import org.keycloak.models.UserModel;
import org.keycloak.models.utils.KeycloakModelUtils;

/**
 * Keycloak's username step, plus: a name typed without a domain ("admin") is looked up as
 * admin@&lt;platform mail domain&gt;. Done on the server, so the page never has to add it.
 * An address with any domain is used unchanged, and so is a bare name that is itself a username.
 *
 * Keycloak's own step is final, so this wraps it: everything is delegated to it, and only the
 * submitted "username" it reads is completed first.
 */
public class DefaultDomainUsernameForm implements Authenticator {

    private static final String REALM = env("TOOWIX_LOGIN_REALM", "toowix");
    private static final String DOMAIN = env("TOOWIX_PLATFORM_MAIL_DOMAIN", "dhkmail.com");

    private final Authenticator builtIn;

    DefaultDomainUsernameForm(Authenticator builtIn) {
        this.builtIn = builtIn;
    }

    @Override
    public void action(AuthenticationFlowContext context) {
        MultivaluedMap<String, String> form = context.getHttpRequest().getDecodedFormParameters();
        String typed = form.getFirst("username");
        String name = typed == null ? "" : typed.trim();
        if (name.isEmpty() || name.indexOf('@') >= 0 || !REALM.equals(context.getRealm().getName())
                || KeycloakModelUtils.findUserByNameOrEmail(context.getSession(), context.getRealm(), name) != null) {
            builtIn.action(context);
            return;
        }
        MultivaluedMap<String, String> completed = new MultivaluedHashMap<>();
        form.forEach((key, values) -> completed.addAll(key, values));
        completed.putSingle("username", name + "@" + DOMAIN);
        builtIn.action(withForm(context, completed));
    }

    /** The same context, except that its request reports the given form values. */
    private static AuthenticationFlowContext withForm(AuthenticationFlowContext context, MultivaluedMap<String, String> form) {
        HttpRequest request = proxy(HttpRequest.class, context.getHttpRequest(), "getDecodedFormParameters", form);
        return proxy(AuthenticationFlowContext.class, context, "getHttpRequest", request);
    }

    private static <T> T proxy(Class<T> type, T target, String replaced, Object result) {
        return type.cast(Proxy.newProxyInstance(DefaultDomainUsernameForm.class.getClassLoader(), new Class<?>[] {type},
                (self, method, args) -> {
                    if (method.getName().equals(replaced) && method.getParameterCount() == 0) {
                        return result;
                    }
                    try {
                        return method.invoke(target, args);
                    } catch (InvocationTargetException e) {
                        throw e.getCause();
                    }
                }));
    }

    @Override
    public void authenticate(AuthenticationFlowContext context) {
        builtIn.authenticate(context);
    }

    @Override
    public boolean requiresUser() {
        return builtIn.requiresUser();
    }

    @Override
    public boolean configuredFor(KeycloakSession session, RealmModel realm, UserModel user) {
        return builtIn.configuredFor(session, realm, user);
    }

    @Override
    public void setRequiredActions(KeycloakSession session, RealmModel realm, UserModel user) {
        builtIn.setRequiredActions(session, realm, user);
    }

    @Override
    public void close() {
        builtIn.close();
    }

    private static String env(String name, String fallback) {
        String value = System.getenv(name);
        return value == null || value.isBlank() ? fallback : value.trim();
    }
}
