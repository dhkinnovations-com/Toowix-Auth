"""Realm settings the account console needs. Safe to run again; asks for a Keycloak admin login.

    python configure-realm.py https://account.toowix.com toowix https://<account console address>

1. Lets the console sign in automatically (its /silent-check-sso address).
2. Gives profile photo and personal details a place to be saved (they were silently dropped).
3. Sends the photo to Meet and other apps as the standard "picture" claim.
"""
import getpass, json, os, sys, urllib.parse, urllib.request


def main():
    if len(sys.argv) != 4:
        raise SystemExit('usage: python configure-realm.py <keycloak url> <realm> <account console url>')
    base, realm, console = sys.argv[1].rstrip('/'), sys.argv[2], sys.argv[3].rstrip('/')
    user = os.environ.get('KC_ADMIN_USER') or input('Keycloak admin user: ')
    password = os.environ.get('KC_ADMIN_PASSWORD') or getpass.getpass('Keycloak admin password: ')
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

    client = api('GET', '/clients?clientId=toowix-tenant-admin')[0]
    for uri in (console + '/auth/callback', console + '/silent-check-sso'):
        if uri not in client['redirectUris']:
            client['redirectUris'].append(uri)
    if console not in client['webOrigins']:
        client['webOrigins'].append(console)
    api('PUT', '/clients/' + client['id'], client)
    print('automatic sign-in address allowed for', console)

    profile = api('GET', '/users/profile')
    declared = {a['name'] for a in profile['attributes']}
    for name, label, editors in (('avatarUrl', 'Profile photo', ['admin']),
                                 ('birthday', 'Birthday', ['admin', 'user']),
                                 ('gender', 'Gender', ['admin', 'user']),
                                 ('pronouns', 'Pronouns', ['admin', 'user']),
                                 ('phoneNumber', 'Phone number', ['admin', 'user']),
                                 ('language', 'Language', ['admin', 'user'])):
        if name not in declared:
            profile['attributes'].append({'name': name, 'displayName': label, 'multivalued': False,
                                          'permissions': {'view': ['admin', 'user'], 'edit': editors}})
    api('PUT', '/users/profile', profile)
    print('photo and personal details can now be saved')

    scope = next(s for s in api('GET', '/client-scopes') if s['name'] == 'profile')
    for mapper in scope.get('protocolMappers', []):
        if mapper['config'].get('claim.name') == 'picture' and mapper['config'].get('user.attribute') != 'avatarUrl':
            mapper['config']['user.attribute'] = 'avatarUrl'
            api('PUT', '/client-scopes/%s/protocol-mappers/models/%s' % (scope['id'], mapper['id']), mapper)
    print('photo is sent to apps as "picture"')


if __name__ == '__main__':
    main()
