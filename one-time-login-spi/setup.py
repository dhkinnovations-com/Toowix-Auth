"""Adds the "Toowix One-Time Login" step to a realm's browser login flow. Safe to run again.

The jar must already be in the server's providers folder. You are asked for a Keycloak admin
password and for the ticket secret (the Mail backend's KEYCLOAK_LOGIN_TICKET_SECRET); neither is
stored or printed.

    python setup.py https://account.toowix.com toowix
"""
import getpass, json, os, sys, urllib.parse, urllib.request

STEP = 'toowix-one-time-login'


def main():
    if len(sys.argv) != 3:
        raise SystemExit('usage: python setup.py <keycloak url> <realm>')
    base, realm = sys.argv[1].rstrip('/'), sys.argv[2]
    user = os.environ.get('KC_ADMIN_USER') or input('Keycloak admin user: ')
    password = os.environ.get('KC_ADMIN_PASSWORD') or getpass.getpass('Keycloak admin password: ')
    secret = os.environ.get('KC_TICKET_SECRET') or getpass.getpass('Ticket secret (32+ characters): ')
    if len(secret) < 32:
        raise SystemExit('The ticket secret must be at least 32 characters.')

    token = json.load(urllib.request.urlopen(
        base + '/realms/master/protocol/openid-connect/token',
        urllib.parse.urlencode(dict(grant_type='password', client_id='admin-cli', username=user,
                                    password=password)).encode()))['access_token']

    def api(method, path, body=None):
        request = urllib.request.Request(
            '%s/admin/realms/%s%s' % (base, realm, path), method=method,
            data=None if body is None else json.dumps(body).encode(),
            headers={'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json'})
        with urllib.request.urlopen(request) as response:
            text = response.read()
            return json.loads(text) if text else None

    # The admin app may have its own flow (a client override); the realm's flow is then never used for it.
    client = api('GET', '/clients?clientId=toowix-tenant-admin')[0]
    override = (client.get('authenticationFlowBindingOverrides') or {}).get('browser')
    flow = (next(f['alias'] for f in api('GET', '/authentication/flows') if f['id'] == override)
            if override else api('GET', '')['browserFlow'])
    if flow == 'browser':
        raise SystemExit('The admin app uses the built-in "browser" flow, which cannot be edited. Duplicate it, '
                         'bind the copy as the browser flow, then run this again.')
    executions_path = '/authentication/flows/%s/executions' % urllib.parse.quote(flow)

    def top_level():
        return [e for e in api('GET', executions_path) if e.get('level', 0) == 0]

    def ours():
        return next((e for e in top_level() if e.get('providerId') == STEP), None)

    if not ours():
        api('POST', executions_path + '/execution', {'provider': STEP})
    step = ours()
    api('PUT', executions_path, dict(step, requirement='ALTERNATIVE'))

    # It must run before Cookie, and after "Toowix Add Account" when that step is present.
    while True:
        names = [e.get('providerId') for e in top_level()]
        position, cookie = names.index(STEP), names.index('auth-cookie')
        add_account = names.index('toowix-add-account') if 'toowix-add-account' in names else -1
        if position > cookie:
            api('POST', '/authentication/executions/%s/raise-priority' % step['id'])
        elif position < add_account:
            api('POST', '/authentication/executions/%s/lower-priority' % step['id'])
        else:
            break

    step = ours()
    config = {'alias': STEP, 'config': {'secret': secret, 'maxAccountAgeMinutes': '10'}}
    if step.get('authenticationConfig'):
        api('PUT', '/authentication/config/' + step['authenticationConfig'],
            dict(config, id=step['authenticationConfig']))
    else:
        api('POST', '/authentication/executions/%s/config' % step['id'], config)

    print('Done. Login flow "%s":' % flow)
    for e in top_level():
        print('  %-28s %s' % (e.get('providerId') or e.get('displayName'), e.get('requirement')))


if __name__ == '__main__':
    main()
